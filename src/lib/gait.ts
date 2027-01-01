/** Movement maths for the figures. Pure, so it can be tested without a browser. */

/** Ground covered by one step, a third of his height. Six units, one panel of the frieze, is exactly six steps. */
export const STEP = 1;
const LIFT = 0.1;
/** From the ankle forward to the ball of the foot, which stays down while the heel comes up. */
export const BALL = 0.24;
/** The foot turns this far: the heel up as it pushes off, the toes up as it lands. */
const PUSH = 0.55;
const LAND = 0.24;
/** Shares of a step: the foot is flat from here, and its heel comes up from there. */
const FLAT = 0.18;
const HEEL = 0.62;
/** Share of a beat, either side of its middle, in which the scene holds still for the action. */
export const HOLD = 0.3;

export interface LegPose {
  readonly thigh: number;
  readonly shin: number;
  readonly foot: number;
  /** Turn of the toes against the foot. */
  readonly toes: number;
}
export interface Limbs {
  readonly thigh: number;
  readonly shin: number;
}

const clamp = (value: number, low: number, high: number): number => Math.min(Math.max(value, low), high);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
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

const part = (value: number, from: number, to: number): number => ease(clamp((value - from) / (to - from), 0, 1));

interface Foot {
  /** Where the ankle is, relative to the hip, and how far above where it is with the foot flat. */
  readonly forward: number;
  readonly lift: number;
  /** Positive has the heel up, negative the toes. */
  readonly pitch: number;
  /** The same for the toes alone: they stay on the ground while the heel comes up. */
  readonly toes: number;
}

/** 0 to 2: how far a foot is through standing (up to 1) and swinging. */
const cycleOf = (distance: number, side: 0 | 1): number => {
  const step = distance / STEP + side;
  return step - Math.floor(step / 2) * 2;
};

/** Where a foot is after walking some distance. Planted feet move back exactly as fast as the body moves on. */
export function footAt(distance: number, side: 0 | 1): Foot {
  const cycle = cycleOf(distance, side);
  if (cycle < 1) {
    const heel = PUSH * part(cycle, HEEL, 1);
    const pitch = heel - LAND * (1 - part(cycle, 0, FLAT));
    return { forward: STEP * (0.5 - cycle) + BALL * (1 - Math.cos(heel)), lift: BALL * Math.sin(heel), pitch, toes: Math.min(pitch, 0) };
  }
  const swing = cycle - 1;
  const left = 1 - ease(swing);
  const pitch = mix(PUSH, -LAND, part(swing, 0, 0.85));
  return {
    forward: STEP * (0.5 - left) + BALL * (1 - Math.cos(PUSH)) * left,
    lift: BALL * Math.sin(PUSH) * left + Math.sin(Math.PI * swing) * LIFT,
    pitch,
    toes: pitch * part(swing, 0, 0.3),
  };
}

/** -1 to 1: how far the near arm has swung forward. It goes against the near leg. */
export const armSwing = (distance: number): number => -Math.cos((distance / STEP) * Math.PI);

/** Never quite straight, so knees stay soft. */
const SOFT = 0.985;

/** Hip height over the ankle. It rises as he passes over the planted foot and dips between steps. */
export function hipHeight(distance: number, { thigh, shin }: Limbs, amount: number): number {
  const standing = cycleOf(distance, cycleOf(distance, 0) < 1 ? 0 : 1);
  const spread = Math.abs(0.5 - standing) * STEP;
  return Math.sqrt(((thigh + shin) * SOFT) ** 2 - (0.1 + (spread - 0.1) * amount) ** 2);
}

/** amount 0 stands still, 1 walks. */
export function stride(distance: number, side: 0 | 1, limbs: Limbs, amount: number): LegPose {
  const { thigh, shin } = limbs;
  const stand = hipHeight(distance, limbs, amount);
  const { forward, lift, pitch, toes } = footAt(distance, side);
  const resting = side === 0 ? 0.1 : -0.1;
  const [a, b] = bendTwo(resting + (forward - resting) * amount, stand - lift * amount, thigh, shin, 1);
  return { thigh: a, shin: b, foot: -(a + b) - pitch * amount, toes: (pitch - toes) * amount };
}

/** 0 to 1 while a beat is held on screen. The first and last beats have only half the room, so they run it all there. */
export function phase(position: number, beat: number, last = Infinity): number {
  const from = beat === 0 ? 0 : beat - HOLD;
  const to = beat === last ? beat : beat + HOLD;
  return to > from ? clamp((position - from) / (to - from), 0, 1) : 1;
}

/** 1 while a beat is on screen, fading to 0 as its neighbours take over. */
export const presence = (position: number, beat: number): number => 1 - ease(clamp((Math.abs(position - beat) - HOLD) / (0.5 - HOLD), 0, 1));
