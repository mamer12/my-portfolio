/**
 * The shape of a dressed body, one slice at a time, so that hands can go round it. Pure, so it can be tested.
 * Everything is measured in the space the body was made in: he faces -x, y is up, his left side is +z.
 */
export interface Slice {
  readonly x: number;
  readonly z: number;
  /** Half of its depth and half of its width. */
  readonly deep: number;
  readonly wide: number;
}
export interface Shell {
  readonly from: number;
  readonly slices: readonly Slice[];
}
export type Point = readonly [x: number, y: number, z: number];

/** Height of one slice. */
export const THICK = 0.04;
/** Slices with fewer points than this are loose ends, not body. */
const FEW = 4;

/** Slices through a cloud of points, from the bottom up. Holes are filled with the slice below. */
export function shellOf(points: readonly Point[]): Shell | null {
  if (points.length < FEW) return null;
  const heights = points.map(([, y]) => y);
  const from = heights.reduce((a, b) => Math.min(a, b));
  const count = Math.floor((heights.reduce((a, b) => Math.max(a, b)) - from) / THICK) + 1;
  const layers: Point[][] = Array.from({ length: count }, () => []);
  points.forEach((point) => layers[Math.floor((point[1] - from) / THICK)].push(point));
  const slices: Slice[] = [];
  layers.forEach((layer) => {
    const below = slices.at(-1);
    if (layer.length < FEW) {
      if (below) slices.push(below);
      return;
    }
    const span = (axis: 0 | 2) => layer.reduce(([low, high], point) => [Math.min(low, point[axis]), Math.max(high, point[axis])], [Infinity, -Infinity]);
    const [[x0, x1], [z0, z1]] = [span(0), span(2)];
    slices.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, deep: (x1 - x0) / 2, wide: (z1 - z0) / 2 });
  });
  const missing = layers.findIndex((layer) => layer.length >= FEW);
  return missing < 0 ? null : { from: from + missing * THICK, slices };
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** The slice at a height, between its neighbours, or nothing above and below the body. */
export function sliceAt({ from, slices }: Shell, y: number): Slice | null {
  const at = (y - from) / THICK - 0.5;
  if (at < -0.5 || at > slices.length - 0.5) return null;
  const low = Math.min(Math.max(Math.floor(at), 0), slices.length - 1);
  const [a, b] = [slices[low], slices[Math.min(low + 1, slices.length - 1)]];
  const t = Math.min(Math.max(at - low, 0), 1);
  return { x: mix(a.x, b.x, t), z: mix(a.z, b.z, t), deep: mix(a.deep, b.deep, t), wide: mix(a.wide, b.wide, t) };
}

/** Hands go round the front and their own side: the way out is measured from a point behind the middle, on the other side. */
const BEHIND = 0.45;
const ACROSS = 0.35;

/**
 * How far a ball has to move, level, to be clear of the body: [x, z], or nothing when it is clear.
 * `side` is 1 for the left hand and -1 for the right.
 */
export function wayOut(shell: Shell, [x, y, z]: Point, radius: number, side: number): readonly [number, number] | null {
  const slice = sliceAt(shell, y);
  if (!slice) return null;
  const [deep, wide] = [slice.deep + radius, slice.wide + radius];
  // in a space where the slice is a circle of 1
  const [px, pz] = [(x - slice.x) / deep, (z - slice.z) / wide];
  if (px * px + pz * pz >= 1) return null;
  const [cx, cz] = [BEHIND, -side * ACROSS];
  let [dx, dz] = [px - cx, pz - cz];
  const long = Math.hypot(dx, dz);
  if (long < 1e-4) [dx, dz] = [-1, 0];
  else [dx, dz] = [dx / long, dz / long];
  const along = cx * dx + cz * dz;
  const far = -along + Math.sqrt(Math.max(0, along * along - (cx * cx + cz * cz - 1)));
  return [(cx + dx * far - px) * deep, (cz + dz * far - pz) * wide];
}
