import * as THREE from "three";
import { nextFrame, type Kit } from "../kit";
import type { Part } from "../matter";
import { grown, raise, type Built } from "./masonry";
import { chance, drape, part, pick, tube, type Point } from "./shapes";

/** A mudhif, the guest house of the marsh people: only reeds, bundled, bent and tied, the way Sumerian seals already show it. */
const HALF = 1.42;
const TALL = 2.55;
const LONG = 3.6;
const ARCHES = 7;
const REEDS = ["#c4a263", "#b8954f", "#d0b176", "#ab8a4c"] as const;
const DRY = "#b2904f";
const SHADE = "#5a4526";
const ROPE = "#7d6236";

/** The curve the bundles are bent to: straight feet, a round back. */
const bow = (t: number, grow = 0): Point => {
  const a = t * Math.PI;
  return [-Math.cos(a) * (HALF + grow) * (1 - 0.07 * Math.sin(a) ** 3), Math.sin(a) ** 0.82 * (TALL + grow), 0];
};

/** A bundle bulges between the ropes that tie it. */
const bundle = (thick: number, thin: number, ties: number) => (t: number) => (thick + (thin - thick) * t) * (0.9 + 0.13 * Math.abs(Math.sin(t * ties * Math.PI)) ** 0.6);

export async function makeMudhif(kit: Kit, turn = 0): Promise<Built> {
  const random = chance(17);
  const [sides, fine] = kit.small ? [7, 0.6] : [11, 1];
  const line = (from: Point, to: Point, count: number): Point[] => Array.from({ length: count + 1 }, (_, i) => [from[0] + ((to[0] - from[0]) * i) / count, from[1] + ((to[1] - from[1]) * i) / count, from[2] + ((to[2] - from[2]) * i) / count]);

  // seven great arches, thick at the foot and thin at the crown
  const steps = Math.round(56 * fine);
  const arches = Array.from({ length: ARCHES }, (_, i) => {
    const z = -(i * LONG) / (ARCHES - 1);
    const path = Array.from({ length: steps + 1 }, (_, k): Point => { const [x, y] = bow(k / steps, 0.05); return [x, y, z]; });
    return grown(path, (t) => bundle(0.15, 0.085, 9)(1 - Math.abs(t * 2 - 1)), sides, "reed", pick(REEDS, random));
  });
  // ropes of twisted reed hold each bundle together
  const ropes = Array.from({ length: ARCHES }, (_, i) => Array.from({ length: 15 }, (_, k) => {
    const t = (k + 1) / 16;
    const [[x, y], [ax, ay], [bx, by]] = [bow(t, 0.05), bow(t - 0.01, 0.05), bow(t + 0.01, 0.05)];
    const thick = bundle(0.15, 0.085, 9)(1 - Math.abs(t * 2 - 1)) + 0.004;
    return part(new THREE.TorusGeometry(thick, 0.016, 5, sides + 1).rotateY(Math.PI / 2).rotateZ(Math.atan2(by - ay, bx - ax)).translate(x, y, -(i * LONG) / (ARCHES - 1)), "reed", ROPE);
  })).flat();
  await nextFrame();
  // thinner bundles run the length of the house, and mats lie over them
  const purlins = Array.from({ length: 23 }, (_, i) => {
    const [x, y] = bow(0.03 + (i / 22) * 0.94, -0.03);
    return part(tube(line([x, y, 0.02], [x + (random() - 0.5) * 0.02, y, -LONG - 0.02], 6), 0.034, 6), "reed", pick(REEDS, random));
  });
  const roof = drape(12, 40, (row, column) => { const [x, y] = bow(column, -0.055); return [x, y, 0.02 - row * (LONG + 0.04)]; }, false);

  // the front: tall columns, a door between them, and lattice above
  const posts = ([[-1.12, 2.72, 0.13], [-0.46, 3.62, 0.17], [0.46, 3.62, 0.17], [1.12, 2.72, 0.13]] as const).flatMap(([x, tall, thick]) => {
    const post = tube(line([x, 0, 0.14], [x * 0.97, tall, 0.12], Math.round(40 * fine)), bundle(thick, thick * 0.62, Math.round(tall * 3.4)), sides + 1);
    const plume = Array.from({ length: 12 }, (_, k) => {
      const a = (k / 12) * Math.PI * 2;
      const r = thick * 0.45;
      return part(tube([[x * 0.97 + Math.cos(a) * r, tall - 0.05, 0.12 + Math.sin(a) * r], [x * 0.97 + Math.cos(a) * r * 2.1, tall + 0.12 + random() * 0.1, 0.12 + Math.sin(a) * r * 2.1]], (t) => 0.02 * (1 - t * 0.7), 4), "reed", pick(REEDS, random));
    });
    return [part(post, "reed", pick(REEDS, random)), ...plume];
  });
  await nextFrame();
  const roofAt = (x: number): number => {
    let y = 0;
    for (let i = 0; i <= 60; i++) { const [bx, by] = bow(i / 120, -0.06); if (bx <= -Math.abs(x)) y = by; }
    return y;
  };
  /** A straight reed across the front, cut off where the roof begins and where the door is. */
  const DOOR = { half: 0.3, tall: 1.32 } as const;
  const reed = (from: Point, to: Point, thick: number, tint: string): Part[] => {
    const inside = line(from, to, 48).filter(([x, y]) => y >= 0 && y < roofAt(x) && !(Math.abs(x) < DOOR.half + 0.03 && y < DOOR.tall + 0.04));
    const runs: Point[][] = [];
    const gap = (Math.hypot(to[0] - from[0], to[1] - from[1]) / 48) * 1.5;
    inside.forEach((point) => {
      const run = runs.at(-1);
      const end = run?.at(-1);
      if (run && end && Math.hypot(point[0] - end[0], point[1] - end[1]) < gap) run.push(point);
      else runs.push([point]);
    });
    return runs.filter((run) => run.length > 1).map((run) => part(tube([run[0], run[run.length - 1]], thick, 5), "reed", tint));
  };
  const LATTICE = 1.5;
  // below, reeds stand side by side; above, crossed ones let in light and air
  const stalks = Math.round(58 * fine);
  const mat = Array.from({ length: stalks }, (_, i) => {
    const x = -HALF + ((i + 0.5) / stalks) * HALF * 2;
    return reed([x, 0, 0], [x, LATTICE, 0], (HALF / stalks) * 1.5, pick(REEDS, random));
  }).flat();
  await nextFrame();
  const cross = Array.from({ length: 27 }, (_, i) => -2.6 + i * 0.2).flatMap((x) => [
    ...reed([x, LATTICE, 0.01], [x + 1.15, LATTICE + 1.15, 0.01], 0.018, REEDS[0]),
    ...reed([x + 1.15, LATTICE, 0.035], [x, LATTICE + 1.15, 0.035], 0.018, REEDS[2]),
  ]);
  const bands = [0.18, 0.62, 1.06, LATTICE, LATTICE + 0.42, LATTICE + 0.8].flatMap((y) => [0, 1].flatMap((k) => reed([-HALF, y + k * 0.05, 0.05], [HALF, y + k * 0.05, 0.05], 0.027, pick(REEDS, random))));
  const frame = [
    part(tube([[-DOOR.half, 0, 0.06], [-DOOR.half, DOOR.tall, 0.06]], 0.045, 7), "reed", REEDS[0]),
    part(tube([[DOOR.half, 0, 0.06], [DOOR.half, DOOR.tall, 0.06]], 0.045, 7), "reed", REEDS[0]),
    part(tube([[-DOOR.half - 0.06, DOOR.tall, 0.07], [DOOR.half + 0.06, DOOR.tall, 0.07]], 0.05, 7), "reed", REEDS[2]),
  ];
  await nextFrame();
  const behind = drape(1, 24, (row, column) => { const [x, y] = bow(column, -0.08); return [x, y * row, -0.12]; });
  const inner = drape(1, 24, (row, column) => { const [x, y] = bow(column, -0.08); return [x, y * row, -LONG]; });
  // the island is itself made of cut reed and mud
  const island = Array.from({ length: Math.round(150 * fine) }, () => {
    const [x, z, a] = [(random() - 0.5) * 3.9, -LONG * 0.25 + random() * (LONG * 0.25 + 0.55), random() * Math.PI];
    const long = 0.15 + random() * 0.3;
    return part(tube([[x - Math.cos(a) * long, 0.075 + random() * 0.03, z - Math.sin(a) * long * 0.4], [x + Math.cos(a) * long, 0.085, z + Math.sin(a) * long * 0.4]], 0.011, 3), "reed", pick(REEDS, random));
  });
  const parts = [
    ...ropes,
    ...purlins,
    part(roof, "reed", DRY),
    ...posts,
    ...mat,
    ...cross,
    ...bands,
    ...frame,
    part(behind, "reed", SHADE),
    part(inner, "reed", SHADE),
    ...island,
  ];
  return raise(kit, { parts, bent: arches, turn });
}
