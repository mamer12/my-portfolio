import type { Part } from "../matter";
import { block } from "./shapes";

/** Uruk's waterfront: a brick quay under stone coping, an opening in it for a canal, and the plinth the great tablets rise from. */
export const QUAY = {
  /** How far it stands above the floor of the scene. */
  high: 0.3,
  front: 0.6,
  back: -1.6,
  end: 9.6,
  /** The canal comes out through here. */
  gap: [0.56, 1.48],
} as const;

const FIRED = ["#b98a5e", "#ad7d53", "#c2966b", "#a8784f"] as const;
const COPING = 1.1;
const BRICK = 0.62;

/** Everything stands on y = 0, the floor of the scene. */
export function quayParts(small: boolean): readonly Part[] {
  const { high, front, back, end, gap } = QUAY;
  const cap = high * 0.34;
  const deep = front - back;
  const runs = [[-end, gap[0]], [gap[1], end]] as const;
  const faces = runs.flatMap(([from, to], run) => {
    const stones = Math.round((to - from) / COPING);
    const bricks = Math.round((to - from) / BRICK);
    const wide = (to - from) / stones;
    const long = (to - from) / bricks;
    return [
      // worn slabs along the edge, brick courses under them
      ...Array.from({ length: stones }, (_, i): Part => ({
        geometry: block(wide * 0.992, cap, 0.46, { edge: 0.018, rough: small ? 0 : 0.004, seed: i + run * 40, cuts: [2, 1, 1] }).translate(from + wide * (i + 0.5), high - cap / 2, front - 0.21),
        stuff: "stone", tint: ["#a59883", "#988b76", "#b0a48f"][i % 3],
      })),
      ...[0, 1].flatMap((course) => Array.from({ length: bricks }, (_, i): Part => ({
        geometry: block(long * 0.985, (high - cap) / 2 - 0.006, 0.2, { edge: 0.012, cuts: [1, 1, 1] }).translate(from + long * (i + 0.5), ((high - cap) * (course + 0.5)) / 2, front - 0.13 + (course ? 0 : 0.008)),
        stuff: "clay", tint: FIRED[(i * 3 + course * 2 + run) % FIRED.length],
      }))),
      { geometry: block(to - from, high - 0.012, deep - 0.4, { edge: 0.006, cuts: [1, 1, 1] }).translate((from + to) / 2, (high - 0.012) / 2, back + (deep - 0.4) / 2), stuff: "clay" as const, tint: "#8d6b4b" },
    ];
  });
  return faces;
}

/** A step out from the quay for goods that are waiting: `x` is its middle. */
export const LANDING = { x: -0.24, wide: 0.92, front: 1.02 } as const;
export function landingParts(): readonly Part[] {
  const { wide, front } = LANDING;
  const [cap, deep] = [QUAY.high * 0.34, front - QUAY.front];
  const under = QUAY.high - cap;
  return [
    ...[-0.25, 0.25].map((x, i): Part => ({ geometry: block(wide / 2 - 0.006, cap, deep, { edge: 0.018, rough: 0.004, seed: i + 90, cuts: [2, 1, 1] }).translate(x * wide, QUAY.high - cap / 2 + 0.004, QUAY.front + deep / 2), stuff: "stone", tint: ["#a89b85", "#9b8e78"][i] })),
    ...[0, 1, 2].map((i): Part => ({ geometry: block((wide * 0.94) / 3 - 0.007, under - 0.006, deep * 0.94, { edge: 0.012, cuts: [1, 1, 1] }).translate(((i - 1) * wide * 0.94) / 3, under / 2, QUAY.front + deep * 0.47), stuff: "clay", tint: FIRED[(i + 1) % FIRED.length] })),
  ];
}

export const PLINTH = { x: -0.25, z: 0.1, wide: 1.86, deep: 0.74, slot: 0.52 } as const;
/** A brick block with a slot along its top, `tall` high: a great tablet stands in it. */
export function plinthParts(tall: number): readonly Part[] {
  const { wide, deep, slot } = PLINTH;
  const lip = 0.15;
  const rows = 6;
  const course = (tall - lip) / rows;
  return [
    ...Array.from({ length: rows }, (_, row) => Array.from({ length: 4 }, (_, i): Part => {
      const long = (wide * 0.94) / 3.5;
      const shift = row % 2 ? 0.5 : 0;
      const [from, to] = [Math.max(i - shift, 0) * long, Math.min(i + 1 - shift, 3.5) * long];
      return {
        geometry: block(Math.max(to - from - 0.008, 0.02), course - 0.008, deep * 0.94, { edge: 0.014, rough: 0.003, seed: row * 5 + i, cuts: [2, 1, 1] }).translate(-wide * 0.47 + (from + to) / 2, course * (row + 0.5), 0),
        stuff: "clay", tint: FIRED[(row * 3 + i) % FIRED.length],
      };
    })).flat(),
    ...[1, -1].map((side): Part => ({
      geometry: block(wide, lip, (deep - slot) / 2, { edge: 0.02, rough: 0.004, seed: side + 3, cuts: [6, 1, 1] }).translate(0, tall - lip / 2, side * (slot / 2 + (deep - slot) / 4)),
      stuff: "stone", tint: "#a89b85",
    })),
    ...[1, -1].map((side): Part => ({ geometry: block(0.15, lip * 0.98, slot, { edge: 0.012, cuts: [1, 1, 1] }).translate(side * (wide / 2 - 0.08), tall - lip / 2, 0), stuff: "stone", tint: "#9d907a" })),
  ];
}
