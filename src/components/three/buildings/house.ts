import * as THREE from "three";
import type { Kit } from "../kit";
import type { Part } from "../matter";
import { panes } from "./glow";
import { courses, flatSpot, raise, voussoirs, type Built, type Laid } from "./masonry";
import { archBand, archLine, block, chance, inArch, part, pick, pierced, plain, turned, type Opening } from "./shapes";

/** Old houses of al-Rashid and al-Mutanabbi streets: bookshops under brick arches, and above them carved wooden bays, the shanasheel. */
export interface HouseStyle {
  readonly width: number;
  readonly height: number;
  /** Arches of the shop below. */
  readonly arches: 1 | 2;
  /** Windows across the front of the bay. */
  readonly windows: number;
  readonly plaster: string;
  readonly wood: string;
}
export const HOUSES: readonly HouseStyle[] = [
  { width: 2.75, height: 4.75, arches: 2, windows: 4, plaster: "#cdb892", wood: "#7a4a28" },
  { width: 2.45, height: 4.05, arches: 1, windows: 3, plaster: "#b99a78", wood: "#5f3b22" },
  { width: 2.95, height: 4.4, arches: 2, windows: 5, plaster: "#d2c6ab", wood: "#6b4526" },
];

const SHOP = 1.72;
const DEEP = 0.95;
const NOOK = 0.36;
const BRICK = ["#a58258", "#d3b487"] as const;
const BAY = { out: 0.46, base: 2.02, tall: 1.5 } as const;
const COVERS = ["#6d2a22", "#8a3a2a", "#2f4a63", "#39593f", "#a5874f", "#4a2f22", "#c7b48c", "#23364a", "#7a5a2e", "#5b2438", "#d6c9a8", "#2f5a5a"] as const;

/** A shelf of books, spines out: thick and thin, tall and short, a few leaning on their neighbours. */
export function shelf(left: number, right: number, y: number, z: number, room: number, random: () => number): Laid[] {
  const books: Laid[] = [];
  let x = left;
  while (x < right - 0.03) {
    const thick = 0.022 + random() * 0.034;
    // a gap where one was sold
    if (random() < 0.05) { x += thick * 2; continue; }
    const tall = room * (0.62 + random() * 0.3);
    const lean = random() < 0.08 ? 0.14 : 0;
    books.push({ at: new THREE.Vector3(x + thick / 2 + lean * tall * 0.5, y + tall / 2, z), out: new THREE.Vector3(0, 0, 1), size: [thick - 0.003, tall, 0.1 + random() * 0.035], tone: random(), roll: -lean, tint: pick(COVERS, random) });
    x += thick + lean * tall;
  }
  return books;
}

/** Turned spindles crossing each other: light and air come in, looks do not. */
function lattice(width: number, height: number, cell: number, wood: string): Part[] {
  const [across, up] = [Math.max(2, Math.round(width / cell)), Math.max(2, Math.round(height / cell))];
  const bars: Part[] = [];
  for (let i = 1; i < across; i++) bars.push(part(block(0.011, height, 0.012, { x: -width / 2 + (i * width) / across }), "wood", wood));
  for (let i = 1; i < up; i++) bars.push(part(block(width, 0.011, 0.012, { y: (i * height) / up, z: 0.007 }), "wood", wood));
  return bars;
}

const shift = (parts: readonly Part[], matrix: THREE.Matrix4): Part[] => parts.map(({ geometry, ...rest }) => ({ ...rest, geometry: geometry.clone().applyMatrix4(matrix) }));

/** One side of the bay: a panelled foot, arched windows behind lattice, and a fretted head. */
function bayFace(width: number, count: number, wood: string, pale: string, cell: number): { readonly parts: Part[]; readonly lit: THREE.BufferGeometry[] } {
  const { tall } = BAY;
  const each = width / count;
  const [sill, head] = [0.46, 1.16];
  const windows: Opening[] = Array.from({ length: count }, (_, i) => ({ x: (i + 0.5) * each - width / 2, y: sill, width: each * 0.72, height: head - sill, kind: "pointed", steps: 5 }));
  const parts: Part[] = [
    part(pierced(plain(width, tall), windows, 0.035), "wood", wood),
    part(block(width + 0.05, 0.05, 0.06, { y: sill - 0.05, z: 0.012 }), "wood", pale),
    part(block(width + 0.05, 0.045, 0.06, { y: head + 0.07, z: 0.012 }), "wood", pale),
    part(block(width + 0.03, 0.05, 0.05, { y: 0, z: 0.008 }), "wood", pale),
    ...windows.flatMap(({ x, width: w, height: h }) => [
      part(archBand(w, h, "pointed", 0.018, 0.02, { x, y: sill }, 5), "wood", pale),
      ...shift(lattice(w, h * 0.62, cell, pale), new THREE.Matrix4().makeTranslation(x, sill, -0.025)),
      // a carved panel under each window
      part(block(each * 0.74, 0.3, 0.012, { x, y: 0.08, z: 0.004 }), "wood", pale),
      part(block(each * 0.56, 0.2, 0.014, { x, y: 0.13, z: 0.01 }), "wood", wood),
      part(new THREE.OctahedronGeometry(0.055, 0).scale(1, 1.3, 0.35).translate(x, 0.23, 0.02), "wood", pale),
    ]),
    ...Array.from({ length: count + 1 }, (_, i) => part(block(0.035, tall - 0.06, 0.045, { x: i * each - width / 2, y: 0.03, z: 0.012 }), "wood", pale)),
    // a fringe of little turned drops under the eaves
    ...Array.from({ length: count * 5 }, (_, i) => part(turned([[0, -0.05], [0.012, -0.035], [0.006, -0.02], [0.013, 0], [0.013, 0.02]], 5, { x: ((i + 0.5) / (count * 5) - 0.5) * width, y: tall - 0.08, z: 0.03 }), "wood", pale)),
  ];
  const lit = windows.map(({ x, width: w, height: h }) => new THREE.ShapeGeometry(new THREE.Shape(archLine(w, h, "pointed", 4).map(([px, py]) => new THREE.Vector2(x + px, sill + py)))).translate(0, 0, -0.05));
  return { parts, lit };
}

export async function makeHouse(kit: Kit, { width, height, arches, windows, plaster, wood }: HouseStyle, seed: number): Promise<Built & { readonly glow: THREE.BufferGeometry }> {
  const random = chance(seed);
  const half = width / 2;
  const pale = `#${new THREE.Color(wood).lerp(new THREE.Color("#c08a55"), 0.35).getHexString()}`;
  const each = (width - 0.3) / arches;
  const doors: Opening[] = Array.from({ length: arches }, (_, i) => ({ x: (i + 0.5) * each - (width - 0.3) / 2, y: 0.03, width: each - 0.24, height: 1.46, kind: "pointed", steps: 8 }));
  const shelves: Part[] = [];
  const books: Laid[] = [];
  doors.forEach(({ x, width: w }) => {
    const [left, right] = [x - w / 2 + 0.02, x + w / 2 - 0.02];
    const rows = 5;
    for (let i = 0; i < rows; i++) {
      const y = 0.08 + i * 0.262;
      shelves.push(part(block(w, 0.02, 0.17, { x, y: y - 0.02, z: -NOOK + 0.09 }), "wood", pale));
      books.push(...shelf(left, right, y, -NOOK + 0.03, 0.235, random));
    }
    shelves.push(...[left, x, right].map((at) => part(block(0.022, 1.4, 0.17, { x: at, y: 0.04, z: -NOOK + 0.09 }), "wood", wood)));
  });
  // the shop's walls, its arches and what is behind them
  const face = 0.1;
  const parts: Part[] = [
    part(pierced(plain(width, SHOP), doors, face), "clay", "#9c7c55"),
    part(block(width, height, DEEP - NOOK, { z: -NOOK - (DEEP - NOOK) / 2 }, 0.35), "plaster", "#8d7a5e"),
    ...[-1, 1].map((hand) => part(block(0.06, height, NOOK, { x: hand * (half - 0.03), z: -NOOK / 2 }, 0.3), "plaster", plaster)),
    ...doors.slice(1).map((_, i) => part(block(0.2, SHOP, NOOK - face, { x: (i + 1) * each - (width - 0.3) / 2, z: -(NOOK + face) / 2 }), "clay", "#8a6c4a")),
    part(block(width, 0.06, NOOK - face, { y: SHOP - 0.1, z: -(NOOK + face) / 2 }), "clay", "#7a5f41"),
    ...doors.map(({ x, y = 0, width: w, height: h }) => part(archBand(w, h, "pointed", 0.03, 0.026, { x, y }, 8), "clay", "#c9a878")),
    ...shelves,
    // the floor above: plaster, with corners and bands of cut brick
    part(block(width, height - SHOP, NOOK, { y: SHOP, z: -NOOK / 2 }, 0.13), "plaster", plaster),
    part(block(width + 0.05, 0.07, 0.12, { y: SHOP - 0.02, z: 0.005 }), "clay", "#c3a072"),
    part(block(width + 0.09, 0.04, 0.16, { y: SHOP + 0.05, z: 0.01 }), "clay", "#b08e62"),
    part(block(width + 0.08, 0.06, 0.2, { y: height - 0.05, z: 0 }), "clay", "#c3a072"),
    part(block(width + 0.14, 0.05, 0.26, { y: height + 0.01, z: 0 }), "clay", "#b08e62"),
    ...Array.from({ length: Math.round(width / 0.1) }, (_, i) => part(block(0.05, 0.07, 0.09, { x: (i + 0.5) * 0.1 - half, y: height - 0.12, z: 0.035, turn: Math.PI / 4 }), "clay", "#c3a072")),
    ...[-1, 1].map((hand) => part(block(0.12, height - SHOP - 0.1, 0.05, { x: hand * (half - 0.06), y: SHOP + 0.09, z: 0 }, 0.3), "clay", "#b8966a")),
  ];
  // the bay hangs out over the street on carved brackets
  const bay = Math.min(width * 0.64, windows * 0.44);
  const cell = kit.small ? 0.07 : 0.042;
  const front = bayFace(bay, windows, wood, pale, cell);
  const flank = bayFace(BAY.out, 1, wood, pale, cell);
  const [toFront, ...toSides] = [
    new THREE.Matrix4().makeTranslation(0, BAY.base, BAY.out),
    ...[-1, 1].map((hand) => new THREE.Matrix4().makeTranslation((hand * bay) / 2, BAY.base, BAY.out / 2).multiply(new THREE.Matrix4().makeRotationY((hand * Math.PI) / 2))),
  ];
  const eaves = BAY.base + BAY.tall;
  parts.push(
    ...shift(front.parts, toFront),
    ...toSides.flatMap((side) => shift(flank.parts, side)),
    part(block(bay + 0.02, 0.06, BAY.out, { y: BAY.base - 0.03, z: BAY.out / 2 }), "wood", wood),
    part(block(bay + 0.2, 0.045, BAY.out + 0.12, { y: eaves, z: BAY.out / 2 + 0.03 }), "wood", pale),
    part(block(bay + 0.12, 0.05, BAY.out + 0.07, { y: eaves + 0.045, z: BAY.out / 2 + 0.01 }), "wood", wood),
    ...Array.from({ length: windows + 1 }, (_, i) => {
      const x = (i / windows - 0.5) * (bay - 0.1);
      const bracket = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(BAY.out * 0.92, 0), new THREE.Vector2(BAY.out * 0.8, -0.06), new THREE.Vector2(BAY.out * 0.5, -0.1), new THREE.Vector2(BAY.out * 0.36, -0.2), new THREE.Vector2(0.05, -0.27), new THREE.Vector2(0, -0.3)]);
      return part(new THREE.ExtrudeGeometry(bracket, { depth: 0.055, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(x + 0.027, BAY.base - 0.03, 0), "wood", pale);
    }),
  );
  const above = height - eaves - 0.2;
  // small windows under the roof, where there is room
  const attic = above > 0.42 ? [-0.32, 0.32].map((x) => x * width) : [];
  parts.push(...attic.flatMap((x) => [part(archBand(0.3, 0.36, "pointed", 0.035, 0.03, { x, y: eaves + 0.14 }, 5), "clay", "#c3a072"), ...shift(lattice(0.3, 0.3, cell, wood), new THREE.Matrix4().makeTranslation(x, eaves + 0.14, 0.012))]));

  const lit = [front.lit.map((pane) => pane.applyMatrix4(toFront)), ...toSides.map((side) => flank.lit.map((pane) => pane.clone().applyMatrix4(side)))].flat();
  const upper = attic.map((x) => new THREE.PlaneGeometry(0.28, 0.3).translate(x, eaves + 0.29, 0.004));
  const isWall = (x: number, y: number) => y < SHOP - 0.03 && !doors.some((door) => inArch(x - door.x, y, door.width + 0.33, door.height + 0.17, "pointed"));
  const size = kit.small ? ([0.19, 0.075, 0.012] as const) : ([0.125, 0.046, 0.01] as const);
  // bricks on edge turn over each arch
  const rings = doors.flatMap(({ x, y = 0, width: w, height: h }) => voussoirs(archLine(w + 0.06, h + 0.03, "pointed", 8), [0.105, size[1], 0.016], 0, seed + 9, [x, y]));
  const stones = [...courses([width, SHOP], size, flatSpot(-half, 0, isWall), seed), ...rings];
  // plaster has fallen from the wall in places, and the brick shows
  const bare = courses([width, height - SHOP - 0.3], size, (x, y) => {
    const patch = Math.sin(x * 2.3 + seed * 1.7) + Math.sin(y * 3.1 + seed) + 0.6 * Math.sin(x * 6.1 - y * 4.3);
    return patch > 1.55 && Math.abs(x - half) > 0.05 ? { at: new THREE.Vector3(x - half, SHOP + 0.12 + y, -0.002), out: new THREE.Vector3(0, 0, 1) } : null;
  }, seed + 5, 0.1);
  const built = await raise(kit, { parts, laid: [{ stones: [...stones, ...bare], stuff: "clay", tints: BRICK }, { stones: books, stuff: "leather", tints: [COVERS[0], COVERS[4]] }] });
  return { ...built, glow: panes([...lit, ...upper], 0.6, 0.85) };
}
