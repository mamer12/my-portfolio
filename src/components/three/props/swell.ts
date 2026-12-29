/** The same waves for the water that is drawn and for the boats that ride on it. Pure, so it can be tested. */

/** How many to a unit, how fast they run, how high they are. */
export const WAVES = [[1.7, 1.3, 0.016], [4.1, -1.9, 0.008], [9.3, 3.1, 0.0035]] as const;

export const swellAt = (x: number, time: number): number => WAVES.reduce((sum, [many, fast, high]) => sum + Math.sin(x * many + time * fast) * high, 0);

export interface Levels {
  /** How deep the water is before the gate (on its right) and after it. */
  readonly high: number;
  readonly low: number;
  /** Where the gate stands. */
  readonly gate: number;
}
/** Water falls from the high side to the low side within this distance of the gate. */
export const DROP = [-0.1, 0.02] as const;

/** Height of the surface above the bed. */
export function levelAt(x: number, time: number, { high, low, gate }: Levels): number {
  const t = Math.min(Math.max((x - gate - DROP[0]) / (DROP[1] - DROP[0]), 0), 1);
  const depth = low + (high - low) * t * t * (3 - 2 * t);
  return Math.max(depth + swellAt(x, time) * Math.min(1, depth * 4), 0);
}
