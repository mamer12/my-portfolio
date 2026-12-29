import type { Kit } from "../kit";
import { matter, merge, type Part } from "../matter";
import * as THREE from "three";
import { drape, part, tube, type Point } from "./shapes";

/** A sailing boat of the Tigris: a long hull with a high stem, a raked mast and one slanting sail. Its bow points left. */
const LONG = 1.5;
const PLANKS = 6;
const WOOD = ["#6f4a2b", "#7d5533", "#644227", "#86603b", "#734d2d", "#5a3b22"] as const;

/** Half the width of the hull, and the height of its keel and rail, from stern (0) to bow (1). */
const beam = (t: number): number => 0.27 * Math.sin(Math.PI * Math.min(0.13 + t * 0.87, 1)) ** 0.72;
const keel = (t: number): number => -0.13 + 0.62 * Math.max(0, t - 0.62) ** 2 * 2.4 + 0.16 * Math.max(0, 0.22 - t) * 2.2;
const rail = (t: number): number => 0.13 + 0.62 * Math.max(0, t - 0.5) ** 2 * 1.9 + 0.12 * Math.max(0, 0.3 - t);

/** A point on the side of the hull: `up` runs from the keel to the rail. */
const skin = (t: number, up: number, hand: number, inset = 0): Point => [
  LONG * (0.5 - t) - 0.06 * up * Math.max(0, t - 0.7) * 3,
  keel(t) + (rail(t) - keel(t)) * up,
  hand * Math.max(beam(t) * Math.sin(Math.min(up * 1.35 + 0.08, 1) * (Math.PI / 2)) ** 0.8 - inset, 0.001),
];

export function sailboatParts(kit: Kit): { readonly hull: readonly Part[]; readonly rig: readonly Part[] } {
  const steps = kit.small ? 14 : 26;
  const sides = [-1, 1].flatMap((hand) => Array.from({ length: PLANKS }, (_, i) => {
    // each plank laps over the one below
    const plank = drape(2, steps, (row, column) => skin(column, (i + row) / PLANKS, hand, row < 1 ? -0.006 : 0.002));
    return part(plank, "wood", WOOD[(i + (hand > 0 ? 0 : 3)) % WOOD.length]);
  }));
  const inside = [-1, 1].map((hand) => part(drape(3, steps, (row, column) => skin(column, 0.25 + row * 0.75, hand, 0.022)), "wood", "#4b3220"));
  const rails = [-1, 1].map((hand) => part(tube(Array.from({ length: steps + 1 }, (_, i): Point => skin(i / steps, 1.01, hand)), 0.013, 6), "wood", "#94693f"));
  const stem = part(tube([skin(0.93, 0.1, 0), skin(1, 0.5, 0), skin(1, 1, 0), [-LONG / 2 - 0.09, rail(1) + 0.1, 0]], (t) => 0.024 - t * 0.008, 7), "wood", "#5a3b22");
  const seats = [0.2, 0.42, 0.66].map((t) => part(new THREE.BoxGeometry(0.075, 0.016, beam(t) * 1.86).translate(LONG * (0.5 - t), rail(t) - 0.035, 0), "wood", "#8a6440"));
  const deck = part(drape(1, steps, (row, column) => { const t = 0.05 + column * 0.88; return [LONG * (0.5 - t), Math.max(keel(t) + 0.07, 0.0), (row * 2 - 1) * beam(t) * 0.86]; }), "wood", "#6a4a2e");
  const cargo = ([[0.33, 0.07, "#b69a62"], [0.52, 0.085, "#9d6b43"], [0.56, 0.06, "#b3844f"]] as const).map(([t, r, tint], i) => part(new THREE.SphereGeometry(r, 12, 9).scale(1, 1.15, 1).translate(LONG * (0.5 - t), 0.08, i === 2 ? 0.1 : -0.04), i ? "clay" : "cloth", tint));
  const rudder = part(new THREE.BoxGeometry(0.12, 0.3, 0.014).translate(LONG / 2 + 0.03, 0.0, 0), "wood", "#5a3b22");

  const [foot, head]: readonly Point[] = [[-0.12, -0.02, 0], [-0.3, 1.32, 0]];
  const [low, high]: readonly Point[] = [[-0.92, 0.5, 0.05], [0.12, 1.86, 0.05]];
  // the yard slants across the mast; the sail hangs from it and fills with wind
  const corner: Point = [0.62, 0.3, 0.06];
  const cloth = (row: number, column: number): Point => {
    const along: Point = [low[0] + (high[0] - low[0]) * column, low[1] + (high[1] - low[1]) * column, low[2]];
    const down: Point = [low[0] + 0.06 + (corner[0] - low[0]) * column, low[1] - 0.1 + (corner[1] - low[1]) * column * 0.9, corner[2]];
    const belly = Math.sin(Math.PI * row) ** 0.8 * Math.sin(Math.PI * Math.min(column * 0.9 + 0.08, 1)) * 0.26;
    const seam = 0.006 * Math.cos(column * 9 * Math.PI * 2);
    return [along[0] + (down[0] - along[0]) * row, along[1] + (down[1] - along[1]) * row, along[2] + belly + seam];
  };
  const sail = part(drape(kit.small ? 8 : 14, kit.small ? 18 : 45, (row, column) => cloth(1 - row, column)), "cloth", "#d8cbb0");
  const seams = kit.small ? [] : [1, 2, 3, 4, 5, 6, 7, 8].map((i) => part(tube(Array.from({ length: 9 }, (_, k): Point => { const [x, y, z] = cloth(k / 8, i / 9); return [x, y, z + 0.004]; }), 0.004, 4), "cloth", "#a89a7c"));
  const ropes = ([[head, [0.6, 0.18, 0]], [head, [-0.72, 0.42, 0]], [corner, [0.58, 0.16, 0.05]], [head, [-0.05, 0.13, 0.25]], [head, [-0.05, 0.13, -0.25]]] as const).map(([from, to]) => part(tube([from, to], 0.0045, 3), "cloth", "#8d7a57"));
  return {
    hull: [...sides, ...inside, ...rails, stem, ...seats, deck, ...cargo, rudder],
    rig: [part(tube([foot, head], (t) => 0.022 - t * 0.008, 8), "wood", "#7a5634"), part(tube([low, high], (t) => 0.014 + 0.006 * Math.sin(t * Math.PI), 7), "wood", "#8a6440"), sail, ...seams, ...ropes],
  };
}

const hulls = new WeakMap<Kit, THREE.BufferGeometry>();

/** The same boat upside down, following it in the water. */
export function reflect(thing: THREE.Object3D, below: THREE.Object3D, water: number): void {
  below.position.set(thing.position.x, 2 * water - thing.position.y, thing.position.z);
  below.rotation.set(-thing.rotation.x, thing.rotation.y, -thing.rotation.z);
  below.scale.set(1, -1, 1);
  below.visible = thing.visible;
}

/** A boat that floats on y = 0, `size` times the usual length of one and a half. */
export function makeSailboat(kit: Kit, size = 1): THREE.Group {
  const geometry = hulls.get(kit) ?? (() => { const { hull, rig } = sailboatParts(kit); return merge([...hull, ...rig]); })();
  hulls.set(kit, geometry);
  const group = new THREE.Group();
  const boat = new THREE.Mesh(geometry, matter(kit));
  boat.scale.setScalar(size);
  group.add(boat);
  return group;
}
