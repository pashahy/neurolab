import { h, celebrate } from '../util/dom.js';
import { pyEditor } from '../tasks/python-ui.js';
import { runPython } from '../tasks/python-runner.js';
import { games, compileGame, patterns, gems } from '../games/rules.js';
import { actions, advance, keyFor, start, status } from '../games/round.js';
import { drawScene } from '../games/art.js';

const key = game => 'games:v1:' + game.id;
const page = game => '#/games/' + game.id;
const pad = n => String(n).padStart(2, '0');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const canvas = () => h('canvas', { width: 320, height: 140, class: 'arc-art', 'aria-hidden': 'true' });
const button = (text, onclick, style = 'small') => h('button', { type: 'button', class: 'btn ' + style, onclick }, text);

function gallery(app) {
  const done = game => !!app.store.getDraft(key(game))?.won;
  const count = games.filter(done).length;
  const cards = games.map((game, i) => {
    const cover = canvas();
    const scene = start(game.id);
    if (game.id === 'jump') scene.distance = 6;
    if (game.id === 'gems') scene.lit = 1;
    if (game.id === 'duel') scene.mine = (scene.enemy + 1) % 3;
    drawScene(cover, game.id, scene);
    return h('a', { class: 'card arc-tile', href: page(game) },
      cover,
      h('div', { class: 'arc-copy' },
        h('div', { class: 'arc-meta' }, h('span', {}, pad(i + 1) + ' / ' + game.topic),
          done(game) ? h('strong', { class: 'arc-done' }, '✓ Пройдено') : h('span', {}, game.time + ' мин')),
        h('h2', {}, game.title), h('p', {}, game.pitch),
        h('span', { class: 'arc-link' }, done(game) ? 'Сыграть снова →' : app.store.getDraft(key(game)) ? 'Продолжить →' : 'Открыть игру →')));
  });
  return h('div', { class: 'arc' },
    h('a', { class: 'back', href: '#/' }, '← Главная'),
    h('div', { class: 'arc-header' },
      h('h1', { class: 'display' }, 'Игры на ', h('span', { class: 'grad-text' }, 'Python')),
      h('div', { class: 'arc-total' }, 'Пройдено ' + count + ' из 5')),
    h('p', { class: 'arc-intro' }, count === games.length ? 'Все пять игр пройдены! Попробуй решить любую задачу другим способом.'
      : 'Выбирай любую игру. Запусти заготовку, исправь одно правило и сыграй на своём коде. Начать проще всего с зайца.'),
    h('nav', { class: 'arc-grid', 'aria-label': 'Игры на Python' }, cards),
    h('p', { class: 'hint' }, 'Без оценок и сроков. Код и победы сохраняются в этом браузере для твоего профиля.'));
}

function animate(canvas, id, from, to, valid) {
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0
    : id === 'jump' ? 510 : id === 'duel' ? 320 : 140;
  const begun = performance.now();
  return new Promise(resolve => {
    function frame(now) {
      if (!valid()) { resolve(); return; }
      const t = duration ? Math.min(1, (now - begun) / duration) : 1;
      drawScene(canvas, id, to, from, t);
      if (t < 1) requestAnimationFrame(frame);
      else resolve();
    }
    requestAnimationFrame(frame);
  });
}

function studio(app, game, i) {
  const { id } = game;
  const routeId = app.routeId;
  const sid = app.store.studentId();
  const prior = app.store.getDraft(key(game));
  const field = canvas();
  const active = () => app.routeId === routeId && app.store.studentId() === sid && field.isConnected;
  let won = !!prior?.won;
  let state = start(id);
  let generation = 0, rule = null, waiting = false, moving = false, finished = false;
  const display = h('div', { class: 'arc-score' });
  const note = h('p', { class: 'arc-note', role: 'status' });
  const feedback = h('div', { class: 'arc-feedback', role: 'status' });
  const after = h('div', { class: 'arc-after' });
  const winLabel = h('span', { class: 'arc-done' }, won ? '✓ Пройдено' : '');
  const run = button('▶ Запустить игру', launch, 'primary');
  const again = button('Сначала', resetPlay);
  const repeat = id === 'gems' ? button('Повторить серию', () => {
    if (rule && !moving && !finished) flash(generation);
  }) : null;
  const controls = actions[id].map(([value, name], j) => {
    const keyHint = ['duel', 'gems'].includes(id) ? value + ' · ' : '';
    const btn = button(keyHint + name, () => step(value), 'arc-key');
    if (id === 'bot') btn.setAttribute('aria-label', ['Влево', 'Вверх', 'Вниз', 'Вправо'][j]);
    return btn;
  });
  const panel = h('section', { class: 'card arc-play', tabindex: '-1', 'aria-label': 'Игровое поле' },
    h('div', { class: 'arc-bar' }, h('h2', {}, 'Твоя игра'), again),
    field, display, h('p', { class: 'arc-instructions' }, game.controls),
    h('div', { class: 'arc-buttons arc-' + id }, controls),
    repeat, note, after);

  function save() {
    if (active()) app.store.setDraft(key(game), { code: editor.get(), won });
  }

  function paint() {
    drawScene(field, id, state);
    display.textContent = status(id, state);
    for (const b of controls) {
      b.disabled = !rule || finished;
      b.setAttribute('aria-disabled', String(b.disabled || moving));
    }
    if (repeat) repeat.disabled = !rule || moving || finished;
    again.disabled = !rule;
  }

  function clearPlay() {
    generation++;
    rule = null;
    moving = finished = false;
    state = start(id);
    after.replaceChildren();
    note.textContent = 'Нажми «Запустить игру», чтобы включить управление.';
    paint();
  }

  const editor = pyEditor({
    value: typeof prior?.code === 'string' ? prior.code : game.starter,
    onInput: () => {
      if (rule || waiting) clearPlay();
      save();
      feedback.textContent = '';
      feedback.className = 'arc-feedback';
    },
  });
  const undo = button('Вернуть заготовку', () => {
    if (waiting || editor.get() === game.starter) return;
    if (!confirm('Заменить твой код исходной заготовкой?')) return;
    editor.set(game.starter);
    editor.ta.dispatchEvent(new Event('input'));
    editor.ta.focus();
  }, 'ghost small');
  const help = h('details', { class: 'arc-tip' }, h('summary', {}, 'Нужна подсказка?'), h('p', {}, game.hint));
  const workbench = h('section', { class: 'card arc-code' },
    h('h2', {}, 'Твоя задача'), h('p', {}, game.task), h('p', { class: 'arc-example' }, game.example),
    help, editor.el,
    h('div', { class: 'arc-run' }, run, undo), feedback);

  async function launch() {
    if (waiting) return;
    clearPlay();
    const turn = generation;
    const code = editor.get();
    waiting = true;
    run.disabled = undo.disabled = true;
    run.textContent = 'Запускаю…';
    feedback.className = 'arc-feedback';
    feedback.textContent = 'Загружаю Python. Первый запуск может занять несколько секунд.';
    try {
      const result = await compileGame(game, code, runPython);
      if (!active() || generation !== turn) return;
      feedback.textContent = result.feedback;
      feedback.className += result.passed ? ' is-good' : ' is-try';
      if (!result.play) {
        note.textContent = 'Исправь код и запусти игру ещё раз.';
        return;
      }
      rule = result;
      save();
      resetPlay();
      panel.focus({ preventScroll: true });
      if (panel.getBoundingClientRect().top > innerHeight * 0.6) panel.scrollIntoView({ block: 'start' });
    } catch {
      if (active() && generation === turn) feedback.textContent = 'Python не запустился. Проверь соединение и попробуй снова.';
    } finally {
      waiting = false;
      run.disabled = undo.disabled = false;
      run.textContent = '▶ Запустить игру';
    }
  }

  function resetPlay() {
    if (!rule) return;
    generation++;
    moving = finished = false;
    state = start(id);
    after.replaceChildren();
    note.textContent = rule.passed ? 'Твой ход!' : 'Проверь, как работает твой код. Подсказка есть под редактором.';
    paint();
    if (id === 'gems') flash(generation);
  }

  const current = turn => active() && turn === generation;
  async function flash(turn) {
    moving = true;
    state = { ...state, index: 0, lit: null };
    paint();
    note.textContent = 'Запомни кристаллы…';
    await pause(750);
    if (!current(turn)) return;
    const sequence = patterns[state.pattern];
    for (const [j, value] of sequence.entries()) {
      if (!current(turn)) return;
      drawScene(field, id, { ...state, lit: value });
      note.textContent = 'Шаг ' + (j + 1) + ' из ' + sequence.length + ' · ' + gems[value];
      await pause(780);
      if (!current(turn)) return;
      drawScene(field, id, state);
      note.textContent = '…';
      await pause(220);
    }
    if (!current(turn)) return;
    moving = false;
    note.textContent = 'Твой ход! Повтори серию.';
    paint();
  }

  async function step(action) {
    if (!rule || moving || finished || !active()) return;
    moving = true;
    const turn = generation;
    const result = advance(id, state, action, rule.play);
    paint();
    await animate(field, id, state, result.state, () => current(turn));
    if (!current(turn)) return;
    state = result.state;
    note.textContent = result.note || '';
    paint();
    if (result.win) {
      finished = true;
      if (rule.passed) {
        won = true;
        save();
        winLabel.textContent = '✓ Пройдено';
        celebrate(panel);
        note.textContent = 'Победа! Твой код работает, игра пройдена.';
        const next = games.find((g, j) => j > i && !app.store.getDraft(key(g))?.won)
          || games.find(g => !app.store.getDraft(key(g))?.won);
        after.append(h('a', { class: 'btn primary big', href: next ? page(next) : '#/games' },
          next ? 'Дальше · ' + next.title + ' →' : 'Все игры пройдены →'));
      } else {
        note.textContent = 'Партию ты выиграл! Чтобы пройти задание, исправь оставшийся случай под редактором и сыграй ещё раз.';
      }
    } else if (result.next) {
      await pause(id === 'gems' && !result.flash ? 110 : id === 'orbit' ? 250 : 680);
      if (!current(turn)) return;
      state = result.next;
      if (result.flash) { flash(turn); return; }
    }
    moving = false;
    paint();
  }

  clearPlay();
  const view = h('div', { class: 'arc' },
    h('a', { class: 'back', href: '#/games' }, '← Все игры'),
    h('div', { class: 'arc-meta' }, h('span', {}, 'Игра ' + pad(i + 1) + ' / 05 · ' + game.topic), winLabel),
    h('h1', { class: 'arc-title' }, game.title),
    h('div', { class: 'arc-columns' }, workbench, panel),
    h('p', { class: 'hint' }, 'Чтобы пройти задание, проверь код и выиграй партию. Менять код и играть можно сколько угодно.'));
  view.addEventListener('keydown', e => {
    if (!rule || e.target === editor.ta || e.ctrlKey || e.metaKey || e.altKey) return;
    const action = keyFor(id, e.key);
    if (action !== null) {
      e.preventDefault();
      if (!e.repeat) step(action);
    }
  });
  return view;
}

export function renderGames(app, id) {
  const i = games.findIndex(game => game.id === id);
  app.root.append(i < 0 ? gallery(app) : studio(app, games[i], i));
}
