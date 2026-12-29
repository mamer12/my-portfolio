/** Movement maths for the figures. Pure, so it can be tested without a browser. */

/** Ground covered by one step. Six units, one panel of the frieze, is exactly eight steps. */
export const STEP = 0.75;
const LIFT = 0.13;
/** Share of a beat, either side of its middle, in which the scene holds still for the action. */
export const HOLD = 0.3;

export interface LegPose {
  readonly thigh: number;
  readonly shin: number;
  readonly foot: number;
}
export interface Limbs {
  readonly thigh: number;
  readonly shin: number;
}

const clamp = (value: number, low: number, high: number): number => Math.min(Math.max(value, low), high);
const ease = (t: number): number => t * t * (3 - 2 * t);

/**
 * Angles for two linked bones so the far end lands on a point.
 * dx is forward, dy is down. direction 1 bends the joint forward (knee), -1 backward (elbow).
 */
export function bendTwo(dx: number, dy: number, first: number, second: number, direction: 1 | -1): readonly [number, number] {
  const reach = clamp(Math.hypot(dx, dy), Math.abs(first - second) + 1e-4, first + second - 1e-4);
  const toward = Math.atan2(dx, dy);
  const inner = Math.acos(clamp((first ** 2 + reach ** 2 - second ** 2) / (2 * first * reach), -1, 1));
  const joint = Math.acos(clamp((first ** 2 + second ** 2 - reach ** 2) / (2 * first * second), -1, 1));
  return [toward + direction * inner, -direction * (Math.PI - joint)];
}

/** Where a foot is, relative to the hip, after walking some distance. Planted feet move back exactly as fast as the body moves on. */
export function footAt(distance: number, side: 0 | 1): { readonly forward: number; readonly lift: number } {
  const step = distance / STEP + side;
  const cycle = step - Math.floor(step / 2) * 2;
  if (cycle < 1) return { forward: STEP * (0.5 - cycle), lift: 0 };
  const swing = cycle - 1;
  return { forward: STEP * (ease(swing) - 0.5), lift: Math.sin(Math.PI * swing) * LIFT };
}

/** Never quite straight, so knees stay soft. */
const SOFT = 0.985;

/** Hip height over the ankle. It rises as he passes over the planted foot and dips between steps. */
export function hipHeight(distance: number, { thigh, shin }: Limbs, amount: number): number {
  const planted = [footAt(distance, 0), footAt(distance, 1)].filter(({ lift }) => lift === 0);
  const spread = Math.max(...planted.map(({ forward }) => Math.abs(forward)), 0);
  return Math.sqrt(((thigh + shin) * SOFT) ** 2 - (0.1 + (spread - 0.1) * amount) ** 2);
}

/** amount 0 stands still, 1 walks. */
export function stride(distance: number, side: 0 | 1, limbs: Limbs, amount: number): LegPose {
  const { thigh, shin } = limbs;
  const stand = hipHeight(distance, limbs, amount);
  const { forward, lift } = footAt(distance, side);
  const resting = side === 0 ? 0.1 : -0.1;
  const [a, b] = bendTwo(resting + (forward - resting) * amount, stand - lift * amount, thigh, shin, 1);
  return { thigh: a, shin: b, foot: -(a + b) - lift * amount * 1.6 };
}

/** 0 to 1 while a beat is held on screen. The first and last beats have only half the room, so they run it all there. */
export function phase(position: number, beat: number, last = Infinity): number {
  const from = beat === 0 ? 0 : beat - HOLD;
  const to = beat === last ? beat : beat + HOLD;
  return to > from ? clamp((position - from) / (to - from), 0, 1) : 1;
}

/** 1 while a beat is on screen, fading to 0 as its neighbours take over. */
export const presence = (position: number, beat: number): number => 1 - ease(clamp((Math.abs(position - beat) - HOLD) / (0.5 - HOLD), 0, 1));
