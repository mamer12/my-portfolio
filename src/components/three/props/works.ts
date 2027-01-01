import * as THREE from "three";
import { lump, written } from "./clay";
import { block, join, ring, rod, rope, turnedFacing, type Point } from "./shapes";
import type { Maker } from "./vessels";

/** The builder's yard, the merchant's bench and the canal. */
const OLD_WOOD = ["#7b532e", "#86592f", "#6f4a2a", "#8d6438", "#785230"] as const;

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
