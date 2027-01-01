import * as THREE from "three";
import { glide, type Follow } from "@/lib/follow";
import { clamp01, onFrame } from "@/lib/frame";
import { awayFrom, byNeed, isLate, paceOf, restAfter } from "@/lib/pace";
import { OPENING, makeDoors, type Doors } from "./doors";
import { makeRoller, type Roller } from "./roller";
import { Photographs } from "./photographs";
import { Rehearsal } from "./rehearsal";
import { StandIn } from "./stand-in";
import { makeNoise, makeStudio, type Kit, type MakePlace, type Place, type View } from "./kit";

export type PlaceId = "gate" | "archive" | "wisdom" | "stone" | "verse" | "street" | "voyage" | "evening";

const PLACES: Record<PlaceId, () => Promise<MakePlace>> = {
  gate: () => import("./places/gate").then((m) => m.makeGate),
  archive: () => import("./places/archive").then((m) => m.makeArchive),
  wisdom: () => import("./places/wisdom").then((m) => m.makeWisdom),
  stone: () => import("./places/stone").then((m) => m.makeStone),
  verse: () => import("./places/verse").then((m) => m.makeVerse),
  street: () => import("./places/street").then((m) => m.makeStreet),
  voyage: () => import("./places/voyage").then((m) => m.makeVoyage),
  evening: () => import("./places/evening").then((m) => m.makeEvening),
};

const MAX_PIXEL_RATIO = 2;
const PHONE = 800;
const SLOW_FRAME = 22;
const MOVING_SCALE = 0.7;
const LOWEST_SCALE = 0.75;
/** How far the camera travels while the seal rolls past. */
const SLIDE = 1.6;
/** The seal waits this far outside the picture, in radiuses, so its edge is never seen to appear. */
const OUTSIDE = 1.8;
/** Seconds from the first gap between the doors until the view is through. */
const SWING = 1.1;
/** After the doors, the first screen has a moment to itself before other work goes on, in milliseconds. */
const AFTER_DOORS = 900;
/** The change between two scenes when the seal cannot carry it, in milliseconds. */
const FADE = 240;
/** Doors that were opened early stay shut until there is something behind them, but no longer than this, in milliseconds. */
const LONGEST_WAIT = 3000;
/** With a scene on screen that is not ready, work for the others counts as at least this far away, in screens. */
const REACH = 3;
/** Shaders built at the same time behind the shut doors. */
const SIDE_BY_SIDE = 3;
/** Frames this soon after a piece of work say nothing about how fast the computer is, in milliseconds. */
const UNFAIR = 60;
/** A softer picture waits this long for the page to move, so the change is not seen, in milliseconds. */
const PATIENCE = 4000;

interface Box {
  readonly track: Track;
  readonly top: number;
  readonly tall: number;
}

interface Track {
  readonly id: PlaceId;
  readonly element: HTMLElement;
  readonly beats: readonly HTMLElement[];
}

/** What there is to read in a passage: no closed dialogs, nothing meant only for screen readers. */
function readable(node: Node): string {
  if (node instanceof Text) return node.data;
  if (!(node instanceof HTMLElement) || node.matches("dialog, .sr-only") || getComputedStyle(node).display === "none") return "";
  // a headline in pieces carries its whole text as a label
  return node.ariaLabel ?? [...node.childNodes].map(readable).join(" ");
}

/** The seal gathers way as it comes in and slows as it leaves, but it is never held up at either end. */
const rolled = (change: number): number => (change + change * change * (3 - 2 * change)) / 2;

const isPlace = (value: string | undefined): value is PlaceId => value !== undefined && value in PLACES;

/** One canvas for the whole page. The scroll position decides which place it shows. */
export class Theatre {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly kit: Kit;
  private readonly tracks: readonly Track[];
  private readonly ready = new Map<PlaceId, Place>();
  private readonly asked = new Set<PlaceId>();
  /** Scenes whose files are on their way. */
  private readonly making = new Set<PlaceId>();
  /** Scenes that are built, and get ready a little at a time. */
  private readonly rehearsals = new Map<PlaceId, Rehearsal>();
  private readonly stopLoop: () => void;
  private time = 0;
  private paused = false;
  private pointer = { x: 0, y: 0 };
  private eased = { x: 0, y: 0 };
  private progress = new Map<PlaceId, number>();
  /** Where the picture has got to on the page: it follows the scroll softly. */
  private place: Follow | null = null;
  private scale = 1;
  private slow = 0;
  private roller: Roller | null = null;
  private rollerAsked = false;
  private boxes: readonly Box[] = [];
  /** While the front doors are shut, the first scene waits behind them. */
  private waiting: boolean;
  private doors: Doors | null = null;
  /** When the doors were first drawn, on the clock of the page. */
  private doorsAt: number | null = null;
  /** The doors swing by this moment at the latest. */
  private openBy = 0;
  /** Seconds since the doors began to open. */
  private opened = 0;
  private through: () => void = () => undefined;
  /** The drawing size is out of date. It changes just before a frame is drawn, so an empty canvas is never seen. */
  private sharpen = false;
  /** Since when the picture should be softer. */
  private softer: number | null = null;
  private disposed = false;
  private announced = false;
  private readonly failures = new Map<PlaceId, number>();
  private moved = false;
  private readonly watcher: ResizeObserver;
  private readonly standIn: StandIn;
  private readonly photographs: Photographs;
  /** The scene drawn on the canvas. */
  private on: PlaceId | null = null;
  /** The scene the page is told about, drawn or not. */
  private era: PlaceId | null = null;
  /** When the canvas has gone dark, so another scene can take over. */
  private darkAt: number | null = null;
  /** This crossing began before both its scenes were there. */
  private late = false;
  private scrolled = { y: 0, at: 0, pace: 0 };
  /** The last piece of work, and the longest frame since. */
  private worked = { at: 0, cost: 0 };
  /** No work before this moment. */
  private quietUntil = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly shade: HTMLElement,
    private readonly onFail: () => void,
    private readonly onReady: () => void,
    waiting: boolean,
  ) {
    this.waiting = waiting;
    this.standIn = new StandIn(canvas.parentElement);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    // asking for errors makes the page wait for the graphics card, once for every shader
    this.renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
    this.kit = {
      renderer: this.renderer,
      small: window.innerWidth < PHONE,
      noise: makeNoise(),
      studio: makeStudio(this.renderer),
      fresh: new Set(),
      opened: waiting ? new Promise<void>((resolve) => { this.through = resolve; }) : Promise.resolve(),
    };
    this.photographs = new Photographs(this.renderer, this.kit.small);
    this.tracks = [...document.querySelectorAll<HTMLElement>("[data-place]")].flatMap((element) => {
      const id = element.dataset.place;
      return isPlace(id) ? [{ id, element, beats: [...element.querySelectorAll<HTMLElement>(".beat")] }] : [];
    });
    this.renderer.setClearColor("#050a24");
    if (waiting) {
      makeDoors(this.kit)
        .then((doors) => { if (this.waiting && !this.disposed) this.doors = doors; })
        .catch((error: unknown) => console.error("The doors stay a picture", error));
    }
    this.resize();
    this.watcher = new ResizeObserver(this.measure);
    this.watcher.observe(document.body);
    canvas.addEventListener("webglcontextlost", this.lost);
    window.addEventListener("resize", this.reshape);
    window.addEventListener("pointermove", this.point, { passive: true });
    document.addEventListener("focusin", this.focus);
    window.addEventListener("click", this.click);
    this.stopLoop = onFrame((now, delta) => {
      try {
        this.frame(now, delta);
      } catch (error) {
        console.error("The 3D scenes stopped", error);
        this.onFail();
      }
    });
  }

  open(): void {
    this.waiting = false;
    this.openBy = performance.now() + LONGEST_WAIT;
    if (this.doors) this.sharpen = true; // takes the lighter size for the swing
    else this.finish(performance.now());
  }

  /** When the doors were first seen, or null while they are a photograph. */
  get doorsSeen(): number | null {
    return this.doorsAt;
  }

  pause(on: boolean): void {
    this.paused = on;
  }

  /** Where each scene is on the page, for the tour. */
  layout(): readonly { readonly top: number; readonly travel: number; readonly words: readonly number[]; readonly seconds?: number }[] {
    this.measure();
    return this.boxes.map(({ track: { id, beats }, top, tall }) => ({
      top,
      travel: Math.max(tall - window.innerHeight, 0),
      words: beats.map((beat) => readable(beat).split(/\s+/).filter(Boolean).length),
      // one line of verse, but every word of it is acted out
      ...(id === "verse" ? { seconds: 30 } : {}),
    }));
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    window.removeEventListener("click", this.click);
    this.ready.forEach((place) => place.leave?.());
    delete document.documentElement.dataset.pick;
    this.stopLoop();
    this.watcher.disconnect();
    this.canvas.removeEventListener("webglcontextlost", this.lost);
    window.removeEventListener("resize", this.reshape);
    window.removeEventListener("pointermove", this.point);
    document.removeEventListener("focusin", this.focus);
    this.rehearsals.forEach(({ place: { scene } }) =>
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh || object instanceof THREE.Points)) return;
        object.geometry.dispose();
        [object.material].flat().forEach((material: THREE.Material) => material.dispose());
      }),
    );
    this.photographs.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss(); // gives back every texture at once
  }

  private readonly lost = (event: Event): void => {
    event.preventDefault();
    this.onFail();
  };

  private readonly point = (event: PointerEvent): void => {
    if (event.pointerType === "touch" || this.paused) return;
    this.moved = true;
    this.pointer = { x: event.clientX / window.innerWidth - 0.5, y: event.clientY / window.innerHeight - 0.5 };
  };

  /** Keyboard focus can land on a passage that is not on screen: scroll to it. */
  private readonly focus = (event: FocusEvent): void => {
    const beat = event.target instanceof Element ? event.target.closest<HTMLElement>(".beat") : null;
    const track = this.tracks.find(({ beats }) => beat !== null && beats.includes(beat));
    if (!beat || !track || beat.dataset.on === "true") return;
    const travel = track.element.offsetHeight - window.innerHeight;
    const step = track.beats.indexOf(beat) / Math.max(track.beats.length - 1, 1);
    window.scrollTo(0, track.element.offsetTop + travel * step);
  };

  /** The passage behind the thing under the pointer. */
  private picked(x: number, y: number): HTMLElement | null {
    const id = this.canvas.dataset.showing;
    const track = this.tracks.find((one) => one.id === id);
    if (!track || this.waiting || document.documentElement.dataset.reading !== undefined) return null;
    const beat = this.ready.get(track.id)?.pick?.(new THREE.Vector2((x / window.innerWidth) * 2 - 1, 1 - (y / this.canvas.clientHeight) * 2)) ?? null;
    return beat === null ? null : (track.beats[beat] ?? null);
  }

  /** A click on a thing goes to its passage; there, it opens it. */
  private readonly click = (event: MouseEvent): void => {
    if (event.target instanceof Element && event.target.closest("a, button, input, textarea, label, dialog, .panel")) return;
    const beat = this.picked(event.clientX, event.clientY);
    if (!beat) return;
    if (beat.dataset.on === "true") {
      beat.querySelector<HTMLElement>("[data-open]")?.click();
      return;
    }
    const track = this.tracks.find(({ beats }) => beats.includes(beat));
    if (!track) return;
    const travel = track.element.offsetHeight - window.innerHeight;
    window.scrollTo({ top: track.element.offsetTop + (travel * track.beats.indexOf(beat)) / Math.max(track.beats.length - 1, 1), behavior: "smooth" });
  };

  /** Asking the page for positions is slow, so it happens only when the page changes size. */
  private readonly measure = (): void => {
    this.boxes = this.tracks.map((track) => ({ track, top: track.element.offsetTop, tall: track.element.offsetHeight }));
  };

  private readonly reshape = (): void => {
    this.measure();
    this.sharpen = true;
  };

  /** Two full scenes are drawn while the view passes the doors; slightly softer, nothing is dropped. */
  private readonly resize = (): void => {
    this.measure();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO) * this.scale * (this.doors && !this.waiting ? MOVING_SCALE : 1));
    this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight, false);
  };

  /** Gives up a little sharpness when a computer cannot keep pace: at a moment when the picture moves anyway. */
  private keepPace(raw: number, now: number): void {
    if (this.softer !== null && (now - this.scrolled.at < 50 || now - this.softer > PATIENCE)) {
      this.scale = Math.max(LOWEST_SCALE, this.scale - 0.125);
      this.softer = null;
      this.slow = 0;
      this.sharpen = true;
      return;
    }
    if (raw > 200 || this.time < 4 || this.doors || now - this.worked.at < UNFAIR) return;
    this.slow = raw > SLOW_FRAME ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow >= 40 && this.scale > LOWEST_SCALE) this.softer ??= now;
  }

  private ask(id: PlaceId): void {
    this.asked.add(id);
    this.making.add(id);
    PLACES[id]()
      .then((make) => make(this.kit))
      .then((place) => {
        if (this.disposed) return;
        this.preview(id, place);
        this.rehearsals.set(id, new Rehearsal(this.kit, place));
      })
      .catch((error: unknown) => this.failed(id, error))
      .finally(() => { this.making.delete(id); });
  }

  /** Sets a scene out for the point where the visitor is, so what is in view is known, and gets ready first. */
  private preview(id: PlaceId, place: Place): void {
    const box = this.boxes.find(({ track }) => track.id === id);
    if (!box) return;
    this.progress.set(id, clamp01((window.scrollY - box.top) / Math.max(box.tall - window.innerHeight, 1)));
    this.pose(place, box.track, 0, 0, null);
  }

  private failed(id: PlaceId, error: unknown): void {
    if (this.disposed) return;
    console.error(`The ${id} scene could not start`, error);
    const failures = (this.failures.get(id) ?? 0) + 1;
    this.failures.set(id, failures);
    if (failures < 2) this.asked.delete(id); // the network may be back
    else if (this.ready.size === 0) this.onFail();
  }

  /**
   * One small piece of work for the scenes that are not ready, the most needed first. Shaders and pictures hold up the
   * graphics card whatever the page does, so the pieces are spread out, and wait while the visitor would feel them.
   */
  private prepare(now: number, y: number, height: number): void {
    if (this.doors && (this.announced || this.opened > 0)) return; // nothing disturbs the doors
    const order = byNeed(this.boxes, y, height);
    // whatever is left to do stands in the way of the next scene, so the time there is runs until the visitor gets there
    const missing = order.map((index) => this.boxes[index]).find(({ track }) => !this.ready.has(track.id));
    const left = missing ? awayFrom(missing, y, height) : Infinity;
    if (now >= this.quietUntil) {
      if (!this.rollerAsked) return this.callRoller();
      // whichever way the visitor goes, the seal can roll in a picture of what is there
      [order[0] + 1, order[0] - 1].forEach((index) => {
        const box = this.boxes[index];
        if (box && !this.ready.has(box.track.id) && awayFrom(box, y, height) > 0) this.photographs.ask(box.track.id);
      });
    }
    for (const index of order) {
      const { track: { id }, ...span } = this.boxes[index];
      const away = awayFrom(span, y, height);
      const urgent = away <= 0 && !this.ready.has(id);
      if (!urgent && now < this.quietUntil) return;
      const rehearsal = this.rehearsals.get(id);
      if (!rehearsal) {
        if (!this.asked.has(id) && (this.making.size === 0 || (urgent && this.making.size < 2))) this.ask(id);
        if (this.making.size > 0 && !urgent) return; // its files are coming; the scenes after it can wait
        continue;
      }
      // behind shut doors, or their photograph, nothing moves, so more can go on side by side
      const atOnce = this.waiting ? SIDE_BY_SIDE : 1;
      if (rehearsal.busy && atOnce === 1) {
        this.worked = { ...this.worked, at: now };
        return;
      }
      if (urgent) this.preview(id, rehearsal.place);
      if (!this.ready.has(id) && (rehearsal.done || (urgent && rehearsal.presentable))) return this.enter(id, rehearsal, now);
      if (rehearsal.done) continue;
      if (now - this.worked.at < this.rest(now, urgent ? 0 : left || Math.max(away, REACH), height)) return;
      this.worked = { at: now, cost: 0 };
      if (!urgent) this.fetchAhead(y, height);
      return rehearsal.step(urgent, atOnce);
    }
  }

  /** While one scene gets ready, the files of the next are already on their way. Never more than one ahead. */
  private fetchAhead(y: number, height: number): void {
    if (this.making.size > 0 || [...this.rehearsals.values()].filter(({ done }) => !done).length > 1) return;
    const next = byNeed(this.boxes, y, height).map((index) => this.boxes[index].track.id).find((id) => !this.asked.has(id));
    if (next) this.ask(next);
  }

  private enter(id: PlaceId, rehearsal: Rehearsal, now: number): void {
    rehearsal.enter();
    this.ready.set(id, rehearsal.place);
    performance.mark(`scene ${id}`);
    if (this.announced) return;
    this.announced = true;
    this.quietUntil = now + AFTER_DOORS;
    this.onReady();
  }

  /** The seal between the scenes is not needed before the doors are open. */
  private callRoller(): void {
    this.rollerAsked = true;
    makeRoller(this.kit)
      .then((roller) => { if (!this.disposed) this.roller = roller; })
      .catch((error: unknown) => console.error("The rolling seal could not start", error));
  }

  /** How long the next piece of work has to wait for the visitor. `away`: how far the next missing scene is, in screens. */
  private rest(now: number, away: number, height: number): number {
    const until = (away * height) / Math.max(this.scrolled.pace, 1);
    return restAfter({ still: now - this.scrolled.at, until, cost: this.worked.cost });
  }

  private lastFrame = 0;

  private readonly frame = (now: number, delta: number): void => {
    const raw = now - this.lastFrame;
    this.lastFrame = now;
    this.worked = { ...this.worked, cost: Math.max(this.worked.cost, raw) };
    const page = window.scrollY;
    const height = window.innerHeight;
    this.scrolled = { y: page, at: page === this.scrolled.y ? this.scrolled.at : now, pace: paceOf(this.scrolled.pace, page - this.scrolled.y, raw / 1000) };
    this.keepPace(raw, now);
    if (this.sharpen) {
      this.sharpen = false;
      this.resize();
    }
    if (!this.paused) this.time += delta;
    const near = 1 - Math.exp(-delta * 3);
    if (!this.paused) this.eased = {
      x: this.eased.x + (this.pointer.x - this.eased.x) * near,
      y: this.eased.y + (this.pointer.y - this.eased.y) * near,
    };
    // before anything is drawn, so the pixel it uses is painted over
    this.prepare(now, page, height);
    if (this.behindDoors(now, delta, page, height)) {
      this.place = null;
      return;
    }
    this.place = this.place ? glide(this.place, page, height, delta) : { at: page, speed: 0 };
    const y = this.place.at;

    /** The last place whose section has reached the top, and the one coming up under it. */
    const { boxes } = this;
    const index = Math.max(0, boxes.findLastIndex(({ top }) => y >= top));
    const box = boxes[index];
    const next = boxes[index + 1];
    const seen = box !== undefined && (next !== undefined || y < box.top + box.tall);
    const root = document.documentElement;
    if (seen === (root.dataset.reading !== undefined)) {
      if (seen) delete root.dataset.reading;
      else {
        root.dataset.reading = "";
        this.ready.forEach((place) => place.leave?.());
      }
    }
    if (!seen) {
      this.light(false);
      this.on = null;
      this.standIn.show(null, now);
      if (this.doors) this.finish(now); // opened by someone who is already past the scenes
      return;
    }
    // from the end of this scene to the top of the next: one screen, and the gap set in the styles
    const end = box.top + box.tall - height;
    const change = next ? clamp01((y - end) / (next.top - end)) : 0;
    this.speak(box.track, box.top, box.tall, change < 0.04, height, y);
    if (next) this.speak(next.track, next.top, next.tall, change > 0.96, height, y);

    // the dark behind the words leaves with them and comes back with the next ones
    this.shade.style.opacity = String(clamp01(Math.abs(change - 0.5) * 5 - 1.5));
    const pair = [box.track, ...(next ? [next.track] : [])];
    const eased = rolled(change);
    const { x, radius } = this.sealAt(eased);
    const bothReady = this.roller !== null && pair.every(({ id }) => this.canShow(id)) && pair.some(({ id }) => id === this.on);
    this.late = isLate(this.late, change, bothReady, x < -radius && this.on === box.track.id && this.darkAt === null);
    if (change > 0 && next && !this.late) {
      this.standIn.show(null, now);
      this.cross(box.track, next.track, eased, delta, now);
    } else this.hold(next && change > 0.5 ? next.track : box.track, delta, now, (id) => (id === next?.track.id ? eased - 1 : eased));
    this.throughDoors(now);
    this.hover();
  };

  /** One scene fills the screen. Another takes over in the dark; while it is not ready, its photograph is there. */
  private hold(track: Track, delta: number, now: number, slideOf: (id: PlaceId) => number): void {
    const { id } = track;
    const ready = this.canShow(id);
    this.standIn.show(ready || this.waiting || this.doors ? null : id, now);
    if (this.doors) {
      this.on = ready ? id : null;
      if (!ready) this.renderer.clear();
    } else if (this.on !== null && this.on !== id) {
      this.darkAt ??= now + FADE;
      this.light(false);
      if (now >= this.darkAt) this.on = null;
    }
    if (this.on === null && ready) this.on = id;
    if (this.on === id) {
      this.darkAt = null;
      this.light(true);
    }
    const shown = this.tracks.find((one) => one.id === this.on);
    // the view slides along as it would with the seal, so the seal can still take over
    if (shown) this.picture(shown, delta, slideOf(shown.id), null, now);
    if (this.on === null || this.on === id) this.show(id);
  }

  /** The seal rolls across: the next place on its left, this one still on its right. */
  private cross(from: Track, to: Track, eased: number, delta: number, now: number): void {
    const width = this.canvas.clientWidth;
    const tall = this.canvas.clientHeight;
    const { x, radius } = this.sealAt(eased);
    const edge = Math.min(Math.max(x, 0), width);
    this.light(true);
    this.renderer.setScissorTest(true);
    this.renderer.setScissor(edge, 0, width - edge, tall);
    if (edge < width) this.picture(from, delta, eased, null, now);
    this.renderer.setScissor(0, 0, edge, tall);
    if (edge > 0) this.picture(to, delta, eased - 1, { x, radius }, now);
    this.renderer.setScissorTest(false);
    this.renderer.autoClear = false;
    this.renderer.clearDepth();
    this.roller?.render(width, tall, x, radius);
    this.renderer.autoClear = true;
    this.on = eased > 0.5 ? to.id : from.id;
    this.darkAt = null;
    this.show(this.on);
  }

  /** Where the seal is, in pixels, and how thick. */
  private sealAt(eased: number): { readonly x: number; readonly radius: number } {
    const width = this.canvas.clientWidth;
    const radius = Math.min(Math.max(width * 0.1, 64), 170);
    return { x: -radius * OUTSIDE + (width + radius * OUTSIDE * 2) * eased, radius };
  }

  /** Lights the canvas or lets it go dark, softly. */
  private light(on: boolean): void {
    const { style } = this.canvas;
    const opacity = on ? "1" : "0";
    if (style.opacity === opacity) return;
    style.transition = `opacity ${FADE}ms ease-out`;
    style.opacity = opacity;
  }

  /** While the doors are shut, they cover everything. */
  private behindDoors(now: number, delta: number, y: number, height: number): boolean {
    if (!this.doors) return false;
    const inView = this.boxes.filter(({ top, tall }) => y + height > top && y < top + tall);
    const behind = inView.find(({ track }) => this.ready.has(track.id));
    if (!this.waiting && (this.opened > 0 || behind || inView.length === 0 || now > this.openBy)) {
      this.opened += delta;
      return false;
    }
    this.canvas.style.opacity = "1";
    this.renderer.clear();
    // once it is ready, the scene is drawn behind them, so the first frame of the swing is like any other
    if (behind) {
      this.speak(behind.track, behind.top, behind.tall, true, height, y);
      this.draw(behind.track, 0, 0, null);
      this.on = behind.track.id;
    }
    this.doors.render(this.canvas.clientWidth, this.canvas.clientHeight, 0, this.eased.x, this.eased.y);
    this.doorsAt ??= now;
    document.documentElement.dataset.doors = "live";
    return true;
  }

  private throughDoors(now: number): void {
    if (!this.doors) return;
    // the page has given up on the doors, or was hidden while they opened
    const gone = !document.documentElement.classList.contains("opening");
    if (this.opened >= SWING || gone) return this.finish(now);
    this.doors.render(this.canvas.clientWidth, this.canvas.clientHeight, (this.opened / SWING) * OPENING, this.eased.x, this.eased.y);
  }

  /** The view is through the doors, or there were none. */
  private finish(now: number): void {
    this.quietUntil = now + AFTER_DOORS;
    this.through();
    if (!this.doors) return;
    this.doors = null;
    this.sharpen = true;
    delete document.documentElement.dataset.doors;
    window.dispatchEvent(new Event("gatethrough"));
  }

  /** The hand cursor over things that can be clicked. Checked only after the pointer has moved. */
  private hover(): void {
    if (!this.moved) return;
    this.moved = false;
    const found = this.picked((this.pointer.x + 0.5) * window.innerWidth, (this.pointer.y + 0.5) * window.innerHeight) !== null;
    const { dataset } = document.documentElement;
    if (found) dataset.pick = "";
    else delete dataset.pick;
  }

  private show(id: PlaceId): void {
    // the canvas says what is drawn on it; the page, which scene it has come to
    if (this.on === id && this.canvas.dataset.showing !== id) this.canvas.dataset.showing = id;
    if (this.era === id) return;
    if (this.era) this.ready.get(this.era)?.leave?.();
    this.era = id;
    delete document.documentElement.dataset.pick;
    this.shade.dataset.showing = id;
    document.documentElement.dataset.era = id;
  }

  /** Moves a scene along and lights the passage that belongs to this point. */
  private speak(track: Track, top: number, tall: number, live: boolean, height: number, y: number): void {
    const at = clamp01((y - top) / Math.max(tall - height, 1));
    this.progress.set(track.id, at);
    const active = live ? Math.round(at * (track.beats.length - 1)) : -1;
    track.beats.forEach((beat, i) => {
      const on = String(i === active);
      if (beat.dataset.on !== on) beat.dataset.on = on;
    });
    track.element.dataset.live = String(live);
  }

  /** The scene itself, or its photograph while it is not ready. */
  private canShow(id: PlaceId): boolean {
    return this.ready.has(id) || (!this.doors && this.photographs.has(id));
  }

  private picture(track: Track, delta: number, slide: number, seal: View["seal"], now: number): void {
    const { id } = track;
    if (!this.ready.has(id)) return this.photographs.draw(id, now);
    this.draw(track, delta, slide, seal);
    this.photographs.drawLeaving(id, now);
  }

  private draw(track: Track, delta: number, slide: number, seal: View["seal"]): void {
    const place = this.ready.get(track.id);
    if (!place) return;
    this.pose(place, track, delta, slide, seal);
    this.rehearsals.get(track.id)?.admit();
    this.renderer.render(place.scene, place.camera);
  }

  /** Sets a scene out for this moment. `slide` carries the whole view along with the rolling seal. */
  private pose(place: Place, { id, beats }: Track, delta: number, slide: number, seal: View["seal"]): void {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    place.update({
      progress: this.progress.get(id) ?? 0,
      time: this.time,
      delta: this.paused || this.waiting ? 0 : delta,
      x: this.eased.x,
      y: this.eased.y,
      width,
      height,
      tall: clamp01((1.35 - width / height) / 0.8),
      seal,
      slide: slide * SLIDE,
      last: beats.length - 1,
    });
    place.camera.translateX(slide * SLIDE);
    place.camera.updateProjectionMatrix();
  }
}
