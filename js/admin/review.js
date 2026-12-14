import { h } from '../util/dom.js';
import { fileDefenseQuestions } from '../file-task-policy.js';
import { md, round1 } from '../util/text.js';
import { TASK_TYPES } from '../tasks/registry.js';
import { loadSealedLesson as loadLesson, isSealedLesson } from '../sealed-content.js';
import { taskIndex } from '../sealed-state.js';
import { restoreTask } from '../seal-model.js';
import { allTasks, hasVariants, inferVariant } from '../lesson-model.js';
import { errText } from '../ui/login.js';
import { discCode, select, fmtTime, hashQuery, loading, loadError, emptyBox } from './common.js';
import { reviewHref } from './review-team.js';
import { homeworkTasks } from '../lesson-v4.js';
import { workSignals, SIGNALS_NOTE } from './signals-view.js';
import { signalChips, signalCodes, SIGNALS_HINT } from './anticheat-signals.js';
import { defenseScoreText } from './board-defense.js';

const own = (o, k) => o != null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
const TYPE_LABEL = {
  single: 'Один ответ', multi: 'Несколько ответов', fill: 'Пропуски', swipe: 'Да/нет', order: 'Порядок', match: 'Соответствие',
  categorize: 'Категории', hotspot: 'Поиск ошибки', 'prompt-builder': 'Конструктор запроса', dilemma: 'Дилемма',
  text: 'Развёрнутый ответ', terminal: 'Терминал', python: 'Python', numeric: 'Число', file: 'Файл',
};

// ---------- файлы студентов ----------

const kb = size => Math.max(1, Math.ceil((Number(size) || 0) / 1024));
const FILE_REJECTED_TEXT = 'Файл не принят: ссылка не из папки студента';
const FILE_ERRORS = { 'storage off': 'Хранилище файлов не подключено — см. вкладку «Настройки»', 'bad key': 'Неверная ссылка на файл' };

// Ответ задания file: {key, name, size, …} или пометка сервера {fileRejected: true}. Смотрим только
// верхний уровень ответа (answers[id].key), вложенные поля не читаем.
export function fileAnswer(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return null;
  return a.fileRejected === true || typeof a.key === 'string' ? a : null;
}

// «📎 имя (КБ)» и кнопка «Открыть файл»: подписанная ссылка на 15 минут (adminFileUrl) открывается в новой вкладке.
// Отклонённый сервером файл — предупреждение без кнопки. a: {key, name, size} или {fileRejected | rejected: true}.
export function fileRow(ctx, a) {
  if (a.fileRejected === true || a.rejected === true || typeof a.key !== 'string' || !a.key) {
    return h('p', { class: 'file-rejected' }, `⚠️ ${FILE_REJECTED_TEXT}`);
  }
  const err = h('p', { class: 'error', role: 'alert' });
  const link = h('p', { class: 'hint file-link', role: 'status' });
  const btn = h('button', { class: 'btn small primary', type: 'button' }, 'Открыть файл');
  btn.addEventListener('click', async () => {
    err.textContent = '';
    link.replaceChildren();
    btn.disabled = true;
    btn.textContent = 'Открываем…';
    try {
      const r = await ctx.guard(() => ctx.app.api.adminFileUrl({ key: a.key }));
      if (!ctx.alive()) return;
      window.open(r.url, '_blank', 'noopener');
      // браузер мог заблокировать окно, открытое после запроса (Safari на iPhone): даём обычную ссылку
      link.replaceChildren('Если вкладка не открылась, ', h('a', { href: r.url, target: '_blank', rel: 'noopener' }, 'откройте файл по ссылке'), ' (действует 15 минут).');
    } catch (e) {
      if (!ctx.alive() || (e && e.handled)) return;
      err.textContent = e && !e.network && FILE_ERRORS[e.message] ? FILE_ERRORS[e.message] : errText(e);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Открыть файл';
    }
  });
  return h('div', { class: 'file-row' },
    h('div', { class: 'file-line' }, h('span', { class: 'file-label' }, `📎 ${a.name || 'файл'} (${kb(a.size)} КБ)`), btn),
    err, link,
    h('details', { class: 'file-defense' },
      h('summary', {}, 'Проверить самостоятельность · мини-защита 1–2 минуты'),
      h('p', { class: 'hint' }, 'Выберите фрагмент и небольшое изменение сами после открытия файла. При работе в паре спросите каждого отдельно.'),
      h('ol', {}, fileDefenseQuestions(a).map(q => h('li', {}, q))),
      h('p', { class: 'hint' }, 'Зафиксируйте в комментарии: выбранный фрагмент, изменение и что студент объяснил или выполнил. Оценку выставляйте по критериям задания. Если результат неясен, проведите дополнительную проверку; загрузка файла и скорость ответа сами по себе не доказывают авторство.')));
}

// ---------- очередь «Проверка» ----------


export async function renderReview(ctx, main) {
  let groups;
  try { groups = await ctx.groups(); } catch (e) {
    if (!ctx.alive() || (e && e.handled)) return;
    main.replaceChildren(loadError(errText(e), () => ctx.rerender()));
    return;
  }
  if (!ctx.alive()) return;
  const qg = ctx.query.get('group') || '';
  const group = groups.indexOf(qg) >= 0 ? qg : '';
  const mode = ctx.query.get('status') === 'exported' ? 'exported' : '';
  const bar = h('div', { class: 'card admin-tools no-print' }, h('div', { class: 'tools-row' },
    h('label', { class: 'field inline' }, h('span', {}, 'Группа'),
      select([{ value: '', label: 'Все группы' }].concat(groups.map(g => ({ value: g, label: g }))), group, v => ctx.go(hashQuery('/admin/review', { group: v, status: mode })))),
    h('label', { class: 'field inline' }, h('span', {}, 'Статус'),
      select([{ value: '', label: 'Ждут проверки' }, { value: 'exported', label: 'Выгружены на проверку' }],
        mode, status => ctx.go(hashQuery('/admin/review', { group, status })))),
    h('div', { class: 'tools-count', id: 'review-count' })));
  const body = h('div', {}, loading('Загружаем очередь…'));
  main.replaceChildren(bar, body);
  let d;
  try { d = await ctx.call('adminReviewQueue', { group, includeExported: true }); } catch (e) {
    if (!ctx.alive() || (e && e.handled)) return;
    body.replaceChildren(loadError(errText(e), () => ctx.rerender()));
    return;
  }
  if (!ctx.alive()) return;
  const waiting = Array.isArray(d.queue) ? d.queue : [];
  const exported = Array.isArray(d.exported) ? d.exported : [];
  const queue = mode ? exported : waiting;
  bar.querySelector('#review-count').textContent = `Ждут проверки: ${waiting.length} · Выгружены: ${exported.length}`;
  if (!queue.length) {
    body.replaceChildren(emptyBox(mode ? 'Нет выгруженных работ без оценки.' : 'Новых работ в очереди нет.'));
    return;
  }
  function restore(q) {
    const error = h('span', { class: 'error', role: 'alert' });
    const button = h('button', { type: 'button', class: 'btn small' }, 'Вернуть в очередь');
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        await ctx.call('adminReviewReturn', { submissionId: q.submissionId, exportedAt: q.exportedAt });
        if (ctx.alive()) ctx.rerender();
      } catch (e) { button.disabled = false; if (ctx.alive()) ctx.fail(e, error); }
    });
    return h('div', { class: 'review-restore' }, button, error);
  }
  // файлы — отдельным блоком под ссылкой: кнопка внутри ссылки была бы вложенным интерактивным элементом
  body.replaceChildren(h('ul', { class: 'review-list' }, queue.map(q => {
    const files = Array.isArray(q.files) ? q.files.filter(f => f && typeof f === 'object') : [];
    return h('li', { class: 'review-entry' },
      h('a', { class: `review-item${files.length ? ' with-files' : ''}`, href: reviewHref(q) + (mode ? '&status=exported' : '') },
        h('span', { class: 'review-main' }, h('strong', {}, q.name), h('span', { class: 'muted' }, ` · ${q.group}`)),
        h('span', { class: 'review-sub' }, `${discCode(q.discipline)} · ПЗ ${q.lesson}${q.title ? `. ${q.title}` : ''}${q.kind === 'hw' ? ' · ДЗ' : ''}${q.python ? ' · Python на подтверждении' : ''}`),
        h('span', { class: 'review-meta' }, `${fmtTime(q.time)} · заданий к проверке: ${Array.isArray(q.tasks) ? q.tasks.length : 0}`),
        q.exportedAt ? h('strong', {}, 'Выгружено на проверку · ' + fmtTime(q.exportedAt)) : ''),
      signalChips(q.alerts),
      files.length ? h('div', { class: 'review-files' }, files.map(f => fileRow(ctx, f))) : '',
      q.exportedAt ? restore(q) : '');
  })));
}

// ---------- карточка работы ----------

const taskMax = t => (t && t.points != null && Number(t.points) > 0 ? Number(t.points) : 1);

// Раскрытие запечатанного занятия для проверки работ: ответы в сдачах каноничны, ключи и пояснения приходят с сервера
// (adminLessonReveal). Кэш на сессию админки: занятие → { id: { q?, x } }.
const revealCache = new Map();
async function revealLesson(ctx, disc, n, lesson) {
  if (!lesson || !isSealedLesson(lesson)) return;
  const k = `${disc}/${n}`;
  let tasks = revealCache.get(k);
  if (!tasks) {
    const r = await ctx.call('adminLessonReveal', { code: disc, lesson: n });
    tasks = r && r.tasks && typeof r.tasks === 'object' ? r.tasks : {};
    revealCache.set(k, tasks);
  }
  const idx = taskIndex(lesson);
  Object.keys(tasks).forEach(id => { if (idx[id]) restoreTask(idx[id], { q: tasks[id].q, x: tasks[id].x }); });
}

export async function renderWork(ctx, main) {
  const q = ctx.query;
  const studentId = q.get('student') || '';
  const teamId = q.get('team') || '';
  const disc = q.get('d') || '';
  const n = Number(q.get('n'));
  const wanted = q.get('a') || '';
  const from = q.get('from') === 'review' ? 'review' : 'journal';
  if ((!studentId && !teamId) || !disc || !Number.isInteger(n) || n < 1) {
    main.replaceChildren(emptyBox('Неверная ссылка на работу.'), h('a', { class: 'btn', href: '#/admin/journal' }, '← К журналу'));
    return;
  }
  let sub;
  let lesson = null;
  try {
    const [r, l] = await Promise.all([
      ctx.call('adminSubmission', teamId ? { team: teamId, discipline: disc, lesson: n } : { studentId, discipline: disc, lesson: n, ...(wanted ? { submissionId: wanted } : {}) }),
      loadLesson(disc, n).catch(() => null), // файла занятия может не быть — тогда показываем ответы без формулировок
    ]);
    sub = r;
    lesson = l;
    try { await revealLesson(ctx, disc, n, lesson); } catch (e) { if (e && e.handled) throw e; /* без раскрытия ответы видны, ключей и пояснений нет */ }
  } catch (e) {
    if (!ctx.alive() || (e && e.handled)) return;
    main.replaceChildren(loadError(errText(e), () => ctx.rerender()), h('a', { class: 'btn', href: '#/admin/journal' }, '← К журналу'));
    return;
  }
  if (!ctx.alive()) return;
  const attempts = Array.isArray(sub.attempts) ? sub.attempts : [];
  const st = sub.student || { name: '', group: '' };
  const backHref = from === 'review' ? '#/admin/review' + (q.get('status') === 'exported' ? '?status=exported' : '') : `#${hashQuery('/admin/journal', { group: st.group, d: disc })}`;
  const head = h('div', { class: 'card' },
    h('a', { class: 'back', href: backHref }, from === 'review' ? '← К очереди проверки' : '← К журналу'),
    h('h2', {}, st.name),
    h('p', { class: 'muted' }, `${st.group} · ${discCode(disc)} · ПЗ ${n}${sub.title ? `. ${sub.title}` : (lesson && lesson.title ? `. ${lesson.title}` : '')}`));
  if (!attempts.length) { main.replaceChildren(head, emptyBox('Сдач этого занятия у студента нет.')); return; }

  let cur = attempts.findIndex(a => a.id === wanted);
  if (cur < 0) cur = attempts.length - 1;
  const chips = h('div', { class: 'attempts', role: 'group', 'aria-label': 'Попытки' });
  const summary = h('div', { class: 'card work-summary', 'aria-live': 'polite' });
  const tasksBox = h('div', { class: 'work-tasks' });
  main.replaceChildren(head, chips, summary, tasksBox);

  function draw() {
    const a = attempts[cur];
    const data = a.data || {};
    const answers = data.answers && typeof data.answers === 'object' ? data.answers : {};
    const texts = data.texts && typeof data.texts === 'object' ? data.texts : {};
    const items = Array.isArray(data.items) ? data.items : [];
    const python = data.pythonReview && data.pythonReview.tasks || {};
    // задания того варианта, который сдал студент; у старой сдачи занятия с вариантами варианта нет — определяем по id заданий
    // (у занятия без вариантов вся практика, как раньше)
    const variant = a.variant === 'pc' || a.variant === 'phone' ? a.variant
      : hasVariants(lesson) ? inferVariant(lesson, [...items.map(it => String(it.id)), ...Object.keys(answers)]) : undefined;
    // карточка команды (B8): только задания кейса, сданные командой
    const caseIds = new Set(items.map(it => String(it.id)));
    const tasks = (a.kind === 'hw' ? homeworkTasks(lesson, a.level) : allTasks(lesson, variant)).filter(t => !sub.team || caseIds.has(String(t.id)));
    chips.replaceChildren(...attempts.map((x, i) => h('button', {
      class: `btn small chip${i === cur ? ' primary' : ''}`, type: 'button', 'aria-pressed': String(i === cur),
      onclick: () => { cur = i; draw(); },
    }, `Попытка ${i + 1}`)));
    const itemOf = id => items.find(it => String(it.id) === String(id)) || null;
    const grades = a.grades && typeof a.grades === 'object' ? a.grades : (a.grades = {});

    // без файла занятия показываем задания по данным сдачи
    const list = tasks.length ? tasks : items.map(it => ({ id: String(it.id), type: it.type, points: it.max, _bare: true }));
    Object.keys(python).forEach(id => {
      if (!list.some(t => t.id === id)) list.push({ id, type: 'python', points: python[id].max, _bare: true });
    });
    const isManual = t => { const ty = TASK_TYPES[t.type]; const it = itemOf(t.id); return ty ? !!ty.manual : !!(it && it.manual); };
    const manualList = list.filter(isManual);
    // максимум ручных баллов — из сдачи (как посчитал клиент студента), без него — по заданиям занятия
    const lessonManualMax = round1(manualList.reduce((s, t) => s + taskMax(t), 0));
    const manualMaxTotal = Number(a.manualMax) > 0 ? round1(Number(a.manualMax)) : lessonManualMax;
    const totalLine = h('div', { class: 'work-total' });
    const redrawTotal = () => {
      const got = manualList.filter(t => own(grades, t.id));
      const sum = round1(got.reduce((s, t) => s + Number(grades[t.id].score || 0), 0));
      const pending = manualList.length - got.length;
      totalLine.replaceChildren(
        h('strong', {}, `Итог за работу: ${round1(Number(a.score) + sum)} из ${round1(Number(a.max) + manualMaxTotal)}`),
        ` (авто ${a.score} из ${a.max}${manualList.length ? `, вручную ${sum} из ${manualMaxTotal}` : ''})`,
        pending ? h('div', { class: 'pending-note' }, `⏳ Не оценено вручную: ${pending}`) : '');
    };
    summary.replaceChildren(
      a.exportedAt ? h('strong', {}, 'Выгружено на проверку · ' + fmtTime(a.exportedAt)) : '',
      h('div', {}, `Попытка ${cur + 1} из ${attempts.length} · ${fmtTime(a.time)}${a.durationMin ? ` · ${a.durationMin} мин` : ''}`,
        a.late ? h('span', { class: 'late-badge' }, '⏰ после срока') : '',
        a.debt ? h('span', { class: 'late-badge' }, '🔁 отработка') : '',
        variant ? h('span', { class: 'variant-badge' }, variant === 'pc' ? ' · 💻 ПК-вариант' : ' · 📱 телефон') : ''),
      h('div', {}, `Автобаллы: ${a.score} из ${a.max}`),
      totalLine);
    redrawTotal();
    // сигналы B3: вставки в Python, уходы со страницы, подозрительно быстро (suspicious — по всем сдачам ПЗ, поэтому у последней попытки)
    const sigLines = workSignals(a.signals, cur === attempts.length - 1 && sub.suspicious === true, id => {
      const i = list.findIndex(t => t.id === id);
      return i >= 0 ? `задание ${i + 1}` : id;
    });
    const codes = signalCodes(a.alerts).length ? a.alerts : (cur === attempts.length - 1 ? sub.alerts : null);
    if (signalCodes(codes).length) summary.append(h('div', { class: 'work-signals' }, h('strong', {}, 'Сигналы защиты баллов'), signalChips(codes), h('p', { class: 'hint' }, SIGNALS_HINT)));
    if (sigLines.length) {
      summary.append(h('div', { class: 'work-signals' }, h('strong', {}, 'Сигналы'), h('ul', {}, sigLines.map(x => h('li', {}, x))), h('p', { class: 'hint' }, SIGNALS_NOTE)));
    }

    tasksBox.replaceChildren(...list.map((t, i) => {
      const ty = TASK_TYPES[t.type];
      const it = itemOf(t.id);
      const manual = isManual(t);
      const max = taskMax(t);
      const art = h('article', { class: 'work-task card', 'data-task': t.id });
      const answerBox = h('div', { class: 'work-answer' });
      const py = python[t.id];
      const raw = py ? { code: py.code } : own(answers, t.id) ? answers[t.id] : undefined;
      // файл: у задания file, у задания без файла занятия и у любой пометки сервера «файл не принят»
      const fa = fileAnswer(raw);
      const asFile = !!fa && (t.type === 'file' || !ty || !!t._bare || fa.fileRejected === true);
      if (py) answerBox.append(h('pre', { class: 'work-text' }, py.code || 'Код отсутствует'),
        h('p', { class: 'hint' }, `Python в браузере: ${py.claimed} из ${py.max} б. · ${py.pending ? 'ожидает подтверждения' : 'подтверждено преподавателем'}`));
      else if (raw === null) answerBox.append(h('p', { class: 'muted' }, 'Задание пропущено.'));
      else if (asFile) {
        if (!t._bare && Array.isArray(t.rubric) && t.rubric.length) {
          answerBox.append(h('div', { class: 'rubric' }, h('strong', {}, 'Критерии оценки:'), h('ul', {}, t.rubric.map(r => h('li', {}, String(r))))));
        }
        answerBox.append(fileRow(ctx, fa));
      }
      else if (raw === undefined) {
        if (own(texts, t.id)) answerBox.append(h('pre', { class: 'work-text' }, String(texts[t.id])));
        else answerBox.append(h('p', { class: 'muted' }, 'Ответа нет в данных сдачи.'));
      } else if (ty && !t._bare) {
        try { ty.render(t, answerBox, { answer: raw, locked: true, onChange: () => {} }); } catch (e) {
          console.error(e);
          answerBox.replaceChildren(h('p', { class: 'muted' }, 'Не удалось показать ответ в исходном виде.'),
            own(texts, t.id) ? h('pre', { class: 'work-text' }, String(texts[t.id])) : '');
        }
      } else if (own(texts, t.id)) answerBox.append(h('pre', { class: 'work-text' }, String(texts[t.id])));
      else answerBox.append(h('pre', { class: 'work-text' }, JSON.stringify(raw, null, 1)));

      // текст развёрнутого ответа (для дилеммы — «Выборы… Обоснование…») показываем и под заданием
      if (manual && !asFile && raw !== undefined && raw !== null && ty && !t._bare && own(texts, t.id)) {
        answerBox.append(h('div', { class: 'work-text-label' }, 'Текст ответа:'), h('pre', { class: 'work-text' }, String(texts[t.id])));
      }

      let auto = py ? h('p', { class: 'hint' }, py.pending ? 'Баллы Python ещё не подтверждены' : `Подтверждено: ${py.score} из ${py.max} б.`) : '';
      if (!manual && !py) {
        let s = null;
        let m = null;
        if (it) { s = Number(it.score); m = Number(it.max); } else if (ty && raw !== undefined && raw !== null && !t._bare) { try { const r = ty.check(t, raw); s = r.score; m = r.max; } catch { /* пропускаем */ } }
        auto = s === null ? '' : h('p', { class: `auto-score ${s >= m ? 'right' : s > 0 ? 'partial' : 'wrong'}` }, `Автоматически: ${s} из ${m} б.`);
      }
      art.append(
        h('div', { class: 'work-task-head' }, h('strong', {}, `Задание ${i + 1}`), h('span', { class: 'muted' }, ` · ${TYPE_LABEL[t.type] || t.type}${manual ? ' · ручная проверка' : ''} · ${max} б.`)),
        t.text ? h('div', { class: 'task-text', html: md(t.text) }) : '', // формулировка из файла занятия
        answerBox, auto, py ? pythonGradeForm(t, a, py) : manual ? gradeForm(t, a, max, grades, redrawTotal) : '',
        a.defenses && own(a.defenses, t.id) ? h('p', { class: 'work-defense' }, defenseScoreText(a.defenses[t.id].score), a.defenses[t.id].comment ? ` · ${a.defenses[t.id].comment}` : '') : ''); // B2: оценка защиты
      return art;
    }));
  }

  function pythonGradeForm(t, a, py) {
    const value = h('input', { type: 'text', inputmode: 'decimal', 'aria-label': `Подтверждённые баллы Python, от 0 до ${py.max}`, value: String(py.pending ? py.claimed : py.score) });
    const comment = h('textarea', { rows: 2, maxlength: '500', 'aria-label': 'Комментарий к Python' }, py.comment || '');
    const status = h('p', { class: 'hint', role: 'status' });
    const button = h('button', { type: 'button', class: 'btn primary' }, py.pending ? 'Подтвердить баллы Python' : 'Изменить баллы Python');
    button.onclick = async () => {
      const score = Number(value.value.trim().replace(',', '.'));
      if (!value.value.trim() || !Number.isFinite(score) || score < 0 || score > py.max) { status.textContent = `Баллы — число от 0 до ${py.max}`; return; }
      button.disabled = true;
      try {
        await ctx.call('adminPythonGrade', { submissionId: a.id, taskId: t.id, score, comment: comment.value });
        if (ctx.alive()) ctx.rerender();
      } catch (e) { status.textContent = 'Не удалось сохранить — повторите'; ctx.fail(e, status); }
      finally { button.disabled = false; }
    };
    return h('div', { class: 'grade-form' }, h('label', { class: 'field' }, `Баллы Python (0..${py.max})`, value), comment, status, button);
  }

  function gradeForm(t, a, max, grades, onSaved) {
    const g = own(grades, t.id) ? grades[t.id] : null;
    const score = h('input', { name: `score-${t.id}`, type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': `Баллы, от 0 до ${max}`, value: g ? String(g.score) : '' });
    const comment = h('textarea', { name: `comment-${t.id}`, rows: 3, maxlength: '2000', 'aria-label': 'Комментарий студенту' }, g ? (g.comment || '') : '');
    const msg = h('p', { class: 'hint', role: 'status', 'aria-live': 'polite' }, g ? 'Оценка выставлена' : 'Ещё не оценено');
    const err = h('p', { class: 'error', role: 'alert' });
    const btn = h('button', { class: 'btn primary', type: 'button' }, 'Сохранить');
    btn.addEventListener('click', async () => {
      err.textContent = '';
      const raw = score.value.trim().replace(',', '.');
      const v = raw === '' ? NaN : Number(raw);
      if (!isFinite(v) || v < 0 || v > max) { err.textContent = `Баллы — число от 0 до ${max}`; return; }
      btn.disabled = true;
      msg.textContent = 'Сохраняем…';
      try {
        await ctx.call('adminGrade', { submissionId: a.id, taskId: t.id, score: v, comment: comment.value });
        if (!ctx.alive()) return;
        grades[t.id] = { score: round1(v), comment: comment.value };
        msg.textContent = `✓ Сохранено: ${round1(v)} из ${max}`;
        onSaved();
      } catch (e) { msg.textContent = own(grades, t.id) ? 'Оценка выставлена' : 'Ещё не оценено'; ctx.fail(e, err); } finally { btn.disabled = false; }
    });
    return h('div', { class: 'grade-form' },
      h('label', { class: 'field' }, h('span', {}, `Баллы (0..${max})`), score),
      h('label', { class: 'field' }, h('span', {}, 'Комментарий'), comment),
      err, msg, btn);
  }

  draw();
}
