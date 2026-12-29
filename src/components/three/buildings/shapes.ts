import * as THREE from "three";
import type { Part, Stuff } from "../matter";

/** The few forms every building is put together from. Everything stands on y = 0 and faces the viewer. */
export type Point = readonly [x: number, y: number, z: number];
export type Flat = readonly [x: number, y: number];

export interface Spot {
  readonly x?: number;
  readonly y?: number;
  readonly z?: number;
  /** Turns, in radians: round the upright, tipped forward, and rolled sideways. */
  readonly turn?: number;
  readonly tip?: number;
  readonly roll?: number;
  readonly scale?: number | Point;
}

/** Moves a new shape to its place. */
export function put(geometry: THREE.BufferGeometry, { x = 0, y = 0, z = 0, turn = 0, tip = 0, roll = 0, scale = 1 }: Spot): THREE.BufferGeometry {
  const size = typeof scale === "number" ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
  return geometry.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tip, turn, roll, "YXZ")), size));
}

export const part = (geometry: THREE.BufferGeometry, stuff: Stuff, tint?: string): Part => ({ geometry, stuff, tint });

/** The same chance every time, so a wall looks the same on every visit. */
export function chance(seed: number): () => number {
  let state = Math.imul(seed + 1, 2654435761);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One of a few, by chance: no two bricks or reeds are quite the same colour. */
export const pick = <T>(from: readonly T[], random: () => number): T => from[Math.min(from.length - 1, Math.floor(random() * from.length))];

/** A block standing on its base. `cells` splits its faces, so shade can fall across them. */
export function block(width: number, height: number, depth: number, spot: Spot = {}, cells = 0): THREE.BufferGeometry {
  const parts = (length: number) => (cells > 0 ? Math.max(1, Math.round(length / cells)) : 1);
  const geometry = new THREE.BoxGeometry(width, height, depth, parts(width), parts(height), parts(depth));
  geometry.translate(0, height / 2, 0);
  return put(geometry, spot);
}

/** Turned on an upright axis. The outline runs from the bottom up. */
export function turned(outline: readonly Flat[], around = 24, spot: Spot = {}): THREE.BufferGeometry {
  return put(new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y)), around), spot);
}

export type Arch = "round" | "pointed" | "great" | "flat";

/** How sharply the great vault of Ctesiphon curves: a hanging chain, upside down. */
const CHAIN = 2.9;
/** A pointed arch is two circles that meet, each this many half-widths across. */
const POINTED = 1.55;

/** The edge of an opening, from its left foot over the top to its right foot. */
export function archLine(width: number, height: number, kind: Arch, steps = 8): readonly Flat[] {
  const half = width / 2;
  if (kind === "flat") return [[-half, 0], [-half, height], [half, height], [half, 0]];
  const side: Flat[] = [];
  if (kind === "great") {
    for (let i = 0; i <= steps * 2; i++) {
      const out = 1 - Math.sin((i / (steps * 2)) * (Math.PI / 2));
      side.push([-half * out, height * (1 - (Math.cosh(out * CHAIN) - 1) / (Math.cosh(CHAIN) - 1))]);
    }
  } else {
    const radius = kind === "round" ? half : half * POINTED;
    const end = Math.acos((radius - half) / radius);
    const spring = height - radius * Math.sin(end);
    side.push([-half, 0]);
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * end;
      side.push([radius - half - radius * Math.cos(a), spring + radius * Math.sin(a)]);
    }
  }
  return [...side, ...side.slice(0, -1).reverse().map(([x, y]) => [-x, y] as const)];
}

/** Whether a point lies inside an arched opening. */
export function inArch(x: number, y: number, width: number, height: number, kind: "round" | "pointed"): boolean {
  const half = width / 2;
  const radius = kind === "round" ? half : half * POINTED;
  const spring = height - Math.sqrt(radius ** 2 - (radius - half) ** 2);
  if (y < spring) return Math.abs(x) < half;
  return Math.hypot(Math.abs(x) + radius - half, y - spring) < radius;
}

export interface Opening {
  readonly x: number;
  readonly y?: number;
  readonly width: number;
  readonly height: number;
  readonly kind?: Arch;
  readonly steps?: number;
}

/** A flat wall with openings cut right through it; its front is at z = 0. The outline runs anticlockwise. */
export function pierced(outline: readonly Flat[], openings: readonly Opening[], depth: number, spot: Spot = {}, bevel = 0): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  shape.holes = openings.map(({ x, y = 0, width, height, kind = "pointed", steps = 6 }) =>
    // an opening may not touch the edge of its wall
    new THREE.Path([...archLine(width, height, kind, steps)].reverse().map(([px, py]) => new THREE.Vector2(x + px, y + Math.max(py, 0.001)))));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, steps: 1, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 1 });
  geometry.translate(0, 0, -depth);
  return put(geometry, spot);
}

export const plain = (width: number, height: number): readonly Flat[] => [[-width / 2, 0], [width / 2, 0], [width / 2, height], [-width / 2, height]];

/** A raised band that follows an arch. */
export function archBand(width: number, height: number, kind: Arch, thick: number, depth: number, spot: Spot = {}, steps = 8): THREE.BufferGeometry {
  const inner = archLine(width, height, kind, steps);
  const outer = archLine(width + thick * 2, height + thick, kind, steps);
  const shape = new THREE.Shape([...outer, ...[...inner].reverse()].map(([x, y]) => new THREE.Vector2(x, y)));
  return put(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), spot);
}

/** Pulls a round section along a path. `radius` is asked from 0 at the start to 1 at the end. */
export function tube(path: readonly Point[], radius: number | ((along: number) => number), sides = 8, spot: Spot = {}): THREE.BufferGeometry {
  const points = path.map((p) => new THREE.Vector3(...p));
  const count = points.length;
  const positions: number[] = [];
  const index: number[] = [];
  const way = new THREE.Vector3();
  const across = new THREE.Vector3(0, 0, 1);
  const up = new THREE.Vector3();
  points.forEach((point, i) => {
    way.subVectors(points[Math.min(i + 1, count - 1)], points[Math.max(i - 1, 0)]).normalize();
    // carried along from the last ring, so the tube never twists
    across.addScaledVector(way, -across.dot(way));
    if (across.lengthSq() < 1e-6) across.set(1, 0, 0).addScaledVector(way, -way.x);
    across.normalize();
    up.crossVectors(way, across);
    const r = typeof radius === "number" ? radius : radius(i / (count - 1));
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
      positions.push(point.x + across.x * c + up.x * s, point.y + across.y * c + up.y * s, point.z + across.z * c + up.z * s);
      if (i === 0) continue;
      const [a0, b0] = [(i - 1) * sides + k, (i - 1) * sides + ((k + 1) % sides)];
      index.push(a0, b0, a0 + sides, b0, b0 + sides, a0 + sides);
    }
  });
  const end = (count - 1) * sides;
  for (let k = 1; k < sides - 1; k++) index.push(0, k + 1, k, end, end + k, end + k + 1);
  return put(surface(positions, index), spot);
}

/** A straight round bar between two points. */
export const bar = (from: Point, to: Point, radius: number, sides = 6): THREE.BufferGeometry => tube([from, to], radius, sides);

/** A grid of points joined into a surface, seen from the side where columns run right and rows run up. */
export function drape(rows: number, columns: number, at: (row: number, column: number) => Point, bothSides = false, spot: Spot = {}): THREE.BufferGeometry {
  const positions: number[] = [];
  const index: number[] = [];
  const lay = (front: boolean) => {
    const first = positions.length / 3;
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= columns; c++) positions.push(...at(r / rows, c / columns));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < columns; c++) {
        const a = first + r * (columns + 1) + c;
        const [b, d, e] = [a + 1, a + columns + 1, a + columns + 2];
        if (front) index.push(a, b, d, b, e, d);
        else index.push(a, d, b, b, d, e);
      }
    }
  };
  lay(true);
  if (bothSides) lay(false);
  return put(surface(positions, index), spot);
}

export function surface(positions: readonly number[], index: readonly number[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(Float32Array.from(positions), 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setIndex(Array.from(index));
  geometry.computeVertexNormals();
  return geometry;
}
