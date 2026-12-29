import * as THREE from "three";
import type { Kit } from "../kit";
import type { Part } from "../matter";
import { courses, flatSpot, raise, type Built, type Laid } from "./masonry";
import { archLine, block, chance, drape, part, pierced, plain, tube, turned, type Flat, type Opening, type Point } from "./shapes";

/** A temple of Hatra, about 150: arched halls open to the front, with columns, a gable and the sun god over the middle one. */
const HALF = 2.5;
const TALL = 2.28;
const STEPS = 3;
const STEP = 0.11;
const FLOOR = STEPS * STEP;
const DEEP = 1.15;
const PALE = "#d9ccb0";
const CUT = "#cbbc9d";
const TINTS = ["#bfae8c", "#ddd0b4"] as const;

const HALLS: readonly Opening[] = [
  { x: 0, width: 1.22, height: 1.98, kind: "round", steps: 10 },
  { x: -1.62, width: 0.66, height: 1.36, kind: "round", steps: 7 },
  { x: 1.62, width: 0.66, height: 1.36, kind: "round", steps: 7 },
];

/** A fluted column with a base and a leafy capital; a broken one stops short. */
function column(x: number, z: number, radius: number, height: number, fine: boolean, broken = 1): Part[] {
  const flutes = 16;
  const around = flutes * (fine ? 3 : 2);
  const stop = height * broken;
  const shaft = drape(fine ? 7 : 4, around, (row, turn) => {
    const y = 0.13 + row * (stop - (broken < 1 ? 0.13 : 0.36));
    const swell = 1 - 0.12 * row - 0.02 * Math.cos(row * Math.PI);
    const groove = Math.abs(Math.sin(turn * flutes * Math.PI));
    const r = radius * swell * (0.9 + 0.1 * groove ** 0.6);
    const ragged = broken < 1 && row === 1 ? Math.sin(turn * Math.PI * 4) * 0.05 + Math.sin(turn * Math.PI * 10) * 0.025 : 0;
    return [x + Math.sin(turn * Math.PI * 2) * r, y + ragged, z + Math.cos(turn * Math.PI * 2) * r];
  });
  const base = [part(block(radius * 2.9, 0.045, radius * 2.9, { x, z }), "stone", CUT), part(turned([[radius * 1.36, 0.045], [radius * 1.42, 0.065], [radius * 1.3, 0.085], [radius * 1.12, 0.095], [radius * 1.2, 0.115], [radius, 0.135]], 20, { x, z }), "stone", PALE)];
  if (broken < 1) return [part(shaft, "stone", PALE), ...base, part(turned([[radius * 0.86, stop - 0.02], [0, stop + 0.02]], 14, { x, z }), "stone", CUT)];
  const top = height - 0.24;
  const leaves = [0, 1].flatMap((ring) => Array.from({ length: 8 }, (_, i) => {
    const a = ((i + ring * 0.5) / 8) * Math.PI * 2;
    const lift = top + ring * 0.07;
    const path: Point[] = [[radius * 0.86, lift, 0], [radius * 1.0, lift + 0.06, 0], [radius * 1.18, lift + 0.1, 0], [radius * 1.32, lift + 0.09, 0]];
    return part(tube(path.map(([r, y]): Point => [x + Math.sin(a) * r, y, z + Math.cos(a) * r]), (t) => radius * 0.24 * (1 - t * 0.55), 5), "stone", PALE);
  }));
  return [part(shaft, "stone", PALE), ...base, part(turned([[radius * 0.88, top - 0.02], [radius * 0.98, top], [radius * 0.86, top + 0.015], [radius * 0.92, top + 0.1], [radius * 1.25, top + 0.19]], 16, { x, z }), "stone", CUT), ...leaves, part(block(radius * 2.9, 0.055, radius * 2.7, { x, y: height - 0.055, z }), "stone", PALE)];
}

/** A carved face, as they look out from the arches of Hatra. */
function mask(x: number, y: number, z: number, size: number, roll: number): Part[] {
  const ball = (dx: number, dy: number, dz: number, scale: Point) => {
    const geometry = new THREE.SphereGeometry(1, 8, 6);
    geometry.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(dx, dy, dz).multiplyScalar(size), new THREE.Quaternion(), new THREE.Vector3(...scale).multiplyScalar(size)));
    geometry.applyMatrix4(new THREE.Matrix4().makeRotationZ(roll)).translate(x, y, z);
    return part(geometry, "stone", PALE);
  };
  return [ball(0, 0, 0, [0.42, 0.56, 0.4]), ball(0, -0.04, 0.4, [0.08, 0.16, 0.12]), ball(-0.17, 0.1, 0.3, [0.13, 0.05, 0.1]), ball(0.17, 0.1, 0.3, [0.13, 0.05, 0.1]), ball(0, -0.26, 0.3, [0.16, 0.05, 0.1]), ball(0, 0.38, -0.02, [0.56, 0.32, 0.36]), ball(-0.44, 0.02, -0.08, [0.18, 0.46, 0.26]), ball(0.44, 0.02, -0.08, [0.18, 0.46, 0.26])];
}

/** Someone in a long robe, one hand raised: the kings and nobles of Hatra stood along its walls. */
function statue(x: number, y: number, z: number, tall: number): Part[] {
  const s = tall / 1.7;
  const robe = drape(9, 26, (row, turn) => {
    const a = turn * Math.PI * 2;
    const outline = [0.24, 0.23, 0.21, 0.19, 0.18, 0.19, 0.215, 0.23, 0.17, 0.07][Math.round(row * 9)];
    const fold = 1 + 0.07 * Math.sin(a * 9 + row * 3) * (1 - row);
    return [x + Math.sin(a) * outline * fold * s, y + row * 1.42 * s, z + Math.cos(a) * outline * fold * 0.68 * s];
  });
  const arm = (hand: number, path: readonly Point[]) => part(tube(path.map(([px, py, pz]): Point => [x + hand * px * s, y + py * s, z + pz * s]), (t) => (0.062 - t * 0.022) * s, 6), "stone", PALE);
  return [part(robe, "stone", PALE), arm(1, [[0.2, 1.3, 0], [0.27, 1.05, 0.05], [0.24, 1.1, 0.18], [0.2, 1.36, 0.22]]), arm(-1, [[0.2, 1.3, 0], [0.26, 1.05, 0.03], [0.12, 0.95, 0.16]]), ...mask(x, y + 1.56 * s, z, 0.24 * s, 0), part(block(0.5 * s, 0.05, 0.36 * s, { x, y: y - 0.05, z }), "stone", CUT)];
}

/** The sun god's head in a ring of rays, for the middle of the gable. */
function sun(y: number, z: number, size: number): Part[] {
  const rays = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    const long = i % 2 ? 1.25 : 1.5;
    return part(tube([[Math.sin(a) * size * 0.7, y + Math.cos(a) * size * 0.7, z + 0.02], [Math.sin(a) * size * long, y + Math.cos(a) * size * long, z + 0.01]], (t) => size * 0.13 * (1 - t * 0.85), 5), "stone", PALE);
  });
  const disc = new THREE.CylinderGeometry(size, size, 0.045, 28).rotateX(Math.PI / 2).translate(0, y, z + 0.02);
  return [part(disc, "stone", CUT), part(new THREE.TorusGeometry(size, 0.018, 6, 28).translate(0, y, z + 0.045), "stone", PALE), ...rays, ...mask(0, y, z + 0.07, size * 0.95, 0)];
}

export function makeHatra(kit: Kit, turn = 0): Promise<Built> {
  const fine = !kit.small;
  const podium = Array.from({ length: STEPS }, (_, i) => part(block(HALF * 2 + 0.72 - i * 0.24, STEP, 2.5 - i * 0.24, { y: i * STEP, z: -0.62 }, 0.22), "stone", i % 2 ? CUT : PALE));
  const wall = pierced(plain(HALF * 2, TALL), HALLS, 0.3, { y: FLOOR });
  const halls = HALLS.flatMap(({ x, width, height, steps = 8 }) => {
    const line = archLine(width, height, "round", steps);
    const vault = drape(6, line.length - 1, (row, column) => {
      const [px, py] = line[Math.round(column * (line.length - 1))];
      return [x + px, FLOOR + py, -0.28 - row * DEEP];
    });
    return [
      part(vault, "stone", CUT),
      part(pierced(plain(width + 0.1, height + 0.05), [{ x: 0, width: width * 0.42, height: height * 0.5, kind: "flat" }], 0.08, { x, y: FLOOR, z: -DEEP - 0.2 }), "stone", CUT),
      part(block(width * 0.5, height * 0.55, 0.04, { x, y: FLOOR, z: -DEEP - 0.42 }), "stone", "#1d1812"),
      // jambs and lintel of the inner door
      part(block(width * 0.56, 0.07, 0.07, { x, y: FLOOR + height * 0.5, z: -DEEP - 0.18 }), "stone", PALE),
    ];
  });
  // wedge stones round every arch; a face on every third
  const random = chance(5);
  const wedges = HALLS.flatMap(({ x, width, height }, hall) => {
    const [count, thick, spring] = [hall ? 11 : 15, hall ? 0.13 : 0.2, height - width / 2];
    return Array.from({ length: count }, (_, i) => {
      const a = ((i + 0.5) / count) * Math.PI;
      const r = width / 2 + thick / 2;
      const wide = (Math.PI * r) / count - 0.012;
      const [px, py] = [x - Math.cos(a) * r, FLOOR + spring + Math.sin(a) * r];
      const stone = part(block(wide, thick, 0.05 + random() * 0.012).translate(0, -thick / 2, 0.02).applyMatrix4(new THREE.Matrix4().makeRotationZ(Math.PI / 2 - a)).translate(px, py, 0), "stone", i % 2 ? PALE : CUT);
      return i % 3 === 1 && (fine || !hall) ? [stone, ...mask(px, py, 0.07, thick * 0.8, Math.PI / 2 - a)] : [stone];
    }).flat().concat([-1, 1].map((hand) => part(block(thick + 0.05, 0.07, 0.09, { x: x + hand * (width / 2 + thick / 2), y: FLOOR + spring - 0.07, z: 0.02 }), "stone", PALE)));
  });
  const columns = [-0.98, 0.98, -2.24, 2.24].flatMap((x) => column(x, 0.1, 0.135, TALL, fine).map(({ geometry, stuff, tint }) => part(geometry.translate(0, FLOOR, 0), stuff, tint)));
  const ruins = [[-2.72, 0.62], [2.72, 0.36]].flatMap(([x, share]) => column(x, 0.32, 0.12, TALL, fine, share).map(({ geometry, stuff, tint }) => part(geometry.translate(0, STEP, 0), stuff, tint)));

  // entablature: two plain bands, a frieze of rosettes, teeth, and the cornice
  const over = FLOOR + TALL;
  const wide = HALF * 2 + 0.06;
  const teeth = Array.from({ length: 46 }, (_, i) => part(block(0.06, 0.05, 0.08, { x: (i - 22.5) * 0.11, y: over + 0.34, z: 0.24 }), "stone", PALE));
  const flower = new THREE.TorusGeometry(0.045, 0.016, 5, 10);
  const roses = Array.from({ length: 21 }, (_, i) => (i - 10) * 0.24).flatMap((x) => [part(flower.clone().translate(x, over + 0.245, 0.215), "stone", PALE), part(new THREE.SphereGeometry(0.022, 8, 6).translate(x, over + 0.245, 0.22), "stone", PALE)]);
  const entablature = [
    part(block(wide, 0.08, 0.5, { y: over, z: -0.05 }, 0.25), "stone", PALE),
    part(block(wide, 0.08, 0.53, { y: over + 0.08, z: -0.05 }, 0.25), "stone", CUT),
    part(block(wide, 0.17, 0.5, { y: over + 0.16, z: -0.05 }, 0.25), "stone", CUT),
    part(block(wide + 0.04, 0.03, 0.56, { y: over + 0.32, z: -0.05 }, 0.25), "stone", PALE),
    part(block(wide + 0.22, 0.07, 0.74, { y: over + 0.39, z: -0.05 }, 0.25), "stone", PALE),
    ...roses,
    ...teeth,
  ];
  const sill = over + 0.46;
  const [reach, rise] = [1.72, 0.74];
  const gable = pierced([[-reach, 0], [reach, 0], [0, rise]], [], 0.34, { y: sill, z: 0.13 });
  const rakes = [-1, 1].flatMap((hand) => {
    const slope = Math.atan2(rise, reach);
    const long = Math.hypot(rise, reach) + 0.1;
    // laid along the right slope, then turned over for the left one
    const side = new THREE.Matrix4().makeScale(hand, 1, 1).multiply(new THREE.Matrix4().makeTranslation(0, sill + rise, 0)).multiply(new THREE.Matrix4().makeRotationZ(-slope));
    return ([[0.06, 0.62, 0.05, PALE], [0.05, 0.54, 0, CUT]] as const).map(([tall, deep, up, tint]) => part(block(long, tall, deep, { x: long / 2 - 0.02, y: up, z: -0.05 }, 0.3).applyMatrix4(side), "stone", tint));
  });
  const parts = [
    ...podium,
    part(wall, "stone", CUT),
    part(block(HALF * 2, TALL, 0.1, { y: FLOOR, z: -DEEP - 0.5 }), "stone", CUT),
    ...[-1, 1].map((hand) => part(block(0.1, TALL, DEEP + 0.3, { x: hand * (HALF - 0.05), y: FLOOR, z: -DEEP / 2 - 0.3 }, 0.3), "stone", CUT)),
    part(block(HALF * 2, 0.1, DEEP + 0.4, { y: over, z: -DEEP / 2 - 0.3 }, 0.3), "stone", CUT),
    ...halls,
    ...wedges.flat(),
    ...columns,
    ...ruins,
    ...entablature,
    part(gable, "stone", CUT),
    ...rakes,
    part(block(0.2, 0.12, 0.64, { y: sill + rise - 0.02, z: -0.05 }), "stone", PALE),
    ...sun(sill + 0.27, 0.13, 0.17),
    ...[-1, 1].flatMap((hand) => statue(hand * 1.62, FLOOR + 1.68, 0.09, 0.52)),
  ];
  const isWall = (x: number, y: number): boolean => !HALLS.some(({ x: at, width, height }) => {
    const [side, spring] = [Math.abs(x - at), height - width / 2];
    return y < spring ? side < width / 2 + 0.06 : Math.hypot(side, y - spring) < width / 2 + (width > 1 ? 0.24 : 0.17);
  });
  const size = kit.small ? ([0.42, 0.21, 0.02] as const) : ([0.33, 0.163, 0.012] as const);
  const front: Laid[] = courses([HALF * 2, TALL], size, (x, y) => {
    const spot = flatSpot(-HALF, 0, isWall)(x, y);
    return spot ? { at: spot.at.setY(y + FLOOR), out: spot.out } : null;
  }, 41, 0.01);
  const outline: Flat = [reach * 2, rise];
  const gableStones = courses(outline, [0.3, 0.12, 0.012], (x, y) => (Math.abs(x - reach) / reach < 1 - y / rise - 0.05 && Math.hypot(x - reach, y - 0.27) > 0.3 ? { at: new THREE.Vector3(x - reach, sill + y, 0.13), out: new THREE.Vector3(0, 0, 1) } : null), 43, 0);
  return raise(kit, { parts, laid: [{ stones: [...front, ...gableStones], stuff: "stone", tints: TINTS }], turn });
}
