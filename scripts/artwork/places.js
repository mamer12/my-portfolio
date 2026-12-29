// Known places of Iraq, in the same glazed brick as the gate. Wide pictures sit behind sections; square ones stand beside a job.
import { P } from './frieze.js';
import { head, fill, stroke, dot, rosette, closed } from './figures.js';
const rect = (g, name, x, y, w, h, r = 4, lift = 0, edge = 5) => fill(g, name, () => g.roundRect(x, y, w, h, r), lift, edge);
const arch = (g, name, x, y, w, h, lift = 0, edge = 5) => fill(g, name, () => { g.moveTo(x - w / 2, y); g.lineTo(x - w / 2, y - h + w / 2); g.quadraticCurveTo(x - w / 2, y - h + 4, x, y - h - w * 0.12); g.quadraticCurveTo(x + w / 2, y - h + 4, x + w / 2, y - h + w / 2); g.lineTo(x + w / 2, y); g.closePath(); }, lift, edge);
const bricks = (g, w, h) => {
  rect(g, 'deep', 0, 0, w, h, 0, 0, 0);
  for (let r = 0; r < h / 50; r++) for (let c = -1; c < w / 126 + 1; c++) { const k = c === -1 ? Math.round(w / 126) - 1 : c, n = (r * 7 + k * 13 + r * k) % 11; fill(g, n === 4 ? 'turq' : n % 3 === 0 ? 'lapis' : 'deep', () => g.roundRect(c * 126 + (r % 2) * 63 + 3, r * 50 + 3, 120, 44, 6), ((r * 31 + k * 17) % 5) * 10 - 40, 4); }
};
const border = (g, w, y) => { rect(g, 'deep', 0, y, w, 64, 0, -20, 0); for (const s of [0, 54]) rect(g, 'gold', 0, y + s, w, 10, 0, 30, 2); const n = Math.round(w / 62.5); for (let i = 0; i < n; i++) rosette(g, ((i + 0.5) * w) / n, y + 32, 21); };
const waves = (g, x, y, w, rows, step = 34) => { for (let r = 0; r < rows; r++) stroke(g, r % 2 ? 'white' : 'turq', r % 2 ? 9 : 15, () => { for (let i = 0; i <= w; i += 8) g[i ? 'lineTo' : 'moveTo'](x + i, y + r * step + Math.sin(i / 34 + r * 0.9) * 9); }, 20); };
const palm = (g, x, y, h, s = 1) => {
  for (let i = 0; i < h / 22; i++) fill(g, 'gold', closed([x - 13 * s, y - i * 22], [x + 13 * s, y - i * 22], [x + 18 * s, y - i * 22 - 24], [x - 18 * s, y - i * 22 - 24]), i % 2 ? 0 : -40, 3);
  const top = y - h;
  for (let i = 0; i < 9; i++) { const a = -P / 4 + (i - 4) * 0.46, l = (150 - Math.abs(i - 4) * 5) * s, ex = x + Math.cos(a) * l, ey = top + Math.sin(a) * l * 0.75 + Math.abs(i - 4) ** 1.6 * 9 * s; fill(g, 'turq', () => { g.moveTo(x, top); g.quadraticCurveTo((x + ex) / 2 - 6 * s, Math.min(top, ey) - 44 * s, ex, ey); g.quadraticCurveTo((x + ex) / 2 + 6 * s, Math.min(top, ey) - 6 * s, x, top + 14 * s); }, i % 2 ? 0 : 30, 4); }
  for (const d of [-1, 1]) for (let i = 0; i < 6; i++) dot(g, 'red', x + d * (20 + (i % 2) * 14) * s, top + (18 + i * 11) * s, 9 * s, 30);
};
/** A small person seen from the side, for scale. */
const person = (g, x, y, h, robe = 'white', way = 1) => {
  const s = h / 100;
  fill(g, robe, closed([x - 15 * s, y], [x + 15 * s, y], [x + 9 * s, y - 74 * s], [x - 9 * s, y - 74 * s]), 20, 4);
  stroke(g, 'red', 5 * s, () => { g.moveTo(x - 11 * s, y - 42 * s); g.lineTo(x + 11 * s, y - 42 * s); }, 40);
  dot(g, 'gold', x + way * 2 * s, y - 83 * s, 10 * s, 40); fill(g, 'white', () => g.ellipse(x, y - 93 * s, 12 * s, 7 * s, 0, 0, P), 50, 3);
};
const square = (draw) => draw;

/** The spiral minaret of Samarra. */
const malwiya = square((g) => {
  const X = 500, low = 936; palm(g, 96, low, 300, 0.9); palm(g, 910, low, 250, 0.8);
  rect(g, 'gold', 130, low - 66, 740, 66, 3, -30); rect(g, 'gold', 170, low - 132, 660, 68, 3, 0);
  for (let i = 0; i < 9; i++) arch(g, 'deep', 216 + i * 71, low - 72, 38, 46, -40, 4);
  let y = low - 132; const widths = [580, 484, 396, 314, 238, 172], tall = [128, 116, 104, 94, 84];
  tall.forEach((t, i) => {
    const a = widths[i] / 2, b = widths[i + 1] / 2 + 14, top = y - t;
    fill(g, 'gold', closed([X - a, y], [X + a, y], [X + b, top], [X - b, top]), i % 2 ? 10 : -20);
    for (let r = 1; r < t / 20 - 1; r++) stroke(g, 'red', 3, () => { const k = (r * 20) / t, w = a + (b - a) * k - 12; g.moveTo(X - w, y - r * 20); g.lineTo(X + w, y - r * 20); }, -70);
    // the ramp climbs from one side to the other
    const d = i % 2 ? -1 : 1;
    fill(g, 'white', closed([X - d * (a + 12), y + 4], [X - d * (a + 12), y - 16], [X + d * (b + 12), top - 14], [X + d * (b + 12), top + 8]), 40, 5);
    y = top;
  });
  rect(g, 'gold', X - 80, y - 90, 160, 92, 4, 20); for (let i = 0; i < 4; i++) arch(g, 'deep', X - 57 + i * 38, y - 10, 24, 56, -40, 3); rect(g, 'white', X - 90, y - 102, 180, 16, 4, 50);
  person(g, 300, 676, 50, 'red'); person(g, 610, 590, 44); person(g, 420, 470, 40, 'turq'); person(g, 240, low, 74, 'turq'); person(g, 800, low, 74);
});

/** The great brick arch at Ctesiphon. */
const ctesiphon = square((g) => {
  const low = 936, X = 500;
  fill(g, 'gold', closed([60, low], [60, 330], [130, 312], [180, 340], [260, 296], [330, 232], [420, 206], [560, 200], [660, 226], [740, 290], [850, 300], [940, 340], [940, low]), -20, 7);
  for (let row = 0; row < 4; row++) for (const side of [0, 1]) for (let i = 0; i < 4; i++) { const w = 48, x = (side ? 736 : 96) + i * 56, y = low - 24 - row * 142; arch(g, row % 2 ? 'turq' : 'deep', x, y, w - 12, 100, row % 2 ? 0 : -30, 4); rect(g, 'white', x + 23, y - 118, 9, 118, 2, 20, 2); }
  for (const side of [66, 710]) for (let row = 0; row < 4; row++) rect(g, 'white', side, low - 160 - row * 142, 226, 12, 2, 40, 3);
  const vault = (w, h) => (c) => { c.moveTo(X - w, low); c.bezierCurveTo(X - w, low - h * 0.9, X - w * 0.62, low - h, X, low - h); c.bezierCurveTo(X + w * 0.62, low - h, X + w, low - h * 0.9, X + w, low); c.closePath(); };
  fill(g, 'white', vault(212, 690), 30, 6); fill(g, 'gold', vault(196, 672), -40, 4); fill(g, 'deep', vault(172, 640), -90, 6);
  for (let i = 1; i < 6; i++) stroke(g, 'lapis', 5, vault(172 - i * 20, 640 - i * 62), -80);
  for (let i = 0; i < 9; i++) dot(g, 'white', 390 + ((i * 97) % 220), 420 + ((i * 61) % 230), 5 + (i % 3) * 2, 50);
  palm(g, 500, low, 150, 0.62); person(g, 420, low, 78); person(g, 590, low, 78, 'red', -1); person(g, 640, low, 70, 'turq', -1);
});

/** The temples of Hatra. */
const hatra = square((g) => {
  const low = 936;
  for (let i = 0; i < 4; i++) rect(g, i % 2 ? 'white' : 'gold', 70 + i * 24, low - 26 - i * 26, 860 - i * 48, 28, 3, i * 12 - 20);
  rect(g, 'gold', 190, 400, 620, 434, 2, -50); arch(g, 'deep', 500, 834, 190, 350, -80, 6); fill(g, 'white', () => { g.arc(500, 560, 60, 0, P); }, 20, 5); for (let i = 0; i < 12; i++) stroke(g, 'gold', 9, () => { const a = (i / 12) * P; g.moveTo(500 + Math.cos(a) * 30, 560 + Math.sin(a) * 30); g.lineTo(500 + Math.cos(a) * 54, 560 + Math.sin(a) * 54); }, 60); dot(g, 'red', 500, 560, 20, 60);
  for (const x of [170, 270, 370, 630, 730, 830]) { rect(g, 'white', x - 24, 440, 48, 396, 4, 10); for (const d of [-9, 0, 9]) stroke(g, 'gold', 4, () => { g.moveTo(x + d, 480); g.lineTo(x + d, 800); }, -40); rect(g, 'gold', x - 36, 806, 72, 30, 4, 30); fill(g, 'gold', closed([x - 24, 476], [x + 24, 476], [x + 42, 416], [x - 42, 416]), 40); for (const d of [-1, 1]) dot(g, 'white', x + d * 32, 428, 13, 50); }
  rect(g, 'gold', 110, 366, 780, 52, 3, 20); for (let i = 0; i < 12; i++) rosette(g, 146 + i * 64.4, 392, 18);
  fill(g, 'gold', closed([110, 364], [890, 364], [500, 170]), 0, 7); fill(g, 'deep', closed([210, 346], [790, 346], [500, 200]), -60, 4);
  // the eagle of Hatra
  for (const d of [-1, 1]) for (let i = 0; i < 5; i++) fill(g, 'gold', closed([500 + d * 14, 276 + i * 7], [500 + d * (150 - i * 17), 270 + i * 15], [500 + d * (128 - i * 17), 290 + i * 13]), 30, 3);
  fill(g, 'gold', () => g.ellipse(500, 298, 22, 40, 0, 0, P), 50, 4); dot(g, 'white', 500, 252, 15, 60);
  person(g, 440, low - 104, 74); person(g, 556, low - 104, 74, 'red', -1); person(g, 890, low, 78, 'turq', -1);
});

/** A reed house in the southern marshes. */
const mudhif = square((g) => {
  const low = 800, X = 500;
  fill(g, 'gold', () => { g.moveTo(X - 330, low); g.lineTo(X - 330, 560); g.bezierCurveTo(X - 320, 330, X - 170, 236, X, 236); g.bezierCurveTo(X + 170, 236, X + 320, 330, X + 330, 560); g.lineTo(X + 330, low); g.closePath(); }, -40, 8);
  for (let k = 0; k < 3; k++) stroke(g, k % 2 ? 'white' : 'gold', 18, () => { const w = 312 - k * 30; g.moveTo(X - w, low); g.lineTo(X - w, 560); g.bezierCurveTo(X - w + 10, 350 + k * 26, X - 160 + k * 14, 256 + k * 30, X, 256 + k * 30); g.bezierCurveTo(X + 160 - k * 14, 256 + k * 30, X + w - 10, 350 + k * 26, X + w, 560); g.lineTo(X + w, low); }, 30);
  g.save(); g.beginPath(); g.rect(X - 236, 372, 472, low - 372); g.clip();
  for (let i = -8; i < 20; i++) { stroke(g, 'white', 9, () => { g.moveTo(X - 236 + i * 44, low); g.lineTo(X - 20 + i * 44, 372); }, 10); stroke(g, 'red', 7, () => { g.moveTo(X - 20 + i * 44, low); g.lineTo(X - 236 + i * 44, 372); }, -20); }
  g.restore();
  for (const x of [-250, -118, 118, 250]) { const top = Math.abs(x) > 200 ? 236 : 160; fill(g, 'gold', closed([X + x - 26, low], [X + x + 26, low], [X + x + 12, top], [X + x - 12, top]), 20, 6); for (let i = 0; i < (low - top) / 58 - 1; i++) rect(g, 'red', X + x - 23 + i * 0.6, low - 50 - i * 58, 46 - i * 1.6, 11, 3, 40, 2); }
  arch(g, 'deep', X, low, 128, 226, -80, 7); arch(g, 'white', X, low, 84, 180, -30, 4);
  rect(g, 'turq', 0, low, 1000, 136, 0, -60, 0); waves(g, 0, low + 22, 1000, 4);
  for (const [x, h] of [[40, 300], [70, 360], [104, 280], [900, 340], [932, 270], [964, 380]]) { stroke(g, 'turq', 9, () => { g.moveTo(x, low + 20); g.quadraticCurveTo(x + 8, low - h / 2, x + 18, low - h); }, 40); fill(g, 'gold', () => g.ellipse(x + 18, low - h - 22, 9, 34, 0.12, 0, P), 40, 3); }
  // a marsh canoe
  fill(g, 'deep', () => { g.moveTo(560, 822); g.quadraticCurveTo(600, 872, 740, 872); g.quadraticCurveTo(870, 872, 922, 806); g.quadraticCurveTo(880, 846, 740, 846); g.quadraticCurveTo(620, 846, 560, 822); }, 60, 7);
  stroke(g, 'gold', 9, () => { g.moveTo(806, 900); g.lineTo(716, 640); }, 40); person(g, 752, 852, 150, 'white', -1);
});

const books = (g, x, y, w) => { const ink = ['red', 'turq', 'white', 'lapis', 'gold']; for (let i = 0; i < w / 15; i++) { const h = 38 + ((i * 7) % 5) * 5; rect(g, ink[(i * 3 + Math.floor(x)) % 5], x + i * 15, y - h, 13, h, 2, 20, 2); } };
/** Draws a piece at a place in its sheet. */
const at = (g, x, y, scale, draw) => { g.save(); g.translate(x, y); g.scale(scale, scale); draw(); g.restore(); };
/** An old Baghdad house over a bookshop: 400 x 630, standing on the bottom edge. */
const house = (g, w, top, tone) => {
  const low = 630; rect(g, tone, 6, top, w - 12, low - top, 2, -50, 7); rect(g, 'gold', 2, top - 22, w - 4, 28, 3, 40);
  for (let i = 0; i < w / 36 - 0.5; i++) if (i % 2 === 0) rect(g, 'gold', i * 36 + 4, top - 50, 30, 30, 2, 20);
  const bx = w / 2 - 110; rect(g, 'red', bx, top + 50, 220, 170, 4, 0, 6);
  for (let c = 0; c < 4; c++) { arch(g, 'deep', bx + 30 + c * 53, top + 180, 40, 108, -30, 4); for (let r = 0; r < 4; r++) stroke(g, 'gold', 4, () => { g.moveTo(bx + 12 + c * 53, top + 98 + r * 22); g.lineTo(bx + 48 + c * 53, top + 98 + r * 22); }, 40); }
  fill(g, 'red', closed([bx, top + 220], [bx + 220, top + 220], [bx + 190, top + 252], [bx + 30, top + 252]), -30); rect(g, 'gold', bx - 10, top + 38, 240, 16, 4, 50);
  for (const ax of [w / 4 + 4, (w * 3) / 4 - 4]) { arch(g, 'deep', ax, low, 128, 224, -70, 7); g.save(); g.beginPath(); g.rect(ax - 56, low - 215, 112, 215); g.clip(); for (let k = 0; k < 3; k++) { rect(g, 'gold', ax - 56, low - 36 - k * 56, 112, 7, 2, 40, 2); books(g, ax - 52, low - 37 - k * 56, 98); } g.restore(); }
};
/** Al-Mutanabbi's statue: 400 x 700. */
const poet = (g) => {
  const [X, low] = [230, 700]; rect(g, 'white', X - 110, low - 90, 220, 90, 4, -10, 7); rect(g, 'gold', X - 126, low - 104, 252, 20, 4, 40); for (let i = 0; i < 3; i++) rosette(g, X - 60 + i * 60, low - 44, 20);
  fill(g, 'turq', () => { g.moveTo(X - 84, low - 104); g.bezierCurveTo(X - 70, low - 250, X - 70, low - 330, X - 40, low - 372); g.lineTo(X + 50, low - 372); g.bezierCurveTo(X + 90, low - 300, X + 86, low - 220, X + 100, low - 104); g.closePath(); }, 0, 8);
  fill(g, 'white', closed([X - 22, low - 366], [X + 26, low - 366], [X + 30, low - 108], [X - 34, low - 108]), 20); rect(g, 'red', X - 66, low - 256, 140, 24, 6, 40);
  fill(g, 'turq', () => { g.moveTo(X - 40, low - 366); g.quadraticCurveTo(X - 120, low - 390, X - 158, low - 466); g.lineTo(X - 122, low - 482); g.quadraticCurveTo(X - 84, low - 420, X - 14, low - 372); }, 40, 7); dot(g, 'gold', X - 144, low - 486, 19, 50);
  at(g, X - 186, low - 544, 0.4, () => head(g, 'turban'));
};
/** Pieces of the street, 2048 x 1960. Boxes are repeated in components/three/places/street.ts */
const street = (g) => {
  at(g, 0, 0, 1.4, () => house(g, 400, 80, 'white')); at(g, 580, 0, 1.4, () => house(g, 370, 130, 'gold')); at(g, 1110, 0, 1.4, () => house(g, 420, 60, 'white'));
  palm(g, 1880, 880, 660, 1); at(g, 0, 900, 1.45, () => poet(g));
  at(g, 580, 900, 2, () => { rect(g, 'gold', 6, 66, 194, 14, 3, 30); books(g, 14, 65, 176); for (const d of [22, 172]) rect(g, 'gold', d, 78, 12, 46, 2, 0); });
  // a shop awning
  for (let i = 0; i < 9; i++) fill(g, i % 2 ? 'white' : 'red', () => { const [a, b] = [1016 + i * 98, 1040 + i * 92.600]; g.moveTo(b, 906); g.lineTo(b + 92.600, 906); g.lineTo(a + 98, 1070); g.quadraticCurveTo(a + 49, 1136, a, 1070); g.closePath(); }, i % 2 ? 20 : 0, 6);
  // lamps on a string
  stroke(g, 'gold', 8, () => { g.moveTo(584, 1170); g.quadraticCurveTo(1030, 1370, 1476, 1170); }, 40);
  for (let i = 1; i < 8; i++) { const t = i / 8, [x, y] = [584 + 892 * t, 1170 + 4 * t * (1 - t) * 100]; stroke(g, 'gold', 5, () => { g.moveTo(x, y); g.lineTo(x, y + 26); }, 30); fill(g, 'gold', closed([x - 20, y + 26], [x + 20, y + 26], [x + 30, y + 66], [x, y + 96], [x - 30, y + 66]), 50, 5); dot(g, 'white', x, y + 58, 13, 80); }
  person(g, 1570, 1590, 400, 'red', 1); person(g, 1730, 1590, 386, 'turq', -1); person(g, 1890, 1590, 408, 'white', -1);
};

const fish = (g, x, y, s, lean) => { g.save(); g.translate(x, y); g.rotate(lean); g.scale(s, s);
  for (const d of [-34, 34]) stroke(g, 'gold', 11, () => { g.moveTo(d, 40); g.lineTo(d * 0.8, -196); }, -20);
  // opened flat from the back, the way masgouf is cooked
  fill(g, 'white', () => { g.moveTo(0, -190); g.bezierCurveTo(86, -176, 104, -60, 26, -8); g.lineTo(52, 30); g.lineTo(0, 14); g.lineTo(-52, 30); g.lineTo(-26, -8); g.bezierCurveTo(-104, -60, -86, -176, 0, -190); }, 10, 8);
  fill(g, 'red', () => { g.moveTo(0, -172); g.bezierCurveTo(62, -160, 76, -66, 16, -24); g.lineTo(-16, -24); g.bezierCurveTo(-76, -66, -62, -160, 0, -172); }, 0, 4);
  stroke(g, 'white', 7, () => { g.moveTo(0, -168); g.lineTo(0, -24); for (let i = 0; i < 5; i++) for (const d of [-1, 1]) { g.moveTo(0, -146 + i * 24); g.lineTo(d * (46 - i * 5), -156 + i * 24); } }, 40);
  dot(g, 'deep', -14, -176, 6, 0); dot(g, 'deep', 14, -176, 6, 0); g.restore(); };
const dome = (g, x, y, r) => { rect(g, 'turq', x - r * 0.82, y - r * 0.5, r * 1.64, r * 0.5, 2, 0); for (let i = 0; i < 5; i++) arch(g, 'white', x - r * 0.62 + i * r * 0.31, y, r * 0.18, r * 0.36, 20, 2); fill(g, 'gold', () => { g.moveTo(x - r * 0.8, y - r * 0.5); g.bezierCurveTo(x - r * 1.15, y - r * 1.2, x - r * 0.5, y - r * 1.6, x, y - r * 1.95); g.bezierCurveTo(x + r * 0.5, y - r * 1.6, x + r * 1.15, y - r * 1.2, x + r * 0.8, y - r * 0.5); g.closePath(); }, 30, 6); for (const k of [-0.5, 0, 0.5]) stroke(g, 'white', 4, () => { g.moveTo(x + k * r, y - r * 0.56); g.quadraticCurveTo(x + k * r * 1.2, y - r * 1.3, x, y - r * 1.9); }, 10); stroke(g, 'gold', 7, () => { g.moveTo(x, y - r * 1.95); g.lineTo(x, y - r * 2.3); }, 50); };
const minaret = (g, x, y, h, w = 34) => { rect(g, 'white', x - w / 2, y - h, w, h, 2, -10); for (let i = 0; i < h / 46 - 1; i++) rect(g, 'turq', x - w / 2, y - 34 - i * 46, w, 12, 0, 20, 2); rect(g, 'gold', x - w * 0.85, y - h - 12, w * 1.7, 20, 3, 40); rect(g, 'gold', x - w * 0.36, y - h - 56, w * 0.72, 46, 2, 10); fill(g, 'gold', () => { g.moveTo(x - w * 0.5, y - h - 54); g.quadraticCurveTo(x - w * 0.5, y - h - 88, x, y - h - 118); g.quadraticCurveTo(x + w * 0.5, y - h - 88, x + w * 0.5, y - h - 54); g.closePath(); }, 40, 4); };
/** Pieces of the evening, 2048 x 1400. Boxes are repeated in components/three/places/tigris.ts */
const tigris = (g) => {
  // golden domes across the water: 1100 x 570
  at(g, 0, 0, 1.3, () => {
    const far = 436; for (const [x, h] of [[30, 262], [230, 300], [620, 300], [816, 262]]) minaret(g, x, far, h);
    rect(g, 'turq', 62, far - 96, 722, 96, 2, -20); for (let i = 0; i < 11; i++) arch(g, 'white', 102 + i * 64.2, far, 44, 76, 10, 3); dome(g, 336, far - 92, 84); dome(g, 512, far - 92, 84);
  });
  palm(g, 1310, 690, 480, 1); at(g, 1670, 300, 1.35, () => fish(g, 0, 0, 1, 0));
  // a sailing boat: 620 x 640
  at(g, 1120, 720, 1.25, () => { rect(g, 'gold', 236, 0, 12, 330, 3, 10); fill(g, 'white', () => { g.moveTo(90, 20); g.lineTo(390, 20); g.quadraticCurveTo(436, 140, 400, 256); g.lineTo(82, 256); g.quadraticCurveTo(120, 140, 90, 20); }, 10, 8); for (const k of [0.33, 0.66]) stroke(g, 'red', 9, () => { g.moveTo(100 + k * 6, 20 + 236 * k); g.quadraticCurveTo(250, 34 + 236 * k, 410, 20 + 236 * k); }, 20); fill(g, 'gold', () => { g.moveTo(4, 250); g.bezierCurveTo(50, 330, 90, 330, 236, 330); g.bezierCurveTo(380, 330, 420, 330, 470, 250); g.bezierCurveTo(450, 420, 390, 446, 236, 446); g.bezierCurveTo(80, 446, 20, 420, 4, 250); }, 0, 8); for (let i = 0; i < 7; i++) dot(g, 'red', 80 + i * 52, 380, 10, 40); });
  // logs and stones: 480 x 150
  for (let i = 0; i < 6; i++) { const a = i * 0.52 + 0.26; stroke(g, 'red', 34, () => { g.moveTo(240 + Math.cos(a) * 150, 690); g.lineTo(240 - Math.cos(a) * 60, 626); }, -60); } for (let i = 0; i < 9; i++) fill(g, 'white', () => g.ellipse(40 + i * 50, 700, 30, 22, 0, 0, P), -50, 5);
  // bread, tea and the samovar: 700 x 360
  at(g, -4140, -390, 2, () => {
    rect(g, 'red', 2080, 722, 330, 20, 8, 20); for (const [x, y] of [[2130, 712], [2160, 704], [2142, 694]]) fill(g, 'gold', () => g.ellipse(x, y, 44, 13, 0, 0, P), 40, 4);
    for (const x of [2226, 2268]) { fill(g, 'red', () => { g.moveTo(x - 11, 686); g.quadraticCurveTo(x - 3, 702, x - 10, 718); g.lineTo(x + 10, 718); g.quadraticCurveTo(x + 3, 702, x + 11, 686); g.closePath(); }, 60, 3); fill(g, 'white', () => g.ellipse(x, 720, 19, 5, 0, 0, P), 50, 3); }
    fill(g, 'gold', () => { g.moveTo(2316, 720); g.bezierCurveTo(2290, 660, 2306, 610, 2346, 606); g.bezierCurveTo(2386, 610, 2402, 660, 2376, 720); g.closePath(); }, 30, 6); rect(g, 'gold', 2322, 588, 48, 20, 6, 50); dot(g, 'red', 2346, 578, 11, 50); for (const d of [-1, 1]) stroke(g, 'gold', 9, () => g.arc(2346 + d * 46, 650, 18, 0, P), 20); rect(g, 'red', 2300, 658, 92, 10, 3, 40);
  });
  // a hanging lamp: 130 x 260
  stroke(g, 'gold', 8, () => { g.moveTo(1900, 10); g.lineTo(1900, 80); }, 30); fill(g, 'gold', closed([1870, 80], [1930, 80], [1950, 150], [1900, 230], [1850, 150]), 40, 7); fill(g, 'white', closed([1884, 100], [1916, 100], [1926, 150], [1900, 194], [1874, 150]), 90, 5);
};
export const PLACES = { malwiya, ctesiphon, hatra, mudhif, street, tigris };
