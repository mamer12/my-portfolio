/** When everything in the poem happens. Pure, so it can be tested without a browser. All of it follows from the scroll, so it runs backward as well. */

/** Where each word of the verse is reached, as a share of the scene: horses, night, desert, know me, sword, spear, paper, pen. */
export const WORDS = [0.045, 0.19, 0.29, 0.405, 0.485, 0.65, 0.765, 0.855] as const;
/** The pen makes the last word between these two. */
export const WRITING = [0.9, 0.972] as const;

const clamp01 = (value: number): number => Math.min(Math.max(value, 0), 1);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (p: number, from: number, to: number): number => {
  const t = clamp01((p - from) / (to - from));
  return t * t * (3 - 2 * t);
};
/** Up between a and b, down again between c and d. */
export const swell = (p: number, a: number, b: number, c: number, d: number): number => smooth(p, a, b) * (1 - smooth(p, c, d));

/** The word being spoken of, 1 to 8; 0 before the first. */
export const wordAt = (p: number): number => WORDS.filter((from) => p >= from).length;
/** How far a word has turned to gold, 0 to 1. The last one is gold as soon as it is written. */
export const lit = (p: number, word: number): number => smooth(p, WORDS[word] - 0.004, WORDS[word] + 0.03);
/** A word shines while it is spoken of. */
export const shine = (p: number, word: number): number => swell(p, WORDS[word], WORDS[word] + 0.02, (WORDS[word + 1] ?? 1.2) - 0.03, (WORDS[word + 1] ?? 1.2) + 0.01);
export const written = (p: number): number => clamp01((p - WRITING[0]) / (WRITING[1] - WRITING[0]));

/** The rear: he gathers himself, goes up, stays there a moment, and comes down faster than he rose. */
export const REAR = { gather: 0.05, up: 0.074, top: 0.106, fall: 0.137, down: 0.154, still: 0.185 } as const;
/** How far up he is, 0 to 1. */
export function rearAt(p: number): number {
  const { up, top, fall, down } = REAR;
  if (p < fall) return Math.sin((clamp01((p - up) / (top - up)) * Math.PI) / 2) ** 1.6 * (1 + 0.035 * Math.sin(clamp01((p - top) / (fall - top)) * Math.PI));
  return 1 - clamp01((p - fall) / (down - fall)) ** 1.9;
}
export interface HorseAct {
  readonly rear: number;
  /** Hocks bend under him before he goes up. */
  readonly crouch: number;
  /** His weight comes down on the forelegs. */
  readonly land: number;
  /** The forelegs strike at the air, -1 to 1. */
  readonly paw: number;
  /** 0: the forehooves are where the walk left them. 1: he stands square. It only changes while they are in the air. */
  readonly square: number;
  /** How fast he is moving up, for whatever hangs on him and follows late. */
  readonly surge: number;
  /** He turns his head to the viewer. */
  readonly look: number;
}
export function horseAct(p: number): HorseAct {
  const { gather, up, top, fall, down, still } = REAR;
  const after = Math.max(p - down, 0) / (still - down);
  return {
    rear: rearAt(p),
    crouch: swell(p, gather, up, up, top),
    land: p > down ? Math.sin(Math.min(after * 1.6, 1) * Math.PI) * (1 - 0.35 * after) : 0,
    paw: Math.sin(((p - up) / (down - up)) * Math.PI * 3) * swell(p, up, top, fall, down),
    square: smooth(p, top - 0.008, fall - 0.004),
    surge: (rearAt(p) - rearAt(p - 0.009)) / 0.35,
    look: swell(p, WORDS[3] - 0.005, WORDS[3] + 0.03, WORDS[4] - 0.02, WORDS[4] + 0.02) + 0.35 * smooth(p, 0.96, 1),
  };
}

/** The sword: the hand finds it, draws, holds it up, and puts it back the same way. */
export const SWORD = { reach: 0.488, take: 0.512, draw: 0.52, out: 0.545, high: 0.568, back: 0.6, over: 0.622, home: 0.643, leave: 0.65 } as const;
/** The light that runs along the blade, 0 to 1, or -1 while there is none. */
export const glint = (p: number): number => (p > SWORD.high - 0.006 && p < SWORD.back - 0.002 ? (p - SWORD.high + 0.006) / (SWORD.back - SWORD.high + 0.004) : -1);

/** The spear stands in a leather cup by the stirrup. */
export const SPEAR = { reach: 0.652, take: 0.678, clear: 0.694, high: 0.714, back: 0.738, over: 0.756, home: 0.768, leave: 0.772 } as const;

/** The letter comes out of his sash and is rolled open; the pen comes out of his turban. */
export const LETTER = { reins: 0.776, find: 0.792, take: 0.798, ready: 0.822, pinch: 0.83, pull: 0.833, open: 0.852 } as const;
export const PEN = { reach: 0.856, take: 0.873, out: 0.879, down: 0.889, paper: 0.898 } as const;
export const opened = (p: number): number => smooth(p, LETTER.pull, LETTER.open);

type Triple = readonly [number, number, number];
export interface Key {
  readonly at: number;
  /** Forward, up, toward the viewer, in metres. It may move: two keys on one thing keep the hand on it. */
  readonly to: Triple;
  /** On the way here the hand swings out by this much, so it goes round what is between. */
  readonly round?: Triple;
}
/** Where a hand is. It rests at each key and moves softly between them. */
export function pathAt(p: number, keys: readonly Key[]): Triple {
  const next = keys.findIndex(({ at }) => at > p);
  if (next === 0) return keys[0].to;
  if (next < 0) return keys[keys.length - 1].to;
  const [a, b] = [keys[next - 1], keys[next]];
  const t = smooth(p, a.at, b.at);
  const out = Math.sin(t * Math.PI);
  return [0, 1, 2].map((i) => mix(a.to[i], b.to[i], t) + (b.round?.[i] ?? 0) * out) as unknown as Triple;
}

/** Views of the scene: when, how far round to the right, how far away, what is looked at, how high the eye is, the tilt. */
export type Shot = readonly [at: number, turn: number, away: number, along: number, eye: number, look: number, roll: number];
export function shotAt(p: number, shots: readonly Shot[]): Shot {
  const next = shots.findIndex(([at]) => at > p);
  if (next === 0) return shots[0];
  if (next < 0) return shots[shots.length - 1];
  const [a, b] = [shots[next - 1], shots[next]];
  const t = smooth(p, a[0], b[0]);
  return a.map((value, i) => mix(value, b[i], t)) as unknown as Shot;
}

/** Where the nib is on the page while the last word is made: from his right to his left, with the strokes of the letters. */
export function strokeAt(p: number): { readonly across: number; readonly down: number; readonly lift: number } {
  const t = written(p);
  // waw, alif, lam, qaf, lam, mim, and the dots at the end
  const letters = 6.5;
  const wave = Math.sin(t * letters * Math.PI * 2);
  return { across: t, down: wave * 0.5 * swell(t, 0, 0.05, 0.95, 1), lift: (Math.max(0, Math.cos(t * letters * Math.PI)) ** 12) * swell(t, 0.02, 0.1, 0.9, 0.98) + (1 - smooth(p, WRITING[0] - 0.004, WRITING[0])) + smooth(p, WRITING[1], WRITING[1] + 0.012) };
}
