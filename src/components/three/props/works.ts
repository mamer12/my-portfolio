import * as THREE from "three";
import { lump, written } from "./clay";
import { block, chain, join, plate, ring, rod, rope, turned, turnedAlong, turnedFacing, type Flat, type Point } from "./shapes";
import type { Maker } from "./vessels";

/** The builder's yard, the merchant's bench and the canal. */
const OLD_WOOD = ["#7b532e", "#86592f", "#6f4a2a", "#8d6438", "#785230"] as const;

/** A chariot wheel: six turned spokes, a rim bent from two lengths of wood, a nailed bronze tyre. */
export const wheel: Maker = (w) => {
  const R = w / 2;
  const deep = w * 0.045;
  const rim: readonly Flat[] = [[0.76, -0.8], [0.79, -1], [0.92, -1], [0.92, 1], [0.79, 1], [0.76, 0.8], [0.76, -0.8]];
  const tyre: readonly Flat[] = [[0.9, -1.12], [0.985, -1.12], [1, -0.9], [1, 0.9], [0.985, 1.12], [0.915, 1.16], [0.9, 1.1]];
  const at = (line: readonly Flat[], sides: number) => turnedFacing(line.map(([x, z]): Flat => [x * R, z * deep]), sides);
  const spokes = Array.from({ length: 6 }, (_, i) => turned(([[0.18, 0.052], [0.27, 0.048], [0.42, 0.034], [0.6, 0.032], [0.7, 0.042], [0.78, 0.05]] as const).map(([y, r]): Flat => [r * R, y * R]), 8).rotateZ((i / 6) * Math.PI * 2));
  const nails = ring(R * 0.955, R * 0.955, 18).map(([x, y]) => new THREE.SphereGeometry(R * 0.026, 5, 2, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(x, y, deep * 1.12));
  const straps = ring(R * 0.845, R * 0.845, 6, Math.PI / 6).map(([x, y], i) => block(R * 0.07, R * 0.19, deep * 2.16, { edge: R * 0.01 }).rotateZ((i / 6) * Math.PI * 2 + Math.PI / 6).translate(x, y, 0));
  const collar = (z: number, r: number) => turnedFacing([[r * 0.8 * R, z - R * 0.02], [r * R, z - R * 0.015], [r * R, z + R * 0.015], [r * 0.8 * R, z + R * 0.02]], 18);
  return [
    { geometry: at(rim, 32), stuff: "wood", tint: "#8a5a2e" },
    { geometry: at(tyre, 32), stuff: "bronze", tint: "#a8763f" },
    { geometry: join(...nails), stuff: "gold" },
    { geometry: join(...straps), stuff: "bronze", tint: "#94673a" },
    { geometry: join(...spokes), stuff: "wood", tint: "#9a6a38" },
    { geometry: turnedFacing([[R * 0.12, -deep * 1.9], [R * 0.2, -deep], [R * 0.23, 0], [R * 0.2, deep], [R * 0.14, deep * 2.4], [R * 0.13, deep * 2.6], [0, deep * 2.6]], 20), stuff: "wood", tint: "#6d4323" },
    { geometry: join(collar(deep * 1.15, 0.215), collar(deep * 2.3, 0.158), turnedFacing([[R * 0.085, deep * 2.5], [R * 0.085, deep * 3.1], [R * 0.06, deep * 3.4], [0, deep * 3.5]], 12)), stuff: "bronze" },
  ];
};

/** The beam of a merchant's balance: thin at the ends, a pointer in the middle, an eye at each tip. */
export const beam: Maker = (w, h) => {
  const x = (share: number) => share * w;
  const r = h * 0.13;
  const half: readonly Flat[] = [[r * 1.9, 0], [r * 1.9, 0.02], [r * 1.3, 0.028], [r * 1.35, 0.09], [r * 1.8, 0.1], [r * 1.8, 0.108], [r * 1.25, 0.118], [r * 0.85, 0.4], [r * 1.3, 0.41], [r * 1.3, 0.42], [r * 0.8, 0.43], [r * 0.7, 0.462], [0, 0.466]];
  const line = [...half.map(([y, s]): Flat => [y, -x(s)]).reverse(), ...half.slice(1).map(([y, s]): Flat => [y, x(s)])];
  const eyes = [1, -1].map((side) => new THREE.TorusGeometry(h * 0.16, h * 0.055, 6, 14).translate(side * x(0.4735), 0, 0));
  const petals = Array.from({ length: 12 }, (_, i) => plate([[0, h * 0.1], [h * 0.07, h * 0.24], [h * 0.055, h * 0.36], [0, h * 0.4], [-h * 0.055, h * 0.36], [-h * 0.07, h * 0.24]], h * 0.07, h * 0.02).rotateZ((i / 12) * Math.PI * 2));
  return [
    { geometry: turnedAlong(line, 12), stuff: "bronze", tint: "#b98a4c" },
    { geometry: join(...eyes), stuff: "bronze", tint: "#9a6e3b" },
    { geometry: plate([[-h * 0.06, 0], [h * 0.06, 0], [h * 0.012, h * 1.5], [-h * 0.012, h * 1.5]], h * 0.07, h * 0.02), stuff: "bronze", tint: "#c79a55" },
    { geometry: join(...petals).translate(0, 0, h * 0.27), stuff: "gold" },
    { geometry: turnedFacing([[h * 0.18, -h * 0.4], [h * 0.18, h * 0.3], [h * 0.13, h * 0.37], [0, h * 0.4]], 16), stuff: "bronze" },
  ];
};

/** How far down the box of a pan its rim and its floor are. The scene sets weights down on the floor. */
export const PAN = { ring: 0.035, rim: 0.885, floor: 0.965 } as const;

/** A shallow bronze pan on three chains. */
export const pan: Maker = (w, h) => {
  const y = (share: number) => h * (0.5 - share);
  const R = w * 0.48;
  const depth = (PAN.floor - PAN.rim) * h;
  const thick = w * 0.014;
  const dish = (t: number, out: number): Flat => [(R - out) * Math.sin(t * Math.PI * 0.5) ** 0.85, y(PAN.rim) - (depth - out) * Math.cos(t * Math.PI * 0.5) ** 1.1];
  const steps = [0, 0.15, 0.3, 0.5, 0.7, 0.88, 1];
  const bowl = [...steps.map((t) => dish(t, -thick)), [R + thick * 1.6, y(PAN.rim) + thick * 0.6], [R - thick * 0.4, y(PAN.rim) + thick * 0.9], ...steps.map((t) => dish(t, 0)).reverse()] as readonly Flat[];
  const chains = [0.5, 0.5 + 2.094, 0.5 + 4.189].map((angle) => chain([Math.cos(angle) * w * 0.02, y(0.085), Math.sin(angle) * w * 0.02], [Math.cos(angle) * R * 0.97, y(PAN.rim) + w * 0.015, Math.sin(angle) * R * 0.97], 13, w * 0.0085));
  return [
    { geometry: turned(bowl, 26), stuff: "bronze", tint: "#d8a766" },
    { geometry: join(...chains), stuff: "bronze", tint: "#8f6a3d" },
    { geometry: join(new THREE.TorusGeometry(w * 0.036, w * 0.011, 6, 14).rotateY(0.9).translate(0, y(PAN.ring), 0), turned([[0, y(0.1)], [w * 0.032, y(0.095)], [w * 0.036, y(0.08)], [w * 0.02, y(0.068)], [0, y(0.066)]], 12)), stuff: "gold" },
  ];
};

/** One cast bar: narrower on top, as it came out of its mould, with the owner's stamp. */
function bar(w: number, h: number, d: number, seed: number): THREE.BufferGeometry {
  const body = block(w, h, d, { edge: h * 0.13, rough: h * 0.008, seed, cuts: [2, 1, 1] });
  const at = body.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const up = at.getY(i) / h + 0.5;
    at.setX(i, at.getX(i) * (1 - up * 0.13));
    at.setZ(i, at.getZ(i) * (1 - up * 0.24));
  }
  body.computeVertexNormals();
  return body;
}
export const silver: Maker = (w, h) => {
  const [long, tall, deep] = [w * 0.49, h * 0.47, w * 0.4];
  return [
    { geometry: bar(long, tall, deep, 1).translate(-w * 0.25, -h * 0.26, 0), stuff: "silver", tint: "#cfcac0" },
    { geometry: bar(long, tall, deep, 2).translate(w * 0.25, -h * 0.26, 0), stuff: "silver", tint: "#d8d4ca" },
    { geometry: bar(long, tall, deep, 3).rotateY(0.09).translate(w * 0.01, h * 0.21, 0), stuff: "silver", tint: "#dedad1" },
  ];
};
export const ingot: Maker = (w, h, copy) => [{ geometry: bar(w, h, w * 0.56, copy + 4), stuff: "silver", tint: ["#d8d4ca", "#cdc8be", "#dcd8cf"][copy % 3] }];

const FIRED = ["#b98a60", "#ad7c55", "#bf9269", "#a98059"] as const;
/** A fired brick, stamped with the king's name while it was wet. */
export const brick: Maker = (w, h, copy) => [{
  geometry: lump(w * 0.985, h * 0.97, w * 0.46, {
    edge: h * 0.07, square: 22, seed: copy,
    hollows: copy % 2 ? [] : written({ rows: 2, columns: 6, at: [0, 0], size: [w * 0.56, h * 0.56], seed: copy + 40, deep: h * 0.05 }),
  }),
  stuff: "clay",
  tint: FIRED[copy % FIRED.length],
}];

const MUD = ["#ad7f57", "#a27249", "#b58a62", "#9f7450", "#b0814f"] as const;
/** A house brick, pressed in a wooden mould and dried in the sun: worn edges, a corner or two gone. */
export const slab: Maker = (w, h, copy) => [{
  geometry: block(w * 0.985, h * 0.955, w * 0.44, { edge: h * 0.12, rough: h * 0.022, chips: 2 + (copy % 3), seed: copy * 3 + 1, cuts: [5, 2, 2] }),
  stuff: "clay",
  tint: MUD[copy % MUD.length],
}];

/** A carrying tray: a planed board with a low rim. Its box is as high as the rim; things stand on `floor`. */
export const TRAY = { floor: 0.36 } as const;
export const tray: Maker = (w, h) => {
  const deep = w * 0.52;
  const thick = h * TRAY.floor;
  const side = w * 0.028;
  return [
    { geometry: join(...[-1, 0, 1].map((k) => block(w * 0.97, thick, deep / 3 - w * 0.004, { edge: w * 0.006, rough: w * 0.001, seed: k + 2, cuts: [3, 1, 1] }).translate(0, -h / 2 + thick / 2, (k * deep) / 3))), stuff: "wood", tint: "#a67c48" },
    { geometry: join(...[1, -1].map((s) => block(w * 0.99, h, side, { edge: w * 0.008 }).translate(0, 0, s * (deep / 2)))), stuff: "wood", tint: "#8a5f33" },
    { geometry: join(...[1, -1].map((s) => block(side, h * 0.99, deep, { edge: w * 0.008 }).translate(s * (w / 2 - side / 2), 0, 0))), stuff: "wood", tint: "#8a5f33" },
  ];
};

/** The frame of a canal gate: two posts, each split by a groove, and a pair of beams with a slot between them. */
export const sluice: Maker = (w, h) => {
  const post = w * 0.15;
  const cheek = w * 0.062;
  const gap = w * 0.07;
  const standing = [1, -1].flatMap((side) => [
    ...[1, -1].map((face) => block(post, h * 0.99, cheek, { edge: w * 0.012, rough: w * 0.0035, seed: side + face * 3 + 9, cuts: [1, 5, 1] }).translate(side * (w / 2 - post / 2), 0, face * (gap / 2 + cheek / 2))),
    block(post * 0.4, h * 0.985, gap, { edge: w * 0.004 }).translate(side * (w / 2 - post * 0.2), 0, 0),
  ]);
  const across = [1, -1].map((face) => block(w, h * 0.115, cheek * 0.9, { edge: w * 0.012, rough: w * 0.003, seed: face + 20, cuts: [6, 1, 1] }).translate(0, h * 0.42, face * (gap / 2 + cheek * 1.42)));
  const sill = block(w * 0.8, h * 0.05, gap + cheek * 2, { edge: w * 0.01, cuts: [4, 1, 1] }).translate(0, -h * 0.475, 0);
  const bands = [1, -1].flatMap((side) => [-0.28, 0.12].map((at) => block(post * 1.05, h * 0.035, gap + cheek * 2.12, { edge: w * 0.005 }).translate(side * (w / 2 - post / 2), h * at, 0)));
  const pegs = [1, -1].flatMap((side) => [-1, 1].map((k) => turnedFacing([[w * 0.014, -w * 0.02], [w * 0.014, w * 0.006], [w * 0.009, w * 0.012], [0, w * 0.013]], 8).translate(side * (w / 2 - post / 2) + k * w * 0.032, h * 0.42, gap / 2 + cheek * 1.87)));
  const cord = [1, -1].map((side) => join(...[0, 1, 2].map((k) => rope(ring(post * 0.62, (gap + cheek * 3.9) / 2, 10).map(([x, z]): Point => [x + side * (w / 2 - post / 2), h * 0.345 - k * w * 0.016, z]), w * 0.008, 14, 4, true))));
  return [
    { geometry: join(...standing), stuff: "wood", tint: "#6d4a2b" },
    { geometry: join(...across, sill), stuff: "wood", tint: "#7e5731" },
    { geometry: join(...bands, ...pegs), stuff: "bronze", tint: "#87623a" },
    { geometry: join(...cord), stuff: "reed", tint: "#b39358" },
  ];
};

/** The bar at the top of the board, as a share of its height from the top. Two hands go round it. */
export const BOARD = { bar: 0.035 } as const;
/** The board that shuts the canal: five planks on two battens, with a bar to lift it by. */
export const board: Maker = (w, h) => {
  const deep = w * 0.042;
  const low = h * 0.85;
  const tall = low / 5;
  const planks = Array.from({ length: 5 }, (_, i) => ({
    geometry: block(w * 0.985, tall * 0.975, deep, { edge: w * 0.008, rough: w * 0.003, seed: i + 2, chips: i % 2, cuts: [6, 1, 1] }).translate(0, -h / 2 + tall * (i + 0.5), 0),
    stuff: "wood" as const,
    tint: OLD_WOOD[i],
  }));
  const battens = [1, -1].map((side) => block(w * 0.075, h * 0.955, deep * 0.9, { edge: w * 0.008, rough: w * 0.002, seed: side + 4, cuts: [1, 5, 1] }).translate(side * w * 0.27, h * 0.005, deep * 0.9));
  const nails = [1, -1].flatMap((side) => Array.from({ length: 5 }, (_, i) => new THREE.SphereGeometry(w * 0.013, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(side * w * 0.27, -h / 2 + tall * (i + 0.5), deep * 1.35)));
  return [
    ...planks,
    { geometry: join(...battens), stuff: "wood", tint: "#8a6033" },
    { geometry: rod([-w * 0.36, h * (0.5 - BOARD.bar), deep * 0.9], [w * 0.36, h * (0.5 - BOARD.bar), deep * 0.9], w * 0.026, w * 0.026, 10), stuff: "wood", tint: "#a37443" },
    { geometry: join(...nails), stuff: "bronze", tint: "#94703f" },
  ];
};

/** A trestle to rest a tray on: two frames held apart by one rail, open on top so a hand can go under. */
export const stand: Maker = (w, h) => {
  const deep = w * 0.62;
  const post = w * 0.075;
  const sides = [1, -1].flatMap((side) => [
    ...[1, -1].map((k) => rod([side * w * 0.5, -h / 2, k * deep * 0.5], [side * w * 0.42, h * 0.47, k * deep * 0.32], post * 0.62, post * 0.5, 8)),
    block(post, h * 0.035, deep * 0.86, { edge: w * 0.01 }).translate(side * w * 0.42, h * 0.4825, 0),
    rod([side * w * 0.475, -h * 0.28, -deep * 0.46], [side * w * 0.475, -h * 0.28, deep * 0.46], post * 0.36, post * 0.36, 6),
  ]);
  const cord = [1, -1].map((side) => rope(ring(post * 0.72, post * 0.72, 8).map(([x, z]): Point => [x + side * w * 0.478, -h * 0.28, z + deep * 0.44]), w * 0.012, 12, 4, true));
  return [
    { geometry: join(...sides), stuff: "wood", tint: "#7d5530" },
    { geometry: rod([-w * 0.475, -h * 0.28, 0], [w * 0.475, -h * 0.28, 0], post * 0.4, post * 0.4, 7), stuff: "wood", tint: "#946a3d" },
    { geometry: join(...cord), stuff: "reed", tint: "#b99a60" },
  ];
};

/** A plank shelf on two pegs. */
export const shelf: Maker = (w, h) => {
  const deep = w * 0.3;
  return [
    { geometry: block(w, h * 0.7, deep, { edge: h * 0.12, rough: h * 0.04, seed: 5, cuts: [6, 1, 1] }).translate(0, h * 0.15, 0), stuff: "wood", tint: "#8a5f34" },
    { geometry: join(...[1, -1].map((side) => rod([side * w * 0.34, -h * 0.32, -deep * 0.5], [side * w * 0.34, -h * 0.32, deep * 0.36], h * 0.2, h * 0.17, 8))), stuff: "bronze" },
  ];
};

/** Six brick steps, rising to the right. */
export const steps: Maker = (w, h) => Array.from({ length: 6 }, (_, i) => ({
  geometry: block(w / 6 + w * 0.004, (h * (i + 1)) / 6, w * 0.62, { edge: h * 0.012, rough: h * 0.004, seed: i, cuts: [1, i + 1, 1] }).translate(w * ((i + 0.5) / 6 - 0.5), -h / 2 + (h * (i + 1)) / 12, 0),
  stuff: "clay" as const,
  tint: FIRED[i % FIRED.length],
}));

/** One length of the low wall that holds the water in. */
export const kerb: Maker = (w, h, copy) => Array.from({ length: 3 }, (_, i) => ({
  geometry: block(w / 3 - w * 0.006, h * 0.98, w * 0.16, { edge: h * 0.12, rough: h * 0.03, chips: i % 2, seed: copy * 3 + i, cuts: [3, 1, 1] }).translate((w * (i - 1)) / 3, 0, 0),
  stuff: "clay" as const,
  tint: FIRED[(copy + i) % FIRED.length],
}));
/** The brick pillar at each end of it. */
export const pier: Maker = (w, h) => {
  const tall = h * 0.86;
  const courses = Array.from({ length: 4 }, (_, i) => ({
    geometry: block(w * 0.9, tall / 4 - h * 0.006, w * 1.5, { edge: h * 0.02, rough: h * 0.005, seed: i + 30, cuts: [2, 1, 3] }).translate(0, -h / 2 + (tall * (i + 0.5)) / 4, 0),
    stuff: "clay" as const,
    tint: FIRED[(i * 3) % FIRED.length],
  }));
  return [...courses, { geometry: block(w, h * 0.14, w * 1.62, { edge: h * 0.025, rough: h * 0.004, seed: 41, cuts: [2, 1, 3] }).translate(0, h * 0.43, 0), stuff: "stone", tint: "#a89c86" }];
};

/** A drying frame: two posts on feet and a rail, with a loop of cord for each corner of two sheets. */
export const rack: Maker = (w, h) => {
  const post = w * 0.032;
  const rail = h * 0.475;
  const feet = [1, -1].flatMap((side) => [
    rod([side * w * 0.47, -h / 2, 0], [side * w * 0.47, h * 0.495, 0], post, post * 0.8, 10),
    block(post * 2.2, h * 0.02, w * 0.3, { edge: h * 0.004 }).translate(side * w * 0.47, -h * 0.49, 0),
  ]);
  const loops = [-1, 1].flatMap((side) => [-1, 1].map((k) => {
    const x = side * w * 0.225 + k * w * 0.14;
    return rope(ring(post * 0.7, h * 0.026, 10).map(([dz, dy]): Point => [x, rail - h * 0.018 + dy, dz + post * 0.35]), w * 0.004, 16, 5, true);
  }));
  return [
    { geometry: join(...feet), stuff: "wood", tint: "#7d5530" },
    { geometry: rod([-w * 0.495, rail, 0], [w * 0.495, rail, 0], post * 0.62, post * 0.62, 10), stuff: "wood", tint: "#a37443" },
    { geometry: rod([-w * 0.47, -h * 0.36, 0], [w * 0.47, -h * 0.36, 0], post * 0.5, post * 0.5, 8), stuff: "wood", tint: "#946a3d" },
    { geometry: join(...loops), stuff: "reed", tint: "#c9ab72" },
  ];
};

/** Where the book stands on the desk, as a share of the desk's height from the top. */
export const DESK = { ledge: 0.2 } as const;
/** A reading desk: a turned column, a back board for the book to lean on, and a lip to hold it. */
export const desk: Maker = (w, h) => {
  const y = (share: number) => h * (0.5 - share);
  const { ledge } = DESK;
  const column: readonly Flat[] = [[0, y(ledge + 0.02)], [w * 0.1, y(ledge + 0.02)], [w * 0.1, y(ledge + 0.05)], [w * 0.06, y(ledge + 0.08)], [w * 0.085, y(ledge + 0.2)], [w * 0.11, y(0.6)], [w * 0.07, y(0.7)], [w * 0.12, y(0.73)], [w * 0.12, y(0.76)], [w * 0.075, y(0.79)], [w * 0.1, y(0.95)], [0, y(0.95)]];
  return [
    { geometry: turned([...column].reverse(), 20), stuff: "wood", tint: "#7d5530" },
    { geometry: block(w * 0.62, h * 0.05, w * 0.36, { edge: h * 0.008 }).translate(0, y(0.975), 0), stuff: "wood", tint: "#6d4a2b" },
    { geometry: block(w, h * 0.022, w * 0.26, { edge: h * 0.005 }).translate(0, y(ledge + 0.011), w * 0.05), stuff: "wood", tint: "#8a5f33" },
    { geometry: block(w * 0.98, h * 0.028, w * 0.022, { edge: h * 0.004 }).translate(0, y(ledge - 0.004), w * 0.17), stuff: "wood", tint: "#a37443" },
    { geometry: block(w * 0.92, h * ledge, w * 0.03, { edge: h * 0.006 }).translate(0, y(ledge / 2), -w * 0.06), stuff: "wood", tint: "#7a5230" },
  ];
};
