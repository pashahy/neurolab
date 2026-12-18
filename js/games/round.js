import { directions, elements, gems, patterns } from './rules.js';

export const actions = {
  jump: [[1, 'Сила 1'], [2, 'Сила 2'], [3, 'Сила 3']],
  orbit: [[-1, '← Влево'], [1, 'Вправо →']],
  duel: [[0, 'Огонь'], [1, 'Вода'], [2, 'Лист']],
  gems: gems.map((name, i) => [i, name]),
  bot: [['left', '←'], ['up', '↑'], ['down', '↓'], ['right', '→']],
};

export const pick = n => Math.floor(Math.random() * n);
const otherLane = x => (x + 1 + pick(4)) % 5;

export function start(id) {
  switch (id) {
    case 'jump': return { distance: 2, jump: null, score: 0 };
    case 'orbit': return { x: 2, target: otherLane(2), score: 0 };
    case 'duel': return { enemy: pick(3), mine: null, score: 0 };
    case 'gems': return { pattern: pick(3) * 3, lit: null, index: 0, score: 0 };
    case 'bot': return { x: 0, y: 3, walls: [[1, 3], [1, 2], [1, 1], [3, 0], [3, 1], [3, 2], [5, 1]], goal: [5, 0], score: 0 };
  }
}

export function status(id, s) {
  switch (id) {
    case 'jump': return 'До ягоды ' + s.distance + ' кл. · Собрано ' + s.score + ' из 3';
    case 'orbit': return 'Корабль на ' + s.x + ' · Звезда на ' + s.target + ' · Поймано ' + s.score + ' из 5';
    case 'duel': return 'Соперник выбирает «' + elements[s.enemy] + '» · Побед ' + s.score + ' из 3';
    case 'gems': return 'Серия ' + Math.min(s.score + 1, 3) + ' из 3 · Повторено ' + s.index + ' из ' + patterns[s.pattern].length;
    case 'bot': return 'Робот (' + s.x + ', ' + s.y + ') · Цель (5, 0) · Ходов ' + s.score;
  }
}

// state — кадр после нажатия. next — состояние после короткого показа результата.
export function advance(id, s, action, play) {
  const score = s.score + 1;
  switch (id) {
    case 'jump': {
      const jump = play(action);
      if (jump < 0 || jump > 6) return { state: s, note: 'Прыжок за пределы поля. Проверь дальность в коде.' };
      const hit = jump === s.distance;
      const frame = { ...s, jump, score: hit ? score : s.score };
      if (hit && score === 3) return { state: frame, win: true };
      const note = hit ? 'Ягода твоя!' : 'Прыжок на ' + jump + ' кл. Нужно ' + s.distance + '. Попробуй ещё раз.';
      return { state: frame, note, next: hit ? { distance: score === 1 ? 6 : 4, jump: null, score } : s };
    }
    case 'orbit': {
      const x = play(s.x, action);
      if (x < 0 || x > 4) return { state: s, note: 'Корабль вышел за край. Ограничь номер дорожки от 0 до 4.' };
      if (x !== s.target) return { state: { ...s, x }, note: x === s.x ? 'Корабль остался на месте.' : '' };
      const frame = { ...s, x, score };
      if (score === 5) return { state: frame, win: true };
      return { state: frame, note: 'Звезда на борту!', next: { ...frame, target: otherLane(x) } };
    }
    case 'duel': {
      const result = play(action, s.enemy);
      if (![-1, 0, 1].includes(result)) return { state: s, note: 'Судья должен вернуть −1, 0 или 1.' };
      const frame = { ...s, mine: action, score: result === 1 ? score : s.score };
      if (frame.score === 3) return { state: frame, win: true };
      return { state: frame, note: ['Победа соперника. Ещё раунд!', 'Ничья!', 'Твоя победа!'][result + 1],
        next: { ...frame, mine: null, enemy: (s.enemy + 1 + pick(2)) % 3 } };
    }
    case 'gems': {
      const pattern = patterns[s.pattern];
      const hit = play(pattern, s.index, action);
      const index = hit ? s.index + 1 : 0;
      const frame = { ...s, lit: action, index };
      if (!hit) return { state: frame, next: { ...s, index }, note: 'Попробуй с начала серии.', flash: true };
      if (index < pattern.length) return { state: frame, next: { ...frame, lit: null }, note: 'Верно! Продолжай.' };
      if (score === 3) return { state: { ...frame, score }, win: true };
      return { state: frame, note: 'Серия собрана!', next: { ...s, index: 0, pattern: s.pattern + 1, score }, flash: true };
    }
    case 'bot': {
      const [x, y] = play(s.x, s.y, action);
      if (x < 0 || y < 0 || x >= 6 || y >= 4 || s.walls.some(([a, b]) => a === x && b === y)) {
        return { state: s, note: 'Здесь стена. Выбери другое направление.' };
      }
      if (x === s.x && y === s.y) return { state: s, note: 'Координаты не изменились. Проверь ветку ' + action + '.' };
      return { state: { ...s, x, y, score }, win: x === s.goal[0] && y === s.goal[1] };
    }
  }
}

export function keyFor(id, key) {
  const dir = key.replace('Arrow', '').toLowerCase();
  if (key.startsWith('Arrow') && directions[dir]) {
    if (id === 'bot') return dir;
    if (id === 'orbit' && directions[dir][0]) return directions[dir][0];
  }
  if (/^[0-3]$/.test(key) && id !== 'bot' && id !== 'orbit') {
    return actions[id].find(([value]) => value === Number(key))?.[0] ?? null;
  }
  return null;
}
