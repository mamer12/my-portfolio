import * as THREE from "three";
import { block, bend, join, plate, ring, rod, rope, seeded, strokes, turned, type Flat, type Point } from "./shapes";
import { lump, swellAt, written } from "./clay";
import type { Part } from "../matter";
import type { Maker } from "./vessels";

/** Clay, paper, leather and ink. */
const INK = "#23170f";
const PAGE = "#e2d1a8";
const TABLETS = ["#b98a5c", "#a87749", "#c0966a"] as const;

export const tablet: Maker = (w, h, copy) => [{
  geometry: lump(w * 0.97, h * 0.97, w * 0.2, {
    edge: w * 0.075, swell: w * 0.03, seed: copy, square: 6,
    hollows: written({ rows: 6, columns: 5, at: [0, 0], size: [w * 0.8, h * 0.82], seed: copy * 7 + 3, deep: w * 0.032, ruled: true }),
  }),
  stuff: "clay",
  tint: TABLETS[copy % TABLETS.length],
}];

/** A letter inside its own clay envelope: the address above, a seal rolled across, two witnesses below. */
export const envelope: Maker = (w, h, copy) => letter(w, h, copy, 0.27);
/** The envelope before anyone has signed it. */
export const blank: Maker = (w, h) => letter(w, h, 0, 0.4).slice(0, 1);
/** What a seal leaves on it, figure by figure from left to right, so it can appear as the seal rolls. */
export const imprint: Maker = (w, h) => letter(w, h, 0, 0.4, true).slice(1);

function letter(w: number, h: number, copy: number, share: number, apart = false): readonly Part[] {
  const strip = h * share;
  const random = seeded(copy + 11);
  // what a cylinder seal leaves behind: a raised row of standing figures between two lines
  const figures = Array.from({ length: 9 }, (_, i) => {
    const x = w * (-0.36 + i * 0.09);
    const high = strip * (0.72 + random() * 0.16);
    return join(
      new THREE.SphereGeometry(strip * 0.1, 6, 4).translate(x, high * 0.5, 0),
      rod([x, -high * 0.56, 0], [x, high * 0.34, 0], strip * 0.15, strip * 0.06, 5),
      rod([x, high * 0.2, 0], [x + strip * 0.24, high * (0.1 + random() * 0.4), 0], strip * 0.045, strip * 0.035, 4),
    );
  });
  const [wide, tall, deep, swell] = [w * 0.98, h * 0.97, w * 0.21, w * 0.028];
  const low = -h * 0.02;
  /** Lays something on the swollen face. */
  const lay = (shape: THREE.BufferGeometry) => {
    const at = shape.getAttribute("position");
    for (let i = 0; i < at.count; i++) at.setZ(i, at.getZ(i) * 0.5 + deep / 2 + swellAt(at.getX(i), at.getY(i) + low, wide, tall, swell));
    return shape.translate(0, low, 0);
  };
  const line = (y: number) => rope(Array.from({ length: 9 }, (_, i): Point => [w * (-0.4 + i * 0.1), y, 0]), w * 0.007, 10, 5);
  return [
    {
      geometry: lump(wide, tall, deep, {
        edge: w * 0.085, swell, seed: copy + 5, square: 4.6,
        hollows: [
          ...written({ rows: 2, columns: 8, at: [0, h * (0.2 + share * 0.26)], size: [w * 0.74, h * (0.35 - share * 0.33)], seed: copy + 20, deep: w * 0.02 }),
          ...written({ rows: 1, columns: 14, at: [w * 0.02, -h * (0.2 + share * 0.36)], size: [w * 0.7, h * 0.13], seed: copy + 31, deep: w * 0.018 }),
        ],
      }),
      stuff: "clay",
      tint: "#c79f70",
    },
    ...(apart ? figures.map((figure) => ({ geometry: lay(figure), stuff: "clay" as const, tint: "#cfa97b" })) : [{ geometry: lay(join(...figures, line(strip * 0.62), line(-strip * 0.62))), stuff: "clay" as const, tint: "#cfa97b" }]),
  ];
}

/** Lines of flowing script, written from right to left. */
export function script(w: number, h: number, rows: number, seed: number): THREE.BufferGeometry {
  const random = seeded(seed);
  const row = h / rows;
  const lines: Flat[][] = [];
  for (let k = 0; k < rows; k++) {
    const base = h / 2 - (k + 0.62) * row;
    let x = w / 2;
    // the last line is centred and short
    const end = k === rows - 1 ? 0 : -w / 2;
    while (x > end + w * 0.05) {
      const long = Math.min(w * (0.05 + random() * 0.11), x - end);
      const kind = random();
      const teeth = Math.max(2, Math.round(long / (row * 0.22)));
      const word = Array.from({ length: teeth * 2 + 1 }, (_, i): Flat => [x - (long * i) / (teeth * 2), base + (i % 2 ? row * 0.09 * random() : 0)]);
      // most words end in a bowl under the line
      if (kind > 0.35) for (const [dx, dy] of [[0.1, -0.12], [0.24, -0.17], [0.38, -0.1], [0.42, 0.02]]) word.push([x - long - row * (dx - 0.1), base + row * dy]);
      lines.push(word);
      for (let n = 0; n < (long > w * 0.09 ? 2 : 1); n++) {
        const at = x - long * random();
        const tall = row * (0.36 + random() * 0.14);
        lines.push([[at + row * 0.03, base + tall], [at, base + tall * 0.5], [at - row * 0.02, base]]);
      }
      const dot = x - long * (0.2 + random() * 0.6);
      const up = random() < 0.5 ? row * 0.24 : -row * 0.24;
      lines.push([[dot + row * 0.035, base + up], [dot - row * 0.035, base + up - row * 0.03]]);
      x -= long + w * 0.022;
    }
  }
  return strokes(lines, row * 0.045);
}

const frame = (w: number, h: number, thick: number, high: number) =>
  plate([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], high, high * 0.25, [[[-w / 2 + thick, -h / 2 + thick], [-w / 2 + thick, h / 2 - thick], [w / 2 - thick, h / 2 - thick], [w / 2 - thick, -h / 2 + thick]]]);

/** A page of a manuscript: ruled in gold, a little swollen, one corner lifting. */
export const sheet: Maker = (w, h, copy) => {
  const [columns, rows] = [8, 9];
  const curl = (x: number, y: number) => {
    const corner = Math.max(0, (Math.abs(x) / w + -y / h) - 0.62);
    return w * (0.012 * Math.cos((x / w) * Math.PI) + corner * corner * 0.9);
  };
  const lay = (shape: THREE.BufferGeometry, lift: number) => {
    const at = shape.getAttribute("position");
    for (let i = 0; i < at.count; i++) at.setZ(i, at.getZ(i) + curl(at.getX(i), at.getY(i)) + lift);
    return shape;
  };
  const leaf = bend(block(w * 0.985, h * 0.985, w * 0.012, { edge: w * 0.003, cuts: [columns, rows, 1] }), (x, y, z) => [x + Math.sin(y * 31 / h) * w * 0.0014, y + Math.sin(x * 23 / w) * w * 0.0018, z + curl(x, y)]);
  const ink = w * 0.0105;
  return [
    { geometry: leaf, stuff: "paper", tint: PAGE },
    { geometry: lay(script(w * 0.68, h * 0.72, 9, copy * 5 + 2), ink), stuff: "paper", tint: INK },
    { geometry: lay(new THREE.PlaneGeometry(w * 0.68, h * 0.032, 12, 1).translate(0, h * 0.395, 0), ink), stuff: "gold" },
    { geometry: lay(join(...ruled(w * 0.76, h * 0.86, w * 0.006)), ink), stuff: "gold" },
    { geometry: lay(join(...ruled(w * 0.79, h * 0.885, w * 0.0025)), ink), stuff: "paper", tint: "#1e3f7a" },
  ];
};
/** Four thin lines round the text, cut short enough to follow the swell of the page. */
function ruled(w: number, h: number, thick: number): readonly THREE.BufferGeometry[] {
  const flat = (x: number, y: number, long: number, tall: number) => new THREE.PlaneGeometry(long, tall, long > tall ? 10 : 1, long > tall ? 1 : 10).translate(x, y, 0);
  return [flat(0, h / 2, w + thick, thick), flat(0, -h / 2, w + thick, thick), flat(w / 2, 0, thick, h), flat(-w / 2, 0, thick, h)];
}

/** A binding of tooled leather: a pointed medallion in the middle, a quarter of one in each corner. */
export const cover: Maker = (w, h) => {
  const thick = w * 0.05;
  const face = thick / 2;
  const almond = (rx: number, ry: number): readonly Flat[] => Array.from({ length: 48 }, (_, i): Flat => {
    const angle = (i / 48) * Math.PI * 2;
    const point = 1 + 0.16 * Math.abs(Math.sin(angle)) ** 14;
    const scallop = 1 + 0.035 * Math.abs(Math.sin(angle * 8));
    return [Math.cos(angle) * rx * scallop, Math.sin(angle) * ry * point * scallop];
  });
  const corner = ([sx, sy]: Flat) => plate(([[0, 0], [0.2, 0], [0.175, 0.035], [0.12, 0.05], [0.1, 0.09], [0.05, 0.11], [0.035, 0.165], [0, 0.19]] as const).map(([x, y]): Flat => [sx * (w * 0.4 - x * w), sy * (h * 0.415 - y * w)]), thick * 0.16, thick * 0.04);
  const dots = ring(w * 0.075, w * 0.075, 8).map(([x, y]) => new THREE.SphereGeometry(w * 0.013, 6, 4).translate(x, y, face + thick * 0.1));
  return [
    { geometry: block(w * 0.98, h * 0.985, thick, { edge: thick * 0.4, rough: thick * 0.04, cuts: [3, 3, 1] }), stuff: "leather", tint: "#5a2216" },
    { geometry: join(frame(w * 0.88, h * 0.9, w * 0.012, thick * 0.16), frame(w * 0.835, h * 0.865, w * 0.005, thick * 0.12)).translate(0, 0, face), stuff: "gold" },
    { geometry: join(plate(almond(w * 0.2, h * 0.21), thick * 0.12, thick * 0.03, [almond(w * 0.182, h * 0.192)]), ...([[1, 1], [1, -1], [-1, 1], [-1, -1]] as const).map(corner)).translate(0, 0, face), stuff: "gold" },
    { geometry: join(plate(almond(w * 0.15, h * 0.155), thick * 0.1, thick * 0.03)).translate(0, 0, face), stuff: "leather", tint: "#7a3420" },
    { geometry: join(plate(ring(w * 0.045, w * 0.045, 16), thick * 0.14, thick * 0.03).translate(0, 0, face + thick * 0.05), ...dots), stuff: "gold" },
  ];
};

/** A reader's mark: one stroke down, one up, in green ink that sits on the page. */
export const mark: Maker = (w, h) => {
  const at = (x: number, y: number): Flat => [w * (x - 0.5), h * (0.5 - y)];
  return [{ geometry: plate([at(0.03, 0.5), at(0.1, 0.4), at(0.2, 0.45), at(0.36, 0.72), at(0.6, 0.36), at(0.88, 0.04), at(0.97, 0.07), at(0.93, 0.17), at(0.66, 0.52), at(0.43, 0.94), at(0.33, 0.97), at(0.24, 0.88), at(0.13, 0.64)], w * 0.045, w * 0.018), stuff: "glaze", tint: "#1d7a62" }];
};

/** A roll of paper between two turned sticks. The text runs across, as in a long letter. */
export const scroll: Maker = (w, h, copy) => {
  const r = h * 0.052;
  const stick = (y: number) => turned([[0, -w * 0.5], [r * 0.7, -w * 0.498], [r * 0.95, -w * 0.485], [r * 0.6, -w * 0.462], [r * 0.45, -w * 0.45], [r * 0.45, w * 0.45], [r * 0.6, w * 0.462], [r * 0.95, w * 0.485], [r * 0.7, w * 0.498], [0, w * 0.5]], 10).rotateZ(Math.PI / 2).translate(0, y, 0);
  /** Paper wound a few times round the stick. */
  const wound = (y: number) => turned([[r * 0.5, -w * 0.41], [r * 0.93, -w * 0.408], [r, -w * 0.4], [r, w * 0.4], [r * 0.93, w * 0.408], [r * 0.5, w * 0.41]], 14).rotateZ(Math.PI / 2).translate(0, y, 0);
  const [top, foot] = [h * 0.44, -h * 0.44];
  const hang = (y: number) => r * 0.9 - h * 0.05 * Math.sin(((y - foot) / (top - foot)) * Math.PI);
  const lay = (shape: THREE.BufferGeometry, lift: number) => bend(shape, (x, y, z) => [x, y, z + hang(y) + lift]);
  return [
    { geometry: lay(block(w * 0.8, h * 0.88, w * 0.008, { edge: w * 0.002, cuts: [1, 10, 1] }), 0), stuff: "paper", tint: PAGE },
    { geometry: lay(script(w * 0.64, h * 0.66, 8, copy * 3 + 9), w * 0.006), stuff: "paper", tint: INK },
    { geometry: join(wound(top), wound(foot)), stuff: "paper", tint: "#d3bd8d" },
    { geometry: join(stick(top), stick(foot)), stuff: "wood", tint: "#6b3f20" },
  ];
};

/** A cylinder seal: lapis between two gold caps, its picture cut round the side. */
export const handseal: Maker = (w, h) => {
  const y = (share: number) => h * (0.5 - share);
  const r = w * 0.38;
  const cap = (way: number) => turned(([[0, 0.5], [0.28, 0.5], [0.34, 0.488], [0.4, 0.475], [1.12, 0.462], [1.2, 0.44], [1.2, 0.41], [1.1, 0.392], [1, 0.385]] as const).map(([x, at]): Flat => [x * r, at * h]), 20).scale(1, way, 1);
  const random = seeded(4);
  // three columns of wedges beside a standing king
  const signs = Array.from({ length: 24 }, (_, i) => {
    const [column, row] = [i % 4, Math.floor(i / 4)];
    const size = h * 0.085;
    return plate(([[-0.32, 0.5], [0.32, 0.5], [0.07, 0.1], [0, -0.5], [-0.07, 0.1]] as const).map(([x, up]): Flat => [x * size, up * size]), w * 0.02, w * 0.004)
      .rotateZ(random() < 0.45 ? Math.PI / 2 : 0).translate(0, h * (0.27 - row * 0.108), r * 0.995).rotateY(0.12 + column * 0.29);
  });
  const king = join(
    new THREE.SphereGeometry(w * 0.06, 8, 5).translate(0, h * 0.21, 0),
    rod([0, -h * 0.29, 0], [0, h * 0.14, 0], w * 0.1, w * 0.055, 6),
    rod([0, h * 0.1, 0], [w * 0.13, h * 0.17, 0], w * 0.022, w * 0.018, 5),
  ).scale(1, 1, 0.4).translate(0, 0, r * 0.985).rotateY(-0.5);
  return [
    { geometry: turned([[r, y(0.88)], [r * 1.01, y(0.5)], [r, y(0.12)]], 24), stuff: "glaze", tint: "#16337f" },
    { geometry: join(cap(1), cap(-1)), stuff: "gold" },
    { geometry: join(...signs, king), stuff: "gold" },
  ];
};
