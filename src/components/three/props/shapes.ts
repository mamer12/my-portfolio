import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

/** The joiner's and potter's bench: the few shapes every object is built from. */
export type Point = readonly [x: number, y: number, z: number];
export type Flat = readonly [x: number, y: number];

const v3 = ([x, y, z]: Point): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** The same numbers every time, so an object looks the same on every visit. */
export function seeded(seed: number): () => number {
  let state = (seed + 1) * 0x9e3779b1;
  return () => {
    state = Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) + 0x6d2b79f5;
    const mixed = Math.imul(state ^ (state >>> 12), 0x297a2d39);
    return ((mixed ^ (mixed >>> 15)) >>> 0) / 4294967296;
  };
}

/** Moves every point; the normals are worked out again from the new surface. */
export function bend(geometry: THREE.BufferGeometry, move: (x: number, y: number, z: number) => Point): THREE.BufferGeometry {
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) position.setXYZ(i, ...move(position.getX(i), position.getY(i), position.getZ(i)));
  geometry.computeVertexNormals();
  return geometry;
}

/** Joins shapes of one stuff that sit together. Only places and normals are kept. */
export function join(...shapes: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const plain = shapes.map((shape) => {
    const loose = shape.index ? shape.toNonIndexed() : shape;
    for (const name of Object.keys(loose.attributes)) if (name !== "position" && name !== "normal") loose.deleteAttribute(name);
    return loose;
  });
  return mergeGeometries(plain);
}

interface Hewn {
  /** Radius of the edges. */
  readonly edge: number;
  /** How uneven the maker's hand was, in world units. */
  readonly rough?: number;
  /** Corners knocked off. */
  readonly chips?: number;
  readonly seed?: number;
  /** How many times the long sides are divided, so they can be uneven. */
  readonly cuts?: readonly [number, number, number];
}

/** A block with worn edges and, if wanted, a hand-made surface. */
export function block(w: number, h: number, d: number, { edge, rough = 0, chips = 0, seed = 0, cuts = [1, 1, 1] }: Hewn): THREE.BufferGeometry {
  const half = [w / 2, h / 2, d / 2] as const;
  const radius = Math.min(edge, ...half.map((side) => side * 0.98));
  const box = new THREE.BoxGeometry(1, 1, 1, cuts[0] + 4, cuts[1] + 4, cuts[2] + 4);
  box.deleteAttribute("uv");
  box.deleteAttribute("normal");
  const geometry = mergeVertices(box, 1e-5);
  /** Lines close together round each edge, evenly spaced between. */
  const line = (share: number, axis: 0 | 1 | 2): number => {
    const many = cuts[axis] + 4;
    const at = Math.round((share + 0.5) * many);
    const near = Math.min(at, many - at);
    const inner = half[axis] - radius;
    const value = near === 0 ? half[axis] : near === 1 ? inner + radius * 0.42 : inner - ((near - 2) / Math.max(cuts[axis], 1)) * inner * 2;
    return at * 2 < many ? -value : value;
  };
  const random = seeded(seed);
  const phases = Array.from({ length: 6 }, () => random() * 6.3);
  const turn = (3.2 / Math.max(w, h, d)) * 1.7;
  const broken = Array.from({ length: chips }, () => ({
    at: half.map((side) => (random() < 0.5 ? -1 : 1) * side * (random() < 0.4 ? random() : 1)),
    size: Math.min(...half) * (0.35 + random() * 0.5),
  }));
  return bend(geometry, (sx, sy, sz) => {
    const p = [line(sx, 0), line(sy, 1), line(sz, 2)];
    const core = p.map((value, i) => Math.min(Math.max(value, radius - half[i]), half[i] - radius));
    const out = p.map((value, i) => value - core[i]);
    const long = Math.hypot(...out) || 1;
    const q = core.map((value, i) => value + (out[i] / long) * radius);
    const wave = (a: number, b: number, i: number) => Math.sin(a * turn + phases[i]) * Math.cos(b * turn * 0.8 + phases[i + 3]);
    const moved: [number, number, number] = [q[0] + wave(q[1], q[2], 0) * rough, q[1] + wave(q[0], q[2], 1) * rough, q[2] + wave(q[0], q[1], 2) * rough];
    for (const { at, size } of broken) {
      const far = Math.hypot(moved[0] - at[0], moved[1] - at[1], moved[2] - at[2]);
      if (far < size) for (let i = 0; i < 3; i++) moved[i] -= at[i] * (1 - far / size) * (size / Math.hypot(...at)) * 0.55;
    }
    return moved;
  });
}

/** A straight round stick from one point to another. */
export function rod(from: Point, to: Point, thick: number, thin = thick, sides = 8): THREE.BufferGeometry {
  const [a, b] = [v3(from), v3(to)];
  const way = b.clone().sub(a);
  const geometry = new THREE.CylinderGeometry(thin, thick, way.length(), sides, 1);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()));
  return geometry.translate(...a.add(b).multiplyScalar(0.5).toArray());
}

/** A rope, a rim, a withy: round, along a curve. */
export function rope(points: readonly Point[], radius: number, steps: number, sides = 6, closed = false): THREE.BufferGeometry {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(v3), closed), steps, radius, sides, closed);
}

/** Turned on a wheel or a lathe, standing upright. */
export const turned = (profile: readonly Flat[], sides: number): THREE.BufferGeometry =>
  new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(Math.max(x, 0), y)), sides);

/** The same, lying along x. The profile's heights run from left to right. */
export const turnedAlong = (profile: readonly Flat[], sides: number): THREE.BufferGeometry => turned(profile, sides).rotateZ(-Math.PI / 2);

/** The same, facing the viewer: a hub, a tyre. */
export const turnedFacing = (profile: readonly Flat[], sides: number): THREE.BufferGeometry => turned(profile, sides).rotateX(Math.PI / 2);

/** A flat outline cut from a sheet, with soft edges, centred on z = 0. */
export function plate(outline: readonly Flat[], thick: number, edge: number, holes: readonly (readonly Flat[])[] = []): THREE.BufferGeometry {
  const line = (points: readonly Flat[]) => points.map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape(line(outline));
  shape.holes = holes.map((hole) => new THREE.Path(line(hole)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: Math.max(thick - edge * 2, 1e-4), bevelEnabled: edge > 0, bevelSize: edge, bevelOffset: -edge, bevelThickness: edge, bevelSegments: 1, steps: 1, curveSegments: 1 });
  return geometry.translate(0, 0, -thick / 2 + edge);
}

/** Points round an ellipse. */
export const ring = (rx: number, ry: number, many: number, from = 0): readonly Flat[] =>
  Array.from({ length: many }, (_, i) => [Math.cos(from + (i / many) * Math.PI * 2) * rx, Math.sin(from + (i / many) * Math.PI * 2) * ry] as const);

/** Links of a chain hanging along a line, each turned a quarter from the last. */
export function chain(from: Point, to: Point, links: number, thick: number): THREE.BufferGeometry {
  const [a, b] = [v3(from), v3(to)];
  const way = b.clone().sub(a);
  const long = way.length() / links;
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize());
  return join(...Array.from({ length: links }, (_, i) => {
    const link = new THREE.TorusGeometry(long * 0.44, thick, 3, 7);
    link.scale(0.62, 1.42, 1);
    link.rotateY((i % 2) * (Math.PI / 2) + 0.5);
    link.applyQuaternion(turn);
    return link.translate(...a.clone().addScaledVector(way, (i + 0.5) / links).toArray());
  }));
}

/** Flat strokes of a pen. Each line of points is drawn as a ribbon facing the viewer. */
export function strokes(lines: readonly (readonly Flat[])[], width: number, slant = 0.6): THREE.BufferGeometry {
  const points: number[] = [];
  const faces: number[] = [];
  for (const line of lines) {
    line.forEach(([x, y], i) => {
      const [ax, ay] = line[Math.max(i - 1, 0)];
      const [bx, by] = line[Math.min(i + 1, line.length - 1)];
      const long = Math.hypot(bx - ax, by - ay) || 1;
      // a reed pen is cut at a slant: strokes across it are broad, strokes along it are fine
      const broad = width * (0.45 + 0.55 * Math.abs(((bx - ax) * Math.sin(slant) + (by - ay) * Math.cos(slant)) / long));
      const [nx, ny] = [(-(by - ay) / long) * broad, ((bx - ax) / long) * broad];
      const at = points.length / 3;
      points.push(x + nx, y + ny, 0, x - nx, y - ny, 0);
      if (i > 0) faces.push(at - 2, at - 1, at, at, at - 1, at + 1);
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(points.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  geometry.setIndex(faces);
  return geometry;
}
