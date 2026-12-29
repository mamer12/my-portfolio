import * as THREE from "three";
import type { Part } from "../matter";
import { block, join, plate, ring, rod, rope, turned, type Flat, type Point } from "./shapes";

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

/** A store jar, thrown in rings, with a rope of clay round its shoulder and two lugs. */
export const jar: Maker = (w, h) => {
  const r = w * 0.485;
  const y = (share: number) => h * (0.5 - share);
  // share of the height from the top, share of the radius
  const outline: readonly Flat[] = [[0, 0.41], [0.012, 0.47], [0.032, 0.49], [0.052, 0.47], [0.07, 0.39], [0.1, 0.36], [0.14, 0.4], [0.2, 0.62], [0.27, 0.82], [0.36, 0.96], [0.46, 1], [0.57, 0.97], [0.68, 0.87], [0.8, 0.7], [0.9, 0.51], [0.965, 0.4], [0.99, 0.36], [1, 0.3], [1, 0]];
  const inside: readonly Flat[] = [[0.3, 0.7], [0.2, 0.55], [0.14, 0.34], [0.08, 0.32], [0.03, 0.35], [0, 0.41]];
  const rings = outline.flatMap(([at, share], i): readonly Flat[] => {
    const next = outline[i + 1];
    const line: Flat = [r * share, y(at)];
    if (!next || at < 0.14 || at > 0.9) return [line];
    // the marks of the potter's fingers
    return [line, [r * ((share + next[1]) / 2 + 0.012), y((at + next[0]) / 2)]];
  });
  const profile = [...inside.map(([at, share]): Flat => [r * share, y(at)]), ...rings.slice(1)].reverse();
  const band = Array.from({ length: 48 }, (_, i): Point => [Math.cos((i / 48) * Math.PI * 2) * r * 0.86, y(0.275), Math.sin((i / 48) * Math.PI * 2) * r * 0.86]);
  const pressed = Array.from({ length: 24 }, (_, i) => {
    const angle = (i / 24) * Math.PI * 2;
    return new THREE.SphereGeometry(w * 0.024, 5, 3).scale(0.8, 1, 0.7).rotateZ(0.5).rotateY(-angle + Math.PI / 2).translate(Math.cos(angle) * r * 0.875, y(0.275), Math.sin(angle) * r * 0.875);
  });
  const lugs = [1, -1].map((side) => rope([[side * r * 0.6, y(0.18), 0.0], [side * r * 0.84, y(0.165), 0], [side * r * 1.0, y(0.23), 0], [side * r * 0.96, y(0.33), 0]], w * 0.024, 10, 6));
  return [
    { geometry: turned(profile, 30), stuff: "clay", tint: "#b98a5e" },
    { geometry: join(rope(band, w * 0.017, 32, 4, true), ...pressed), stuff: "clay", tint: "#a87850" },
    { geometry: join(...lugs), stuff: "clay", tint: "#b07f55" },
  ];
};

/** A clay stopper with a knob to hold, tied down with cord and closed with a sealed lump of clay. */
export const lid: Maker = (w, h) => {
  const r = w * 0.48;
  const y = (share: number) => h * (0.5 - share);
  const dome: readonly Flat[] = [[0, 0.98], [0.86, 0.98], [0.97, 0.93], [1, 0.86], [0.97, 0.78], [0.84, 0.64], [0.62, 0.5], [0.4, 0.42], [0.24, 0.38], [0.2, 0.32], [0.24, 0.22], [0.27, 0.13], [0.22, 0.05], [0.1, 0.01], [0, 0]];
  const cord = [0, 1].map((turn) => rope([-1, -0.72, -0.32, 0, 0.32, 0.72, 1].map((s): Point => {
    const up = [0.84, 0.54, 0.36, 0.34, 0.36, 0.54, 0.84][Math.round((s + 1) * 3)] ?? 0.4;
    return turn ? [s * r * 0.3 + r * 0.12, y(up) + w * 0.01, s * r * 0.96] : [s * r * 0.99, y(up) + w * 0.012, r * 0.2 * (1 - s * s) + r * 0.1];
  }), w * 0.016, 18, 5));
  return [
    { geometry: turned(dome.map(([x, at]): Flat => [x * r, y(at)]), 32), stuff: "clay", tint: "#a9764c" },
    { geometry: join(...cord), stuff: "reed", tint: "#c9ab72" },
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

/** A planked river boat under a square linen sail, bow to the left. */
export const boat: Maker = (w, h) => {
  const edgeOf = (side: number) => rope(Array.from({ length: 15 }, (_, i): Point => {
    const [x, y, z] = hullAt(w, h, (i / 14) * 2 - 1, 1, 0);
    return [x, y + w * 0.004, side * z];
  }), w * 0.009, 28, 5);
  const post = (s: number) => {
    const [x, y] = hullAt(w, h, s, 1, 0);
    return rope([[x * 0.96, y - h * 0.09, 0], [x * 0.995, y, 0], [x * 1.01, y + h * 0.045, 0], [x * 0.975, y + h * 0.075, 0]], w * 0.013, 10, 6);
  };
  const inside = -h / 2 + h * 0.15;
  const [mast, foot, head] = [0.02 * w, -h * 0.06, h * 0.41];
  const brace = 0.42;
  const wide = w * 0.31;
  // canvas filled from behind: it swells to the front and its foot is pulled in by the sheets
  const [columns, rows] = [12, 10];
  const bulge = (u: number, v: number): Point => {
    const [a, b] = [u * 2 - 1, v];
    const full = Math.cos((a * Math.PI) / 2) ** 0.8 * Math.sin(Math.PI * (0.12 + b * 0.8)) * w * 0.1;
    return [a * wide * (1 - 0.06 * Math.sin(b * Math.PI)), head + (foot - head) * b + Math.cos((a * Math.PI) / 2) * h * 0.028 * b, full];
  };
  const canvas = new THREE.PlaneGeometry(1, 1, columns, rows);
  const at = canvas.getAttribute("position");
  for (let i = 0; i < at.count; i++) at.setXYZ(i, ...bulge(at.getX(i) + 0.5, 0.5 - at.getY(i)));
  canvas.computeVertexNormals();
  const line = (u0: number, v0: number, u1: number, v1: number, lift: number) => Array.from({ length: 7 }, (_, i): Point => {
    const [x, y, z] = bulge(u0 + ((u1 - u0) * i) / 6, v0 + ((v1 - v0) * i) / 6);
    return [x, y, z + lift];
  });
  const seams = [0.2, 0.4, 0.6, 0.8].map((u) => rope(line(u, 0, u, 1, w * 0.001), w * 0.0022, 8, 4));
  const hem = [rope(line(0, 0, 0, 1, 0), w * 0.0045, 8, 4), rope(line(1, 0, 1, 1, 0), w * 0.0045, 8, 4), rope(line(0, 1, 1, 1, 0), w * 0.0045, 10, 4)];
  const rig = (shape: THREE.BufferGeometry) => shape.rotateY(-brace).translate(mast, 0, w * 0.018);
  const yard = (y: number) => rod([-wide * 1.08, y, 0], [wide * 1.08, y, 0], w * 0.0085, w * 0.0085, 6);
  const tie = Array.from({ length: 9 }, (_, i) => new THREE.TorusGeometry(w * 0.0105, w * 0.0028, 3, 6).rotateY(Math.PI / 2).translate(-wide + (wide * 2 * i) / 8, head, 0));
  const [bowX, bowY] = hullAt(w, h, -0.95, 1, 0);
  const [sternX, sternY] = hullAt(w, h, 0.95, 1, 0);
  const seats = [-0.5, 0.5, 0.72].map((s) => {
    const [x, y, z] = hullAt(w, h, s, 0.82, 0);
    return block(w * 0.05, w * 0.012, z * 1.9, { edge: w * 0.004 }).translate(x, y, 0);
  });
  return [
    { geometry: hull(w, h, 0, w * 0.0065), stuff: "wood", tint: "#6d4526" },
    { geometry: hull(w, h, w * 0.012, 0), stuff: "wood", tint: "#86592f" },
    { geometry: join(edgeOf(1), edgeOf(-1), post(-1), post(1)), stuff: "wood", tint: "#8f6233" },
    { geometry: join(...seats), stuff: "wood", tint: "#9a6d3d" },
    { geometry: rod([mast, inside, 0], [mast, h * 0.49, 0], w * 0.013, w * 0.008, 8), stuff: "wood", tint: "#7a5029" },
    { geometry: rig(join(yard(head), yard(foot))), stuff: "wood", tint: "#8a5d31" },
    { geometry: rig(canvas), stuff: "cloth", tint: "#d8c7a4" },
    { geometry: rig(join(...seams, ...hem)), stuff: "cloth", tint: "#a8916a" },
    { geometry: join(rig(join(...tie)), rod([mast, h * 0.47, 0], [bowX, bowY, 0], w * 0.0028, w * 0.0028, 4), rod([mast, h * 0.47, 0], [sternX, sternY, 0], w * 0.0028, w * 0.0028, 4)), stuff: "reed", tint: "#a98a55" },
    { geometry: join(rod([w * 0.36, h * 0.02, w * 0.075], [w * 0.47, -h * 0.4, w * 0.1], w * 0.007, w * 0.007, 6), plate([[0, 0], [w * 0.03, -h * 0.02], [w * 0.035, -h * 0.13], [-w * 0.01, -h * 0.14], [-w * 0.018, -h * 0.03]], w * 0.008, w * 0.002).rotateZ(0.25).translate(w * 0.455, -h * 0.34, w * 0.097)), stuff: "wood", tint: "#8a5d31" },
  ];
};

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
