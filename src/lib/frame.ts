/**
 * The page's only requestAnimationFrame loop. It sleeps when nobody listens.
 */
type Listener = (now: number, delta: number) => void;

const listeners = new Set<Listener>();
const LONGEST_STEP = 0.05;
let handle = 0;
let last = 0;

function tick(now: number): void {
  // a frame can be stamped a moment before the listener that woke the loop
  const delta = Math.min(Math.max((now - last) / 1000, 0), LONGEST_STEP);
  last = now;
  // asked for first, so one failing listener cannot stop the others for good
  handle = listeners.size > 0 ? requestAnimationFrame(tick) : 0;
  listeners.forEach((listener) => {
    try {
      listener(now, delta);
    } catch (error) {
      listeners.delete(listener);
      console.error("An animation stopped", error);
    }
  });
}

export function onFrame(listener: Listener): () => void {
  listeners.add(listener);
  if (handle === 0) {
    last = performance.now();
    handle = requestAnimationFrame(tick);
  }
  return () => {
    listeners.delete(listener);
  };
}

export const clamp01 = (value: number): number => Math.min(Math.max(value, 0), 1);

/** 0 before `from`, 1 after `to`, smooth in between. */
export function ramp(value: number, from: number, to: number): number {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}
