import * as THREE from "three";
import { mix, type Kit } from "../kit";
import { matter, merge, type Part } from "../matter";
import { drape, part, tube, type Point } from "./shapes";

const smooth = (from: number, to: number, value: number): number => THREE.MathUtils.smoothstep(value, from, to);

/** Masgouf: a carp split down the back, opened flat like a book, and stood on two stakes before the fire. */
const FLESH = new THREE.Color("#bf7f3d");
const FAT = new THREE.Color("#dda761");
const CRISP = new THREE.Color("#6e3314");
const CHAR = new THREE.Color("#170c07");
const SKIN = new THREE.Color("#57503f");
/** From the root of the tail up to the lips, half its greatest width, and where the head begins. */
const LOW = 0.32;
const LONG = 0.68;
const HALF = 0.255;
const NECK = 0.79;

/** Half the width of the opened fish, `t` of the way from tail to lips. */
const wide = (t: number, hand: number): number => {
  const body = 0.028 + (HALF - 0.028) * Math.sin(Math.PI * Math.min(t / NECK, 1) ** 0.9 * 0.78) ** 1.15;
  // two half heads lie open side by side, broad at the gills and blunt at the lips
  const head = 0.135 * Math.sqrt(Math.max(0, 1 - ((Math.max(t, NECK) - NECK) / (1.015 - NECK)) ** 2.6));
  return mix(body, head, smooth(NECK - 0.02, NECK + 0.02, t)) * (1 + 0.018 * Math.sin(t * 22 + hand * 2) + 0.01 * Math.sin(t * 53 + hand));
};
const ribbing = (side: number, t: number): number => Math.sin((t * LONG + side * 0.07) * 78);

function surfaceAt(t: number, across: number, isFront: boolean): Point {
  const side = Math.abs(across);
  // it curls toward the heat; the flesh is thick beside the spine and thin at the belly
  const curl = 0.075 * side ** 2.4;
  const thick = 0.026 * Math.sqrt(Math.max(0, 1 - side ** 4)) * (0.55 + 0.75 * Math.min(1, side * 4) * (1 - side * 0.6)) * Math.min(1, t * 6 + 0.3);
  const rib = ribbing(side, t) * 0.0028 * (1 - smooth(NECK - 0.05, NECK, t)) * Math.min(1, side * 5) * (1 - side ** 4);
  // the lips part in the middle
  const parted = 0.055 * smooth(0.86, 1, t) * (1 - side) ** 2;
  return [across * wide(t, Math.sign(across)), LOW + t * LONG - parted, curl + (isFront ? thick + rib : -0.012 * (1 - side ** 4))];
}

/** Gold where the fat runs, brown along the ribs, black at the thin edge. */
function browned(across: number, t: number, colour: THREE.Color): THREE.Color {
  const side = Math.abs(across);
  const patch = 0.5 + 0.26 * Math.sin(across * 5.3 + 1) * Math.sin(t * 8.1) + 0.24 * Math.sin(across * 11 - t * 17 + 2);
  const rib = 0.5 - 0.5 * ribbing(side, t);
  return colour.copy(FLESH).lerp(FAT, (1 - patch) * 0.6 * (1 - side))
    .lerp(CRISP, Math.min(1, patch * 0.5 + rib * 0.32 * Math.min(1, side * 3) + side ** 3 * 0.55))
    .lerp(CHAR, Math.min(0.9, smooth(0.8, 1.02, side + patch * 0.1) + smooth(0.7, 0.95, patch) * 0.35 + smooth(NECK - 0.03, NECK + 0.03, t + 0.03 * side) * (0.62 + 0.25 * patch)));
}

/** A sheet of rows (tail to head) and columns (side to side), coloured point by point. */
function sheet(rows: number, columns: number, isFront: boolean, colourAt: typeof browned): THREE.BufferGeometry {
  const place = (column: number) => (isFront ? column * 2 - 1 : 1 - column * 2);
  const geometry = merge([part(drape(rows, columns, (row, column) => surfaceAt(row, place(column), isFront)), "clay", "#ffffff")]);
  const [at, tint, colour] = [geometry.getAttribute("position"), geometry.getAttribute("tint"), new THREE.Color()];
  for (let i = 0; i < at.count; i++) {
    const t = (at.getY(i) - LOW) / LONG;
    const { r, g, b } = colourAt(at.getX(i) / wide(t, Math.sign(at.getX(i))), t, colour);
    tint.setXYZ(i, r, g, b);
  }
  return geometry;
}

function rest(): Part[] {
  const top = LOW + LONG * NECK;
  const tail = Array.from({ length: 15 }, (_, i) => {
    const s = i / 7 - 1;
    const fork = 0.1 + 0.055 * Math.abs(s);
    return part(tube([[s * 0.02, LOW + 0.015, 0.006], [s * 0.055, LOW - fork * 0.5, 0.008], [s * 0.105, LOW - fork, 0.014]], (t) => 0.0075 * (1 - t * 0.55), 4), "clay", i % 2 ? "#2a1509" : "#40210f");
  });
  // the backbone stays in one half, a low knuckled ridge, browned like the rest
  const spine = part(tube(Array.from({ length: 25 }, (_, i): Point => [0.004, LOW + (i / 24) * (LONG * NECK - 0.01), 0.0125]), (t) => 0.005 + 0.0014 * Math.sin(t * 150), 6), "clay", "#9a6231");
  // a dark slit where each gill was
  const gills = [-1, 1].map((hand) => part(tube([[hand * 0.03, top + 0.012, 0.02], [hand * 0.075, top + 0.004, 0.03], [hand * 0.112, top + 0.026, 0.034]], (t) => 0.0055 * Math.sin(Math.PI * (0.12 + t * 0.76)), 5), "clay", "#0c0604"));
  // each stake goes in under the skin and comes out again above
  const stakes = [-0.105, 0.105].flatMap((x) => [
    part(tube([[x * 1.12, -0.03, -0.022], [x, LOW + 0.1, -0.016], [x, top - 0.02, -0.02], [x * 0.98, top + 0.27, -0.024]], (t) => (t > 0.97 ? 0.003 : 0.0105), 7), "wood", "#6f4c2c"),
    part(tube([[x, LOW + 0.19, 0.012], [x, LOW + 0.22, 0.036], [x, LOW + 0.31, 0.036], [x, LOW + 0.34, 0.012]], 0.0095, 6), "wood", "#5d3e23"),
  ]);
  return [...tail, spine, ...gills, ...stakes];
}

/** Fish on stakes. They share one body; each has three meshes, all of the one material. */
export function makeFish(kit: Kit, count: number): readonly THREE.Group[] {
  const [rows, columns] = kit.small ? [24, 16] : [60, 36];
  const back = (across: number, t: number, colour: THREE.Color) => colour.copy(SKIN).lerp(CHAR, 0.4 + 0.2 * Math.sin(across * 14) * Math.sin(t * 30));
  const shapes = [sheet(rows, columns, true, browned), sheet(Math.round(rows / 3), columns, false, back), merge(rest())];
  return Array.from({ length: count }, () => new THREE.Group().add(...shapes.map((shape) => new THREE.Mesh(shape, matter(kit)))));
}
