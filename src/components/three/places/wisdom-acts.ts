import * as THREE from "three";
import { ramp } from "@/lib/frame";
import { phase, presence } from "@/lib/gait";
import { loadProps, type PropName } from "../cutout";
import { along, makeFigure, mixPose, mixReach, strolling, type Pose, type Reach } from "../figure";
import { mix, nextFrame, type Kit, type View } from "../kit";
import { build } from "../matter";
import type { Action, Hands } from "../perform";
import { posture, reachTo, type Worker } from "../props/carry";
import { boxOf } from "../props/index";
import { DESK } from "../props/works";
import { block } from "../props/shapes";
import { STREET, pavementParts, toStreet } from "../props/street";
import { FLOOR } from "../room";

/** Baghdad: five scholars, one tool each, two readings of everything, and one person who decides. */
export interface WisdomActs {
  readonly group: THREE.Group;
  readonly poses: readonly Action[];
  readonly hands: readonly Hands[];
  /** `lead` is where he stands; his team keeps its distance behind him. */
  update(view: View, position: number, lead: number): void;
}

const opening = (p: number): number => ramp(p, 0.05, 0.4);
const setAngle = (phase: number): number => mix(0.36, -0.5, ramp(phase, 0.1, 0.9));

/** The astrolabe and the pointer he sets himself in the last passage. */
export const RULE = {
  x: 0.42,
  y: 1.02,
  scale: 0.5,
  angle: (position: number): number => (position < 3 ? 0.9 + position * 0.6 : setAngle(phase(position, 5, 5))),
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
/** The book, open on its desk. */
const BOOK = { x: 0.42, y: 0.98, z: 0.52 } as const;
const COVER = PAGE * 1.08;
const DESK_WIDE = 1.02;
const DESK_TALL = boxOf("desk", DESK_WIDE)[1];
/** He turns the cover this far; then it falls open by its own weight. */
const PUSHED = 0.85;
/** His pen leans back over his hand; its point is this far below. */
const PEN = { width: 0.09, slant: -0.95 } as const;
const NIB = boxOf("pen", PEN.width)[1] * 0.4;
const DYES = [undefined, "#d9c6a0", "#aebfdb", undefined, "#e6cfae"] as const;
const STAR = [0.1, 1.72] as const;
const SIGHTING = [3, 4] as const;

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
  /** Held like a pole, a third of the way along. */
  const tubes = SIGHTING.map(() => {
    const tube = prop("tube", 1.25, [0.3, 0.5]);
    tube.rotation.z = Math.PI / 2;
    const holder = new THREE.Group();
    holder.add(tube);
    return holder;
  });
  team.forEach((person, i) => {
    const hand = new THREE.Group();
    hand.add(held[i]);
    const sight = SIGHTING.findIndex((s) => s === i);
    if (sight >= 0) hand.add(tubes[sight]);
    person.give("near", hand);
  });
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
  await nextFrame();
  const desk = add(prop("desk", DESK_WIDE, [0.5, DESK.ledge]));
  // the right half stays; the front cover and its page turn on the spine
  const book = new THREE.Group();
  const front = new THREE.Group();
  const half = COVER / 2;
  const put = (parent: THREE.Object3D, name: PropName, width: number, x: number, z: number, about = 0) => {
    const thing = prop(name, width);
    thing.position.set(x, 0, z);
    thing.rotation.y = about;
    parent.add(thing);
  };
  await nextFrame();
  put(book, "cover", COVER, half, -0.03, Math.PI);
  put(book, "sheet", PAGE, half - 0.01, 0.012);
  put(front, "cover", COVER, half, 0.03);
  put(front, "sheet", PAGE, half - 0.01, -0.012, Math.PI);
  front.position.z = 0.045;
  book.add(front);
  // the line he was looking for, ruled in gold
  await nextFrame();
  const line = build(kit, [{ geometry: block(PAGE * 0.62, 0.02, 0.012, { edge: 0.004 }).translate(PAGE * 0.31, 0, 0), stuff: "gold" }], 0.05);
  line.position.set(half - PAGE * 0.31, 0.1, 0.03);
  book.add(line);
  desk.add(book);
  book.position.set(0, BOOK.y - (FLOOR + DESK_TALL * (1 - DESK.ledge)), 0.06);
  const star = add(prop("star", 0.95));

  const up = (y: number): number => y - FLOOR;
  const to = (x: number, y: number): readonly [number, number] => [STATION - x, up(y)];
  const base = { far: [0.17, 1.6] as const, tool: 0, lean: 0.05, look: 0 };
  const poses: readonly Action[] = [
    (_, time) => ({ ...base, near: [0.78, 2 + Math.sin(time * 1.2) * 0.06] }),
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
    () => ({ ...base, near: to(1.35, 1.3), look: -0.24, lean: -0.02 }),
    (p) => {
      // he turns the cover by its edge, lets it fall open, then points to the line
      const angle = Math.min(opening(p) * Math.PI, PUSHED);
      const edge = reachTo(scholar, [BOOK.x + Math.cos(angle) * COVER, BOOK.y, BOOK.z + 0.1 + Math.sin(angle) * COVER], "near");
      const found = reachTo(scholar, [BOOK.x + half + PAGE * 0.36, BOOK.y + 0.06, BOOK.z + 0.13], "near");
      const near = mixReach(edge, found, ramp(p, 0.26, 0.5));
      return { ...base, near, grip: 1 - ramp(p, 0.2, 0.3), lean: posture(near[0], near[1], scholar.height).lean, look: 0.02 };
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
    hands: [pointer, pointer, { near: prop("pen", PEN.width, [0.5, 0.6]) }, pointer, {}, {}],
    update(view, position, lead) {
      const time = view.time;
      const giving = phase(position, 1) * TEAM.length;
      const checking = presence(position, 2);
      const sighting = presence(position, 3);
      const reading = presence(position, 4);

      team.forEach((person, i) => {
        // they come in behind him, one after another
        const x = TEAM[i] + lead - STATION;
        const settle = ramp(STATION - lead, 0, 0.45);
        person.group.position.set(x, STREET, i % 2 ? 1.36 : 1.62);
        const k = SIZES[i] / MODEL;
        person.face(-1);
        const turn = giving - (TEAM.length - 1 - i);
        const shown = ramp(turn, 0.1, 0.35) * (1 - ramp(turn, 0.9, 1.15));
        const sight = SIGHTING.findIndex((s) => s === i);
        const looksUp = sight >= 0 ? sighting : 0;
        held[i].visible = looksUp < 0.5;
        if (sight >= 0) tubes[sight].visible = looksUp >= 0.5;
        const stand: Pose = { near: [0.3 * k, (1.02 + Math.sin(time * 1.3 + i) * 0.01) * k], far: [0.1 * k, 0.92 * k], tool: 0.25, lean: 0.03, look: -0.1 };
        const present: Pose = { ...stand, near: [0.42 * k, 1.68 * k], tool: 0, look: -0.16 };
        // the tube starts at the eye and runs to the star
        const eye: Reach = [0.2 * k, 0.925 * SIZES[i]];
        const aim = Math.atan2(STAR[1] - (STREET + eye[1]), Math.max(Math.abs(STAR[0] - TEAM[i]), 0.35));
        const tilt = Math.PI / 2 - aim;
        const sightPose: Pose = { near: along(eye, tilt, 0.24 * k), far: along(eye, tilt, 0.5 * k), tool: tilt, lean: -0.04, look: -aim * 0.6 };
        const waiting = mixPose(stand, present, shown);
        const pose = mixPose(mixPose(waiting, sightPose, looksUp), strolling(person, x, 1), settle);
        person.act(pose, { distance: x, amount: settle, time: time + i * 0.7 });
      });

      // the copy beside the original, checked line by line
      rack.visible = checking > 0.01;
      rack.position.set(PAGES.x, RACK_TOP - (1 - checking) * 4, 0.62);
      const checks = phase(position, 2) * marks.length;
      marks.forEach((mark, i) => {
        // ink follows the pen from left to right
        const drawn = ramp(checks - i, 0.25, 0.6);
        mark.visible = drawn > 0.02;
        mark.scale.x = Math.max(drawn, 0.02);
        mark.position.x = 0.24 - (1 - drawn) * 0.08;
      });

      // later a book is opened to find the source
      desk.visible = reading > 0.01;
      desk.position.set(BOOK.x, FLOOR + DESK_TALL * (1 - DESK.ledge) - (1 - reading) * 4, BOOK.z);
      const p = phase(position, 4);
      const turned = opening(p) * Math.PI;
      // it lands with a small bounce
      front.rotation.y = -(turned - Math.sin(ramp(p, 0.4, 0.5) * Math.PI) * 0.05);
      const found = ramp(p, 0.5, 0.8);
      line.visible = found > 0.01;
      line.scale.x = Math.max(found, 0.01);

      star.visible = sighting > 0.01;
      star.position.set(STAR[0], STAR[1] + (1 - sighting) * 2.6 + Math.sin(time * 0.6) * 0.015, -0.2);
      star.rotation.x = -0.12;
      star.rotation.y = 0.1;
      star.rotation.z = Math.sin(time * 0.3) * 0.12;
    },
  };
}
