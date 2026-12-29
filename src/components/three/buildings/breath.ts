import { nextFrame } from "../kit";

/** How long all builders together may work in one frame, in milliseconds. A frame has 16, and the scene on show needs its share. */
const SPELL = 6;

let frame: unknown;
let since = 0;

/** Lets long work on a building pause for the picture: `if (breath.spent) await breath.rest()`. */
export const breath = {
  get spent(): boolean {
    return performance.now() - since > SPELL;
  },
  async rest(): Promise<void> {
    const now = await nextFrame();
    // buildings that are raised side by side share the time of one frame
    if (now === frame) return;
    frame = now;
    since = performance.now();
  },
};
