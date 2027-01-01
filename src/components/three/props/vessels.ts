import * as THREE from "three";
import type { Part } from "../matter";
import { block, join, ring, rope, turned, type Flat, type Point } from "./shapes";

/** Each maker gets the size of the box the object fills and builds it round the middle of that box. */
export type Maker = (w: number, h: number, copy: number) => readonly Part[];

const TAR = "#2a1d14";
const DARK_WOOD = "#5b3a20";

/** A guffa: coils of reed sewn into a bowl, tarred outside, with a rim of bent withies lashed on. */
export const quffa: Maker = (w, h) => {
  const COILS = 9;
  const [radius, top] = [w * 0.485, h / 2 - w * 0.02];
  const deep = h * 0.93;
  /** From the middle of the floor out and up: flat below, nearly upright at the rim. */
  const wall = (t: number, inward: number): Flat => {
    const angle = t * Math.PI * 0.5;
    return [(radius - inward) * Math.sin(angle) ** 0.72, top - (deep - inward) * Math.cos(angle) ** 0.86];
  };
  const coiled = (inward: number, bulge: number): readonly Flat[] =>
    Array.from({ length: COILS * 4 + 1 }, (_, i) => {
      const [x, y] = wall(i / (COILS * 4), inward);
      const out = Math.abs(Math.sin((i / 4) * Math.PI)) ** 0.6 * bulge;
      const angle = (i / (COILS * 4)) * Math.PI * 0.5;
      return [x + Math.sin(angle) * out, y - Math.cos(angle) * out];
    });
  const thick = w * 0.034;
  const steps = Array.from({ length: 13 }, (_, i) => i / 12);
  const around = (r: number, y: number, thickness: number, sides = 5) => rope(Array.from({ length: 24 }, (_, i): Point => [Math.cos((i / 24) * Math.PI * 2) * r, y, Math.sin((i / 24) * Math.PI * 2) * r]), thickness, 40, sides, true);
  const lashings = Array.from({ length: 30 }, (_, i) => {
    const angle = (i / 30) * Math.PI * 2;
    const lash = new THREE.TorusGeometry(w * 0.024, w * 0.0055, 3, 7);
    lash.scale(1, 1.35, 1);
    return lash.rotateY(-angle).translate(Math.cos(angle) * radius, top - w * 0.004, Math.sin(angle) * radius);
  });
  const ribs = [-0.5, 0, 0.5].map((shift) => rope(Array.from({ length: 17 }, (_, i): Point => {
    const s = i / 8 - 1;
    const across = Math.sqrt(1 - (shift * 0.8) ** 2) * s;
    const [r, y] = wall(Math.min(Math.hypot(across, shift * 0.8), 1), thick + w * 0.008);
    const far = Math.hypot(across, shift * 0.8) || 1;
    return [(across / far) * r, y, ((shift * 0.8) / far) * r];
  }), w * 0.011, 20, 4));
  // seen from the side it is as wide as it is, but it keeps close to the wall
  const narrow = (shape: THREE.BufferGeometry) => shape.scale(1, 1, 0.74);
  return [
    { geometry: narrow(turned(coiled(0, w * 0.013), 36)), stuff: "leather", tint: TAR },
    { geometry: narrow(turned(steps.map((t) => wall(t, thick)), 36)), stuff: "reed", tint: "#8a6a3e" },
    { geometry: narrow(join(around(radius + w * 0.004, top + w * 0.006, w * 0.013), around(radius - w * 0.012, top + w * 0.012, w * 0.011))), stuff: "wood", tint: "#8b6236" },
    { geometry: narrow(join(...lashings)), stuff: "reed", tint: "#b8945a" },
    { geometry: narrow(join(...ribs)), stuff: "wood", tint: DARK_WOOD },
  ];
};

/** The shape of a river boat: high ends, a round belly. `s` runs from bow to stern, -1 to 1; `t` from keel to edge. */
function hullAt(w: number, h: number, s: number, t: number, inward: number): Point {
  const keel = -h / 2 + h * 0.3 * Math.abs(s) ** 3.2 + inward;
  const edge = -h / 2 + h * (0.215 + 0.2 * Math.abs(s) ** 3 + (s < 0 ? 0.05 * s ** 4 : 0));
  const beam = Math.max(w * 0.145 * (1 - Math.abs(s) ** 2.6) ** 0.75 - inward, w * 0.002);
  const angle = t * Math.PI * 0.5;
  return [s * (w * 0.485 - inward * 0.8), keel + (edge - keel) * (1 - Math.cos(angle)) ** 0.9, beam * Math.sin(angle) ** 0.7];
}
/** One strake after another, each a little outside the one below. */
function hull(w: number, h: number, inward: number, step: number): THREE.BufferGeometry {
  const [along, planks] = [22, 5];
  const points: number[] = [];
  const faces: number[] = [];
  for (const side of [1, -1]) {
    for (let plank = 0; plank < planks; plank++) {
      const first = points.length / 3;
      for (const end of [0, 1]) for (let i = 0; i <= along; i++) {
        const [x, y, z] = hullAt(w, h, (i / along) * 2 - 1, (plank + end * 1.06) / planks > 1 ? 1 : (plank + end * 1.06) / planks, inward);
        points.push(x, y, side * (z + (end ? 0 : step)));
      }
      for (let i = 0; i < along; i++) {
        const [a, b] = [first + i, first + along + 1 + i];
        faces.push(...(side > 0 ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1]));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

/** Boxes of the two boats differ, but a skiff has the same hull as the sailing boat of its width. */
const HULL = 0.935;
/** An open boat to paddle: the same planked hull, cross benches, and bales lashed amidships. */
export const skiff: Maker = (w, h) => {
  const tall = w * HULL;
  const drop = (tall - h) / 2;
  const edgeOf = (side: number) => rope(Array.from({ length: 21 }, (_, i): Point => {
    const [x, y, z] = hullAt(w, tall, (i / 20) * 2 - 1, 1, 0);
    return [x, y + w * 0.003, side * z];
  }), w * 0.008, 40, 6);
  const post = (s: number) => {
    const [x, y] = hullAt(w, tall, s, 1, 0);
    return rope([[x * 0.96, y - tall * 0.09, 0], [x * 0.995, y, 0], [x * 1.01, y + tall * 0.03, 0]], w * 0.012, 10, 7);
  };
  const benches = [-0.62, -0.34, 0.3, 0.72].map((s) => {
    const [x, y, z] = hullAt(w, tall, s, 0.86, 0);
    return block(w * 0.045, w * 0.011, z * 1.92, { edge: w * 0.003 }).translate(x, y, 0);
  });
  const floor = -tall / 2 + w * 0.035;
  const bale = (x: number, y: number, z: number, size: number, seed: number) => block(size * 1.5, size, size * 1.05, { edge: size * 0.28, rough: size * 0.05, seed, cuts: [4, 3, 3] }).translate(x, y, z);
  const size = w * 0.085;
  const bales = [bale(-w * 0.13, floor + size * 0.5, size * 0.5, size, 3), bale(-w * 0.12, floor + size * 0.5, -size * 0.55, size, 5), bale(-w * 0.125, floor + size * 1.42, 0, size * 0.92, 8)];
  const cords = [-0.42, 0.42].map((k) => rope(ring(size * 1.12, size * 0.98, 12).map(([z, y]): Point => [-w * 0.125 + k * size, floor + size * 0.97 + y, z]), w * 0.0028, 24, 4, true));
  const parts: readonly Part[] = [
    { geometry: hull(w, tall, 0, w * 0.005), stuff: "wood", tint: "#5f3d22" },
    { geometry: hull(w, tall, w * 0.01, 0), stuff: "wood", tint: "#86592f" },
    { geometry: join(edgeOf(1), edgeOf(-1), post(-1), post(1)), stuff: "wood", tint: "#8f6233" },
    { geometry: join(...benches), stuff: "wood", tint: "#9a6d3d" },
    { geometry: join(...bales), stuff: "cloth", tint: "#cdb994" },
    { geometry: join(...cords), stuff: "reed", tint: "#8d6f3f" },
  ];
  parts.forEach(({ geometry }) => geometry.translate(0, drop, 0));
  return parts;
};
