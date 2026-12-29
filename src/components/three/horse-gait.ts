/** Movement maths for the horse. Pure, so it can be tested without a browser. Everything follows from the ground covered, so it runs backward as well. */

/** Ground covered while every hoof comes down once. */
export const STRIDE = 1.36;
/** Share of the stride a hoof stays on the ground. Above one half there are always two or three of them down: a walk. */
export const DUTY = 0.63;

/** The four legs in the order they come down: near hind, near fore, far hind, far fore, evenly apart. */
export const LEGS = [
  { end: "hind", side: "l", offset: 0 },
  { end: "fore", side: "l", offset: 0.25 },
  { end: "hind", side: "r", offset: 0.5 },
  { end: "fore", side: "r", offset: 0.75 },
] as const;
export type Leg = (typeof LEGS)[number];

const LIFT = { hind: 0.1, fore: 0.125 } as const;
const TURN = Math.PI * 2;
const share = (value: number): number => value - Math.floor(value);
const clamp = (value: number, low: number, high: number): number => Math.min(Math.max(value, low), high);
const ease = (t: number): number => t * t * (3 - 2 * t);

export interface Hoof {
  /** From the place it has when he stands. */
  readonly forward: number;
  readonly lift: number;
  /** How far the heel is up, turning about the toe, in radians. */
  readonly roll: number;
  /** 0 to 1: how much of him it carries. The joint above the hoof sinks with it. */
  readonly load: number;
  /** 0 to 1: how far the knee or the hock is folded. */
  readonly fold: number;
}

/** A planted hoof moves back exactly as fast as the body moves on. In the air it leaves and lands at that same speed, so nothing jerks. */
export function hoofAt(distance: number, { end, offset }: Leg): Hoof {
  const phase = share(distance / STRIDE - offset);
  const half = (STRIDE * DUTY) / 2;
  if (phase < DUTY) {
    const t = phase / DUTY;
    return { forward: half - STRIDE * phase, lift: 0, roll: 0.62 * ease(clamp((t - 0.8) / 0.2, 0, 1)), load: Math.sin(Math.PI * clamp(t * 1.04, 0, 1)) ** 0.7, fold: 0 };
  }
  const t = (phase - DUTY) / (1 - DUTY);
  const speed = -STRIDE * (1 - DUTY);
  const [t2, t3] = [t * t, t * t * t];
  const forward = -half * (2 * t3 - 3 * t2 + 1) + speed * (t3 - 2 * t2 + t) + half * (3 * t2 - 2 * t3) + speed * (t3 - t2);
  return {
    forward,
    lift: Math.sin(Math.PI * t) ** 1.25 * LIFT[end],
    // the toe trails, then he sets the hoof down flat
    roll: 0.62 + (1.05 - 0.62) * Math.sin(Math.PI * clamp(t * 1.6, 0, 1)) - 0.62 * ease(clamp(t / 0.82, 0, 1)),
    load: 0,
    fold: Math.sin(Math.PI * t ** 0.8) ** 1.2,
  };
}

/** What the body does with every stride. `late` is how far behind the hooves a part follows, as a share of a stride. */
export interface Sway {
  /** Up and down, twice a stride: highest as he passes over a planted leg. */
  readonly rise: number;
  /** Nose down, positive. */
  readonly pitch: number;
  /** Head and neck: down when a forehoof has just taken the weight. */
  readonly nod: number;
  /** From side to side, once a stride. */
  readonly side: number;
}
export function swayAt(distance: number, late = 0): Sway {
  const phase = distance / STRIDE - late;
  return {
    rise: Math.cos(TURN * 2 * (phase - 0.06)),
    pitch: Math.sin(TURN * 2 * (phase - 0.02)),
    nod: Math.cos(TURN * 2 * (phase - 0.36)),
    side: Math.sin(TURN * (phase - 0.07)),
  };
}

/** Forward and up. */
export type Point = readonly [forward: number, up: number];
/** Positive carries a hanging bone forward. */
export const turn = ([f, u]: Point, angle: number): Point => [f * Math.cos(angle) - u * Math.sin(angle), u * Math.cos(angle) + f * Math.sin(angle)];

/**
 * Three linked bones whose joints bend together, as a horse's do. `bones` are the bones as he stands; when the leg shortens by some amount,
 * bone i turns by gains[i] times that; `set` are turns that are given. Returns the turn of every bone so the far end lands on the target.
 */
export function bendLeg(bones: readonly [Point, Point, Point], gains: readonly number[], set: readonly number[], target: Point): readonly [number, number, number] {
  const turnsFor = (amount: number) => bones.map((_, i) => gains[i] * amount + set[i]);
  const reachOf = (turns: readonly number[]): Point =>
    bones.reduce<Point>((sum, bone, i) => {
      const [f, u] = turn(bone, turns[i]);
      return [sum[0] + f, sum[1] + u];
    }, [0, 0]);
  const wanted = Math.hypot(...target);
  // the longer the reach, the smaller the bend: halve the range until it fits
  let [low, high] = [-0.75, 1.5];
  for (let i = 0; i < 26; i++) {
    const middle = (low + high) / 2;
    if (Math.hypot(...reachOf(turnsFor(middle))) > wanted) low = middle;
    else high = middle;
  }
  const turns = turnsFor((low + high) / 2);
  const end = reachOf(turns);
  const aim = Math.atan2(target[1], target[0]) - Math.atan2(end[1], end[0]);
  return [turns[0] + aim, turns[1] + aim, turns[2] + aim];
}

/** One leg as he stands. Every joint is a point beside him: forward and up from the middle of his body on the ground. */
export interface Limb {
  /** Shoulder or hip, elbow or stifle, knee or hock, the joint above the hoof, the top of the hoof. */
  readonly joints: readonly [Point, Point, Point, Point, Point];
  /** The tip of the hoof, on the ground. */
  readonly toe: Point;
}
/** How the joints of a leg share its shortening: a foreleg gives at the elbow, a hind leg at stifle and hock together. */
const GAINS = { fore: [-1, 0, 0], hind: [1, -1, 1] } as const;
/** How far the knee folds in the air. */
const FOLD = 1.05;
/** He carries himself this much lower than the drawing, so no leg is ever pulled straight. */
export const SINK = 0.045;

const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
const plus = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1]];

export interface LegTurns {
  readonly bones: readonly [number, number, number];
  readonly pastern: number;
  readonly hoof: number;
}

/** Turns of all the bones of a leg, from the hoof up: the hoof is where the ground wants it, `top` is where the body has the shoulder or hip. */
export function placeLeg({ joints: [a, b, c, d, e], toe }: Limb, end: Leg["end"], { forward, lift, roll, load, fold }: Hoof, top: Point): LegTurns {
  const tip = plus(toe, [forward, lift]);
  const crown = plus(tip, turn(minus(e, toe), -roll));
  const pastern = 0.17 * load - roll * (0.6 + 0.3 * fold);
  const fetlock = plus(crown, turn(minus(d, e), pastern));
  const bones = bendLeg([minus(b, a), minus(c, b), minus(d, c)], GAINS[end], [0, 0, end === "fore" ? -FOLD * fold : 0], minus(fetlock, top));
  return { bones, pastern, hoof: -roll };
}
