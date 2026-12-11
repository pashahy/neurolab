import { additionalQuestions } from './board-review-questions.js';
import { earlyLessonTasks, earlyOutcome } from './board-early-outcomes.js';

// Only student-visible prompts are used, including on a sealed site.
function taskQuestions(task) {
  const { text, options, type } = task;
  if (type === 'single' || type === 'multi') return [{ text, options, multi: type === 'multi' }];
  if (type === 'swipe') return task.cards.map(c => ({ text: c.text, options: [task.labels?.true || 'Верно', task.labels?.false || 'Неверно'] }));
  if (type === 'categorize') return task.items.map(i => ({ text: text + '\n\n' + i.text, options: task.categories }));
  if (type === 'match') return task.pairs.map(([left]) => ({ text: text + '\n\n' + left, options: task.pairs.map(p => p[1]).sort() }));
  return [];
}

export function boardQuestions(lesson) {
  const review = [...(lesson.warmup || []), ...(lesson.lecture || []).flatMap(s => s.check || [])];
  const glossary = lesson.glossary || [];
  const definitions = glossary.map(({ term, def }, i) => ({
    text: 'Какой термин подходит под определение?\n\n' + def,
    options: [term, ...glossary.filter(g => g.term !== term).slice(i % 2, i % 2 + 3).map(g => g.term)].sort(),
  }));
  const pools = (lesson.tasks || []).filter(t => !t.case && t.level !== 'adv').map(taskQuestions);
  // Alternate task formats when an older lesson has no dedicated warm-up.
  const mixed = [];
  for (let i = 0; pools.some(pool => pool.length > i); i++) {
    for (const pool of pools) if (pool[i]) mixed.push(pool[i]);
  }
  const questions = [...review.flatMap(taskQuestions), ...definitions, ...additionalQuestions(lesson), ...mixed];
  return [...new Map(questions.map(q => [q.text, q])).values()].slice(0, 10);
}

const firstParagraph = text => text.split(/\n\s*\n/)[0];

// Короткие формулировки для проектора. Полные требования берутся из выбранного ПЗ.
const previews = {
  78: ['Как сравнить минуты ремонта и стоимость деталей, если они измеряются в разных единицах?',
    'Приведём числа к одной шкале, сохраним её границы и проверим, как она работает на новой заявке.',
    'Таблица scaled.csv с тремя преобразованными признаками, скрипт расчёта и report.txt с ручной проверкой.'],
  79: ['Завтра появится новый канал обращений. Как записать его числом и сохранить смысл старых кодов?',
    'Заменим названия каналов числами и проверим, как отличить новый канал от пустого поля.',
    'Скрипт encoder.py, таблица encoded.csv с кодами и индикаторами и audit.txt с проверкой новых и пропущенных меток.'],
  80: ['Два события записаны в разных часовых поясах. Как узнать, какое произошло раньше?',
    'Переведём время в общую зону, восстановим порядок событий и отдельно отметим ошибки в журнале.',
    'Скрипт timeline.py, журнал timeline.csv с временем в UTC и статусами, а также audit.txt со сверкой по дням.'],
  81: ['Как исправить опечатки в сообщениях мастерской и сохранить номера устройств?',
    'Очистим описания и сравним каждую исправленную строку с исходной.',
    'Скрипт cleaner.py, таблица cleaned.csv с исходным текстом, очищенным текстом и статусом, а также audit.txt с ручной сверкой.'],
  82: ['Задержку нужно предсказать в момент регистрации. Какие сведения уже можно использовать?',
    'Рассчитаем стоимость и признак ночной заявки, затем проверим их на границах суток и при нулевом количестве.',
    'Скрипт features.py, таблица features.csv с признаками и файл passport.txt с формулами, единицами и временем доступности каждого входа.'],
};

export function boardLessonPlan(lesson) {
  const preview = lesson.discipline === 'dup03' && previews[lesson.number];
  const base = lesson.tasks.filter(t => t.level !== 'adv');
  const manual = base.filter(t => ['text', 'file'].includes(t.type));
  const result = manual.find(t => !t.case && !t.variant) || manual.find(t => t.case) || manual[0];
  const goal = lesson.goal?.goal || earlyOutcome(lesson) || firstParagraph(result?.text || lesson.story.text);
  const tasks = lesson.goal?.tasks || earlyLessonTasks(lesson) || (lesson.lecture?.length
    ? lesson.lecture.slice(0, 3).map(s => 'Разобрать: ' + s.title)
    : (result?.rubric || base.slice(0, 3).map(t => firstParagraph(t.text))));
  const criteria = manual.filter(t => t.rubric?.length).map(t => ({
    title: [t.variant === 'pc' ? 'На ПК' : t.variant === 'phone' ? 'На телефоне' : '', firstParagraph(t.text)].filter(Boolean).join(' · '),
    items: t.rubric,
  }));
  const slides = [
    { stage: 'Мотивация · проблемный кейс', title: preview?.[0] || lesson.cases?.[0]?.title || 'Как бы вы поступили?', body: lesson.story.text, caseText: lesson.cases?.[0]?.text, cue: 'Обсудите в паре: в чём проблема и кому понадобится ваше решение? Предложите первый шаг.' },
    { stage: 'Тема занятия', title: lesson.title, body: preview?.[1] || earlyOutcome(lesson) || lesson.goal?.tasks?.slice(0, 2).join('. ') || goal },
    { stage: 'Целеполагание', title: 'Что мы должны уметь к концу работы?', cue: 'Предложите цель и назовите действия, которые приведут к результату.' },
    ...tasks.map((_, i) => ({ stage: 'Целеполагание', title: 'Наши задачи', body: goal, items: tasks.slice(0, i + 1) })),
    { stage: 'Фиксируем тему', title: lesson.title, body: goal, items: tasks },
    ...boardQuestions(lesson).map((q, i) => ({ stage: 'Актуализация · вопрос ' + (i + 1) + ' из 10', title: q.multi ? 'Выберите все подходящие ответы' : 'Выберите ответ', body: q.text, multi: q.multi, options: q.options, cue: 'Обсудите ответ. Отметьте выбор группы на доске и объясните его.' })),
  ];
  const files = manual.filter(t => t.type === 'file');
  const products = files.length ? files : [result].filter(Boolean);
  slides.push({
    stage: 'Самостоятельная работа · 70 минут', title: 'Порядок работы',
    body: 'Откройте ПЗ №' + lesson.number + '. ' + (lesson.safety ? 'Пройдите инструктаж. ' : '') +
      (lesson.cases?.length ? 'Разберите кейс «' + lesson.cases[0].title + '». ' : '') +
      'Выполните задания своего варианта. Перед сдачей сверьте работу с критериями.',
    result: preview?.[2] || goal,
    example: lesson.briefing?.presentation?.[1]?.body,
    products: products.map(t => (t.variant === 'pc' ? 'На ПК: ' : '') + t.text),
    criteria,
  }, { stage: 'Подведение итогов', title: 'Как ваша работа решает исходную проблему?', body: goal,
    cue: 'Покажите результат, назовите одну выполненную задачу и объясните, как вы проверили её выполнение.' });
  return slides;
}
