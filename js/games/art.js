// Все координаты в пикселях сцены 320 × 140. У превью и игры один рендерер.
const ink = '#151433', white = '#fffceb', gold = '#ffcb45';
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);

function brush(ctx) {
  function box(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function sky(colors) {
    const h = Math.ceil(140 / colors.length);
    colors.forEach((c, i) => box(0, i * h, 320, h, c));
  }
  function oval(x, y, rx, ry, c) {
    for (let i = -ry + 1; i < ry; i += 2) {
      const r = Math.round(rx * Math.sqrt(1 - (i / ry) ** 2));
      box(x - r, y + i - 1, r * 2, 2, c);
    }
  }
  function spark(x, y, c, r = 3) {
    box(x - 1, y - r, 2, r * 2, c);
    box(x - r, y - 1, r * 2, 2, c);
  }
  function dust(yMax, c) {
    // Узор фиксирован, чтобы фон не мерцал во время движения.
    for (let i = 0; i < 53; i++) {
      const x = (113 * i + 17) % 320, y = (17 * i * i + 7 * i + 11) % yMax;
      if (i % 7 === 0) spark(x, y, c);
      else box(x, y, i % 2 + 1, i % 2 + 1, c);
    }
  }
  function sprite(x, y, pattern, palette, size = 2, mirror = false) {
    const colors = [null, ink, white, ...palette];
    const rows = pattern.split('/');
    rows.forEach((row, i) => {
      const top = y + (i - rows.length / 2) * size;
      for (let j = 0; j < row.length; j++) {
        const c = colors[row[j]];
        if (c) box(x + (mirror ? row.length / 2 - j - 1 : j - row.length / 2) * size, top, size, size, c);
      }
    });
  }
  return { box, sky, oval, spark, dust, sprite };
}

function orbit({ sky, dust, box, oval, spark, sprite }, s, old, t) {
  sky(['#141740', '#1d1b51', '#252062', '#302472', '#40287d', '#503089', '#613793']);
  oval(278, 18, 30, 30, '#654cb3');
  oval(267, 9, 22, 18, '#7865c7');
  for (let i = 0; i < 23; i++) box(233 + 4 * i, 42 - i * 2, 8, 3, '#ad84df');
  oval(64, 162, 124, 54, '#8964d5');
  oval(64, 170, 130, 58, '#5943a0');
  dust(138, '#e2e3ff99');
  const lane = x => 48 + 56 * x;
  for (let i = 0; i <= 5; i++) {
    const x = lane(i) - 28;
    box(x, 0, 1, 140, '#e1dfff28');
    for (let y = 11; y < 140; y += 14) box(x, y, 1, 5, '#d7eaff66');
  }
  const x = lane(mix(old.x, s.x, ease(t))), goal = lane(s.target);
  box(goal - 27, 0, 55, 140, '#fff49716');
  for (let i = 0; i < 5; i++) {
    box(lane(i) - 25, 123, 50, 16, i === s.target ? gold : '#161543bb');
    sprite(lane(i), 131, digits[i].replace(/1/g, i === s.target ? '1' : '2'), []);
  }
  const caught = s.x === s.target;
  const starY = caught ? 32 + 55 * t : 32;
  if (!caught || t < 0.8) {
    oval(goal, starY, 24, 24, '#ffe34d24');
    sprite(goal, starY, '00000100000/00001310000/00001210000/01112231110/13222223331/01322333410/00133334100/00133444100/01334134410/01441014410/01110001110',
      [gold, '#ff8628'], 3);
    spark(goal - 20, starY - 12, white);
    spark(goal + 20, starY + 7, gold, 4);
  } else {
    for (let i = 0; i < 7; i++) {
      const a = i * 2 * Math.PI / 7;
      spark(goal + Math.cos(a) * t * 33, 89 + Math.sin(a) * t * 33, gold, 4);
    }
  }
  const y = 97 - Math.sin(Math.PI * t) * 5;
  oval(x, y + 18, 16, 14, '#6dffff33');
  sprite(x, y, '000000111000000/000001222100000/000012222510000/000122222251000/000122111551000/001221444145100/001214343414100/011214444414110/163221111552361/163222222555361/133122225551331/131011111110131/110001333100011/000014424410000/000001242100000/000000141000000',
    ['#56ecff', '#12448a', '#a8d7ff', '#ff526e'], 3);
}

const digits = ['111/101/101/101/111','010/110/010/010/111','111/001/111/100/111','111/001/111/001/111',
  '101/101/111/001/001','111/100/111/001/111','111/100/111/101/111'];

function jump({ sky, box, oval, spark, sprite }, s, old, t) {
  sky(['#632f84', '#aa4779', '#ec6466', '#f6845a', '#ffa55e', '#f58349', '#d65757']);
  oval(229, 52, 33, 33, '#ffae64');
  oval(229, 52, 26, 26, '#ffdc85');
  for (const [x, y] of [[4, 24], [97, 13], [188, 39], [264, 31]]) {
    box(x, y, 47, 3, '#ffc18788');
    box(x + 18, y - 3, 21, 3, '#ffc18788');
  }
  for (let i = 0; i < 80; i++) {
    const crest = Math.min(Math.abs(i % 36 - 12) * 3, Math.abs(i % 27 - 9) * 5);
    box(i * 4, 54 + crest, 4, 72, '#9e405a');
    box(i * 4, 70 + 3 * Math.abs(i % 24 - 16), 4, 58, '#572c5b');
  }
  box(0, 116, 320, 24, '#f14d39');
  for (let i = 0; i < 40; i++) {
    box(i * 8, 115 + i % 3, 8, 6, '#ffae35');
    box(i * 8, 115 + i % 3, 8, 2, '#fff07a');
    box(i * 8, 126 + (i * 13) % 16, 14, 3, '#ff8839');
  }
  const step = n => 28 + n * 44;
  const goal = step(s.distance);
  for (const x of [step(0), goal]) {
    box(x - 16, 93, 32, 40, '#382044');
    box(x - 13, 95, 5, 28, '#774157');
    box(x - 20, 88, 40, 10, ink);
    box(x - 18, 88, 36, 7, '#20a078');
    box(x - 18, 88, 36, 3, '#bbff7a');
    box(x - 19, 129, 38, 4, '#ffab32');
  }
  for (let i = 1; i <= 6; i++) {
    const x = step(i);
    if (i !== s.distance) box(x - 2, 88, 4, 3, '#ffffffaa');
    box(x - 7, 99, 14, 14, i === s.distance ? '#008556' : '#2c1d49');
    sprite(x, 106, digits[i].replace(/1/g, '2'), []);
  }
  const moving = s.jump != null;
  const hit = moving && s.jump === s.distance;
  if (!hit || t < 0.8) {
    sprite(goal, 70, '003003300/000333000/011131110/142444451/142444451/014444510/014445510/001455100/000111000',
      ['#83fc75', '#ff4c65', '#c4145c']);
    spark(goal + 12, 59, '#ffea91');
  } else {
    spark(goal + 15, 57, gold, 6);
    spark(goal - 17, 69, white, 4);
  }
  const phase = moving ? Math.min(1, t / (hit ? 1 : 0.75)) : 0;
  const falling = moving && !hit && s.jump > 0 ? Math.max(0, t * 4 - 3) : 0;
  const x = step((s.jump || 0) * phase);
  const y = 70 - 42 * 4 * phase * (1 - phase) + falling ** 2 * 64;
  if (falling < 0.97) {
    sprite(x, y, '00110001100/01231012310/01231012310/01221122210/01222222210/01222122110/01223222310/00122242210/01144444100/12224442100/01122442100/00111011100',
      ['#ff89a1', '#39d9df'], 3);
  } else {
    for (let i = -2; i <= 2; i++) box(x + i * 6 - 2, 116 + 2 * Math.abs(i), 4, 12, '#ffe352');
    spark(x, 82, '#ffe352', 6);
  }
}

const elements = [
  ['000030000/000033000/000033300/030334300/033334330/334434433/344454443/344555443/034555430/003444300/000333000', '#ff5143', '#ff912b', '#fff194'],
  ['000030000/000333000/000343000/003444300/003454300/034555430/034525430/345255543/345555543/034444430/003333300', '#287aff', '#34cfff', '#a8fff5'],
  ['000000000/000003333/000334443/003444543/034445443/034454430/034544430/035443300/053330000/500000000/000000000', '#1bbf76', '#75ef53', '#f4ffa6'],
];

function duel({ sky, box, oval, spark, sprite, dust }, s, old, t) {
  sky(['#151538','#272354','#452d70','#753a87','#bc528c','#ff9585','#362855']);
  dust(69, '#ffe1e7a6');
  oval(160, 76, 33, 34, '#ffb28e');
  for (let i = 0; i < 5; i++) box(126, 67 + i * 7, 68, 1 + i, '#b65289');
  for (let i = 0; i < 18; i++) {
    const x = 18 * i, y = 81 + (i * 11) % 25;
    box(x, y, 18, 38, '#56356b');
    box(x, y - 4, 5, 6, '#56356b');
    box(x + 13, y - 4, 5, 6, '#56356b');
    box(x + 8, y + 5, 3, 5, '#ffc488');
  }
  box(0, 115, 320, 25, '#201539');
  const pulse = s.mine == null ? 0 : Math.sin(t * Math.PI);
  for (const right of [false, true]) {
    const x = right ? 250 : 70, dir = right ? -1 : 1;
    const id = right ? s.enemy : s.mine;
    const c = right ? '#ff8eca' : '#6ff8fa', shade = right ? '#a64da1' : '#3089ac';
    const trim = right ? '#743575' : '#275083';
    oval(x, 120, 53, 12, trim);
    oval(x, 116, 53, 10, c);
    oval(x, 116, 49, 8, shade);
    oval(x, 114, 35, 6, ink);
    sprite(x + dir * pulse * 6, 87, '000001111000000/000012333100000/000123433310000/001334433331000/012344433333100/012333222233310/111111111111111/001411211211000/001411211211000/000144111110000/001333555330000/013233343331100/012334443332100/013343334333100/134431113433310/111110001111110',
      [c, shade, gold], 3, right);
    const staff = x + dir * (27 + pulse * 6);
    box(staff - 2, 78, 4, 35, '#a15643');
    box(staff - 3, 78, 6, 10, gold);
    spark(staff, 77, c, 7);
    spark(staff, 77, white, 3);
    const spell = elements[id];
    oval(x, 30, 25, 26, shade);
    oval(x, 28, 23, 24, c);
    oval(x, 28, 20, 20, ink);
    if (spell) {
      sprite(x, 28, spell[0], spell.slice(1), 3);
      if (pulse > 0) spark(staff + dir * t * 57, 78 - pulse * 28, spell[2], 6);
    } else {
      sprite(x, 28, '02220/20002/00002/00020/00200/00000/00200', [], 3);
    }
  }
}

const stones = [
  ['0033300033300/0322230322230/3224433344453/3244433344553/3444433344553/0344443445530/0034443455300/0003443553000/0000343530000/0000033300000/0000003000000', '#fb4598', '#ff8ecb', '#bd2467'],
  ['0000003000000/0000034300000/0000344350000/0003244355000/0032244355500/0344444355550/0035555344300/0003555343000/0000355330000/0000035300000/0000003000000', '#2eb7ff', '#81f4ff', '#2967c5'],
  ['0003333333000/0032244445300/0322444445530/0343333335530/0343333335530/0343333335530/0343333335530/0343333335530/0345555555530/0035555555300/0003333333000', '#ffbc26', '#fff173', '#e67814'],
];

function gems({ sky, box, oval, dust, sprite, spark }, s) {
  sky(['#081531','#0e2440','#103556','#0c4c6a','#196578','#114257','#0a1c36']);
  for (let i = 0; i < 32; i++) {
    const h = 16 + (i * 31 + 2) % 27;
    box(i * 10, 0, 11, h, '#102943');
    box(i * 10 + 3, h, 5, h % 13, '#102943');
    box(i * 10, 0, 10, h - 14, '#0a1531');
    box(i * 10, 108 - h % 15, 11, 13, '#103452');
  }
  dust(117, '#6dffddaa');
  stones.forEach(([shape, c, light, shade], i) => {
    const x = 62 + i * 98;
    const lit = s.lit === i, y = lit ? 52 : 68;
    oval(x, 111, 42, 8, '#0a1937');
    box(x - 29, 98, 58, 14, '#275476');
    box(x - 22, 105, 44, 7, '#132c52');
    box(x - 32, 96, 64, 7, '#5199ae');
    box(x - 30, 96, 60, 3, lit ? white : c);
    box(x - 5, 104, 10, 9, ink);
    box(x - 3, 106, 6, 5, c);
    if (lit) {
      oval(x, y, 48, 48, c + '40');
      oval(x, y, 38, 40, c + '88');
      for (const side of [-1, 1]) {
        spark(x + side * 37, y + side * 25, white, 7);
        spark(x + side * 31, y - side * 28, light, 5);
      }
      sprite(x, y, shape, [white, white, white], 5);
    }
    sprite(x, y, shape, [c, light, shade], lit ? 4 : 3);
    if (!lit && s.lit != null) oval(x, y, 26, 22, '#08153188');
    for (let j = 0; j < 3; j++) box(x - 18 + j * 2, 121 + j * 6, 36 - j * 7, 2, c + '70');
  });
}

function bot({ box, sky, sprite }, s, old, t) {
  sky(['#172641','#1f3753','#12233c']);
  for (const x of [13, 289]) {
    box(x, 8, 18, 124, '#0c182b');
    for (let i = 0; i < 4; i++) {
      box(x + 3, 13 + i * 31, 12, 4, i < 2 ? '#f69b52' : '#5df3d2');
      for (let j = 0; j < 3; j++) box(x + 3, 21 + i * 31 + j * 4, 12, 2, '#395270');
    }
  }
  const cx = x => 65 + x * 38, cy = y => 25 + y * 30;
  box(42, 6, 236, 128, '#08142b');
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 4; j++) {
      const x = cx(i), y = cy(j);
      box(x - 18, y - 14, 36, 28, (i + j) % 2 ? '#294765' : '#315373');
      box(x - 18, y - 14, 36, 2, '#466885');
      box(x - 2, y - 2, 4, 4, '#50728e');
    }
  }
  for (const [i, j] of s.walls) {
    const x = cx(i), y = cy(j);
    box(x - 16, y - 12, 32, 24, '#8a4846');
    box(x - 16, y - 12, 32, 4, '#ffc765');
    box(x - 13, y - 8, 26, 17, '#d67836');
    box(x - 11, y - 6, 22, 12, '#7b3a38');
    for (let k = -2; k <= 2; k++) {
      box(x + 4 * k - 2, y + 2 * k - 2, 4, 4, '#ffaf45');
      box(x + 4 * k - 2, y - 2 * k - 2, 4, 4, '#ffaf45');
    }
  }
  const [gx, gy] = s.goal;
  box(cx(gx) - 18, cy(gy) - 14, 36, 28, '#56f99b');
  box(cx(gx) - 15, cy(gy) - 12, 30, 24, '#117960');
  sprite(cx(gx), cy(gy), '23333333/23333330/23333300/23333330/23333333/20000000/20000000/20000000/22200000', ['#f6ff70']);
  const x = cx(mix(old.x, s.x, ease(t))), y = cy(mix(old.y, s.y, ease(t)));
  sprite(x, y, '000003300000/000001100000/001111111100/012222222210/012111111210/412131131214/412131131214/012111111210/001222222100/000111111000/001430034100/001110011100',
    ['#56ffff', '#4ca8f8']);
}

const scenes = { orbit, jump, duel, gems, bot };

export function drawScene(canvas, id, state, previous = null, progress = 1) {
  if (canvas.width !== 320) canvas.width = 320;
  if (canvas.height !== 140) canvas.height = 140;
  const ctx = canvas.getContext('2d');
  if (ctx) scenes[id](brush(ctx), state, previous || state, Math.max(0, Math.min(1, progress)));
}
