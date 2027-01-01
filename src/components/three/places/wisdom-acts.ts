import * as THREE from "three";
import { ramp } from "@/lib/frame";
import { phase, presence } from "@/lib/gait";
import { loadProps, type PropName } from "../cutout";
import { along, makeFigure, mixPose, strolling, type Pose } from "../figure";
import { mix, nextFrame, type Kit, type View } from "../kit";
import { build } from "../matter";
import type { Action, Hands } from "../perform";
import { posture, reachTo, type Worker } from "../props/carry";
import { boxOf } from "../props/index";
import { STREET, pavementParts, toStreet } from "../props/street";
import { FLOOR } from "../room";

/** Baghdad: five scholars, one tool each, two copies compared, and one person who decides. */
export interface WisdomActs {
  readonly group: THREE.Group;
  readonly poses: readonly Action[];
  readonly hands: readonly Hands[];
  /** `lead` is where he stands; his team keeps its distance behind him. */
  update(view: View, position: number, lead: number): void;
}

const setAngle = (phase: number): number => mix(0.36, -0.5, ramp(phase, 0.1, 0.9));

/** The astrolabe and the pointer he sets himself in the last passage. */
export const RULE = {
  x: 0.42,
  y: 1.02,
  scale: 0.5,
  angle: (position: number): number => (position < 1 ? 0.9 + position * 0.6 : setAngle(phase(position, 2, 2))),
} as const;
const RULE_TIP = 0.88;
const STATION = 2.1;

/** His team stands on the ground below him, as tall as he is. */
const TEAM = [-3.3, -2.35, -1.42, -0.5, 0.45] as const;
const SIZES = [3.02, 2.78, 3.1, 3.05, 2.94] as const;
/** Where hands go is worked out for someone this tall. */
const MODEL = 1.95;
const TOOLS = [["compass", 0.26], ["stylus", 0.09], ["chisel", 0.1], ["pen", 0.1], ["mallet", 0.3]] as const satisfies readonly (readonly [PropName, number])[];
const scholar: Worker = { at: [STATION, FLOOR, 0.35], height: 3.4 };
const PAGE = 0.78;
const PAGE_TALL = boxOf("sheet", PAGE)[1];
const PAGES = { x: 0.3, y: 0.95, gap: 0.45, z: 0.66 } as const;
/** The drying frame the two copies hang from. */
const RACK = 2;
const RACK_TOP = PAGES.y + PAGE_TALL / 2 + 0.13;
/** His pen leans back over his hand; its point is this far below. */
const PEN = { width: 0.09, slant: -0.95 } as const;
const NIB = boxOf("pen", PEN.width)[1] * 0.4;
const DYES = [undefined, "#d9c6a0", "#aebfdb", undefined, "#e6cfae"] as const;

/** How far down the page each mark is. */
const rowY = (i: number): number => PAGES.y + 0.13 - i * 0.165;

export async function makeWisdomActs(kit: Kit): Promise<WisdomActs> {
  const [prop, ...team] = await Promise.all([
    loadProps(kit, 0.5),
    ...TEAM.map((_, i) => makeFigure({ ...kit, small: true }, (["student", "youth", "student", "traveller", "student"] as const)[i], SIZES[i], 0.5)),
  ]);
  const group = new THREE.Group();
  const add = <T extends THREE.Object3D>(thing: T): T => { group.add(thing); return thing; };
  team.forEach((person, i) => {
    toStreet(person, DYES[i]);
    add(person.group);
  });
  await nextFrame();
  add(build(kit, pavementParts(), 0.4));
  await nextFrame();
  const held = TOOLS.map(([name, width]) => prop(name, width));
  team.forEach((person, i) => person.give("near", held[i]));
  await nextFrame();
  const rack = add(prop("rack", RACK, [0.5, 0.025]));
  const copies = [1, -1].map((side) => {
    const page = prop("sheet", PAGE);
    page.position.set(side * PAGES.gap, PAGES.y - RACK_TOP, PAGES.z - 0.62);
    rack.add(page);
    return page;
  });
  const marks = Array.from({ length: 4 }, (_, i) => {
    const mark = prop("mark", 0.17);
    mark.position.set(0.24, rowY(i) - PAGES.y, 0.022);
    copies[0].add(mark);
    return mark;
  });
  const base = { far: [0.17, 1.6] as const, tool: 0, lean: 0.05, look: 0 };
  const poses: readonly Action[] = [
    (p) => {
      // he calls each one in turn, nearest first, and they show what they work with
      const now = Math.min(p * TEAM.length, TEAM.length - 1e-3);
      const call = ramp(now % 1, 0, 0.25) * (1 - ramp(now % 1, 0.8, 1));
      const away = Math.floor(now);
      return { ...base, near: [mix(0.5, 0.86, call), mix(1.62, 1.74 + away * 0.08, call)], lean: 0.05 + call * 0.12, look: 0.3 - away * 0.03 };
    },
    (p) => {
      // the point of the pen draws each mark, lifts, and goes to the next
      const now = Math.min(p * marks.length, marks.length - 1e-3);
      const [row, t] = [Math.floor(now), now % 1];
      const drawn = ramp(t, 0.25, 0.6);
      const lifted = 1 - ramp(t, 0.1, 0.25) + ramp(t, 0.62, 0.78);
      const y = mix(rowY(row), rowY(Math.min(row + 1, marks.length - 1)), ramp(t, 0.7, 1));
      const [f, u, aside = 0] = reachTo(scholar, [PAGES.x + PAGES.gap + 0.17 + drawn * (1 - ramp(t, 0.7, 1)) * 0.14, y + Math.abs(drawn - 0.4) * 0.05 - 0.02, PAGES.z + 0.02 + lifted * 0.05], "near");
      const [nf, nu] = along([f, u], PEN.slant, NIB);
      return { ...base, near: [nf, nu, aside], tool: PEN.slant, grip: 1, lean: posture(nf, nu, scholar.height).lean, look: -0.02 };
    },
    (p) => {
      const angle = setAngle(p);
      const near = reachTo(scholar, [RULE.x + Math.cos(angle) * RULE_TIP, RULE.y + Math.sin(angle) * RULE_TIP, 0.2], "near");
      return { ...base, near, grip: 1, lean: posture(near[0], near[1], scholar.height).lean };
    },
  ];

  const pointer: Hands = { open: true };
  return {
    group,
    poses,
    hands: [pointer, { near: prop("pen", PEN.width, [0.5, 0.6]) }, {}],
    update(view, position, lead) {
      const time = view.time;
      const giving = phase(position, 0) * TEAM.length;
      const checking = presence(position, 1);

      team.forEach((person, i) => {
        // they come in behind him, one after another
        const x = TEAM[i] + lead - STATION;
        const settle = ramp(STATION - lead, 0, 0.45);
        person.group.position.set(x, STREET, i % 2 ? 1.36 : 1.62);
        const k = SIZES[i] / MODEL;
        person.face(-1);
        const turn = giving - (TEAM.length - 1 - i);
        const shown = ramp(turn, 0.1, 0.35) * (1 - ramp(turn, 0.9, 1.15));
        const stand: Pose = { near: [0.3 * k, (1.02 + Math.sin(time * 1.3 + i) * 0.01) * k], far: [0.1 * k, 0.92 * k], tool: 0.25, lean: 0.03, look: -0.1 };
        const present: Pose = { ...stand, near: [0.42 * k, 1.68 * k], tool: 0, look: -0.16 };
        const waiting = mixPose(stand, present, shown);
        const pose = mixPose(waiting, strolling(person, x, 1), settle);
        person.act(pose, { distance: x, amount: settle, time: time + i * 0.7 });
      });

      // let down from above, as the instrument is drawn up: the copy beside the original, checked line by line
      rack.visible = checking > 0.01;
      rack.position.set(PAGES.x, RACK_TOP + (1 - checking) * 4.4, 0.62);
      const checks = phase(position, 1) * marks.length;
      marks.forEach((mark, i) => {
        // ink follows the pen from left to right
        const drawn = ramp(checks - i, 0.25, 0.6);
        mark.visible = drawn > 0.02;
        mark.scale.x = Math.max(drawn, 0.02);
        mark.position.x = 0.24 - (1 - drawn) * 0.08;
      });
    },
  };
}
