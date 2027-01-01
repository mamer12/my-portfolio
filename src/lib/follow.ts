/** How a scene follows the scroll. Pure, so it can be tested without a browser. */

export interface Follow {
  readonly at: number;
  /** Per second. */
  readonly speed: number;
}
/** Higher is quicker: at 8 it is there within a second. */
const PULL = 8;

/** Sets off gently and settles on the goal without swinging past it, so a hard turn of the wheel is one smooth movement. */
export function follow(state: Follow, target: number, seconds: number): Follow {
  if (seconds <= 0) return state;
  const away = state.at - target;
  const push = state.speed + PULL * away;
  const fade = Math.exp(-PULL * seconds);
  const left = (away + push * seconds) * fade;
  if (left * away < 0) return { at: target, speed: 0 };
  return { at: target + left, speed: (push - PULL * (away + push * seconds)) * fade };
}

/** Further than this, in screens, the page did not scroll there: it jumped. */
const JUMP = 2.5;

/** Follows the page itself, in pixels. Everything that is drawn goes by this one clock, so nothing slides against anything else. */
export function glide(state: Follow, y: number, height: number, seconds: number): Follow {
  return Math.abs(y - state.at) > JUMP * height ? { at: y, speed: 0 } : follow(state, y, seconds);
}
