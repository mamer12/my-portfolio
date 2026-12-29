/** The pace of the self-playing tour. Pure, so it can be tested without a browser. */
import { HOLD } from "./gait";

export interface Stretch {
  /** Where the scene starts, in page pixels, and how far it scrolls while pinned. */
  readonly top: number;
  readonly travel: number;
  /** Words to read in each passage. Empty: only pass by, or arrive. */
  readonly words: readonly number[];
  /** How long a scene with one passage plays, when there is more to watch than to read. */
  readonly seconds?: number;
}
export interface Leg {
  readonly from: number;
  readonly to: number;
  readonly seconds: number;
}

const WORDS_A_SECOND = 4;
const SHORTEST = 4.5;
const LONE = 9;
const BETWEEN = 2.4;
const NEXT_SCENE = 7.5;
/** The last passage of a scene also holds its closing view. */
const CLOSING = 1.4;

const reading = (words: number): number => Math.max(SHORTEST, words / WORDS_A_SECOND);

export function plan(stretches: readonly Stretch[]): readonly Leg[] {
  return stretches.flatMap(({ top, travel, words, seconds }, i): Leg[] => {
    const last = words.length - 1;
    const step = travel / Math.max(last, 1);
    const [from, to] = [(k: number) => (k <= 0 ? top : top + (k - HOLD) * step), (k: number) => (k >= last ? top + travel : top + (k + HOLD) * step)];
    const legs = words.flatMap((count, k): Leg[] => [
      { from: from(k), to: to(k), seconds: (last === 0 ? Math.max(seconds ?? LONE, reading(count)) : reading(count)) + (k === last ? CLOSING : 0) },
      ...(k < last ? [{ from: to(k), to: from(k + 1), seconds: BETWEEN }] : []),
    ]);
    const next = stretches[i + 1];
    return next ? [...legs, { from: words.length > 0 ? top + travel : top, to: next.top, seconds: NEXT_SCENE }] : legs;
  });
}

export const lengthOf = (legs: readonly Leg[]): number => legs.reduce((sum, { seconds }) => sum + seconds, 0);

export function placeAt(legs: readonly Leg[], time: number): number {
  let left = Math.max(time, 0);
  for (const { from, to, seconds } of legs) {
    if (left < seconds) return from + ((to - from) * left) / seconds;
    left -= seconds;
  }
  return legs.at(-1)?.to ?? 0;
}

/** The moment of the tour at which the page stands at `y`. */
export function timeAt(legs: readonly Leg[], y: number): number {
  let before = 0;
  for (const { from, to, seconds } of legs) {
    if (y < to) return before + (to > from ? (Math.max(y - from, 0) / (to - from)) * seconds : 0);
    before += seconds;
  }
  return before;
}
