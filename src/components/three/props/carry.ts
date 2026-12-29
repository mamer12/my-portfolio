import type { Pose, Reach } from "../figure";
import { mix } from "../kit";
import { ramp } from "@/lib/frame";
import { handle, leanFor, lifted, lookAt, sitFor, stageOf, type Handling, type Stage } from "./motion";

/** Moving a pile of things from a tray to their places. The hand and the thing in it follow one path, so they cannot part. */
export type Spot = readonly [x: number, y: number, z: number];

/** Someone at work: where his feet are and how tall he is. He faces left. */
export interface Worker {
  readonly at: Spot;
  readonly height: number;
}
/** With no aside, a hand is this far in front of (near) or behind (far) the middle of his body, as a share of his height. */
const HAND_OUT = 0.108;

/** Turns a point of the scene into a reach. `way` is 1 when he faces left, -1 when he faces right. */
export const reachTo = ({ at, height }: Worker, [x, y, z]: Spot, side: "near" | "far", way: 1 | -1 = 1): Reach => [(at[0] - x) * way, y - at[1], z - at[2] + (side === "near" ? -HAND_OUT : HAND_OUT) * height];

interface Task {
  readonly worker: Worker;
  readonly count: number;
  /** Middle of the tray's floor while he holds it, standing up. */
  readonly tray: Spot;
  /** Where the tray waits before he takes it. */
  readonly stand: Spot;
  /** Where a thing lies, measured from the middle of the tray's floor. */
  pile(thing: number): Spot;
  /** Where it ends up. It may move: a pan sinks as it fills. */
  place(thing: number): Spot;
  /** From the middle of a thing to the middle of the hand that holds it. */
  readonly grasp: Spot;
  /** How high it is lifted over what is in the way. */
  readonly high: number;
}
interface Carried {
  readonly at: Spot;
  readonly stage: Stage;
  /** 0 as it lay on the tray, 1 as it stands in its place. */
  readonly turned: number;
}
export interface Carrying {
  tray(phase: number): Spot;
  thing(phase: number, index: number): Carried;
  /** How much of a thing's weight rests on its place. */
  settled(phase: number, index: number): number;
  pose(phase: number): Pose;
}

/** Shares of his time: picking the tray up, and putting it back. */
const UP = 0.1;
const DOWN = 0.93;
/** Kneeling, he lowers the tray only as far as his thighs. */
const LAP = 0.2;
/** His open hand lies this far under the floor of the tray. */
const PALM = 0.1;

const add = (a: Spot, b: Spot): Spot => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const blend = (a: Spot, b: Spot, t: number): Spot => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

export function carrying(task: Task): Carrying {
  const { worker, count, stand, grasp, high } = task;
  const working = (phase: number) => Math.min(Math.max((phase - UP) / (DOWN - UP), 0), 1);
  const now = (phase: number): Handling => handle(working(phase), count);
  /** How far down he has to go to set a thing in its place. */
  const need = (thing: number): number => {
    if (thing < 0) return 0;
    const [forward, up] = reachTo(worker, add(task.place(thing), grasp), "near");
    return sitFor(forward, up, worker.height);
  };
  /** He goes down on the way to a low place and stays there while the next one is low too. */
  const sitting = (phase: number): number => {
    const { index, out, back } = now(phase);
    return (back ? need(index) : mix(need(index - 1), need(index), out)) * (1 - ramp(phase, DOWN - 0.02, 1));
  };
  const tray = (phase: number): Spot => {
    const held = ramp(phase, 0.01, UP) * (1 - ramp(phase, DOWN, 0.995));
    const low: Spot = [task.tray[0], task.tray[1] - sitting(phase) * LAP * worker.height, task.tray[2]];
    return blend(stand, low, held);
  };
  const lying = (phase: number, thing: number): Spot => add(tray(phase), task.pile(thing));

  return {
    tray,
    settled(phase, index) {
      const it = now(phase);
      return phase >= DOWN || index < it.index ? 1 : index === it.index ? it.settled : 0;
    },
    thing(phase, index) {
      const stage = stageOf(working(phase), count, index);
      if (stage === "placed") return { at: task.place(index), stage, turned: 1 };
      const from = lying(phase, index);
      if (stage === "waiting") return { at: from, stage, turned: 0 };
      const { out } = now(phase);
      return { at: lifted(from, task.place(index), out, high), stage, turned: ramp(out, 0.1, 0.75) };
    },
    pose(phase) {
      const { index, out, back, grip } = now(phase);
      // on the way back the empty hand goes to the top of what is left
      const next = Math.min(back ? index + 1 : index, count - 1);
      const [forward, up, aside] = reachTo(worker, add(lifted(lying(phase, next), task.place(index), out, high), grasp), "near");
      const [x, y, z] = tray(phase);
      const far = reachTo(worker, [x + 0.03, y - PALM, z], "far");
      const sit = sitting(phase);
      const lean = leanFor(forward, up, worker.height, sit);
      return { near: [forward, up, aside], far, tool: 0, lean, look: lookAt(forward, up, worker.height, lean, sit), sit, grip };
    },
  };
}

interface Relay {
  /** Where a thing is. */
  at(phase: number, index: number): Spot;
  stage(phase: number, index: number): Stage;
  /** The middle of the thing in his hands, or of the one he is reaching for. */
  readonly hand: (phase: number) => Spot;
  readonly now: (phase: number) => Handling;
}
/** Things taken one after another from where they lie to where they belong, with no tray. */
export function relay(count: number, from: (index: number) => Spot, to: (index: number) => Spot, high: number): Relay {
  return {
    now: (phase) => handle(phase, count),
    stage: (phase, index) => stageOf(phase, count, index),
    at(phase, index) {
      const stage = stageOf(phase, count, index);
      return stage === "placed" ? to(index) : stage === "waiting" ? from(index) : lifted(from(index), to(index), handle(phase, count).out, high);
    },
    hand(phase) {
      const { index, out, back } = handle(phase, count);
      return lifted(from(back ? Math.min(index + 1, count - 1) : index), to(index), out, high);
    },
  };
}

/** How he stands for his near hand to be at a point: as far down and as far forward as it takes. */
export function posture(forward: number, up: number, height: number): Pick<Pose, "lean" | "look" | "sit"> {
  const sit = sitFor(forward, up, height);
  const lean = leanFor(forward, up, height, sit);
  return { sit, lean, look: lookAt(forward, up, height, lean, sit) };
}
