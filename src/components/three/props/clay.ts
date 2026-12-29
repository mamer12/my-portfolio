import * as THREE from "three";
import { join, seeded, type Flat } from "./shapes";

/** Writing in clay: every wedge is a real hollow, pressed by the corner of a reed. */

/** One press of the reed, pointing down: a broad head and a tail. In units of its own length. */
const WEDGE: readonly Flat[] = [[-0.3, 0.5], [0.3, 0.5], [0.09, 0.12], [0, -0.5], [-0.09, 0.12]];
/** A corner of the reed only. */
const HOOK: readonly Flat[] = [[-0.34, 0], [0.18, 0.34], [0.04, 0], [0.18, -0.34]];

type Press = readonly [x: number, y: number, size: number, turn: number, isHook?: boolean];
/** A few signs, each drawn in a square one unit wide. */
const SIGNS: readonly (readonly Press[])[] = [
  [[-0.2, 0, 0.8, 0], [0.22, 0, 0.8, 0]],
  [[-0.05, 0.24, 0.72, Math.PI / 2], [-0.05, -0.18, 0.72, Math.PI / 2]],
  [[-0.24, 0, 0.6, 0, true], [0.2, 0, 0.82, 0]],
  [[-0.24, 0.18, 0.42, 0], [0.24, 0.18, 0.42, 0], [0, -0.28, 0.7, Math.PI / 2]],
  [[-0.25, 0.2, 0.44, 0, true], [-0.25, -0.24, 0.44, 0, true], [0.2, 0, 0.8, 0]],
  [[0, 0.3, 0.76, Math.PI / 2], [-0.2, -0.2, 0.5, 0], [0.2, -0.2, 0.5, 0]],
];

export interface Lines {
  readonly rows: number;
  readonly columns: number;
  /** Middle and size of the written part. */
  readonly at: Flat;
  readonly size: Flat;
  readonly seed: number;
  readonly deep: number;
  /** Lines drawn between the rows. */
  readonly ruled?: boolean;
}
interface Hollow {
  readonly edge: readonly Flat[];
  readonly bottom: Flat;
  readonly deep: number;
}

/** The hollows of some lines of writing. */
export function written({ rows, columns, at: [cx, cy], size: [w, h], seed, deep, ruled = false }: Lines): readonly Hollow[] {
  const random = seeded(seed);
  const [cw, ch] = [w / columns, h / rows];
  const unit = Math.min(cw, ch) * 0.86;
  const signs = Array.from({ length: rows * columns }, (_, i): readonly Hollow[] => {
    const [column, row] = [i % columns, Math.floor(i / columns)];
    // the last line stops where the words end
    if (row === rows - 1 && column > columns * 0.6) return [];
    const [ox, oy] = [cx - w / 2 + (column + 0.5) * cw, cy + h / 2 - (row + 0.5) * ch];
    return SIGNS[Math.floor(random() * SIGNS.length)].map(([x, y, size, turn, isHook]) => {
      const angle = turn + (random() - 0.5) * 0.12;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const put = ([px, py]: Flat): Flat => [ox + (x + (px * c - py * s) * size) * unit, oy + (y + (px * s + py * c) * size) * unit];
      return { edge: (isHook ? HOOK : WEDGE).map(put), bottom: put(isHook ? [-0.02, 0] : [0, 0.3]), deep: deep * (0.8 + random() * 0.4) };
    });
  }).flat();
  if (!ruled) return signs;
  const rules = Array.from({ length: rows - 1 }, (_, i): Hollow => {
    const y = cy + h / 2 - (i + 1) * ch;
    const thin = ch * 0.03;
    return { edge: [[cx - w / 2, y - thin], [cx + w / 2, y - thin], [cx + w / 2, y + thin], [cx - w / 2, y + thin]], bottom: [cx, y], deep: deep * 0.25 };
  });
  return [...signs, ...rules];
}

interface Lump {
  readonly edge: number;
  /** How far the face swells in the middle. */
  readonly swell?: number;
  /** 2 is an oval, higher is squarer. */
  readonly square?: number;
  readonly hollows?: readonly Hollow[];
  readonly seed?: number;
}

const ROUND = 40;
/** How much further forward the swollen face is at a point. */
export const swellAt = (x: number, y: number, w: number, h: number, swell: number): number =>
  swell * Math.max(0, 1 - ((2 * x) / w) ** 2) * Math.max(0, 1 - ((2 * y) / h) ** 2);

/** A pat of clay with rounded sides, a swollen face, and writing pressed into it. */
export function lump(w: number, h: number, d: number, { edge, swell = 0, square = 7, hollows = [], seed = 0 }: Lump): THREE.BufferGeometry {
  const random = seeded(seed);
  const [p1, p2] = [random() * 6, random() * 6];
  const outline = Array.from({ length: ROUND }, (_, i): Flat => {
    const angle = (i / ROUND) * Math.PI * 2 + Math.PI / ROUND;
    // most of the points fall on the corners, where the line bends
    const share = (value: number) => Math.sign(value) * Math.abs(value) ** (2 / square);
    const [c, s] = [share(Math.cos(angle)), share(Math.sin(angle))];
    const uneven = 1 + 0.012 * Math.sin(angle * 3 + p1) + 0.008 * Math.sin(angle * 5 + p2);
    return [((c * w) / 2) * uneven, ((s * h) / 2) * uneven];
  });
  const rise = (x: number, y: number) => swellAt(x, y, w, h, swell);
  const inset = ([x, y]: Flat, by: number): Flat => [x * (1 - (2 * by) / w), y * (1 - (2 * by) / h)];
  // the sides: a quarter round to the front, straight, a quarter round to the back
  const turns = [0, 0.5, 1].map((t) => t * Math.PI * 0.5);
  const rows = [...turns.map((a) => [a, 1] as const).reverse(), ...turns.map((a) => [a, -1] as const)];
  const side: number[] = [];
  const out: number[] = [];
  const faces: number[] = [];
  rows.forEach(([a, way], k) => outline.forEach((point, i) => {
    const [x, y] = inset(point, edge * (1 - Math.cos(a)));
    side.push(x, y, way * (d / 2 - edge + edge * Math.sin(a)) + (way > 0 ? rise(x, y) * Math.sin(a) : 0));
    const away = (value: number, across: number) => (Math.sign(value) * Math.abs((2 * value) / across) ** (square - 1)) / across;
    const [px, py] = [away(point[0], w), away(point[1], h)];
    const long = Math.hypot(px, py) || 1;
    const lean = Math.cos(a);
    out.push((px / long) * lean, (py / long) * lean, way * Math.sin(a));
    if (k === 0) return;
    const [b, c, e] = [k * ROUND + i, (k - 1) * ROUND + i, (i + 1) % ROUND];
    faces.push(c, b, (k - 1) * ROUND + e, b, k * ROUND + e, (k - 1) * ROUND + e);
  }));
  const sides = new THREE.BufferGeometry();
  sides.setAttribute("position", new THREE.Float32BufferAttribute(side, 3));
  sides.setAttribute("normal", new THREE.Float32BufferAttribute(out, 3));
  sides.setIndex(faces);

  const inner = outline.map((point) => inset(point, edge));
  const line = (points: readonly Flat[]) => points.map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape(line(inner));
  shape.holes = hollows.map(({ edge: hole }) => new THREE.Path(line(hole)));
  const front = new THREE.ShapeGeometry(shape, 1);
  const at = front.getAttribute("position");
  const normal = front.getAttribute("normal");
  const upright = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    const [x, y] = [at.getX(i), at.getY(i)];
    at.setZ(i, d / 2 + rise(x, y));
    upright.set((8 * swell * x) / w ** 2 * Math.max(0, 1 - (2 * y / h) ** 2), (8 * swell * y) / h ** 2 * Math.max(0, 1 - (2 * x / w) ** 2), 1).normalize();
    normal.setXYZ(i, upright.x, upright.y, upright.z);
  }
  const back = new THREE.ShapeGeometry(new THREE.Shape(line(inner)), 1).rotateY(Math.PI).translate(0, 0, -d / 2);

  const pits: number[] = [];
  for (const { edge: hole, bottom: [bx, by], deep } of hollows) {
    hole.forEach(([x, y], i) => {
      const [nx, ny] = hole[(i + 1) % hole.length];
      pits.push(x, y, d / 2 + rise(x, y), nx, ny, d / 2 + rise(nx, ny), bx, by, d / 2 + rise(bx, by) - deep);
    });
  }
  if (pits.length === 0) return join(sides, front, back);
  const pit = new THREE.BufferGeometry();
  pit.setAttribute("position", new THREE.Float32BufferAttribute(pits, 3));
  pit.computeVertexNormals();
  // whichever way round the outline was drawn, a hollow faces the viewer
  const facing = pit.getAttribute("normal");
  for (let i = 0; i < facing.count; i++) if (facing.getZ(i) < 0) facing.setXYZ(i, -facing.getX(i), -facing.getY(i), -facing.getZ(i));
  return join(sides, front, back, pit);
}
