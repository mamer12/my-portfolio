// Everything the figures handle, packed into one picture. The layout is written to src/components/three/props.json.
import { P } from './frieze.js';
import { fill, stroke, dot, rosette, tone, closed } from './figures.js';
const rect = (g, name, x, y, w, h, r = 6, lift = 0) => fill(g, name, () => g.roundRect(x, y, w, h, r), lift);
const lines = (g, x, y, w, n, step, name = 'deep') => { for (let i = 0; i < n; i++) stroke(g, name, 6, () => { g.moveTo(x, y + i * step); g.lineTo(x + w * (0.65 + ((i * 7) % 4) / 10), y + i * step); }, 0); };
const wedges = (g, x, y, columns, rows, sx, sy) => { for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) { const a = x + c * sx, b = y + r * sy; if ((r * 5 + c * 3) % 7 !== 0) fill(g, 'deep', (r + c) % 2 ? closed([a, b], [a + 16, b], [a + 8, b + 26]) : closed([a, b + 4], [a, b + 20], [a + 26, b + 12]), -60, 0); } };

/** name: [width, height, draw] */
export const PROPS = {
  /** Round reed boat of the Tigris, tarred and roped. */
  quffa: [560, 250, (g) => {
    fill(g, 'gold', () => { g.moveTo(14, 40); g.bezierCurveTo(10, 190, 130, 240, 280, 240); g.bezierCurveTo(430, 240, 550, 190, 546, 40); g.closePath(); }, -50, 8);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 15 - r * 2; i++) stroke(g, i % 2 ? 'deep' : 'gold', 10, () => { const x = 34 + r * 34 + i * 35; g.moveTo(x, 76 + r * 40); g.lineTo(x + 20, 106 + r * 40); }, i % 2 ? 0 : 20);
    rect(g, 'red', 4, 18, 552, 36, 18, 30); for (let i = 0; i < 9; i++) dot(g, 'gold', 40 + i * 60, 36, 11, 50);
  }],
  paddle: [90, 620, (g) => { rect(g, 'gold', 37, 6, 16, 440, 8, 10); fill(g, 'white', () => { g.moveTo(37, 420); g.lineTo(53, 420); g.bezierCurveTo(96, 480, 84, 580, 45, 612); g.bezierCurveTo(6, 580, -6, 480, 37, 420); }, 10); stroke(g, 'red', 10, () => { g.moveTo(24, 480); g.lineTo(66, 480); }, 40); }],
  wheel: [280, 280, (g) => {
    g.beginPath(); g.arc(140, 140, 112, 0, P); g.lineWidth = 36; g.strokeStyle = tone('gold', -20); g.stroke();
    for (let i = 0; i < 6; i++) stroke(g, 'gold', 20, () => { const a = (i / 6) * P; g.moveTo(140, 140); g.lineTo(140 + Math.cos(a) * 104, 140 + Math.sin(a) * 104); }, 10);
    for (let i = 0; i < 18; i++) dot(g, 'white', 140 + Math.cos((i / 18) * P) * 114, 140 + Math.sin((i / 18) * P) * 114, 8, 40);
    dot(g, 'red', 140, 140, 36, 30); dot(g, 'white', 140, 140, 15, 50);
  }],
  beam: [900, 90, (g) => { rect(g, 'gold', 20, 32, 860, 26, 12, 0); for (const x of [24, 876]) dot(g, 'gold', x, 45, 20, 30); rosette(g, 450, 45, 40); }],
  pan: [300, 400, (g) => { for (const x of [20, 280, 150]) stroke(g, 'gold', 7, () => { g.moveTo(150, 14); g.lineTo(x, 292); }); dot(g, 'red', 150, 16, 13, 40); fill(g, 'gold', () => { g.moveTo(8, 286); g.lineTo(292, 286); g.bezierCurveTo(280, 360, 220, 392, 150, 392); g.bezierCurveTo(80, 392, 20, 360, 8, 286); }, 10, 7); }],
  silver: [130, 90, (g) => { for (const [x, y] of [[8, 46], [66, 46], [37, 6]]) { rect(g, 'white', x, y, 56, 38, 8, 40); stroke(g, 'lapis', 5, () => { g.moveTo(x + 12, y + 19); g.lineTo(x + 44, y + 19); }); } }],
  brick: [130, 72, (g) => { rect(g, 'gold', 4, 4, 122, 64, 10, -10); stroke(g, 'red', 6, () => { g.moveTo(30, 26); g.lineTo(100, 26); g.moveTo(30, 46); g.lineTo(80, 46); }); }],
  slab: [240, 96, (g) => { rect(g, 'red', 4, 4, 232, 88, 8, -20); for (let i = 0; i < 6; i++) stroke(g, 'gold', 5, () => { g.moveTo(24 + i * 36, 28); g.lineTo(44 + i * 36, 66); }, 0); }],
  handseal: [70, 140, (g) => { rect(g, 'lapis', 10, 26, 50, 88, 10, 0); wedges(g, 18, 40, 2, 3, 20, 24); rect(g, 'gold', 4, 6, 62, 26, 10, 40); rect(g, 'gold', 4, 108, 62, 26, 10, 40); }],
  tablet: [190, 230, (g) => { rect(g, 'gold', 6, 6, 178, 218, 30, -40); wedges(g, 28, 34, 5, 6, 28, 30); }],
  envelope: [150, 110, (g) => { rect(g, 'white', 5, 5, 140, 100, 26, 0); wedges(g, 24, 24, 4, 1, 26, 30); stroke(g, 'red', 12, () => { g.moveTo(10, 70); g.lineTo(140, 70); }, 20); dot(g, 'gold', 75, 70, 15, 50); }],
  sheet: [260, 340, (g) => { rect(g, 'white', 6, 6, 248, 328, 8, 20); stroke(g, 'gold', 10, () => g.rect(24, 24, 212, 292), 20); lines(g, 50, 70, 160, 8, 30); }],
  cover: [260, 340, (g) => { rect(g, 'red', 4, 4, 252, 332, 12, 0); stroke(g, 'gold', 12, () => g.rect(26, 26, 208, 288), 40); rosette(g, 130, 170, 62); for (const x of [54, 206]) for (const y of [54, 286]) dot(g, 'gold', x, y, 14, 50); }],
  mark: [90, 70, (g) => { stroke(g, 'turq', 20, () => { g.moveTo(14, 36); g.lineTo(36, 56); g.lineTo(76, 14); }, 40); }],
  tube: [380, 70, (g) => { rect(g, 'gold', 6, 16, 368, 38, 10, 0); for (const x of [6, 130, 250, 344]) rect(g, 'red', x, 8, 26, 54, 8, 30); }],
  star: [300, 300, (g) => { for (let k = 0; k < 2; k++) for (let i = 0; i < 8; i++) { if (i % 2 !== k) continue; const a = (i / 8) * P, c = (r, d) => [150 + Math.sin(a + d) * r, 150 - Math.cos(a + d) * r]; fill(g, k ? 'gold' : 'white', closed(c(144, 0), c(54, 0.36), c(30, 0), c(54, -0.36)), 20); } dot(g, 'red', 150, 150, 24, 40); }],
  jar: [230, 330, (g) => { fill(g, 'gold', () => { g.moveTo(74, 26); g.lineTo(156, 26); g.bezierCurveTo(152, 70, 226, 110, 220, 190); g.bezierCurveTo(214, 270, 170, 322, 115, 322); g.bezierCurveTo(60, 322, 16, 270, 10, 190); g.bezierCurveTo(4, 110, 78, 70, 74, 26); }, -30, 8); rect(g, 'gold', 60, 10, 110, 26, 10, 30); stroke(g, 'turq', 18, () => { g.moveTo(16, 150); g.quadraticCurveTo(115, 182, 214, 150); }, 30); for (let i = 0; i < 5; i++) dot(g, 'white', 36 + i * 40, 212 + Math.sin((i / 4) * Math.PI) * 12, 12, 30); }],
  lid: [150, 90, (g) => { fill(g, 'white', () => { g.moveTo(10, 78); g.bezierCurveTo(14, 10, 136, 10, 140, 78); g.closePath(); }, 0); stroke(g, 'red', 12, () => { g.moveTo(14, 70); g.lineTo(136, 70); }, 40); dot(g, 'lapis', 75, 40, 16, 40); }],
  sluice: [420, 420, (g) => { for (const x of [6, 354]) { rect(g, 'gold', x, 10, 60, 400, 8, 0); for (let i = 0; i < 3; i++) rosette(g, x + 30, 80 + i * 120, 24); } rect(g, 'gold', 0, 4, 420, 46, 8, 30); }],
  board: [300, 330, (g) => { for (let i = 0; i < 5; i++) rect(g, 'red', 4, 6 + i * 64, 292, 58, 6, -20); for (const x of [50, 250]) stroke(g, 'gold', 16, () => { g.moveTo(x, 10); g.lineTo(x, 320); }, 40); }],
  boat: [460, 430, (g) => {
    rect(g, 'gold', 222, 16, 16, 320, 6, 10); fill(g, 'white', () => { g.moveTo(90, 50); g.lineTo(380, 50); g.quadraticCurveTo(420, 170, 392, 262); g.lineTo(84, 262); g.quadraticCurveTo(118, 160, 90, 50); }, 10, 7);
    for (let i = 0; i < 3; i++) stroke(g, 'red', 12, () => { g.moveTo(104, 100 + i * 52); g.quadraticCurveTo(260, 118 + i * 52, 402, 100 + i * 52); }, 20);
    fill(g, 'gold', () => { g.moveTo(6, 250); g.bezierCurveTo(50, 330, 90, 330, 230, 330); g.bezierCurveTo(370, 330, 410, 330, 454, 250); g.bezierCurveTo(440, 400, 380, 420, 230, 420); g.bezierCurveTo(80, 420, 20, 400, 6, 250); }, -20, 8); for (let i = 0; i < 6; i++) dot(g, 'turq', 100 + i * 52, 372, 13, 40);
  }],
  moon: [220, 220, (g) => { fill(g, 'white', () => { g.arc(110, 110, 100, -1.1, 2.2); g.bezierCurveTo(130, 170, 190, 90, 156, 20); }, 20); }],
  dune: [640, 210, (g) => { fill(g, 'gold', () => { g.moveTo(4, 204); g.bezierCurveTo(120, 60, 220, 20, 330, 110); g.bezierCurveTo(420, 60, 540, 90, 636, 204); g.closePath(); }, -20, 6); for (let i = 0; i < 4; i++) stroke(g, 'white', 6, () => { g.moveTo(70 + i * 40, 190 - i * 6); g.bezierCurveTo(200 + i * 30, 90 + i * 24, 300, 120 + i * 20, 420 + i * 30, 180); }, 0); }],
  sword: [150, 520, (g) => { fill(g, 'white', () => { g.moveTo(58, 400); g.bezierCurveTo(60, 260, 40, 120, 110, 8); g.bezierCurveTo(110, 160, 96, 290, 96, 400); g.closePath(); }, 30); rect(g, 'gold', 20, 392, 114, 26, 12, 40); rect(g, 'red', 60, 418, 34, 74, 8, 20); dot(g, 'gold', 77, 500, 17, 50); }],
  spear: [90, 620, (g) => { rect(g, 'gold', 38, 110, 14, 500, 6, 0); fill(g, 'white', closed([45, 4], [76, 84], [45, 132], [14, 84]), 30); stroke(g, 'red', 14, () => { g.moveTo(30, 150); g.lineTo(60, 150); g.moveTo(30, 176); g.lineTo(60, 176); }, 30); }],
  scroll: [280, 340, (g) => { rect(g, 'white', 34, 20, 212, 300, 4, 10); lines(g, 62, 76, 150, 7, 32); for (const y of [4, 300]) { rect(g, 'gold', 6, y, 268, 36, 16, 40); } }],
  pen: [70, 520, (g) => { rect(g, 'gold', 24, 6, 22, 420, 9, 20); for (let i = 0; i < 3; i++) stroke(g, 'red', 10, () => { g.moveTo(20, 90 + i * 110); g.lineTo(50, 90 + i * 110); }, 40); fill(g, 'white', () => { g.moveTo(16, 416); g.lineTo(54, 416); g.quadraticCurveTo(50, 470, 35, 514); g.quadraticCurveTo(20, 470, 16, 416); }, 30); }],
  stylus: [50, 250, (g) => { fill(g, 'white', closed([13, 6], [37, 6], [35, 214], [25, 244], [15, 214]), 20); stroke(g, 'red', 8, () => { g.moveTo(12, 170); g.lineTo(38, 170); }, 50); }],
  chisel: [60, 250, (g) => { rect(g, 'turq', 13, 6, 34, 160, 8, 20); fill(g, 'white', closed([11, 160], [49, 160], [44, 244], [16, 244]), 30); }],
  mallet: [160, 240, (g) => { rect(g, 'gold', 66, 60, 28, 176, 8, 10); rect(g, 'red', 8, 6, 144, 84, 14, 20); }],
  compass: [130, 250, (g) => { stroke(g, 'gold', 15, () => { g.moveTo(65, 26); g.lineTo(18, 238); g.moveTo(65, 26); g.lineTo(112, 238); }, 30); dot(g, 'red', 65, 28, 21, 40); }],
};

const WIDTH = 2048, GAP = 10;
/** Rows of similar height. */
export function layout() {
  const names = Object.keys(PROPS).sort((a, b) => PROPS[b][1] - PROPS[a][1]), boxes = {};
  let x = 0, y = 0, row = 0;
  for (const name of names) { const [w, h] = PROPS[name]; if (x + w > WIDTH) { x = 0; y += row + GAP; row = 0; } boxes[name] = [x, y, w, h]; x += w + GAP; row = Math.max(row, h); }
  return { size: [WIDTH, y + row], boxes };
}
export const props = (g) => { for (const [name, [x, y, w, h]] of Object.entries(layout().boxes)) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); PROPS[name][2](g); g.restore(); } };

/** The site's front door: one leaf, its half of the star at the right edge. 900 x 1400. */
export const door = (g) => {
  rect(g, 'deep', 0, 0, 900, 1400, 0, 0);
  for (let r = 0; r < 28; r++) for (let c = -1; c < 8; c++) { const n = (r * 7 + c * 13 + r * c) % 9; fill(g, n === 4 ? 'turq' : n % 2 ? 'lapis' : 'deep', () => g.roundRect(c * 126 + (r % 2) * 63 + 3, r * 50 + 3, 120, 44, 6), ((r * 31 + c * 17) % 5) * 12 - 24, 4); }
  for (const y of [70, 1230]) { rect(g, 'deep', 0, y, 900, 100, 0, -30); for (const s of [0, 88]) rect(g, 'gold', 0, y + s, 900, 14, 2, 30); for (let i = 0; i < 9; i++) rosette(g, 50 + i * 100, y + 51, 36); }
  rect(g, 'gold', 0, 0, 40, 1400, 0, 0); for (let i = 0; i < 14; i++) dot(g, 'red', 20, 50 + i * 100, 11, 40);
  // star of Ishtar, split by the join
  const X = 900, Y = 700, c = (r, a) => [X + Math.sin(a) * r, Y - Math.cos(a) * r];
  g.beginPath(); g.arc(X, Y, 452, 0, P); g.fillStyle = tone('deep', -40); g.fill();
  for (const r of [452, 356]) { g.beginPath(); g.arc(X, Y, r, 0, P); g.lineWidth = 18; g.strokeStyle = tone('gold', 40); g.stroke(); }
  for (let i = 0; i < 24; i++) { const [x, y] = c(404, ((i + 0.5) / 24) * P); rosette(g, x, y, 34); }
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * P; for (let k = -1; k <= 1; k++) stroke(g, 'turq', 13, () => { for (let r = 110; r <= 325; r += 6) { const [x, y] = c(r, a), w = Math.sin(r / 16) * 10 + k * 28; g[r === 110 ? 'moveTo' : 'lineTo'](x + Math.cos(a) * w, y + Math.sin(a) * w); } }, 30); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * P; fill(g, 'gold', closed(c(338, a), c(126, a + 0.36), c(60, a), c(126, a - 0.36)), 40, 7); stroke(g, 'deep', 4, () => { g.moveTo(...c(90, a)); g.lineTo(...c(320, a)); }); }
  dot(g, 'white', X, Y, 84, 30); dot(g, 'red', X, Y, 46, 50);
  rect(g, 'gold', 884, 0, 16, 1400, 0, 20);
};
