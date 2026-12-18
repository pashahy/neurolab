// Небольшие открытые упражнения без оценок. Все входы для одной партии
// считаем одним запуском Python в штатном Worker, чтобы ходы не ждали сеть.
const range = n => Array.from({ length: n }, (_, i) => i);
export const elements = ['Огонь', 'Вода', 'Лист'];
export const gems = ['Сердце', 'Ромб', 'Солнце'];
export const patterns = [
  [0, 1, 2], [1, 2, 1, 0], [2, 0, 2, 1, 1],
  [2, 1, 0], [0, 0, 2, 1], [1, 0, 1, 2, 0],
  [1, 0, 2], [2, 0, 1, 2], [0, 2, 2, 1, 0],
];
export const directions = { up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0] };

export const games = [
  {
    id: 'jump', title: 'Прыжок за ягодой', topic: 'Арифметика', time: 5, fn: 'jump',
    pitch: 'Помоги зайцу перепрыгнуть лаву и собрать три ягоды.',
    task: 'Заяц прыгает слишком близко. Измени функцию так, чтобы дальность прыжка была вдвое больше силы power.',
    example: 'При силе 2 заяц должен пролететь 4 клетки.',
    hint: 'Умножение в Python записывают звёздочкой. Например, n * 3 утроит число. Тебе нужно удвоить силу.',
    controls: 'Выбирай силу прыжка. Приземлись точно на островок с ягодой.',
    starter: 'def jump(power):\n    # Сколько клеток пролетит заяц?\n    return power\n',
    cases: [1, 2, 3].map(p => [[p], 2 * p]),
    type: 'целое число клеток',
  },
  {
    id: 'orbit', title: 'Звёздный курьер', topic: 'Границы и условия', time: 7, fn: 'steer',
    pitch: 'Почини управление кораблём и поймай пять звёзд.',
    task: 'Корабль летит только вправо. Верни номер новой дорожки. К текущей позиции x прибавь step (−1 влево, 1 вправо). За крайние дорожки 0 и 4 вылетать нельзя.',
    example: 'Из 2 влево попадаем на 1. Из 0 влево остаёмся на 0.',
    hint: 'Сначала вычисли next_x = x + step. Если next_x < 0, верни 0. Продумай правый край и обычный ход внутри поля.',
    controls: 'Двигай корабль влево и вправо. Звезда твоя, когда корабль окажется под ней.',
    starter: 'def steer(x, step):\n    # Сейчас оба двигателя тянут вправо\n    return x + 1\n',
    cases: [2, 0, 4, 1, 3].flatMap(x => [-1, 1].map(s => [[x, s], Math.max(0, Math.min(4, x + s))])),
    type: 'целый номер дорожки',
  },
  {
    id: 'duel', title: 'Дуэль стихий', topic: 'Условия и логика', time: 8, fn: 'duel',
    pitch: 'Придумай судью для поединка двух магов. Выиграй три раунда.',
    task: 'Судья всем даёт ничью. Напиши правила для своей стихии mine и стихии соперника enemy. Огонь (0) побеждает лист (2), лист побеждает воду (1), вода побеждает огонь. Верни 1 за победу, 0 за ничью и −1 за поражение.',
    example: 'duel(1, 0) даёт 1, потому что вода тушит огонь.',
    hint: 'Если mine == enemy, это ничья. Перечисли три победные пары через if, например mine == 1 and enemy == 0. В остальных случаях побеждает соперник.',
    controls: 'Ты слева. Выбирай стихию, которая сильнее стихии соперника справа.',
    starter: 'def duel(mine, enemy):\n    if mine == enemy:\n        return 0\n    # Как узнать, кто победил?\n    return 0\n',
    cases: [1, 0, 2].flatMap(a => range(3).map(b => [[a, b], a === b ? 0 : (a + 2) % 3 === b ? 1 : -1])),
    type: 'целое число −1, 0 или 1',
  },
  {
    id: 'gems', title: 'Эхо кристаллов', topic: 'Списки и индексы', time: 7, fn: 'match_gem',
    pitch: 'Зажги кристаллы по памяти. Каждую серию можно повторить.',
    task: 'Кристаллы слушают только первую ноту. Функция получает список pattern, номер шага index и выбранный кристалл gem. Верни True, если кристалл на этом шаге совпадает с выбранным, иначе False.',
    example: 'Для списка [0, 2, 1] на шаге с индексом 1 нужен кристалл 2.',
    hint: 'Нумерация начинается с нуля. Вместо постоянного номера в квадратные скобки можно подставить переменную. Сравнение через == уже даёт True или False.',
    controls: 'Запомни вспышки и повтори их по порядку. Сердце — 0, ромб — 1, солнце — 2.',
    starter: 'def match_gem(pattern, index, gem):\n    # Нужно проверить текущий шаг\n    return pattern[0] == gem\n',
    cases: patterns.flatMap(p => p.flatMap((v, i) => range(3).map(g => [[p, i, g], v === g]))),
    type: 'True или False', boolean: true,
  },
  {
    id: 'bot', title: 'Робот в лабиринте', topic: 'Координаты', time: 10, fn: 'move',
    pitch: 'Научи робота ходить в четырёх направлениях и доведи его до флажка.',
    task: 'Дополни функцию движения. Верни пару координат после одного шага. Вправо (right) увеличивает x, влево (left) уменьшает x. Вниз (down) увеличивает y, вверх (up) уменьшает y. Стены и границы проверит сама игра.',
    example: 'move(2, 1, "down") должно вернуть (2, 2).',
    hint: 'Скопируй ветку для right ещё три раза. Поменяй направление и нужную координату. Например, чтобы шагнуть вверх, вычти 1 из y и сохрани x.',
    controls: 'Веди робота к зелёному флажку. Попробуй найти самый короткий путь.',
    starter: 'def move(x, y, direction):\n    if direction == "right":\n        return x + 1, y\n    # Добавь left, up и down\n    return x, y\n',
    cases: range(6).flatMap(x => range(4).flatMap(y => Object.entries(directions)
      .map(([d, [dx, dy]]) => [[x, y, d], [x + dx, y + dy]]))),
    type: 'пару целых чисел (x, y)', pair: true,
  },
];

const marker = '__game_moves__';
const valueText = x => typeof x === 'boolean' ? (x ? 'True' : 'False') : JSON.stringify(x);
const callText = (game, args) => game.fn + '(' + args.map(valueText).join(', ') + ')';
const fail = feedback => ({ passed: false, play: null, feedback });

export async function compileGame(game, code, runPython) {
  // Параметры взяты только из локальных правил. Ученический код компилируется
  // отдельно от проверки, его ошибки относятся к строкам в редакторе.
  const inputs = game.cases.map(([args]) => args);
  const check = game.pair ? 'type(v) in (tuple, list) and len(v) == 2 and all(type(n) is int for n in v)'
    : game.boolean ? 'type(v) is bool' : 'type(v) is int';
  const test = [
    'import json as _json',
    '_moves = []',
    'for _args in ' + JSON.stringify(inputs) + ':',
    '    v = ' + game.fn + '(*_args)',
    '    if not (' + check + '):',
    '        _moves.append(None)',
    '        break',
    '    _moves.append(v)',
    'print("\\n' + marker + '" + _json.dumps(_moves))',
  ].join('\n');
  const { results } = await runPython(code, [{ test }]);
  const result = results[0];
  if (!result || !result.ok) return fail(result && result.error || 'Не удалось запустить Python. Попробуй ещё раз.');
  const pos = result.output.lastIndexOf(marker);
  if (pos < 0) return fail('Слишком много вывода. Убери лишние print и верни результат через return.');
  let moves;
  try { moves = JSON.parse(result.output.slice(pos + marker.length)); }
  catch { return fail('Не удалось прочитать ходы. Проверь return и убери лишние print.'); }
  const lookup = new Map();
  let feedback = '';
  for (const [i, [args, expected]] of game.cases.entries()) {
    const value = moves[i];
    if (value == null) return fail(callText(game, args) + ' должна вернуть ' + game.type + '. Проверь return во всех ветках.');
    if (!feedback && valueText(value) !== valueText(expected)) {
      feedback = callText(game, args) + ' → ' + valueText(value) + '. Ожидалось ' + valueText(expected) + '.';
    }
    lookup.set(JSON.stringify(args), value);
  }
  return { passed: !feedback, feedback: feedback || 'Все ходы проверены. Теперь пройди игру!',
    play: (...args) => lookup.get(JSON.stringify(args)) };
}
