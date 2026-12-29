// One craftsman, dressed for five eras. Materials follow the gold, lapis, shell and carnelian work of Ur.
// He faces left. Arms and legs are separate pieces, drawn hanging straight down, so the scene can move them.
// Drawn twice: in colour, then in greys that become relief.
import { P } from './frieze.js';
const PAINT = { gold: ['#f0a93f', 190], white: ['#efe2c6', 205], lapis: ['#2450c4', 175], deep: ['#0c2270', 130], turq: ['#169c94', 190], red: ['#a81d0e', 200] };
let colour = false;
export const setColour = (on) => { colour = on; };
const tone = (name, lift = 0) => { const [hex, level] = PAINT[name]; if (colour) return hex; const v = Math.min(255, level + lift); return `rgb(${v},${v},${v})`; };

function fill(g, name, path, lift = 0, edge = 5) {
  g.beginPath(); path(g); g.fillStyle = tone(name, lift); g.fill();
  if (edge) { g.lineWidth = edge; g.strokeStyle = colour ? '#2a1204' : '#1c1c1c'; g.stroke(); }
}
function stroke(g, name, w, path, lift = 0) { g.beginPath(); path(g); g.lineWidth = w; g.strokeStyle = tone(name, lift); g.stroke(); }
const dot = (g, name, x, y, r, lift = 20) => fill(g, name, () => g.arc(x, y, r, 0, P), lift, 3);
const pts = (...p) => (g) => p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
const closed = (...p) => (g) => { pts(...p)(g); g.closePath(); };
function rosette(g, x, y, r) {
  for (let i = 0; i < 10; i++) { const a = (i / 10) * P; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.36, r * 0.15, a, 0, P); g.fillStyle = tone('white', 40); g.fill(); }
  dot(g, 'gold', x, y, r * 0.26, 50);
}

function head(g, wears, beard = true) {
  // hair at the nape, then neck
  if (wears !== 'turban') for (let r = 0; r < 5; r++) for (let i = 0; i < 4 - (r > 3 ? 1 : 0); i++) dot(g, 'lapis', 572 + i * 24 - r * 3, 262 + r * 27, 16);
  fill(g, 'gold', closed([462, 300], [570, 290], [592, 430], [452, 430]));
  fill(g, 'gold', () => {
    g.moveTo(428, 150); g.bezierCurveTo(418, 178, 424, 192, 418, 204); // brow
    g.bezierCurveTo(408, 222, 392, 240, 383, 254); g.bezierCurveTo(382, 264, 398, 268, 409, 268); // nose
    g.lineTo(401, 280); g.lineTo(411, 288); g.lineTo(404, 298); g.lineTo(413, 318);
    g.bezierCurveTo(440, 350, 520, 350, 566, 300); g.bezierCurveTo(604, 240, 600, 150, 560, 118); g.bezierCurveTo(500, 90, 440, 105, 428, 150);
  }, 20);
  if (beard) curls(g);
  // ear, eye, brow
  fill(g, 'gold', () => g.ellipse(548, 218, 17, 27, 0.2, 0, P), 55); dot(g, 'turq', 550, 254, 9, 60);
  fill(g, 'white', () => { g.moveTo(424, 214); g.quadraticCurveTo(452, 188, 490, 212); g.quadraticCurveTo(455, 232, 424, 214); }, 50, 6);
  dot(g, 'deep', 450, 211, 10.5, 60);
  stroke(g, 'deep', 11, () => { g.moveTo(416, 190); g.quadraticCurveTo(452, 164, 502, 186); }, 60);
  HATS[wears](g);
}
/** Beard: rows of curls, long and square at the end. */
function curls(g) {
  fill(g, 'lapis', () => {
    g.moveTo(560, 232); g.bezierCurveTo(540, 268, 500, 276, 470, 272); g.bezierCurveTo(440, 262, 420, 268, 404, 274);
    g.lineTo(412, 290); g.lineTo(402, 304); g.lineTo(396, 480); g.quadraticCurveTo(450, 505, 508, 476); g.lineTo(545, 350); g.bezierCurveTo(572, 318, 580, 270, 560, 232);
  }, -30);
  for (let r = 0; r < 8; r++) for (let i = 0; i < 5; i++) {
    const y = 300 + r * 24, x = 412 + i * (24 + (r < 2 ? 4 : 0)) + (r % 2) * 5; if (x < 540 - r * 5) dot(g, r % 3 === 2 ? 'deep' : 'lapis', x, y, 11.5, 60);
  }
  for (const [x, y] of [[556, 250], [560, 275], [552, 300], [534, 288], [536, 312]]) dot(g, 'lapis', x, y, 12, 60);
  stroke(g, 'lapis', 13, () => { g.moveTo(404, 273); g.quadraticCurveTo(430, 266, 452, 284); }, 60);
}
const HATS = {
  cone(g) {
    fill(g, 'white', () => { g.moveTo(420, 152); g.bezierCurveTo(440, 60, 520, 0, 575, 12); g.bezierCurveTo(600, 40, 612, 110, 606, 178); g.quadraticCurveTo(510, 128, 420, 152); }, 20);
    stroke(g, 'gold', 24, () => { g.moveTo(418, 158); g.quadraticCurveTo(512, 134, 608, 184); }, 50);
    for (let i = 0; i < 3; i++) rosette(g, 478 + i * 40, 104 - i * 12 + (i === 2 ? 14 : 0), 17);
    fill(g, 'gold', closed([604, 172], [628, 180], [662, 420], [628, 420]), 20);
  },
  band(g) {
    fill(g, 'lapis', () => { g.moveTo(424, 160); g.bezierCurveTo(440, 80, 580, 70, 606, 170); g.quadraticCurveTo(520, 130, 424, 160); }, 0);
    for (let i = 0; i < 7; i++) dot(g, 'lapis', 446 + i * 24, 122 - Math.sin((i / 6) * Math.PI) * 26, 15, 40);
    stroke(g, 'gold', 34, () => { g.moveTo(420, 162); g.quadraticCurveTo(515, 122, 608, 176); }, 50);
    dot(g, 'lapis', 626, 214, 40, 10); stroke(g, 'gold', 10, () => { g.moveTo(596, 190); g.lineTo(650, 240); }, 60);
  },
  brim(g) {
    fill(g, 'white', () => { g.moveTo(420, 150); g.bezierCurveTo(424, 40, 600, 30, 612, 156); g.closePath(); }, 0);
    fill(g, 'white', () => { g.moveTo(396, 120); g.quadraticCurveTo(515, 86, 636, 130); g.lineTo(630, 196); g.quadraticCurveTo(512, 146, 402, 184); g.closePath(); }, 40);
    stroke(g, 'gold', 9, () => { g.moveTo(400, 152); g.quadraticCurveTo(515, 114, 632, 164); }, 60);
  },
  /** Long hair and a gold fillet. */
  fillet(g) {
    fill(g, 'deep', () => { g.moveTo(426, 160); g.bezierCurveTo(430, 70, 600, 60, 616, 180); g.bezierCurveTo(640, 280, 634, 380, 650, 480); g.lineTo(566, 486); g.bezierCurveTo(576, 380, 590, 300, 570, 200); g.quadraticCurveTo(510, 128, 426, 160); }, 0);
    for (let i = 0; i < 4; i++) stroke(g, 'lapis', 10, () => { g.moveTo(584 + i * 12, 210); g.quadraticCurveTo(600 + i * 12, 340, 582 + i * 18, 470); }, 50);
    stroke(g, 'gold', 20, () => { g.moveTo(424, 160); g.quadraticCurveTo(512, 124, 612, 178); }, 60); dot(g, 'red', 446, 150, 11, 60);
  },
  turban(g) {
    fill(g, 'white', () => { g.moveTo(404, 176); g.bezierCurveTo(350, 90, 440, 10, 530, 14); g.bezierCurveTo(660, 20, 690, 130, 612, 216); g.quadraticCurveTo(520, 130, 404, 176); }, 10);
    for (let i = 0; i < 5; i++) stroke(g, i % 2 ? 'turq' : 'gold', 10, () => { g.moveTo(404 + i * 6, 168 - i * 26); g.quadraticCurveTo(520 + i * 8, 100 - i * 24, 628 - i * 6, 190 - i * 32); }, 50);
    dot(g, 'red', 452, 98, 17, 60);
    fill(g, 'white', () => { g.moveTo(596, 200); g.bezierCurveTo(640, 260, 620, 340, 668, 440); g.lineTo(612, 440); g.bezierCurveTo(580, 350, 600, 280, 570, 220); g.closePath(); }, -20);
  },
};

const FRINGE = (g, x1, x2, y, n, h = 34) => { for (let i = 0; i < n; i++) fill(g, i % 2 ? 'gold' : 'white', () => g.roundRect(x1 + ((x2 - x1) / n) * i, y, (x2 - x1) / n - 3, h, 6), 20, 2); };
/** Left and right edge of a robe at a height. */
const robe = (hem, wide = 0) => (y) => { const t = Math.max(0, (y - 850) / (1500 - 850)); return [404 - t * (56 + wide), 624 + t * (70 + wide)].map((x) => (y > hem ? x : x)); };
function gown(g, { hem, cloth, trim, wide = 0 }) {
  const edge = robe(hem, wide), [l, r] = edge(hem);
  fill(g, cloth, () => { g.moveTo(452, 402); g.bezierCurveTo(400, 420, 376, 470, 386, 560); g.lineTo(404, 850); g.lineTo(l, hem); g.quadraticCurveTo((l + r) / 2, hem + 26, r, hem); g.lineTo(624, 850); g.lineTo(642, 560); g.bezierCurveTo(652, 470, 620, 415, 592, 402); g.quadraticCurveTo(520, 440, 452, 402); }, 0, 7);
  // folds
  for (let i = 1; i < 7; i++) stroke(g, 'deep', 4, () => { g.moveTo(404 + i * 31, 890); g.lineTo(l + ((r - l) / 7) * i, hem - 60); });
  FRINGE(g, l, r, hem - 26, Math.round((r - l) / 22), 40);
  stroke(g, trim, 20, () => { g.moveTo(l + 4, hem - 48); g.lineTo(r - 4, hem - 48); }, 50);
  // sash and belt
  stroke(g, trim, 44, () => { g.moveTo(600, 424); g.lineTo(410, 800); }, 30);
  for (let i = 0; i < 5; i++) dot(g, 'gold', 582 - i * 40, 462 + i * 80, 12, 60);
  stroke(g, 'red', 46, () => { g.moveTo(398, 852); g.lineTo(630, 852); }, 30);
  stroke(g, 'gold', 8, () => { g.moveTo(396, 828); g.lineTo(632, 828); g.moveTo(396, 876); g.lineTo(632, 876); }, 60);
  rosette(g, 460, 852, 26);
  fill(g, 'red', closed([560, 876], [606, 876], [622, 1060], [570, 1060]), 20); FRINGE(g, 570, 624, 1056, 4, 30);
}

export const BODY = {
  /** Babylon: short work robe. */
  mason: (g) => gown(g, { hem: 1130, cloth: 'white', trim: 'turq' }),
  /** Uruk: bare chest and a fleece skirt. */
  scribe(g) {
    fill(g, 'gold', () => { g.moveTo(452, 402); g.bezierCurveTo(396, 420, 380, 480, 392, 580); g.lineTo(414, 850); g.lineTo(618, 850); g.lineTo(640, 580); g.bezierCurveTo(650, 470, 620, 415, 592, 402); g.quadraticCurveTo(520, 440, 452, 402); }, 0, 7);
    stroke(g, 'deep', 4, () => { g.moveTo(420, 610); g.quadraticCurveTo(470, 640, 520, 606); g.moveTo(436, 700); g.lineTo(500, 706); });
    for (let i = 0; i < 9; i++) { const a = 0.35 + (i / 8) * 2.4; dot(g, i % 2 ? 'lapis' : 'red', 520 + Math.cos(a) * 92, 430 + Math.sin(a) * 74, 14, 60); }
    for (let row = 5; row >= 0; row--) {
      const y = 860 + row * 78, t = row / 6, l = 404 - t * 60, r = 626 + t * 66, n = 7 + (row >> 1);
      for (let i = 0; i < n; i++) { const w = (r - l) / n, x = l + i * w; fill(g, 'white', () => { g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w * 0.86, y + 72); g.lineTo(x + w * 0.5, y + 98); g.lineTo(x + w * 0.14, y + 72); g.closePath(); }, row % 2 ? 0 : 30, 5); }
    }
    stroke(g, 'red', 44, () => { g.moveTo(402, 852); g.lineTo(630, 852); }, 40); stroke(g, 'gold', 8, () => { g.moveTo(402, 830); g.lineTo(630, 830); }, 60);
  },
  /** Baghdad: long coat. */
  scholar(g) {
    gown(g, { hem: 1390, cloth: 'turq', trim: 'gold', wide: 20 });
    fill(g, 'white', () => { g.moveTo(470, 410); g.lineTo(520, 640); g.lineTo(566, 410); g.quadraticCurveTo(518, 440, 470, 410); }, 20);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) rosette(g, 440 + i * 80 - r * 6 + (r % 2) * 30, 1000 + r * 110, 24);
  },
  /** Hammurabi's day: wrapped robe. */
  carver(g) {
    gown(g, { hem: 1390, cloth: 'white', trim: 'red' });
    for (let i = 0; i < 5; i++) stroke(g, 'gold', 9, () => { g.moveTo(404 - i * 6, 940 + i * 86); g.quadraticCurveTo(520, 990 + i * 86, 628 + i * 8, 930 + i * 86); }, 40);
  },
  /** Others: a young worker, a traveller, a student. */
  youth: (g) => gown(g, { hem: 1130, cloth: 'turq', trim: 'red' }),
  traveller: (g) => gown(g, { hem: 1390, cloth: 'red', trim: 'gold', wide: 14 }),
  student: (g) => gown(g, { hem: 1390, cloth: 'white', trim: 'lapis' }),
};
const HEADS = { mason: ['cone', true], scribe: ['band', true], scholar: ['turban', true], carver: ['brim', true], youth: ['band', false], traveller: ['fillet', false], student: ['turban', false] };

const wrist = (g, y) => { for (const [d, c] of [[0, 'gold'], [18, 'red'], [36, 'gold']]) stroke(g, c, 13, () => { g.moveTo(42, y + d); g.lineTo(98, y + d); }, 60); };
/** Shoulder (70,50) to elbow (70,300). Box 140 x 360. */
export const upperArm = (sleeve) => (g) => {
  fill(g, 'gold', () => { g.moveTo(22, 60); g.bezierCurveTo(14, 160, 30, 240, 34, 306); g.arc(70, 306, 36, Math.PI, 0, true); g.bezierCurveTo(112, 230, 128, 150, 118, 60); g.arc(70, 60, 48, 0, Math.PI, true); }, 30);
  if (sleeve) { fill(g, sleeve, () => { g.moveTo(14, 60); g.lineTo(18, 236); g.lineTo(124, 236); g.lineTo(126, 60); g.arc(70, 60, 56, 0, Math.PI, true); }, 45, 6); stroke(g, 'gold', 14, () => { g.moveTo(18, 224); g.lineTo(122, 224); }, 70); }
  else stroke(g, 'red', 14, () => { g.moveTo(24, 170); g.lineTo(118, 170); }, 70);
};
/** Elbow (70,50) to wrist (70,250). Box 140 x 300. */
export const foreArm = (sleeve) => (g) => {
  fill(g, 'gold', () => { g.moveTo(34, 50); g.lineTo(46, 254); g.lineTo(96, 254); g.bezierCurveTo(108, 160, 108, 110, 106, 50); g.arc(70, 50, 36, 0, Math.PI, true); }, 45);
  if (sleeve) fill(g, sleeve, () => { g.moveTo(20, 40); g.lineTo(18, 190); g.quadraticCurveTo(70, 212, 126, 186); g.lineTo(120, 40); g.arc(70, 44, 50, 0, Math.PI, true); }, 55, 6);
  wrist(g, 200);
};
/** Wrist (65,30). A closed hand and an open one, 130 x 150. */
const fist = (g) => { fill(g, 'gold', () => g.roundRect(28, 18, 74, 72, 28), 65); for (let i = 0; i < 3; i++) stroke(g, 'deep', 4, () => { g.moveTo(32, 40 + i * 15); g.lineTo(66, 40 + i * 15); }); };
const palm = (g) => { fill(g, 'gold', () => g.roundRect(38, 16, 54, 112, 24), 65); fill(g, 'gold', () => g.ellipse(34, 58, 11, 27, 0.5, 0, P), 75); for (let i = 0; i < 3; i++) stroke(g, 'deep', 3, () => { g.moveTo(52 + i * 13, 76); g.lineTo(52 + i * 13, 122); }); };
/** Hip (85,50) to knee (85,300). Box 170 x 350. */
const upperLeg = (g) => fill(g, 'gold', () => { g.moveTo(26, 50); g.bezierCurveTo(26, 170, 46, 240, 50, 300); g.arc(85, 302, 36, Math.PI, 0, true); g.bezierCurveTo(132, 220, 148, 150, 144, 50); g.arc(85, 50, 59, 0, Math.PI, true); }, 10);
/** Knee (75,40) to ankle (75,246). Box 150 x 290. */
const lowerLeg = (g) => { fill(g, 'gold', () => { g.moveTo(40, 40); g.bezierCurveTo(44, 110, 50, 180, 52, 252); g.arc(75, 252, 24, Math.PI, 0, true); g.bezierCurveTo(112, 180, 134, 100, 110, 40); g.arc(75, 40, 35, 0, Math.PI, true); }, 20); stroke(g, 'red', 12, () => { g.moveTo(48, 214); g.lineTo(106, 214); }, 60); };
/** Ankle (130,30), sole at y 80. Box 200 x 100. */
const sole = (g) => { fill(g, 'gold', () => { g.moveTo(106, 22); g.bezierCurveTo(96, 44, 60, 48, 30, 62); g.quadraticCurveTo(14, 72, 24, 78); g.lineTo(160, 78); g.quadraticCurveTo(170, 50, 156, 22); g.arc(131, 24, 25, 0, Math.PI, true); }, 30); stroke(g, 'red', 10, () => { g.moveTo(22, 82); g.lineTo(162, 82); g.moveTo(70, 50); g.lineTo(104, 78); }, 50); };

/** Horse and rider without legs, reins or arm. Box 1700 x 1640, ground at 1610. */
export const rider = (g) => {
  g.save(); g.translate(0, 270);
  // tail
  for (let i = 0; i < 7; i++) stroke(g, i % 2 ? 'deep' : 'lapis', 26, () => { g.moveTo(1200, 668 + i * 7); g.bezierCurveTo(1330 + i * 8, 560 + i * 40, 1420 - i * 6, 760 + i * 20, 1520 - i * 42, 960 + i * 14); }, 20 + (i % 2) * 40);
  fill(g, 'white', () => {
    g.moveTo(1215, 660); g.bezierCurveTo(1120, 580, 1010, 600, 900, 615); g.bezierCurveTo(790, 625, 700, 600, 640, 560); g.bezierCurveTo(600, 460, 545, 360, 446, 300);
    g.lineTo(432, 236); g.lineTo(398, 296); g.bezierCurveTo(362, 326, 332, 380, 300, 430); g.bezierCurveTo(268, 478, 232, 510, 224, 545); g.bezierCurveTo(220, 578, 246, 594, 276, 582);
    g.bezierCurveTo(312, 566, 342, 562, 368, 542); g.bezierCurveTo(402, 526, 428, 508, 446, 476); g.bezierCurveTo(462, 560, 450, 640, 470, 720); g.bezierCurveTo(484, 806, 540, 862, 610, 884);
    g.bezierCurveTo(750, 925, 900, 925, 1010, 890); g.bezierCurveTo(1060, 872, 1090, 884, 1130, 904); g.bezierCurveTo(1236, 884, 1296, 780, 1215, 660);
  }, 0, 8);
  // muscle lines, face
  stroke(g, 'deep', 5, () => { g.moveTo(1050, 660); g.bezierCurveTo(1010, 740, 1030, 830, 1090, 876); g.moveTo(640, 640); g.bezierCurveTo(570, 700, 560, 790, 600, 860); g.moveTo(446, 476); g.bezierCurveTo(420, 440, 420, 400, 440, 372); });
  dot(g, 'deep', 366, 396, 15, 60); dot(g, 'deep', 244, 546, 8, 0); stroke(g, 'deep', 5, () => { g.moveTo(236, 572); g.lineTo(286, 562); });
  // mane
  for (let i = 0; i < 13; i++) { const t = i / 12, x = 440 + t * 190, y = 306 + t * 226; stroke(g, i % 2 ? 'deep' : 'lapis', 20, () => { g.moveTo(x, y); g.quadraticCurveTo(x + 40, y + 20, x + 30 + (i % 3) * 8, y + 104); }, 40); }
  stroke(g, 'lapis', 18, () => { g.moveTo(436, 290); g.quadraticCurveTo(400, 300, 384, 350); }, 60);
  // bridle and breast strap, with tassels
  stroke(g, 'red', 14, () => { g.moveTo(292, 446); g.lineTo(346, 552); g.moveTo(404, 318); g.lineTo(412, 512); g.moveTo(300, 452); g.lineTo(408, 370); }, 60);
  stroke(g, 'red', 22, () => { g.moveTo(462, 690); g.quadraticCurveTo(590, 740, 720, 690); g.moveTo(960, 690); g.quadraticCurveTo(1110, 740, 1236, 730); }, 50);
  for (const [x, y] of [[500, 706], [560, 722], [620, 724], [1020, 712], [1090, 724], [1160, 732]]) { rosette(g, x, y, 22); fill(g, 'gold', closed([x - 9, y + 22], [x + 9, y + 22], [x + 13, y + 72], [x - 13, y + 72]), 30, 3); }
  // saddle cloth
  fill(g, 'turq', closed([690, 600], [990, 606], [1010, 850], [676, 850]), 30, 7); stroke(g, 'gold', 14, closed([712, 622], [970, 626], [986, 828], [698, 828]), 60); FRINGE(g, 676, 1010, 844, 16, 40);
  for (const x of [770, 910]) rosette(g, x, 770, 34);
  // reins
  stroke(g, 'red', 10, () => { g.moveTo(330, 530); g.quadraticCurveTo(520, 640, 690, 520); }, 60);
  g.restore();
  // cloak behind, then the rider
  g.save(); g.translate(320, 30);
  fill(g, 'lapis', () => { g.moveTo(590, 410); g.bezierCurveTo(700, 480, 760, 640, 930, 700); g.bezierCurveTo(880, 760, 820, 760, 780, 800); g.bezierCurveTo(740, 820, 690, 860, 610, 850); g.closePath(); }, -10, 7);
  for (let i = 0; i < 4; i++) stroke(g, 'gold', 7, () => { g.moveTo(606, 470 + i * 60); g.bezierCurveTo(690, 560 + i * 50, 740, 660 + i * 30, 850 - i * 24, 720 + i * 26); }, 40);
  fill(g, 'white', () => { g.moveTo(452, 402); g.bezierCurveTo(400, 420, 376, 470, 388, 560); g.lineTo(404, 880); g.lineTo(636, 880); g.lineTo(642, 560); g.bezierCurveTo(652, 470, 620, 415, 592, 402); g.quadraticCurveTo(520, 440, 452, 402); }, 0, 7);
  stroke(g, 'turq', 40, () => { g.moveTo(600, 424); g.lineTo(416, 800); }, 30); for (let i = 0; i < 5; i++) dot(g, 'gold', 584 - i * 38, 460 + i * 78, 12, 60);
  // seated leg and boot
  fill(g, 'white', () => { g.moveTo(400, 840); g.lineTo(640, 850); g.bezierCurveTo(640, 950, 560, 990, 480, 1000); g.lineTo(440, 1130); g.lineTo(350, 1120); g.lineTo(364, 940); g.closePath(); }, 30, 7);
  fill(g, 'red', () => { g.moveTo(346, 1096); g.lineTo(446, 1106); g.lineTo(440, 1236); g.lineTo(300, 1240); g.quadraticCurveTo(276, 1206, 344, 1190); g.closePath(); }, 40, 6);
  stroke(g, 'gold', 12, () => { g.moveTo(346, 1104); g.lineTo(446, 1114); g.moveTo(290, 1250); g.lineTo(446, 1248); }, 70);
  stroke(g, 'red', 46, () => { g.moveTo(400, 846); g.lineTo(634, 846); }, 40); rosette(g, 460, 846, 26);
  head(g, 'turban'); g.restore();
};
/** Horse leg, upper (80,40)-(80,300) and lower with hoof (80,40)-(80,310). Boxes 160 x 340. */
export const thigh = (g) => fill(g, 'white', () => { g.moveTo(22, 40); g.bezierCurveTo(20, 150, 46, 220, 50, 300); g.arc(80, 302, 30, Math.PI, 0, true); g.bezierCurveTo(118, 220, 146, 150, 140, 40); g.arc(81, 44, 59, 0, Math.PI, true); }, 10, 7);
export const shin = (g) => {
  fill(g, 'white', () => { g.moveTo(50, 40); g.lineTo(60, 230); g.lineTo(44, 262); g.lineTo(106, 262); g.lineTo(100, 230); g.lineTo(112, 40); g.arc(81, 40, 31, 0, Math.PI, true); }, 10, 7);
  fill(g, 'gold', closed([44, 258], [106, 258], [112, 318], [28, 318]), 40); stroke(g, 'red', 16, () => { g.moveTo(58, 220); g.lineTo(102, 220); }, 60);
};

/** The poet's arm and reed pen, carried like a spear. Box 180 x 1500. */
const lance = (g) => {
  fill(g, 'gold', () => g.roundRect(59, 60, 24, 1230, 10), 20); for (let i = 0; i < 6; i++) stroke(g, 'red', 12, () => { g.moveTo(56, 420 + i * 150); g.lineTo(86, 420 + i * 150); }, 60);
  fill(g, 'white', () => { g.moveTo(48, 1280); g.lineTo(94, 1280); g.quadraticCurveTo(92, 1380, 71, 1470); g.quadraticCurveTo(50, 1380, 48, 1280); }, 40); stroke(g, 'deep', 5, () => { g.moveTo(71, 1370); g.lineTo(71, 1465); });
  foreArm(null)(g); g.save(); g.translate(5, 220); fist(g); g.restore();
};

/** Atlas layouts: [draw, x, y, width, height, shift x, shift y]. Must match src/components/three/figure.ts */
const person = (name) => {
  const [hat, beard] = HEADS[name], long = name === 'scholar' ? 'turq' : name === 'student' ? 'white' : null;
  const sleeve = { mason: 'white', scholar: 'turq', carver: 'white', youth: 'turq', traveller: 'red', student: 'white' }[name] ?? null;
  return [
    [BODY[name], 0, 0, 480, 1080, -280, -380], [(g) => head(g, hat, beard), 490, 0, 360, 530, -335, 0],
    [upperArm(sleeve), 860, 0, 140, 360], [foreArm(long), 860, 370, 140, 300], [fist, 860, 680, 130, 150], [palm, 860, 840, 130, 150],
    [upperLeg, 490, 540, 170, 350], [lowerLeg, 670, 540, 150, 290], [sole, 490, 900, 200, 100],
  ];
};
export const FIGURES = {
  ...Object.fromEntries(Object.keys(HEADS).map((name) => [name, person(name)])),
  rider: [[rider, 0, 0, 1700, 1640], [upperArm('white'), 1700, 0, 140, 360], [lance, 1860, 0, 180, 1500], [thigh, 1700, 380, 160, 340], [shin, 1700, 740, 160, 340]],
};
export const figure = (name) => (g) => {
  for (const [draw, x, y, w, h, dx = 0, dy = 0] of FIGURES[name]) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x + dx, y + dy); draw(g); g.restore(); }
};
export { head, fill, stroke, dot, rosette, tone, closed, PAINT };
