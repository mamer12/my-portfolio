/** How things move when they have weight. Pure, so it can be tested without a browser. */

const clamp = (value: number, low = 0, high = 1): number => Math.min(Math.max(value, low), high);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const ease = (value: number, from: number, to: number): number => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** Something that swings or bobs about a resting place and comes to a stop. */
export interface Sway {
  readonly at: number;
  readonly speed: number;
}
export const STILL: Sway = { at: 0, speed: 0 };

/** One moment of a spring. `pull` is how stiff it is, `drag` how soon it settles. Small steps keep it steady on slow computers. */
export function sway({ at, speed }: Sway, goal: number, pull: number, drag: number, delta: number): Sway {
  const steps = Math.max(1, Math.ceil(delta / 0.008));
  const dt = delta / steps;
  let [x, v] = [at, speed];
  for (let i = 0; i < steps; i++) {
    v += ((goal - x) * pull - v * drag) * dt;
    x += v * dt;
  }
  return { at: x, speed: v };
}

/** Something hanging from a point that moves: when the point speeds up one way, the thing lags the other way. */
export function hang(swing: Sway, moved: number, long: number, drag: number, delta: number): Sway {
  if (delta <= 0) return swing;
  // the hook jerks; the load stays where it was
  const kicked: Sway = { at: clamp(swing.at - moved / long, -0.5, 0.5), speed: swing.speed };
  return sway(kicked, 0, 9.8 / long, drag, delta);
}

/** A wheel: it gathers speed while it is driven and runs down slowly when it is let go. */
export function coast(speed: number, drive: number, delta: number): number {
  const rate = drive > Math.abs(speed) ? 2.4 : 0.7;
  return speed + (drive - speed) * (1 - Math.exp(-rate * delta));
}

/** A balance beam leans toward the heavier pan, less and less the nearer the two are. Positive lifts the right one. */
export const lean = (left: number, right: number, most: number): number => (left + right > 0 ? Math.atan(((left - right) / (left + right)) * 1.8) * (most / Math.atan(1.8)) : 0);

/** Where one thing out of a row is: on the pile, in the hand, or set down. */
export interface Handling {
  /** Which one it is about. */
  readonly index: number;
  /** 0 with the hand at the pile, 1 with the hand at the place. */
  readonly out: number;
  /** The hand is on its way back, to the next one. */
  readonly back: boolean;
  /** The hand has hold of it. */
  readonly held: boolean;
  /** 0 before it touches its place, 1 once its whole weight rests there. */
  readonly settled: number;
  /** How closed the hand is. */
  readonly grip: number;
}
/** Shares of each turn: take hold, carry, let it settle, open the hand, go back. */
const TAKE = 0.12;
const LAND = 0.6;
const LEAVE = 0.72;

/** `count` things are moved one after another while `phase` goes from 0 to 1. */
export function handle(phase: number, count: number): Handling {
  const at = Math.min(clamp(phase) * count, count - 1e-4);
  const index = Math.floor(at);
  const t = at % 1;
  const back = t > LEAVE;
  return {
    index,
    out: back ? 1 - ease(t, LEAVE, 1) : ease(t, TAKE, LAND),
    back,
    held: t > TAKE * 0.6 && t <= LEAVE,
    settled: ease(t, LAND - 0.04, LEAVE),
    grip: ease(t, 0, TAKE) * (1 - ease(t, LEAVE, LEAVE + 0.1)),
  };
}

/** 0 while the thing is still waiting, 1 once it has been let go. In between it is in the hand. */
export type Stage = "waiting" | "held" | "placed";
export function stageOf(phase: number, count: number, thing: number): Stage {
  const { index, held, back } = handle(phase, count);
  if (phase >= 1 || thing < index || (thing === index && back)) return "placed";
  return thing === index && held ? "held" : "waiting";
}

type Spot = readonly [number, number, number];
/** A carried thing is lifted off, moved over and lowered: it never slides through what is beside it. */
export function lifted(from: Spot, to: Spot, t: number, high: number): Spot {
  const across = ease(t, 0.12, 0.86);
  const up = Math.max(from[1], to[1]) + high;
  const rise = t < 0.5 ? mix(from[1], up, ease(t, 0, 0.5)) : mix(up, to[1], ease(t, 0.5, 1));
  return [mix(from[0], to[0], across), rise, mix(from[2], to[2], across)];
}

/** A throw: straight on at a steady pace, up and down under its own weight. `high` is how far it rises above the straight line. */
export const flight = (from: number, to: number, t: number, high: number): number => mix(from, to, t) + 4 * high * t * (1 - t);

/** Where a hull lies on moving water: the mean height and the slope between its two ends. */
export function afloat(level: (x: number) => number, x: number, half: number): { readonly rise: number; readonly tilt: number } {
  const [bow, middle, stern] = [level(x - half), level(x), level(x + half)];
  return { rise: (bow + middle * 2 + stern) / 4, tilt: Math.atan2(stern - bow, half * 2) };
}

/** One stroke of a paddle. The blade is in the water for the first part and swings forward through the air for the rest. */
interface Stroke {
  /** 1 reaching ahead, -1 pulled back. */
  readonly ahead: number;
  /** 1 fully down in the water, 0 clear of it. */
  readonly down: number;
  /** How hard it pulls. */
  readonly pull: number;
}
const WET = 0.58;
export function stroke(turn: number): Stroke {
  const t = turn - Math.floor(turn);
  if (t < WET) {
    const u = t / WET;
    return { ahead: Math.cos(u * Math.PI), down: ease(u, 0, 0.16) * (1 - ease(u, 0.84, 1)), pull: Math.sin(u * Math.PI) };
  }
  const u = (t - WET) / (1 - WET);
  return { ahead: -Math.cos(u * Math.PI), down: 0, pull: 0 };
}
/** The boat runs on between two strokes: how much further than a steady pace it is, in strokes. */
export const surge = (turn: number): number => -Math.sin((turn - WET / 2) * Math.PI * 2) * 0.06;

/** Measured on the people themselves, as shares of their height. Kneeling lowers the shoulders; leaning brings them forward only a little. */
export const REACH = 0.335;
/** Arms look better a little bent. */
const EASY_REACH = 0.322;
const MOST_LEAN = 0.62;
/** On his knees his hands come down this far and no further. What he picks up must not lie lower. */
export const LOWEST = 0.165;
const shoulderForward = (lean: number): number => -0.038 + 0.193 * lean;
const shoulderUp = (sit: number): number => 0.8 - 0.331 * sit;
/** From the middle of the near shoulder to a point, all in shares of the height. */
export const armTo = (forward: number, up: number, lean: number, sit: number): number => Math.hypot(forward - shoulderForward(lean), up - shoulderUp(sit));

/** How far down on his knees someone must go for his hand to get to a point. Forward and up are measured from his feet. */
export function sitFor(forward: number, up: number, height: number): number {
  const across = Math.min(Math.abs(forward / height - shoulderForward(MOST_LEAN * 0.7)), EASY_REACH * 0.98);
  return clamp((shoulderUp(0) - up / height - Math.sqrt(EASY_REACH ** 2 - across ** 2)) / 0.331);
}
/** How far he must lean for it, once he is down that far. */
export function leanFor(forward: number, up: number, height: number, sit = 0): number {
  const down = up / height - shoulderUp(sit);
  const across = Math.sqrt(Math.max(EASY_REACH ** 2 - down ** 2, 0));
  return clamp((forward / height - across + 0.038) / 0.193, 0.04, MOST_LEAN);
}
/** Eyes on the work: positive looks down. */
export const lookAt = (forward: number, up: number, height: number, lean = 0, sit = 0): number =>
  clamp(Math.atan2(0.93 * height - 0.331 * sit * height - up, Math.max(forward, 0.2)) * 0.45 - lean * 0.4, -0.35, 0.5);
