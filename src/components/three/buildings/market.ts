import * as THREE from "three";
import { matter, merge, type Part } from "../matter";
import type { Kit } from "../kit";
import { makeGlows, panes } from "./glow";
import { shelf } from "./house";
import { courses, raise, type Built, type Laid } from "./masonry";
import { block, chance, drape, part, pick, tube, turned, type Point } from "./shapes";
import { wind } from "./wind";

/** What stands and hangs in the street of the booksellers. */
const WOOD = "#6d4527";
const PALE = "#94663c";
const STRIPES = ["#7d2b24", "#cdbd9c"] as const;

/** A striped cloth on poles. It hangs in folds, and its scalloped edge stirs in the wind. */
export interface Awning {
  readonly group: THREE.Group;
  update(time: number, x: number): void;
}
const cloths = new WeakMap<Kit, readonly [roof: THREE.BufferGeometry, edge: THREE.BufferGeometry]>();

export function makeAwning(kit: Kit, width: number): Awning {
  const [out, fall] = [0.72, 0.36];
  const count = 12;
  const each = width / count;
  const known = cloths.get(kit) ?? (() => {
    const steps = kit.small ? 3 : 6;
    const roof = Array.from({ length: count }, (_, i) => part(drape(8, steps, (row, column) => {
      const x = -width / 2 + (i + column) * each;
      const down = 1 - row;
      // it sags between its ribs, more toward the free edge
      const sag = 0.035 * Math.sin(Math.PI * down) + 0.014 * down * Math.cos((x / each) * Math.PI) + 0.01 * down * Math.sin(x * 17);
      return [x, -fall * down - sag, out * down];
    }), "cloth", STRIPES[i % 2]));
    const edge = Array.from({ length: count }, (_, i) => part(drape(5, steps, (row, column) => {
      const x = -width / 2 + (i + column) * each;
      const down = (1 - row) * (0.1 + 0.075 * Math.sin(Math.PI * column));
      return [x, -down, 0.012 * Math.sin(x * 23) * (1 - row) + 0.014 * (1 - row) * Math.cos((x / each) * Math.PI)];
    }), "cloth", STRIPES[i % 2]));
    const hem = part(tube([[-width / 2, 0, 0], [width / 2, 0, 0]], 0.014, 6), "wood", PALE);
    return [merge(roof), merge([...edge, hem])] as const;
  })();
  cloths.set(kit, known);
  const [group, skirt] = [new THREE.Group(), new THREE.Mesh(known[1], matter(kit))];
  skirt.position.set(0, -fall - 0.004, out);
  group.add(new THREE.Mesh(known[0], matter(kit)), skirt);
  return {
    group,
    update(time, x) {
      const push = wind(time, x);
      group.rotation.x = push * 0.022;
      skirt.rotation.x = -group.rotation.x + wind(time - 0.3, x + 1) * 0.26;
    },
  };
}

/** Lamps on a sagging line, each of which swings by itself. */
export interface Lamps {
  readonly group: THREE.Group;
  update(time: number): void;
}

export function makeLamps(kit: Kit, lines: readonly (readonly [middle: number, y: number, z: number])[], width: number): Lamps {
  const each = 6;
  const sag = 0.26;
  // from wall to wall, out over the street
  const height = (t: number) => -sag * 4 * t * (1 - t);
  const reach = (t: number) => (Math.sin(Math.PI * t) ** 0.6 - 1) * 1.35;
  const brass = "#b98f4d";
  const body = merge([
    part(tube([[0, 0, 0], [0, -0.09, 0]], 0.004, 4), "bronze", brass),
    part(turned([[0.074, -0.17], [0.062, -0.14], [0.03, -0.115], [0.012, -0.09], [0, -0.085]], 6), "bronze", brass),
    part(turned([[0, -0.345], [0.02, -0.335], [0.035, -0.315], [0.06, -0.31], [0.06, -0.298]], 6), "bronze", brass),
    ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return part(tube([[Math.cos(a) * 0.058, -0.305, Math.sin(a) * 0.058], [Math.cos(a) * 0.068, -0.17, Math.sin(a) * 0.068]], 0.005, 4), "bronze", brass); }),
  ]);
  const flame = panes([turned([[0.05, -0.3], [0.058, -0.175]], 6)], 0.16, 1.5);
  const cords = lines.map(([x, y, z]) => part(tube(Array.from({ length: 17 }, (_, i): Point => [x + (i / 16 - 0.5) * width, y + height(i / 16), z + reach(i / 16)]), 0.007, 4), "cloth", "#4b3b28"));
  const count = lines.length * each;
  const [cages, lights] = [new THREE.InstancedMesh(body, matter(kit), count), makeGlows(kit, flame, count)];
  const spots = lines.flatMap(([x, y, z]) => Array.from({ length: each }, (_, i) => { const t = (i + 0.5) / each; return new THREE.Vector3(x + (t - 0.5) * width, y + height(t), z + reach(t)); }));
  const [whole, turn, euler, one] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3(1, 1, 1)];
  const shine = new THREE.Color();
  const update = (time: number) => {
    spots.forEach((spot, i) => {
      // a pendulum in the wind: pushed over a little, and swinging about that
      const push = wind(time, spot.x);
      euler.set(0.05 * Math.sin(time * 2.9 + i * 1.9), i, -push * 0.13 - 0.03 * Math.sin(time * 3.3 + i * 2.4));
      whole.compose(spot, turn.setFromEuler(euler), one);
      cages.setMatrixAt(i, whole);
      lights.setMatrixAt(i, whole);
      lights.setColorAt(i, shine.setScalar(0.92 + 0.08 * Math.sin(time * 7 + i * 5) * Math.sin(time * 4.3 + i)));
    });
    if (lights.instanceColor) lights.instanceColor.needsUpdate = true;
    cages.instanceMatrix.needsUpdate = lights.instanceMatrix.needsUpdate = true;
  };
  update(0);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(cords), matter(kit)), cages, lights);
  return { group, update };
}

/** Books lying in piles and standing in a row, on boards over trestles. */
export function makeTable(kit: Kit, width: number, seed: number): Promise<Built> {
  const random = chance(seed);
  const [top, deep] = [0.62, 0.46];
  const covers = ["#6d2a22", "#2f4a63", "#39593f", "#a5874f", "#4a2f22", "#c7b48c", "#5b2438", "#d6c9a8"] as const;
  const piles: Part[] = [];
  for (let x = -width / 2 + 0.12; x < width / 2 - 0.08; x += 0.17 + random() * 0.05) {
    for (const z of [0.1, -0.06]) {
      let y = top + 0.03;
      const many = 1 + Math.floor(random() * 5);
      for (let i = 0; i < many; i++) {
        const [w, h, d] = [0.12 + random() * 0.03, 0.018 + random() * 0.02, 0.15 + random() * 0.02];
        const spot = { x: x + (random() - 0.5) * 0.02, y, z: z + (random() - 0.5) * 0.02, turn: (random() - 0.5) * 0.5 };
        // a cover, with the pages a little inside it
        piles.push(part(block(w, h * 0.16, d, spot), "leather", pick(covers, random)));
        piles.push(part(block(w * 0.96, h * 0.7, d * 0.96, { ...spot, y: y + h * 0.15 }), "paper", "#d9c8a2"));
        piles.push(part(block(w, h * 0.16, d, { ...spot, y: y + h * 0.84 }), "leather", pick(covers, random)));
        y += h;
      }
    }
  }
  const row: Laid[] = shelf(-width / 2 + 0.06, width / 2 - 0.06, top + 0.03, -0.2, 0.2, random);
  const legs = [-1, 1].flatMap((hand) => [-1, 1].map((side) => part(tube([[hand * (width / 2 - 0.1), top, side * 0.06], [hand * (width / 2 - 0.06), 0, side * 0.2]], 0.02, 6), "wood", WOOD)));
  const parts = [
    ...[-1.5, -0.5, 0.5, 1.5].map((i) => part(block(width, 0.028, deep / 4 - 0.006, { y: top, z: (i * deep) / 4 }), "wood", i % 1 ? PALE : WOOD)),
    ...[-1, 1].map((hand) => part(block(0.035, 0.04, deep * 0.94, { x: hand * (width / 2 - 0.1), y: top - 0.04 }), "wood", WOOD)),
    part(block(width - 0.2, 0.03, 0.03, { y: 0.24 }), "wood", WOOD),
    ...legs,
    ...piles,
  ];
  return raise(kit, { parts, laid: [{ stones: row, stuff: "leather", tints: [covers[0], covers[3]] }] });
}

/** The carved wooden frame of a shop window and the posts that carry it. Its middle is the middle of the window. */
export function stallParts(width: number, height: number, foot: number): readonly Part[] {
  const [half, tall] = [width / 2, height / 2];
  const rim = 0.075;
  const mould = (length: number): THREE.BufferGeometry => {
    // a half-round between two fillets
    const profile = new THREE.Shape([[-rim, -0.05], [rim, -0.05], [rim, 0.03], [rim * 0.72, 0.045], [rim * 0.55, 0.035], [rim * 0.35, 0.07], [0, 0.085], [-rim * 0.35, 0.07], [-rim * 0.55, 0.035], [-rim * 0.72, 0.045], [-rim, 0.03]].map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(profile, { depth: length, bevelEnabled: false }).translate(0, 0, -length / 2).rotateX(Math.PI / 2);
  };
  // the profile looks at the viewer once the beam stands upright
  const beam = (length: number, x: number, y: number, isLevel: boolean) => part(mould(length).rotateY(Math.PI).rotateZ(isLevel ? Math.PI / 2 : 0).translate(x, y, 0.02), "wood", PALE);
  const rose = new THREE.TorusGeometry(0.05, 0.016, 6, 16);
  const corners = [-1, 1].flatMap((sx) => [-1, 1].flatMap((sy) => [
    part(new THREE.BoxGeometry(0.19, 0.19, 0.13).translate(sx * half, sy * tall, 0.02), "wood", WOOD),
    part(rose.clone().translate(sx * half, sy * tall, 0.088), "bronze", "#b98f4d"),
    part(new THREE.SphereGeometry(0.026, 10, 8).translate(sx * half, sy * tall, 0.09), "bronze", "#b98f4d"),
  ]));
  const studs = Array.from({ length: 11 }, (_, i) => (i - 5) * (width / 12)).flatMap((x) => [-1, 1].map((sy) => part(new THREE.SphereGeometry(0.014, 8, 6).translate(x, sy * tall, 0.105), "bronze", "#b98f4d")));
  const above = tall + 0.52;
  return [
    ...[-1, 1].map((side) => beam(width - 0.18, 0, side * tall, true)),
    ...[-1, 1].map((side) => beam(height - 0.18, side * half, 0, false)),
    ...corners,
    ...studs,
    part(new THREE.BoxGeometry(width + 0.1, height + 0.1, 0.05).translate(0, 0, -0.045), "wood", WOOD),
    ...[-1, 1].flatMap((side) => [
      part(tube([[side * (half + 0.02), -foot, -0.1], [side * (half + 0.02), above, -0.1]], 0.042, 8), "wood", WOOD),
      // a strut holds the cloth out
      part(tube([[side * (half + 0.02), tall + 0.1, -0.1], [side * (half + 0.1), tall + 0.175, 0.86 - 0.24]], 0.016, 6), "wood", PALE),
      part(block(0.16, 0.06, 0.16, { x: side * (half + 0.02), y: -foot, z: -0.1 }), "stone", "#8d8371"),
    ]),
    part(tube([[-half - 0.2, above, -0.1], [half + 0.2, above, -0.1]], 0.026, 7), "wood", PALE),
    part(tube([[-half, -foot + 0.34, -0.1], [half, -foot + 0.34, -0.1]], 0.024, 7), "wood", WOOD),
  ];
}

/** The stone block the poet stands on. */
export function makePlinth(kit: Kit, tall: number): Promise<Built> {
  const pale = "#b9ab8e";
  const slab = (width: number, height: number, y: number, tint = pale) => part(block(width, height, width * 0.8, { y }, 0.12), "stone", tint);
  const body = tall - 0.28;
  const panel = 0.46;
  return raise(kit, { parts: [
    slab(1.56, 0.09, 0, "#a3967c"),
    slab(1.38, 0.08, 0.09),
    slab(1.14, body, 0.17),
    slab(1.22, 0.035, 0.17, "#a99c81"),
    slab(1.2, 0.03, tall - 0.11, "#a99c81"),
    slab(1.32, 0.08, tall - 0.08),
    // a darker slab with lines of verse in bronze
    part(block(0.62, body - 0.1, 0.018, { y: 0.22, z: panel }), "stone", "#6f5c43"),
    ...[0, 1, 2].map((i) => part(block(0.46 - i * 0.06, 0.012, 0.012, { y: 0.27 + i * 0.05, z: panel + 0.012 }), "bronze", "#e0b877")),
  ] });
}

/** Worn paving, `long` units of it: tile it end to end. */
export function makePaving(kit: Kit, long: number, back: number, front: number): Promise<Built> {
  const up = new THREE.Vector3(0, 1, 0);
  const stones = courses([long, front - back], kit.small ? [0.7, 0.42, 0.03] : [0.46, 0.27, 0.025], (x, y) => ({ at: new THREE.Vector3(x, 0.003, front - y), out: up }), 71, 0);
  return raise(kit, { parts: [part(drape(2, 8, (row, column) => [column * long, 0.004, front + (back - front) * row]), "clay", "#4c4030")], laid: [{ stones: stones.map((stone) => ({ ...stone, size: [stone.size[0], stone.size[1], 0.011] as const })), stuff: "stone", tints: ["#776c5a", "#a29680"] }] });
}
