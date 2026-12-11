import { h } from '../util/dom.js';
import { md } from '../util/text.js';
import { boardLessonPlan } from './board-lesson-plan.js';

export function lessonShow(button, load, alive) {
  const close = h('button', { type: 'button', class: 'defense-btn' }, 'К доске');
  const stage = h('strong');
  const body = h('section', { class: 'lesson-show-body', 'aria-live': 'polite' });
  const back = h('button', { type: 'button', class: 'defense-btn' }, '← Назад');
  const next = h('button', { type: 'button', class: 'defense-btn primary' }, 'Дальше →');
  const count = h('span');
  const dialog = h('dialog', { class: 'lesson-show', 'aria-label': 'Открытое занятие' },
    h('header', {}, stage, close), body, h('footer', {}, count, h('div', {}, back, next)));
  let slides, index = 0;
  const votes = new Map();
  const rich = text => h('div', { html: md(text) });
  const list = items => h('ol', {}, items.map(text => h('li', {}, rich(text))));
  function paint() {
    const s = slides[index];
    stage.textContent = s.stage;
    body.replaceChildren(h('h2', {}, s.title));
    if (s.body) body.append(rich(s.body));
    if (s.caseText) body.append(h('details', {}, h('summary', {}, 'Условия кейса'), rich(s.caseText)));
    if (s.items) body.append(list(s.items));
    if (s.options) {
      const selected = votes.get(index) || new Set();
      const choices = h('div', { class: 'lesson-show-options' });
      s.options.forEach((text, i) => {
        const choice = h('button', { type: 'button', 'aria-pressed': String(selected.has(i)) }, (i + 1) + '. ', rich(text));
        choice.onclick = () => {
          if (selected.has(i)) selected.delete(i);
          else {
            if (!s.multi) selected.clear();
            selected.add(i);
          }
          votes.set(index, selected);
          Array.from(choices.children).forEach((el, j) => el.setAttribute('aria-pressed', String(selected.has(j))));
        };
        choices.append(choice);
      });
      body.append(choices);
    }
    if (s.result) body.append(h('h3', {}, 'Ожидаемый результат'), rich(s.result));
    if (s.example) body.append(h('details', {}, h('summary', {}, 'Разобранный пример'), rich(s.example)));
    if (s.products?.length) body.append(h('details', { open: true }, h('summary', {}, 'Что подготовить'), list(s.products)));
    if (s.criteria?.length) body.append(h('details', {}, h('summary', {}, 'Критерии проверки'),
      s.criteria.map(c => h('section', {}, rich(c.title), list(c.items)))));
    if (s.cue) body.append(h('p', { class: 'lesson-show-cue' }, s.cue));
    body.scrollTop = 0;
    count.textContent = (index + 1) + ' / ' + slides.length;
    back.disabled = index === 0;
    next.textContent = index === slides.length - 1 ? 'Завершить показ' : 'Дальше →';
    if (dialog.open && !dialog.contains(document.activeElement)) next.focus();
  }
  close.onclick = () => dialog.close();
  back.onclick = () => { if (index > 0) { index--; paint(); } };
  next.onclick = () => {
    if (index < slides.length - 1) { index++; paint(); }
    else { index = 0; votes.clear(); dialog.close(); }
  };
  dialog.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      (e.key === 'ArrowLeft' ? back : next).click();
    }
  });
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      if (!slides) slides = boardLessonPlan(await load());
      if (!alive()) return;
      back.hidden = next.hidden = false;
      paint();
    } catch {
      if (!alive()) return;
      stage.textContent = 'Открытое занятие';
      body.textContent = 'Не удалось загрузить материалы ПЗ. Вернитесь к доске и повторите открытие.';
      back.hidden = next.hidden = true;
    } finally { button.disabled = false; }
    dialog.showModal();
  });
  return dialog;
}
