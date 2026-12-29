import { onFrame } from "@/lib/frame";
import { lengthOf, placeAt, plan, timeAt, type Leg, type Stretch } from "@/lib/tour";

/** On the buttons of the player these keys press or move on; they are not about the page. */
const PRESSING = new Set([" ", "Tab"]);
/** Plays the page by itself. The first wheel, swipe, scroll key or link gives it back to the visitor. */
const KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " ", "Tab"]);
/** A page moved by something other than the tour, in pixels. */
const FOREIGN = 4;

export class Tour {
  private legs: readonly Leg[] = [];
  private time = 0;
  private y = 0;
  private set = 0;
  private stop: (() => void) | null = null;

  constructor(private readonly layout: () => readonly Stretch[], private readonly onChange: (playing: boolean) => void) {}

  get playing(): boolean {
    return this.stop !== null;
  }

  start(): void {
    if (this.stop) return;
    this.lay();
    // finished, or reading below the scenes: begin again from the top
    if (this.time >= lengthOf(this.legs) - 0.5) {
      this.time = this.y = this.set = 0;
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    window.addEventListener("wheel", this.halt, { passive: true });
    window.addEventListener("touchmove", this.halt, { passive: true });
    window.addEventListener("keydown", this.key);
    window.addEventListener("click", this.click);
    window.addEventListener("resize", this.lay);
    this.stop = onFrame(this.frame);
    this.onChange(true);
  }

  readonly halt = (): void => {
    if (!this.stop) return;
    this.stop();
    this.stop = null;
    window.removeEventListener("wheel", this.halt);
    window.removeEventListener("touchmove", this.halt);
    window.removeEventListener("keydown", this.key);
    window.removeEventListener("click", this.click);
    window.removeEventListener("resize", this.lay);
    this.onChange(false);
  };

  private readonly lay = (): void => {
    const stretches = this.layout();
    // the last scene holds the form, so the tour only arrives there
    this.legs = plan(stretches.map((stretch, i) => (i === stretches.length - 1 ? { ...stretch, travel: 0, words: [] } : stretch)));
    this.y = this.set = window.scrollY;
    this.time = timeAt(this.legs, this.y);
  };

  private readonly key = (event: KeyboardEvent): void => {
    if (PRESSING.has(event.key) && event.target instanceof Element && event.target.closest(".player")) return;
    if (KEYS.has(event.key)) this.halt();
  };

  private readonly click = (event: MouseEvent): void => {
    if (event.target instanceof Element && event.target.closest("a, button, summary, input, textarea") && !event.target.closest(".player")) this.halt();
  };

  private readonly frame = (_: number, delta: number): void => {
    if (Math.abs(window.scrollY - this.set) > FOREIGN) return this.halt();
    // someone is about to use a link: wait for them
    if (document.querySelector(".beat-links:hover, .beat-links:focus-within")) return;
    this.time += delta;
    this.y += (placeAt(this.legs, this.time) - this.y) * (1 - Math.exp(-delta * 3));
    window.scrollTo({ top: this.y, behavior: "instant" });
    this.set = this.y;
    if (this.time > lengthOf(this.legs) + 1.5) this.halt();
  };
}
