// Artwork for the other scenes: clay tablets, astrolabe plates, a carved stone, a gilded verse.
import { P, poly, dot, line, ring, cut, rosette, ink } from './frieze.js';
const CUNE = '"Noto Sans Cuneiform"', LATIN = 'Alexandria', ARABIC = '"Aref Ruqaa"';

/** A clay tablet, 1000 x 1240. The number is pressed large; ruled rows of tallies follow it. */
export const tablet = (signs, seed) => (g) => {
  let r = seed * 9301;
  const next = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  ink(g, 'white');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const size = signs.length > 3 ? 138 : signs.length > 2 ? 190 : 270;
  g.font = `${size}px ${CUNE}`;
  const step = 800 / signs.length;
  signs.forEach((sign, i) => g.fillText(sign, 100 + step * (i + 0.5), 300));
  for (let row = 0; row < 6; row++) {
    const y = 520 + row * 104;
    line(g, 5, [90, y], [910, y]);
    for (let x = 125; x < 890; ) {
      const kind = next();
      if (kind < 0.18) { dot(g, x + 14, y + 52, 17); x += 58; }
      else if (kind < 0.32) x += 40;
      else if (kind < 0.62) { poly(g, [[x, y + 24], [x + 30, y + 24], [x + 15, y + 84]]); x += 40; }
      else if (kind < 0.84) { poly(g, [[x, y + 38], [x, y + 66], [x + 62, y + 52]]); x += 76; }
      else { poly(g, [[x + 34, y + 26], [x, y + 52], [x + 34, y + 80], [x + 22, y + 52]]); x += 52; }
    }
  }
  line(g, 5, [90, 1144], [910, 1144]);
};

/** Astrolabe, base plate: degree scale, altitude circles, azimuth arcs. 1400 square. */
export const mater = (g) => {
  const C = 700;
  ink(g, 'gold');
  ring(g, C, C, 684, 10); ring(g, C, C, 612, 6); ring(g, C, C, 560, 6);
  for (let i = 0; i < 360; i++) {
    const a = (i / 360) * P, inner = i % 10 === 0 ? 616 : i % 5 === 0 ? 640 : 656;
    line(g, i % 10 === 0 ? 6 : 3, [C + Math.cos(a) * inner, C + Math.sin(a) * inner], [C + Math.cos(a) * 678, C + Math.sin(a) * 678]);
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * P;
    line(g, 5, [C + Math.cos(a) * 562, C + Math.sin(a) * 562], [C + Math.cos(a) * 610, C + Math.sin(a) * 610]);
  }
  g.save(); g.beginPath(); g.arc(C, C, 556, 0, P); g.clip();
  ring(g, C, C, 370, 6); ring(g, C, C, 236, 6);
  for (let k = 0; k < 13; k++) ring(g, C, 560 - k * 5, 440 - k * 34, 4);
  for (let k = -6; k <= 6; k++) if (k) { const R = 900 / Math.abs(k) + 260; ring(g, C + Math.sign(k) * R, 520, R, 3); }
  line(g, 4, [C, 144], [C, 1256]); line(g, 4, [144, C], [1256, C]);
  g.restore();
};

/** Astrolabe, star map: a pierced plate. White is metal. 1400 square. */
export const rete = (g) => {
  const C = 700;
  ink(g, 'gold');
  ring(g, C, C, 520, 38); ring(g, C, 580, 250, 34); dot(g, C, C, 62);
  line(g, 30, [C - 520, C], [C + 520, C]); line(g, 26, [C, C - 505], [C, C + 505]);
  const STARS = [[30, 400], [62, 330], [108, 410], [140, 300], [158, 430], [205, 400], [232, 300], [300, 330], [328, 420], [345, 250], [20, 210], [180, 210]];
  for (const [deg, r] of STARS) {
    const a = (deg / 360) * P, x = C + Math.cos(a) * r, y = C + Math.sin(a) * r, b = a + 1.1;
    g.lineWidth = 15; g.beginPath(); g.moveTo(C + Math.cos(a - 0.25) * 505, C + Math.sin(a - 0.25) * 505);
    g.quadraticCurveTo(C + Math.cos(a - 0.12) * (r + 40), C + Math.sin(a - 0.12) * (r + 40), x, y); g.stroke();
    poly(g, [[x + Math.cos(b) * 58, y + Math.sin(b) * 58], [x + Math.cos(b + 2.3) * 22, y + Math.sin(b + 2.3) * 22], [x, y], [x + Math.cos(b - 2.3) * 22, y + Math.sin(b - 2.3) * 22]]);
    dot(g, x, y, 17);
  }
  cut(g, () => { for (let i = 0; i < 12; i++) { const a = (i / 12) * P; dot(g, C + Math.cos(a) * 250, 580 + Math.sin(a) * 250, 7); } dot(g, C, C, 24); });
};

/** Eight-pointed stars and crosses, a repeating Baghdad pattern. 1024 square. */
export const girih = (g) => {
  const N = 2, S = 1024 / N;
  ink(g, 'gold'); g.lineJoin = 'miter';
  const star = (x, y, r, w) => {
    for (const turn of [0, P / 8]) {
      g.lineWidth = w; g.beginPath();
      for (let i = 0; i < 4; i++) { const a = turn + P / 8 + (i / 4) * P; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
      g.closePath(); g.stroke();
    }
  };
  for (let i = -1; i <= N; i++) for (let j = -1; j <= N; j++) {
    const x = (i + 0.5) * S, y = (j + 0.5) * S;
    star(x, y, S * 0.5, 16); star(x, y, S * 0.2, 9);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * P; line(g, 9, [x + Math.cos(a) * S * 0.2, y + Math.sin(a) * S * 0.2], [x + Math.cos(a) * S * 0.383, y + Math.sin(a) * S * 0.383]); }
    star(x + S / 2, y + S / 2, S * 0.1, 9);
  }
};

/** The stone: the real toolkit, cut in rows. 1400 x 2600. */
export const stele = (groups) => (g) => {
  ink(g, 'white'); g.textBaseline = 'middle';
  // the sun over the text
  const X = 700, Y = 250;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * P, c = (r, d) => [X + Math.sin(a + d) * r, Y - Math.cos(a + d) * r]; poly(g, [c(150, 0), c(58, 0.36), c(44, 0), c(58, -0.36)]); }
  ring(g, X, Y, 176, 10); dot(g, X, Y, 30);
  const band = 2040 / groups.length;
  groups.forEach((items, b) => {
    const top = 490 + b * band;
    line(g, 6, [110, top], [1290, top]);
    g.textAlign = 'left'; g.font = `500 74px ${LATIN}`;
    const words = items.map((word) => ({ word, w: g.measureText(word).width }));
    const rows = [[]]; let used = 0;
    for (const item of words) { if (used + item.w > 1170) { rows.push([]); used = 0; } rows[rows.length - 1].push(item); used += item.w + 60; }
    const gap = Math.min(112, (band - 40) / rows.length);
    rows.forEach((row, i) => { let x = 120; const y = top + 30 + gap * (i + 0.5);
      row.forEach(({ word, w }, k) => { g.fillText(word, x, y + 4); x += w + 30; if (k < row.length - 1) { poly(g, [[x - 9, y - 14], [x + 9, y - 14], [x, y + 18]]); } x += 30; }); });
  });
  line(g, 6, [110, 2530], [1290, 2530]);
};

/** Al-Mutanabbi's line, gilded inside a tooled frame. 2000 x 1100. */
export const verse = (lines) => (g) => {
  ink(g, 'gold');
  for (const [m, w] of [[36, 12], [150, 9]]) { g.lineWidth = w; g.strokeRect(m, m, 2000 - 2 * m, 1100 - 2 * m); }
  for (let x = 93; x <= 1910; x += 1814 / 18) for (const y of [93, 1007]) rosette(g, x, y, 34);
  for (let y = 93 + 914 / 9; y < 1000; y += 914 / 9) for (const x of [93, 1907]) rosette(g, x, y, 34);
  ink(g, 'gold'); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  lines.forEach((text, i) => { let size = 230; do { size -= 4; g.font = `700 ${size}px ${ARABIC}`; } while (g.measureText(text).width > 1500); g.fillText(text, 1000, 480 + i * 300); });
};

/** The rosette band that runs under every scene. A tile of 384 x 144. */
export const band = (g) => {
  ink(g, 'gold'); line(g, 11, [-20, 14], [404, 14]); line(g, 11, [-20, 130], [404, 130]);
  for (let i = 0; i < 4; i++) rosette(g, 48 + i * 96, 72, 40);
};

/**
 * Which word of the verse each point of its picture belongs to, and in which order the pen makes the last word.
 * Red: the number of the word times 25. Green: when the pen passes, 0 to 255. Every point near a letter has them.
 */
export const verseWords = (lines, canvas) => {
  const [W, H] = [1000, 550], n = W * H, word = new Uint8Array(n), when = new Float32Array(n);
  let count = 0;
  lines.forEach((text, row) => {
    const [, m] = canvas(8, 8); m.direction = 'rtl';
    let size = 230; do { size -= 4; m.font = `700 ${size}px ${ARABIC}`; } while (m.measureText(text).width > 1500);
    const parts = text.split(' '), right = 1000 + m.measureText(text).width / 2;
    parts.forEach((part, k) => {
      const before = k ? m.measureText(`${parts.slice(0, k).join(' ')} `).width : 0, [, g] = canvas(W, H);
      g.scale(W / 2000, H / 1100); g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.font = m.font; g.fillStyle = '#fff';
      g.fillText(part, right - before, 480 + row * 300);
      const ink = g.getImageData(0, 0, W, H).data; count++;
      for (let i = 0; i < n; i++) if (ink[i * 4 + 3] > 90) word[i] = count;
    });
  });
  // the pieces of the last word that hang together, each followed from where the pen comes down
  const seen = new Uint8Array(n), pieces = [];
  for (let i = 0; i < n; i++) if (word[i] === count && !seen[i]) {
    const piece = [i]; seen[i] = 1;
    for (let k = 0; k < piece.length; k++) for (const d of [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) { const j = piece[k] + d; if (word[j] === count && !seen[j]) { seen[j] = 1; piece.push(j); } }
    pieces.push(piece);
  }
  const edge = (piece) => piece.reduce((far, i) => Math.max(far, i % W), 0), big = Math.max(...pieces.map((piece) => piece.length));
  // letters first, from the right; dots and vowel marks after them
  const isMark = (piece) => piece.length < big * 0.09;
  pieces.sort((a, b) => isMark(a) - isMark(b) || edge(b) - edge(a));
  const long = [];
  let total = 0;
  for (const piece of pieces) {
    const own = new Set(piece), far = new Map(), high = (i) => (i % W) - ((i / W) | 0) * 0.6;
    const first = piece.reduce((best, i) => (high(i) > high(best) ? i : best), piece[0]);
    let front = [first], step = 0; far.set(first, 0);
    while (front.length) { const next = []; step++; for (const i of front) for (const d of step % 2 ? [1, -1, W, -W] : [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) { const j = i + d; if (own.has(j) && !far.has(j)) { far.set(j, step); next.push(j); } } front = next; }
    for (const [i, at] of far) when[i] = total + at;
    total += step + 14; long.push(step);
  }
  for (let i = 0; i < n; i++) when[i] /= total;
  // grow every letter outward, so its soft edge belongs to it as well
  let front = []; for (let i = 0; i < n; i++) if (word[i]) front.push(i);
  for (let k = 0; k < 16; k++) { const next = []; for (const i of front) for (const j of [i + 1, i - 1, i + W, i - W]) if (j >= 0 && j < n && !word[j]) { word[j] = word[i]; when[j] = when[i]; next.push(j); } front = next; }
  const [out, g] = canvas(W, H), image = g.createImageData(W, H);
  for (let i = 0; i < n; i++) image.data.set([word[i] * 25, when[i] * 255, 0, 255], i * 4);
  g.putImageData(image, 0, 0);
  return out.toDataURL('image/png');
};
