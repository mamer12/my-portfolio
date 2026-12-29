/**
 * Turns a flat silhouette into a closed, rounded body. Pure, so it can be tested.
 * Across every narrow part the body is round, like a limb; wide parts are flat with rounded edges.
 */
export interface Silhouette {
  /** Columns and rows of samples. The outermost ones must be empty. */
  readonly columns: number;
  readonly rows: number;
  /** How solid each sample is, 0 to 1, row by row from the top. */
  readonly solid: ArrayLike<number>;
}
export interface Rounding {
  /** Parts at least twice this wide reach full depth. In cells. */
  readonly radius: number;
  /** Full depth, from the middle to the front. In any unit. */
  readonly depth: number;
  /** Rows from here down are open at the bottom, like a skirt. */
  readonly openFrom?: number;
}
export interface Solid {
  /** x and y in cells, z in the unit of `depth`; the front points first, then the back ones. */
  readonly points: Float32Array;
  readonly faces: readonly number[];
}

const EDGE = 0.5;

/** For each sample of a line: the share of full depth it has, judged by how far the line's edges are. */
function chord(at: (i: number) => number, length: number, radius: number, put: (i: number, share: number) => void): void {
  for (let i = 0; i < length; i++) {
    if (at(i) <= EDGE) continue;
    const first = i;
    while (i + 1 < length && at(i + 1) > EDGE) i++;
    const start = first - (at(first) - EDGE) / Math.max(at(first) - (first > 0 ? at(first - 1) : 0), 1e-6);
    const end = i + (at(i) - EDGE) / Math.max(at(i) - (i + 1 < length ? at(i + 1) : 0), 1e-6);
    const reach = Math.min((end - start) / 2, radius);
    for (let k = first; k <= i; k++) {
      const inward = Math.min(k - start, end - k, reach) / reach;
      put(k, (reach / radius) * Math.sqrt(Math.max(0, 1 - (1 - inward) ** 2)));
    }
  }
}

function depths({ columns, rows, solid }: Silhouette, { radius, depth, openFrom = Infinity }: Rounding): Float32Array {
  const across = new Float32Array(columns * rows);
  const down = new Float32Array(columns * rows);
  for (let y = 0; y < rows; y++) chord((x) => solid[y * columns + x], columns, radius, (x, share) => { across[y * columns + x] = share; });
  for (let x = 0; x < columns; x++) chord((y) => solid[y * columns + x], rows, radius, (y, share) => { down[y * columns + x] = share; });
  let height = across.map((share, i) => (Math.floor(i / columns) >= openFrom ? share : Math.min(share, down[i])));
  // neighbouring rows can disagree where a silhouette branches; this evens them out
  for (let pass = 0; pass < 2; pass++) {
    height = height.map((value, i) => {
      if (solid[i] <= EDGE) return 0;
      const near = [i - 1, i + 1, i - columns, i + columns].filter((n) => solid[n] > EDGE);
      return near.reduce((sum, n) => sum + height[n], value * 2) / (near.length + 2);
    });
  }
  return height.map((share) => share * depth);
}

export function inflate(shape: Silhouette, rounding: Rounding): Solid {
  const { columns, rows, solid } = shape;
  const height = depths(shape, rounding);
  const inside = (i: number) => solid[i] > EDGE;
  const front = new Int32Array(columns * rows).fill(-1);
  const back = new Int32Array(columns * rows).fill(-1);
  const points: number[] = [];
  const add = (x: number, y: number, z: number) => points.push(x, y, z) / 3 - 1;
  const around = (x: number, y: number) =>
    [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [x + dx, y + dy] as const)).filter(([a, b]) => a >= 0 && b >= 0 && a < columns && b < rows && inside(b * columns + a));

  for (let i = 0; i < front.length; i++) {
    const [x, y] = [i % columns, Math.floor(i / columns)];
    if (inside(i)) {
      front[i] = add(x, y, height[i]);
      continue;
    }
    // just outside: slide onto the outline, where front and back meet
    const near = around(x, y);
    if (near.length === 0) continue;
    const spots = near.map(([a, b]) => {
      const value = solid[b * columns + a];
      const t = (value - EDGE) / (value - solid[i]);
      return [a + (x - a) * t, b + (y - b) * t] as const;
    });
    front[i] = back[i] = add(spots.reduce((sum, [a]) => sum + a, 0) / spots.length, spots.reduce((sum, [, b]) => sum + b, 0) / spots.length, 0);
  }
  for (let i = 0; i < back.length; i++) {
    if (inside(i)) back[i] = add(i % columns, Math.floor(i / columns), -height[i]);
  }
  const faces: number[] = [];
  for (let y = 0; y + 1 < rows; y++) {
    for (let x = 0; x + 1 < columns; x++) {
      const [a, b, c, d] = [y * columns + x, y * columns + x + 1, (y + 1) * columns + x, (y + 1) * columns + x + 1];
      if (![a, b, c, d].some(inside)) continue;
      faces.push(front[a], front[c], front[b], front[b], front[c], front[d], back[a], back[b], back[c], back[b], back[d], back[c]);
    }
  }
  return { points: new Float32Array(points), faces };
}
