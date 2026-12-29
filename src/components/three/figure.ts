import * as THREE from "three";
import { clamp01 } from "@/lib/frame";
import { STEP } from "@/lib/gait";
import { makeHuman } from "./human";
import { mix, type Kit } from "./kit";

/** The craftsman and everyone else he meets. One body, one face; only the clothes change. */
export type PersonName = "mason" | "scribe" | "scholar" | "carver" | "youth" | "traveller" | "student";
/** Which copy of the body to fetch: "small" is a little lighter, "far" is a tenth of the triangles, for people in the background. */
export type Detail = "full" | "small" | "far";

/** A point in front of the feet: how far forward, how high above the ground, and how far off toward the viewer. */
export type Reach = readonly [forward: number, up: number, aside?: number];
/** A seat on a horse, measured like a Reach: from the ground below him. */
export interface Saddle {
  /** Height of his hips. */
  readonly up: number;
  /** His hips rock with the horse. */
  readonly tilt: number;
  readonly feet: Readonly<Record<"l" | "r", readonly [forward: number, up: number, aside: number]>>;
  /** How far he turns his face toward the viewer. */
  readonly gaze: number;
  /** The cloak swings after him. */
  readonly cloak: number;
  /** It is thrown back from the near arm. */
  readonly open: number;
}
export type Side = "near" | "far";
/** What a hand does, told exactly. Used by the rider, whose hands go to things that hang in a certain place. */
export interface Hold {
  /** Forward, up, and toward the viewer from the middle of his body. */
  readonly at: readonly [forward: number, up: number, aside: number];
  /** The pole or handle in it: turned forward from upright, and leaned toward the viewer. */
  readonly tool: number;
  readonly swing: number;
  /** -1 is flat, 0 is an easy hand, 1 is closed on what it holds. */
  readonly shut: number;
  /** How far the elbow stands out from his side. */
  readonly wing?: number;
  /** 1 while it is up at his head: the thumb then points at the viewer, not up. */
  readonly raised?: number;
  /** 1 lays it flat on his own chest. */
  readonly heart?: number;
}
export interface Pose {
  readonly near: Reach;
  readonly far: Reach;
  /** Turn of the thing in the near hand. 0 is as drawn, upright. */
  readonly tool: number;
  /** Positive leans forward. */
  readonly lean: number;
  /** Positive looks down. */
  readonly look: number;
  /** 1 lays both palms flat on what is in front of him. */
  readonly palms?: number;
  /** 1 holds the near hand up with its palm to what is in front of him, to wave. */
  readonly wave?: number;
  /** 1 is down on his knees; in between, he bends them. */
  readonly sit?: number;
  /** 1 closes the near hand on something small. */
  readonly grip?: number;
  /** Set when he rides; his legs then follow the horse. */
  readonly saddle?: Saddle;
  /** Takes the place of near, far, tool, palms and grip. */
  readonly hands?: Readonly<Record<Side, Hold>>;
}
/** The far hand's place when both hands hold one pole, `gap` further up it. */
export const along = ([forward, up, aside = 0]: Reach, tool: number, gap: number): Reach => [forward + Math.sin(tool) * gap, up + Math.cos(tool) * gap, aside];
export const mixReach = (a: Reach, b: Reach, t: number): Reach => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2] ?? 0, b[2] ?? 0, t)];
export interface Step {
  /** Ground covered so far, in the direction faced. */
  readonly distance: number;
  /** 0 stands, 1 walks. */
  readonly amount: number;
  readonly time: number;
}

export interface Figure {
  /** Stands on y = 0. */
  readonly group: THREE.Group;
  readonly height: number;
  /** 1 faces left, -1 faces right; in between, they are turning around. */
  face(way: number): void;
  act(pose: Pose, step: Step): void;
  /** Puts something in a hand, or empties it. */
  give(side: Side, thing: THREE.Object3D | null): void;
  open(side: Side, isOpen: boolean): void;
  /** Where the wall behind him is, so that his shadow stays on it when he steps away from it. */
  wall(z: number): void;
  /** The middle of a hand, turned as what it holds. Measured in the group. */
  readonly grips: Readonly<Record<Side, THREE.Object3D>>;
}

export const mixPose = (a: Pose, b: Pose, t: number): Pose => ({
  near: mixReach(a.near, b.near, t),
  far: mixReach(a.far, b.far, t),
  palms: mix(a.palms ?? 0, b.palms ?? 0, t),
  wave: mix(a.wave ?? 0, b.wave ?? 0, t),
  sit: mix(a.sit ?? 0, b.sit ?? 0, t),
  grip: mix(a.grip ?? 0, b.grip ?? 0, t),
  tool: mix(a.tool, b.tool, t),
  lean: mix(a.lean, b.lean, t),
  look: mix(a.look, b.look, t),
});

/** The walk is worked out for someone this tall, then scaled. */
const MODEL = 3.05;

/** A hand at rest hangs beside the hip, clear of the cloth. */
const BESIDE = 0.055;
export const hanging = ({ height }: Pick<Figure, "height">, side: Side, swing = 0): Reach => [(0.03 + swing) * height, 0.468 * height, (side === "near" ? BESIDE : -BESIDE) * height];

/** Arms hang and swing against the legs. */
export function strolling({ height }: Pick<Figure, "height">, distance: number, amount: number): Pose {
  const swing = Math.sin((distance / ((STEP * height) / MODEL)) * Math.PI) * 0.09 * amount;
  return { near: hanging({ height }, "near", swing), far: hanging({ height }, "far", -swing), tool: 0, lean: 0.03 * amount, look: 0 };
}

/** How far down on his knees someone must go before his hands reach a height. */
export const kneelTo = ({ height }: Pick<Figure, "height">, up: number): number => clamp01((0.56 * height - up) / (0.33 * height));

/** Both hands on something tall in front of him. */
export const pushing = ({ height }: Pick<Figure, "height">): Pose => ({
  near: [0.375 * height, 0.68 * height],
  far: [0.36 * height, 0.6 * height],
  tool: 0,
  lean: 0.46,
  look: 0.02,
  palms: 1,
});

export function makeFigure(kit: Kit, name: PersonName, height: number, wallGap = 1, bronze = false, detail: Detail = "full"): Promise<Figure> {
  return makeHuman(kit, name, height, wallGap, bronze, { detail });
}
