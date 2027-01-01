/** When the work for later scenes may run, and on which scene. Pure, so it can be tested without a browser. */

export interface Moment {
  /** Milliseconds since the page last moved. */
  readonly still: number;
  /** Seconds until the visitor reaches the next scene that is not ready, at the present pace. 0: it is on screen. */
  readonly until: number;
  /** The longest frame since the last piece of work, in milliseconds. */
  readonly cost: number;
}

/** The page has come to rest. */
const RESTING = 250;
/** Reached sooner than this, in seconds, a scene cannot wait for the visitor to pause: getting one ready takes about half as long. */
const SOON = 12;
/** A frame that hardly anybody notices. */
const SMOOTH = 50;

/** How long to leave the visitor alone after a piece of work, in milliseconds. While the page moves, work waits for a pause if it can. */
export function restAfter({ still, until, cost }: Moment): number {
  if (until <= 0) return 0;
  const rest = still > RESTING ? 10 : until < SOON ? 30 : 700;
  // work that was felt is followed by a longer rest, so two of them never run together
  return cost > SMOOTH ? rest + Math.min(cost, 300) : rest;
}

/** The pace of the scroll in pixels a second, evened out over about a second, so a turn of the wheel is not a journey. */
export const paceOf = (before: number, moved: number, seconds: number): number =>
  seconds <= 0 ? before : before + (Math.abs(moved) / seconds - before) * (1 - Math.exp(-seconds / 1.2));

export interface Span {
  readonly top: number;
  readonly tall: number;
}

/** Screens between the view and a scene. 0 when any of it is on screen. */
export const awayFrom = ({ top, tall }: Span, y: number, height: number): number =>
  Math.max(top - (y + height), y - (top + tall), 0) / Math.max(height, 1);

/** Which scenes to prepare first, by index: what is on screen, then what comes next, then what was passed, nearest first. */
export function byNeed(spans: readonly Span[], y: number, height: number): readonly number[] {
  const middle = y + height / 2;
  const rank = ({ top, tall }: Span): number => {
    if (y + height > top && y < top + tall) return Math.max(top - middle, middle - (top + tall), 0) / height;
    return top >= middle ? 1 + (top - middle) / 1e6 : 1e6 + (middle - top) / 1e6;
  };
  const ranks = spans.map(rank);
  return spans.map((_, i) => i).sort((a, b) => ranks[a] - ranks[b]);
}

/** How much longer the doors stay shut once the first scene is ready: they have to be seen, and the name on them read. */
export function shutFor(now: number, seenAt: number, seen: number, shut: number): number {
  return Math.max(seenAt + seen - now, shut - now, 0);
}

/**
 * Whether the seal must not roll between two scenes. If one of them was missing when it should have come into the picture,
 * the crossing stays a plain change until it is over, so the seal never appears in the middle of the screen.
 * `unseen`: the seal has not come in yet.
 */
export const isLate = (before: boolean, change: number, bothReady: boolean, unseen: boolean): boolean => change > 0 && change < 1 && ((before && !unseen) || !bothReady);
