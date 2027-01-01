import * as THREE from "three";
import { ramp } from "@/lib/frame";
import { phase, presence } from "@/lib/gait";
import { loadProps } from "../cutout";
import { along, makeFigure, strolling, type Pose, type Reach } from "../figure";
import { mix, nextFrame, type Kit, type View } from "../kit";
import { build } from "../matter";
import type { Hands } from "../perform";
import { posture, reachTo, type Spot, type Worker } from "../props/carry";
import { boxOf } from "../props/index";
import { BOARD } from "../props/works";
import { afloat, flight, stroke } from "../props/motion";
import { LANDING, PLINTH, QUAY, landingParts, plinthParts, quayParts } from "../props/quay";
import { pavementParts, toStreet } from "../props/street";
import { FLOOR } from "../room";
import { makeWater } from "../water";

/** Uruk: a crowd in the street, letters tossed into the mail basket, a canal opened, boats that leave on the river. The scribe works on the quay above them. */
export interface ArchiveActs {
  readonly group: THREE.Group;
  /** What the scribe does with his hands at each tablet. */
  readonly poses: readonly ((phase: number, time: number) => Pose)[];
  readonly hands: readonly Hands[];
  update(view: View, position: number): void;
}

/** The scribe, on the quay. */
export const TALL = 3.35;
const BANK = FLOOR + QUAY.high;
const scribe: Worker = { at: [2.1, BANK, 0.35], height: TALL };
/** The great tablets end here. */
const TABLET_FOOT = -0.2;

// ---- people go by along the quay, behind the plinth and the scribe. They are a little further away, and a little smaller
/** The ground far below, seen when the view looks down or the screen is tall. */
const STREET = -3.78;
const SPAN = 13;
/** How large they are while they go by. The same people row the boats, at their full height. */
const GOING_BY = 0.88;
/** Each way has a lane of its own and one pace, so nobody walks through anybody. */
const PASSERS = [
  { who: "traveller", height: 2.95, pace: 0.42, way: -1, z: -0.92, start: 1, tint: "#ffffff" },
  { who: "youth", height: 2.62, pace: 0.55, way: 1, z: -0.4, start: 3, tint: "#ffd9a8" },
  { who: "mason", height: 3.06, pace: 0.42, way: -1, z: -0.92, start: 5.3, tint: "#b9c4d8" },
  { who: "student", height: 2.84, pace: 0.55, way: 1, z: -0.4, start: 7.3, tint: "#d8b48c" },
  { who: "carver", height: 3.12, pace: 0.42, way: -1, z: -0.92, start: 9.7, tint: "#c9d6b4" },
  { who: "traveller", height: 2.78, pace: 0.55, way: 1, z: -0.4, start: 11.6, tint: "#8fa7c9" },
] as const;

// ---- one mark in the clay for each person who goes by
const NOTE = 0.42;
const NOTE_TALL = boxOf("tablet", NOTE)[1];
const STYLUS = 0.07;
/** From the fist to the point of the stylus. */
const POINT = boxOf("stylus", STYLUS)[1] * 0.6;
const SLANT = -0.7;
/** His far hand has the tablet by its lower corner. */
const HOLD: Spot = [1.52, BANK + 1.84, 0.62];
const NOTED: Spot = [HOLD[0] - NOTE * 0.32, HOLD[1] + NOTE_TALL * 0.38, HOLD[2] + NOTE * 0.13];

// ---- letters, tossed one by one into the basket that waits on the landing
const LETTERS = 7;
/** Already in the basket when he starts. */
const EARLIER = 4;
const LETTER = 0.34;
const THICK = LETTER * 0.2;
/** They lie on his far forearm and palm. */
const BUNDLE: Spot = [1.52, BANK + 1.62, 0.52];
const LET_GO = 0.6;
/** Seconds in the air, then seconds until it lies still. */
const FLIGHT = 0.55;
const SETTLED = FLIGHT + 0.35;
const THROWN: Spot = [1.28, BANK + 1.98, 0.8];
const BASKET = { x: LANDING.x, z: 0.77, wide: 0.54 } as const;
const BRIM = BANK + boxOf("basket", BASKET.wide)[1];
/** They fall any way they like, and the heap grows over the brim. */
const LANDED = Array.from({ length: LETTERS + EARLIER }, (_, i) => ({
  at: [BASKET.x + (((i * 5) % 7) / 6 - 0.5) * 0.2, BRIM - 0.13 + i * 0.024, BASKET.z + (((i * 3) % 5) / 4 - 0.5) * 0.16] as Spot,
  turn: [-0.75 + ((i * 3) % 4) * 0.16, (((i * 5) % 7) / 6 - 0.5) * 0.9, (((i * 4) % 9) / 8 - 0.5) * 1.1] as const,
}));

/** To lift the gate he stands further back, or his robe would hang through it. */
const BACK = 0.34;
const lifter: Worker = { ...scribe, at: [scribe.at[0], scribe.at[1], scribe.at[2] - BACK] };

// ---- the canal comes through the quay behind a board
const GATE = { x: (QUAY.gap[0] + QUAY.gap[1]) / 2, z: 0.71, width: 1.4 } as const;
const PLANKS = 0.98;
const BOARD_TALL = boxOf("board", PLANKS)[1];
const RAISED = 0.66;
const CANAL = 0.24;
/** The lifting bar lies flat: both fists close round it. */
const BAR = Math.PI / 2;
const WIDE = QUAY.gap[1] - QUAY.gap[0];
/** The river below: nearly dry before the gate is opened, then full. */
const RIVER = { bed: FLOOR - 1.2, dry: 0.72, full: 1.35, near: 6.6 } as const;

const BOATS = [{ x: 0, z: 1.75 }, { x: 4.1, z: 1.9 }, { x: 8.2, z: 1.7 }] as const;
const BOAT = 3.3;
/** From behind the right edge of the picture to where the last one lies when he waves. */
const VOYAGE = { from: 4.9, long: 13.2 } as const;
/** The part of the hull that is under water, and where the boatman kneels. */
const DRAUGHT = 0.24;
const PADDLE = { width: 0.24, hand: 0.46, spread: 0.1 } as const;
const BLADE = boxOf("paddle", PADDLE.width)[1] * (1 - PADDLE.hand);

export async function makeArchiveActs(kit: Kit): Promise<ArchiveActs> {
  const passers = kit.small ? PASSERS.slice(0, 4) : PASSERS;
  // they are never the ones looked at: the lighter people do
  const light: Kit = { ...kit, small: true };
  const [prop, ...crowd] = await Promise.all([loadProps(kit, 0.5), ...passers.map(({ who, height }) => makeFigure(light, who, height, 0.4))]);
  crowd.forEach((person, i) => toStreet(person, passers[i].tint));
  const group = new THREE.Group();
  const add = <T extends THREE.Object3D>(thing: T, [x, y, z]: Spot = [0, 0, 0]): T => {
    thing.position.set(x, y, z);
    group.add(thing);
    return thing;
  };
  await nextFrame();
  crowd.forEach((person) => add(person.group));
  add(build(kit, pavementParts(STREET), 0.4));
  await nextFrame();
  add(build(kit, quayParts(kit.small), 0.4), [0, FLOOR, 0]);
  await nextFrame();
  add(build(kit, plinthParts(TABLET_FOOT + 0.1 - BANK), 0.6), [PLINTH.x, BANK, PLINTH.z]);
  add(build(kit, landingParts(), 0.4), [LANDING.x, FLOOR, 0]);
  await nextFrame();
  add(prop("basket", BASKET.wide, [0.5, 1]), [BASKET.x, BANK, BASKET.z]);
  LANDED.slice(0, EARLIER).forEach(({ at, turn }) => add(prop("envelope", LETTER), at).rotation.set(...turn));
  const letters = Array.from({ length: LETTERS }, () => add(prop("envelope", LETTER)));
  /** Seconds since each letter left his hand. */
  const flown = letters.map(() => 0);

  await nextFrame();
  const river = makeWater(kit, 26, RIVER.near - QUAY.front);
  add(river.mesh, [0, RIVER.bed, RIVER.near]);
  // the stream through the gate runs toward the viewer, so its length is turned
  const stream = makeWater(kit, 4.4, WIDE);
  stream.mesh.rotation.y = Math.PI / 2;
  stream.mesh.scale.z = -1;
  add(stream.mesh, [QUAY.gap[0], FLOOR + 0.01, GATE.z]);
  await nextFrame();
  add(prop("sluice", GATE.width, [0.5, 1]), [GATE.x, FLOOR, GATE.z]);
  const board = add(prop("board", PLANKS, [0.5, 1]), [GATE.x, FLOOR, GATE.z]);
  await nextFrame();
  const boats = BOATS.map(() => {
    const boat = add(prop("skiff", BOAT, [0.5, 1]));
    boat.rotation.order = "YXZ";
    return boat;
  });
  await nextFrame();
  const boatmen = crowd.slice(1, 1 + BOATS.length);
  const paddles = boatmen.map(() => {
    const paddle = prop("paddle", PADDLE.width, [0.5, PADDLE.hand]);
    // the blade goes out over the side
    paddle.rotation.x = -PADDLE.spread;
    return new THREE.Group().add(paddle);
  });

  const lifting = (p: number) => ramp(p, 0.12, 0.9);
  const barAt = (p: number): number => FLOOR + 0.03 + lifting(p) * RAISED + BOARD_TALL * (1 - BOARD.bar);
  const blend = (a: Spot, b: Spot, t: number): Spot => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

  /** One letter: taken from the bundle, swung back past his hip, tossed underarm. */
  const throwing = (p: number) => {
    const all = Math.min(p * LETTERS, LETTERS - 1e-3);
    const index = Math.floor(all);
    const c = all % 1;
    const top: Spot = [BUNDLE[0] + 0.12, BUNDLE[1] + (LETTERS - index) * THICK, 0.7];
    const next: Spot = [top[0], top[1] - THICK, top[2]];
    const drawn: Spot = [2.42, BANK + 1.5, 0.88];
    // the arm swings on an arc below the shoulder
    const arc = (a: Spot, b: Spot, t: number, sag: number): Spot => {
      const [x, y, z] = blend(a, b, t);
      return [x, y - Math.sin(t * Math.PI) * sag, z];
    };
    const hand = c < 0.42 ? arc(top, drawn, ramp(c, 0.06, 0.42), 0.12) : c < 0.68 ? arc(drawn, THROWN, ramp(c, 0.44, 0.68), 0.2) : blend(THROWN, next, ramp(c, 0.74, 1));
    return { index, c, hand };
  };

  /** Set by `update` before the poses are asked for: 1 while someone is passing in front of him. */
  let passing = 0;
  const poses: ArchiveActs["poses"] = [
    // counting them as they pass
    (_, time) => {
      // he looks up, and presses a mark for each of them
      const press = passing * Math.max(0, Math.sin(time * 7));
      const row = Math.floor(time / 3) % 3;
      const tip: Spot = [mix(NOTED[0] + 0.2, NOTED[0] - 0.04 + row * 0.05, passing), mix(NOTED[1] + 0.16, NOTED[1] + 0.06 - row * 0.03, passing), NOTED[2] + 0.02 + (1 - press) * 0.03];
      const [f, u, aside = 0] = reachTo(scribe, tip, "near");
      const [nf, nu] = along([f, u], SLANT, POINT);
      return { tool: SLANT, near: [nf, nu, aside], far: reachTo(scribe, HOLD, "far"), grip: 1, lean: 0.16, look: mix(0.3, 0.2, passing) };
    },
    // sending the letters
    (p) => {
      const { c, hand } = throwing(p);
      const back = ramp(c, 0.1, 0.42) * (1 - ramp(c, 0.44, 0.66));
      return { tool: 0, near: reachTo(scribe, [hand[0], hand[1] + 0.02, hand[2]], "near"), far: reachTo(scribe, [BUNDLE[0] + 0.02, BUNDLE[1] - 0.05, BUNDLE[2]], "far"), grip: c < LET_GO || c > 0.94 ? 1 : 0, lean: 0.2 - back * 0.14, look: 0.24 };
    },
    // hauling the gate up
    (p) => {
      // both hands on the bar: he bends to it, then straightens as it comes up
      const y = barAt(p) + 0.02;
      const near = reachTo(lifter, [GATE.x + PLANKS * 0.31, y, GATE.z + 0.03], "near");
      return { tool: BAR, near, far: along(near, BAR, 0.24), ...posture(near[0], near[1], TALL) };
    },
    // the mooring rope is off its post and hangs from one hand; the other arm waves them off
    (_, time) => ({ tool: 0, wave: 1, lean: 0.05, near: [0.72, 3.2 + Math.sin(time * 3.2) * 0.05, Math.sin(time * 3.2) * 0.16], far: [0.74, 1.98, -0.06], look: 0.1 }),
  ];

  await nextFrame();
  const mooring = prop("hank", 0.36, [0.5, 0.04]);
  const note = prop("tablet", NOTE, [0.82, 0.88]);
  note.rotation.x = -0.12;
  const ground = QUAY.high;
  let drift = 0;

  const walkBy = ({ time }: View, position: number) => {
    const here = presence(position, 0);
    passing = 0;
    crowd.forEach((person, i) => {
      const { pace, way, z, start } = passers[i];
      person.group.visible = here > 0.01;
      if (!person.group.visible) return;
      const covered = start + time * pace + phase(position, 0) * 1.6 * pace + (1 - here) * 5;
      const x = ((covered % SPAN) - SPAN / 2) * -way;
      person.group.position.set(x, BANK, z);
      person.group.scale.setScalar(GOING_BY);
      person.face(way);
      person.act(strolling(person, covered / GOING_BY, 1), { distance: covered / GOING_BY, amount: 1, time: time + i * 1.7 });
      passing = Math.max(passing, 1 - ramp(Math.abs(x - 0.7), 0.25, 0.7));
    });
  };

  const send = ({ delta }: View, position: number) => {
    const sending = presence(position, 1);
    const post = throwing(phase(position, 1));
    letters.forEach((letter, i) => {
      const gone = i < post.index || (i === post.index && post.c > LET_GO);
      // a letter in the air keeps flying when the page stops; scrolled back, it returns the way it went
      flown[i] = delta <= 0 ? (gone ? SETTLED : 0) : Math.min(Math.max(flown[i] + (gone ? delta : -delta * 2.5), 0), SETTLED);
      const age = flown[i];
      letter.visible = age > 0 || sending > 0.02;
      if (!letter.visible) return;
      const { at, turn } = LANDED[EARLIER + i];
      if (age > 0) {
        const t = Math.min(age / FLIGHT, 1);
        const [x, , z] = blend(THROWN, at, t);
        // it lands with a small hop, then lies still
        const hop = age > FLIGHT ? Math.sin(((age - FLIGHT) / (SETTLED - FLIGHT)) * Math.PI) * 0.035 : 0;
        letter.position.set(x - 0.13 * (1 - t), flight(THROWN[1] + 0.03, at[1], t, 0.2) + hop, z);
        letter.rotation.set(turn[0] * t, turn[1] * t, turn[2] * t + (1 - t) * Math.PI * 2);
        return;
      }
      const lying: Spot = [BUNDLE[0] - 0.02 + ((i * 5) % 3) * 0.012, BUNDLE[1] + (LETTERS - 1 - i + 0.5) * THICK - (1 - sending) * 0.75, BUNDLE[2] + 0.02];
      const taken = i === post.index ? ramp(post.c, 0.04, 0.16) : 0;
      letter.position.set(...blend(lying, [post.hand[0] - 0.13, post.hand[1] + 0.03, post.hand[2] - 0.02], taken));
      letter.rotation.set((-Math.PI / 2) * (1 - taken), 0, 0);
    });
  };

  const run = ({ time, delta }: View, position: number) => {
    const gated = position < 2.6;
    const p = phase(position, 2);
    const open = position < 1.5 ? 0 : lifting(p);
    const filled = position < 1.5 ? 0 : ramp(p, 0.25, 1);
    drift += delta * (0.1 + open * 0.25);
    const level = mix(RIVER.dry, RIVER.full, filled);
    const pour = Math.min(1, open * 5);
    river.mesh.visible = level > RIVER.dry;
    river.update({ time, drift: -drift, rush: 0, high: level, low: level, gate: -99, from: -13, to: 13, dip: gated ? [GATE.x, pour * 0.3 * filled] : undefined });

    board.position.y = FLOOR + 0.03 + open * RAISED;
    // as much comes through as the board lets by, and it falls to the river
    const under = RIVER.bed + level - FLOOR;
    const height = CANAL * (1 - pour * 0.12);
    stream.mesh.visible = position > 1.5;
    stream.update({ time, drift: -drift * 3, rush: pour * 0.34, high: height, low: pour > 0.02 ? Math.max(Math.min(0.09, open * 0.3), under + 0.012) : 0, gate: 0, from: pour > 0.02 ? -mix(0.1, 0.75, pour) : -0.03, to: 2.1 });
  };

  const sail = ({ time }: View, position: number) => {
    // the current takes them, one behind another
    const gone = (ramp(position, 2.5, 2.86) * 0.72 + phase(position, 3, 3) * 0.28) * VOYAGE.long;
    boats.forEach((boat, i) => {
      const x = VOYAGE.from + BOATS[i].x - gone;
      const { z } = BOATS[i];
      const man = boatmen[i];
      boat.visible = position > 2.5 && Math.abs(x) < 8.5;
      if (position > 2.5) man.group.visible = boat.visible;
      if (!boat.visible) return;
      const { rise, tilt } = afloat(river.level, x, BOAT * 0.35);
      const { ahead, down, pull } = stroke(gone * 0.7 + i * 0.37);
      const y = RIVER.bed + rise - DRAUGHT;
      const roll = Math.sin(time * 0.9 + i * 2) * 0.012 + pull * 0.03;
      boat.position.set(x, y, z);
      boat.rotation.set(roll, 0, tilt);
      man.group.scale.setScalar(1);
      man.group.position.set(x + 0.5, y + 0.1, z + 0.04);
      man.face(1);
      man.give("near", paddles[i]);
      // the blade goes into the water beside the hull and comes back through the air
      const surface = DRAUGHT - 0.1;
      const tool = -0.42 - ahead * 0.16;
      const near: Reach = [0.42 + ahead * 0.2, surface + mix(0.2, -0.24, down) + Math.cos(tool) * BLADE, 0.17];
      man.act({ near, far: along(near, tool, 0.4), tool, lean: 0.22 + ahead * 0.12, look: 0.04, sit: 1 }, { distance: 0, amount: 0, time: time + i });
    });
  };

  return {
    group,
    poses,
    hands: [{ near: prop("stylus", STYLUS, [0.5, 0.4]), far: note, ground }, { ground }, { near: new THREE.Group(), ground, back: BACK }, { open: true, far: mooring, ground }],
    update(view, position) {
      walkBy(view, position);
      boatmen.forEach((man) => { if (position < 2.5) man.give("near", null); });
      send(view, position);
      run(view, position);
      sail(view, position);
    },
  };
}
