import * as THREE from "three";
import type { Kit } from "../kit";
import { courses, flatSpot, raise, voussoirs, type Built } from "./masonry";
import { archBand, archLine, block, chance, drape, part, pierced, turned, type Flat, type Opening } from "./shapes";

/** Taq Kasra, the palace of Ctesiphon, about 540: the widest vault ever built of plain brick, open to the river. */
const SPAN = 2.36;
const VAULT = 3.5;
const DEEP = 2.7;
const WALL = 0.34;
/** From the middle to the end of each wing. The right one has lost its upper floors. */
const END = 3.05;
const FLOORS = [
  { from: 0.06, tall: 1.12, arches: 2 },
  { from: 1.24, tall: 0.78, arches: 3 },
  { from: 2.08, tall: 0.62, arches: 5 },
  { from: 2.76, tall: 0.5, arches: 6 },
] as const;

const TINTS = ["#96805d", "#d9c49c"] as const;
const FACE = "#b0966f";
const DEEPEST = "#7d6040";

/** The broken edge of the wall, from the right end over the crown to the left. */
const EDGE: readonly Flat[] = [
  [END, 1.98], [2.86, 2.05], [2.8, 2.32], [2.52, 2.36], [2.44, 2.72], [2.2, 2.78], [2.12, 3.16], [1.86, 3.22], [1.72, 3.5], [1.38, 3.62], [1.1, 3.78], [0.7, 3.86], [0.46, 4.02], [0.1, 4.05], [-0.3, 4.0],
  [-0.62, 3.9], [-1.0, 3.86], [-1.3, 3.66], [-1.7, 3.62], [-1.92, 3.5], [-2.3, 3.54], [-2.66, 3.46], [-2.8, 3.38], [-END, 3.4],
];
const topAt = (x: number): number => {
  const i = EDGE.findIndex(([at], k) => k < EDGE.length - 1 && x <= at && x >= EDGE[k + 1][0]);
  if (i < 0) return 0;
  const [[ax, ay], [bx, by]] = [EDGE[i], EDGE[i + 1]];
  return ay + ((x - ax) / (bx - ax || 1)) * (by - ay);
};

export function makeCtesiphon(kit: Kit, turn = 0): Promise<Built> {
  const inner = SPAN / 2 + 0.33;
  const wing = END - inner;
  const niches: Opening[] = FLOORS.flatMap(({ from, tall, arches }) => [-1, 1].flatMap((hand) =>
    Array.from({ length: arches }, (_, i): Opening => {
      const each = wing / arches;
      return { x: hand * (inner + each * (i + 0.5)), y: from + 0.03, width: each * (arches === 2 ? 0.5 : 0.62), height: tall * 0.82, kind: "round", steps: 5 };
    }).filter(({ x, y = 0, width, height }) => y + height + 0.08 < Math.min(topAt(x - width / 2), topAt(x + width / 2)))));
  const arch = archLine(SPAN, VAULT, "great", 10);
  // the facade: a wall with the great opening cut out of its foot
  const left = arch.filter(([x]) => x <= 0);
  const right = arch.filter(([x]) => x >= 0);
  const outline: Flat[] = [[-END, 0], ...left, ...right.slice(1), [END, 0], ...EDGE];
  const facade = pierced(outline, niches, 0.13);
  const backing = pierced(outline, [], WALL - 0.13, { z: -0.13 });
  const line = archLine(SPAN, VAULT, "great", 14);
  const vault = drape(16, line.length - 1, (row, column) => {
    const [x, y] = line[Math.round(column * (line.length - 1))];
    return [x, y, -WALL + 0.02 - row * (DEEP - WALL)];
  }, false);
  const shell = drape(8, line.length - 1, (row, column) => {
    const [x, y] = line[Math.round(column * (line.length - 1))];
    return [x * 1.26, y * 1.07, -WALL - row * (DEEP - WALL)];
  }, false);
  const random = chance(11);
  const columns = [-1, 1].flatMap((hand) => FLOORS.slice(0, 3).flatMap(({ from, tall, arches }, floor) =>
    Array.from({ length: arches + 1 }, (_, i) => hand * (inner + 0.05 + (i * (wing - 0.1)) / arches))
      .filter((x) => from + tall + 0.1 < topAt(x))
      .flatMap((x) => {
        const thick = [0.075, 0.05, 0.036][floor];
        const shaft = (at: number) => part(turned([[thick * 1.35, 0], [thick * 1.35, 0.05], [thick, 0.07], [thick * 0.92, tall - 0.09], [thick * 1.3, tall - 0.05], [thick * 1.35, tall]], 12, { x: at, y: from, z: 0.005 }), "clay", FACE);
        // on the ground floor they stand in pairs
        return floor === 0 ? [shaft(x - 0.08), shaft(x + 0.08)] : [shaft(x)];
      })));
  const strings = FLOORS.flatMap(({ from, tall }) => [-1, 1].flatMap((hand) => {
    const y = from + tall;
    const pieces: ReturnType<typeof part>[] = [];
    for (let x = inner; x < END - 0.05; x += 0.2) if (topAt(hand * (x + 0.1)) > y + 0.08) pieces.push(part(block(0.2, 0.045 + random() * 0.012, 0.09, { x: hand * (x + 0.1), y, z: 0 }), "clay", "#b8956b"));
    return pieces;
  }));
  const rubble = Array.from({ length: kit.small ? 14 : 34 }, () => {
    const size = 0.03 + random() * 0.05;
    return part(block(size * 2, size, size * 1.4, { x: 1.4 + random() * 1.8, y: 0.035, z: 0.08 + random() ** 2 * 0.2, turn: random() * 3, tip: random() * 0.5, roll: random() * 0.5 }), "clay", random() > 0.5 ? FACE : "#8d6b48");
  });
  const parts = [
    part(facade, "clay", FACE),
    part(backing, "clay", DEEPEST),
    part(vault, "clay", FACE),
    part(shell, "clay", FACE),
    ...niches.map(({ x, y, width, height }) => part(archBand(width, height, "round", 0.03, 0.022, { x, y, z: 0 }, 5), "clay", "#b8956b")),
    ...columns,
    ...strings,
    ...rubble,
    // the back wall of the hall, and the door that led to the palace
    part(pierced(archLine(SPAN * 1.12, VAULT * 1.03, "great", 8).slice().reverse(), [{ x: 0, y: 0.02, width: 0.62, height: 1.15, kind: "round" }], 0.12, { z: -DEEP + 0.1 }), "clay", FACE),
    part(block(1, 1.4, 0.05, { z: -DEEP - 0.12 }), "clay", "#1a120c"),
    part(block(END * 2 + 0.2, 0.05, 0.62, { z: -0.1 }, 0.25), "clay", "#957852"),
    part(block(SPAN, 0.04, DEEP, { z: -DEEP / 2 }, 0.2), "clay", "#957852"),
  ];

  const size = kit.small ? ([0.24, 0.1, 0.014] as const) : ([0.135, 0.05, 0.011] as const);
  /** Half the width of the arch and its two rings at a height. */
  const rings = archLine(SPAN + 0.5, VAULT + 0.25, "great", 14).filter(([x]) => x <= 0);
  const half = (y: number): number => {
    const i = rings.findIndex(([, top]) => top >= y);
    if (i < 0) return -1;
    const [[ax, ay], [bx, by]] = [rings[Math.max(i - 1, 0)], rings[i]];
    return -(ax + ((y - ay) / (by - ay || 1)) * (bx - ax));
  };
  const isWall = (x: number, y: number) =>
    y < topAt(x) - 0.02 && Math.abs(x) > half(y) + size[0] * 0.3 &&
    !FLOORS.some(({ from, tall }) => Math.abs(x) > inner && y > from + tall - 0.02 && y < from + tall + 0.06) &&
    !niches.some((n) => Math.abs(x - n.x) < n.width / 2 + 0.075 && y > (n.y ?? 0) - 0.02 && y < (n.y ?? 0) + n.height + 0.045);
  const front = courses([END * 2, 4], size, flatSpot(-END, 0, isWall), 21, 0.05);
  // inside the vault, bricks stand on edge
  const lengths = line.map((point, i) => (i === 0 ? 0 : Math.hypot(point[0] - line[i - 1][0], point[1] - line[i - 1][1])));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  const inside = courses([DEEP - WALL, total], [size[0] * 1.4, size[1] * 1.3, size[2]], (x, y) => {
    let left2 = y;
    const i = lengths.findIndex((length, k) => { if (k > 0 && left2 <= length) return true; left2 -= length; return false; });
    if (i < 1) return null;
    const [[ax, ay], [bx, by]] = [line[i - 1], line[i]];
    const t = left2 / lengths[i];
    return { at: new THREE.Vector3(ax + (bx - ax) * t, ay + (by - ay) * t, -WALL - x), out: new THREE.Vector3(by - ay, ax - bx, 0).normalize() };
  }, 23, 0.02);
  // two rings of brick on edge carry the great arch
  const fine = archLine(SPAN, VAULT, "great", 22);
  const outer = archLine(SPAN + 0.24, VAULT + 0.125, "great", 22);
  const ring = [...voussoirs(fine, [0.115, size[1], 0.05], 0, 31), ...voussoirs(outer, [0.115, size[1], 0.03], 0, 33)];
  return raise(kit, { parts, laid: [{ stones: [...front, ...inside, ...ring], stuff: "clay", tints: TINTS }], turn });
}
