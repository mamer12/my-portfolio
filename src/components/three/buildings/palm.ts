import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Kit } from "../kit";
import { matter, merge, type Part } from "../matter";
import { grown } from "./masonry";
import { chance, drape, part, pick, surface, tube, type Point } from "./shapes";
import { wind } from "./wind";

/** Date palms: a ringed trunk that leans and straightens, a crown of arching fronds, and heavy bunches of dates. */
const TRUNK = 3;
const LEAN = 0.22;
const GREENS = ["#5d7440", "#6b8049", "#4d6539", "#7a8850"] as const;
const DRY = ["#8d7748", "#7b6539"] as const;

const middle = (t: number): Point => [LEAN * (Math.sin(t * Math.PI * 0.85) * 0.7) * t, t * TRUNK, 0];

/** Triangles that share no corners. */
const loose = (corners: readonly number[]): THREE.BufferGeometry => surface(corners, Array.from({ length: corners.length / 3 }, (_, i) => i));

/** The stubs of old fronds climb the trunk in a spiral. */
function trunk(small: boolean): THREE.BufferGeometry {
  const random = chance(3);
  const path = Array.from({ length: 15 }, (_, i) => middle(i / 14));
  const thick = (t: number) => 0.115 * (1 - 0.34 * t) + 0.05 * Math.max(0, 1 - t * 9) ** 2;
  // scales of one colour are one part: a hundred small parts take long to join
  const tones = ["#8b7050", "#9a7e5a", "#75603f"] as const;
  const scales = tones.map(() => [] as number[]);
  const rows = small ? 24 : 44;
  for (let row = 0; row < rows; row++) {
    const t = 0.03 + (row / rows) * 0.96;
    const [x, y] = middle(t);
    const round = small ? 5 : 7;
    for (let k = 0; k < round; k++) {
      const a = ((k + (row % 2) * 0.5) / round) * Math.PI * 2;
      const r = thick(t);
      const [w, h, out] = [((Math.PI * r) / round) * 1.05, (TRUNK / rows) * 1.25, r * 0.2 + random() * 0.008];
      const at = (side: number, up: number, far: number): Point => [x + Math.sin(a + (side * w) / r) * (r * 0.97 + far), y + up, Math.cos(a + (side * w) / r) * (r * 0.97 + far)];
      // a worn scale: wide below, a point above, standing off the trunk
      const [bl, br, tl, tr, tip] = [at(-1, -h * 0.5, 0), at(1, -h * 0.5, 0), at(-0.62, h * 0.4, out), at(0.62, h * 0.4, out), at(0, h * 0.55, out * 0.2)];
      pick(scales, random).push(...bl, ...br, ...tr, ...bl, ...tr, ...tl, ...tl, ...tr, ...tip);
    }
  }
  const stubs = scales.map((corners, i) => part(loose(corners), "wood", tones[i]));
  return merge([part(tube(path, thick, small ? 7 : 10), "wood", "#5c4a33"), ...stubs]);
}

/** One frond: a rib that bends under its own weight, and a comb of narrow leaflets on either side. */
function frond(length: number, rise: number, droop: number, pairs: number, tint: string, random: () => number): Part[] {
  const bend = (t: number): Point => [0, Math.sin(rise) * length * t - droop * length * t * t * (0.6 + 0.4 * t), Math.cos(rise) * length * t * (1 - 0.12 * droop * t)];
  const path = Array.from({ length: 8 }, (_, i) => bend(i / 7));
  const corners: number[] = [];
  for (let i = 0; i < pairs; i++) {
    const t = 0.16 + (i / (pairs - 1)) * 0.84;
    const [, y, z] = bend(t);
    const [, y2, z2] = bend(Math.min(t + 0.02, 1.02));
    const [dy, dz] = [y2 - y, z2 - z];
    const norm = Math.hypot(dy, dz) || 1;
    const [ty, tz] = [dy / norm, dz / norm];
    const long = length * 0.3 * Math.sin(Math.PI * (0.14 + t * 0.74)) * (0.85 + random() * 0.3);
    for (const hand of [-1, 1]) {
      // each leaflet sweeps forward and folds up from the rib, then hangs
      const forward = 0.62 + t * 0.5;
      const lift = 0.28 - t * 0.12 + (random() - 0.5) * 0.24;
      const tip: Point = [hand * long * Math.cos(forward), y + ty * long * Math.sin(forward) + tz * long * (lift - 0.22), z + tz * long * Math.sin(forward) - ty * long * lift];
      const wide = 0.009 + 0.004 * (1 - t);
      const mid: Point = [tip[0] * 0.5, (y + tip[1]) / 2 + long * 0.05, (z + tip[2]) / 2];
      corners.push(0, y - ty * wide, z - tz * wide, 0, y + ty * wide, z + tz * wide, mid[0], mid[1] + ty * wide * 1.3, mid[2] + tz * wide * 1.3);
      corners.push(0, y - ty * wide, z - tz * wide, mid[0], mid[1] + ty * wide * 1.3, mid[2] + tz * wide * 1.3, mid[0], mid[1] - ty * wide * 1.3, mid[2] - tz * wide * 1.3);
      corners.push(mid[0], mid[1] - ty * wide * 1.3, mid[2] - tz * wide * 1.3, mid[0], mid[1] + ty * wide * 1.3, mid[2] + tz * wide * 1.3, ...tip);
    }
  }
  const leaves = loose(corners);
  return [part(leaves, "leaf", tint), part(tube(path, (t) => 0.016 * (1 - t * 0.8), 4), "leaf", "#8b8a55")];
}

function crown(small: boolean): THREE.BufferGeometry {
  const random = chance(8);
  const count = small ? 18 : 30;
  const fronds = Array.from({ length: count }, (_, i) => {
    // young ones stand up in the middle, old ones hang at the rim
    const age = (i / (count - 1)) ** 0.72;
    const old = age > 0.9;
    const pieces = frond(1.02 + random() * 0.2 - age * 0.1, 1.36 - age * 1.32, 0.46 + age * 0.3, small ? 14 : 25, old ? pick(DRY, random) : pick(GREENS, random), random);
    const place = new THREE.Matrix4().makeRotationY(i * 2.39996 + random() * 0.3).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.03));
    return pieces.map(({ geometry, ...rest }) => ({ ...rest, geometry: geometry.applyMatrix4(place) }));
  }).flat();
  const date = new THREE.OctahedronGeometry(0.019, 0).scale(0.85, 1.35, 0.85).getAttribute("position").array;
  const ripe = ["#8c4a1f", "#a85d26", "#6b3315", "#b97730"] as const;
  const fruit = ripe.map(() => [] as number[]);
  const stems = Array.from({ length: small ? 4 : 6 }, (_, i) => {
    const a = i * 1.13 + 0.4;
    const [sx, sz] = [Math.sin(a), Math.cos(a)];
    for (let k = 0; k < (small ? 18 : 40); k++) {
      const [down, turn] = [random(), random() * Math.PI * 2];
      const r = 0.075 * Math.sin(Math.PI * (0.2 + down * 0.72)) * Math.sqrt(random());
      const at = [sx * 0.235 + Math.cos(turn) * r, -0.1 - down * 0.27, sz * 0.235 + Math.sin(turn) * r];
      const bunch = pick(fruit, random);
      date.forEach((value, c) => bunch.push(value + at[c % 3]));
    }
    return part(tube([[sx * 0.05, 0.02, sz * 0.05], [sx * 0.17, 0.02, sz * 0.17], [sx * 0.23, -0.1, sz * 0.23]], 0.011, 4), "wood", "#c08a3c");
  });
  const bunches = [...stems, ...fruit.map((corners, i) => part(loose(corners), "leather", ripe[i]))];
  const heart = part(drape(3, 8, (row, column) => { const a = column * Math.PI * 2; const r = [0.09, 0.115, 0.07, 0.01][Math.round(row * 3)]; return [Math.sin(a) * r, -0.12 + row * 0.24, Math.cos(a) * r]; }), "wood", "#7a6238");
  return merge([...fronds, ...bunches, heart]);
}

export interface PalmSpot {
  readonly x: number;
  readonly z: number;
  /** To the top of the trunk and the crown on it. */
  readonly height: number;
  readonly turn?: number;
  readonly y?: number;
}
export interface Grove {
  readonly group: THREE.Group;
  /** The same palms upside down, for the water. */
  readonly below: THREE.Group;
  update(time: number): void;
}

const shapes = new WeakMap<Kit, { readonly trunk: THREE.BufferGeometry; readonly crown: THREE.BufferGeometry }>();

/** Any number of palms in two draw calls, and two more for their reflections. */
export function makeGrove(kit: Kit, spots: readonly PalmSpot[]): Grove {
  const shape = shapes.get(kit) ?? { trunk: trunk(kit.small), crown: crown(kit.small) };
  shapes.set(kit, shape);
  const group = new THREE.Group();
  const below = new THREE.Group();
  below.scale.y = -1;
  const trunks = new THREE.InstancedMesh(shape.trunk, matter(kit), spots.length);
  const crowns = new THREE.InstancedMesh(shape.crown, matter(kit), spots.length);
  group.add(trunks, crowns);
  const [low, high] = [new THREE.InstancedMesh(shape.trunk, matter(kit), 0), new THREE.InstancedMesh(shape.crown, matter(kit), 0)];
  [low.instanceMatrix, high.instanceMatrix] = [trunks.instanceMatrix, crowns.instanceMatrix];
  low.count = high.count = spots.length;
  below.add(low, high);
  const [whole, part2, tilt, euler, top] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3(...middle(1))];
  const size = new THREE.Vector3();
  const at = new THREE.Vector3();
  const update = (time: number) => {
    spots.forEach(({ x, z, y = 0, height, turn = 0 }, i) => {
      const scale = height / (TRUNK + 0.55);
      const push = wind(time, x) * 0.02;
      whole.compose(at.set(x, y, z), tilt.setFromEuler(euler.set(0, turn, -push, "ZXY")), size.setScalar(scale));
      trunks.setMatrixAt(i, whole);
      // the crown gives way more than the trunk, and a moment later
      part2.compose(top, tilt.setFromEuler(euler.set(wind(time - 0.5, x + 3) * 0.03, 0, -wind(time - 0.35, x) * 0.05, "XYZ")), size.setScalar(1));
      crowns.setMatrixAt(i, whole.multiply(part2));
    });
    trunks.instanceMatrix.needsUpdate = crowns.instanceMatrix.needsUpdate = true;
  };
  update(0);
  for (const mesh of [trunks, crowns, low, high]) {
    mesh.computeBoundingSphere();
    if (mesh.boundingSphere) mesh.boundingSphere.radius += 0.5; // room to sway
  }
  return { group, below, update };
}

/** Rushes at the water's edge. */
export function makeRushes(kit: Kit, spots: readonly (readonly [x: number, z: number, height: number])[]): THREE.BufferGeometry {
  const random = chance(29);
  const blades = spots.flatMap(([x, z, height]) => Array.from({ length: kit.small ? 7 : 14 }, () => {
    const [a, reach, tall] = [random() * Math.PI * 2, random() * 0.16, height * (0.6 + random() * 0.5)];
    const path: Point[] = [[x + Math.cos(a) * reach, -0.06, z + Math.sin(a) * reach], [x + Math.cos(a) * reach * 1.4, tall * 0.55, z + Math.sin(a) * reach * 1.4], [x + Math.cos(a) * reach * 2.6, tall, z + Math.sin(a) * reach * 2.6]];
    return grown(path, (t) => 0.009 * (1 - t * 0.85), 3, "leaf", pick(["#6f7a41", "#87843f", "#5a6c39", "#a08f52"], random));
  }));
  return mergeGeometries(blades);
}
