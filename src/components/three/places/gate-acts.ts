import * as THREE from "three";
import { clamp01, ramp } from "@/lib/frame";
import type { Fold } from "./gate-fold";
import { loadProps, type MakeProp } from "../cutout";
import { along, hanging, makeFigure, mixPose, mixReach, strolling, type Figure, type Pose, type Reach } from "../figure";
import { mix, nextFrame, type Kit, type View } from "../kit";
import { linkAll } from "../link";
import { carrying, reachTo, type Carrying, type Spot, type Worker } from "../props/carry";
import { PAN, TRAY } from "../props/works";
import { boxOf } from "../props/index";
import { STILL, coast, hang, lean as leaning, leanFor, lifted, lookAt, stroke, surge, sway, type Sway } from "../props/motion";
import { swellAt } from "../props/clay";
import { makeWater } from "../water";

/** What he does at each panel of the frieze. Positions are measured from the panel's left edge. */
interface Act {
  /** Where he stops. */
  readonly spot: number;
  /** 1 turns back to the wall behind him, -1 keeps facing the way he walks. */
  readonly way: 1 | -1;
  /** He can also travel while he acts. */
  readonly travel?: (phase: number) => number;
  /** `at` turns a point on the panel into a reach. */
  pose(phase: number, time: number, at: At): Pose;
}
export type At = (x: number, y: number) => Reach;
interface Acts {
  readonly list: readonly (Act | null)[];
  readonly group: THREE.Group;
  /** The thing in his near hand at each panel. */
  readonly tools: readonly (THREE.Object3D | null)[];
  /** What his other hand carries. Trays stand on a trestle and are lifted with an open hand, so nothing is fixed to it. */
  readonly trays: readonly (THREE.Object3D | null)[];
  /** `phases` runs 0 to 1 through each act; `pressed` is where the seal has got to. */
  update(view: View, phases: readonly number[], pressed: number, position: number, fold: Fold): void;
}

const PANEL = 6;
const GROUND = -1.64;
const TALL = 3.05;
/** How far in front of the wall he works. */
const DEPTH = 0.5;
/** How far out he walks: clear of trestles, pans and shelves, and level with the middle of the seal. */
export const LANE = 1.06;
/** The shadow falls here, just off the reliefs. */
export const WALL = 0.24;
const workerAt = (spot: number, up = 0): Worker => ({ at: [spot, GROUND + up, DEPTH], height: TALL });
const ease = (t: number, from: number, to: number): number => ramp(t, from, to);
const hangs = hanging({ height: TALL }, "far");
const idle = hanging({ height: TALL }, "near");
const PRESS = Math.PI / 2;

// ---- the river: he paddles a round boat, kneeling in it
const RIVER = { spot: 2.44, from: 1.12, to: 4.96, deep: 0.36, front: 1.5, strokes: 3, travel: 1.4 } as const;
const GUFFA = { width: 1.9, back: 0.12, z: 0.82, draught: 0.34 } as const;
/** The figure is lifted this much by the scene while he sits in the boat. */
const ABOARD = 0.1;
/** Steps on both banks bring him level with the rim, and he climbs in and out over it. */
const BANK = { high: 0.52, wide: 0.5 } as const;
const inside = [RIVER.spot, RIVER.spot + RIVER.travel] as const;
/** How far above the ground he is, wherever he is on the wall. */
export const footing = (x: number): number => {
  const [left, right] = [x - PANEL, x - PANEL];
  const [on, off] = [ramp(left, RIVER.from - 0.12 - BANK.wide, RIVER.from - 0.12), 1 - ramp(right, RIVER.to + 0.12, RIVER.to + 0.12 + BANK.wide)];
  const over = Math.max(1 - ramp(left, RIVER.from + 0.35, inside[0] - 0.15), ramp(right, inside[1] + 0.15, RIVER.to - 0.35));
  return Math.min(on, off) * mix(ABOARD, BANK.high, over);
};
/** Stones along the front of the water, from bank to bank. */
const KERBS = 4;
const KERB = (RIVER.to - RIVER.from) / KERBS;
const PADDLE = { width: 0.25, hand: 0.3, gap: 0.3 } as const;
const BLADE = boxOf("paddle", PADDLE.width)[1] * (1 - PADDLE.hand);
const rowed = (phase: number): number => RIVER.travel * (phase + (surge(phase * RIVER.strokes) - surge(0)) / RIVER.strokes);
/** The shaft turns on the rim, so it can never pass through the side of the boat: blade and hands follow from its slant. */
function paddling(phase: number) {
  const { ahead, down, pull } = stroke(phase * RIVER.strokes);
  const water = RIVER.deep - ABOARD;
  const rim = [GUFFA.width * 0.485 - GUFFA.back - 0.04, boxOf("quffa", GUFFA.width)[1] - GUFFA.draught + water + 0.07] as const;
  const tool = -(0.62 + ahead * 0.2);
  const low = water + mix(0.15, -0.22, down);
  const tip = [rim[0] + (rim[1] - low) * Math.tan(-tool), low] as const;
  const near: Reach = [tip[0] + Math.sin(tool) * BLADE, tip[1] + Math.cos(tool) * BLADE, 0.02];
  return { near, tool, ahead, down, pull, tip };
}

// ---- eight wheels: he starts the first, the rest take it up
const WHEELS = Array.from({ length: 8 }, (_, i) => [0.74 + (3 - (i % 4)) * 1.094, i < 4 ? 0.57 : -0.56] as const);
const WHEEL = { width: 1.02, z: 0.28, spot: 4.72, grip: 0.45, from: 0.3, turn: 1.9, first: 0.3, let: 0.42, second: 0.5 } as const;
/** How far the first wheel has been pushed round: it gathers speed under his hand, runs on alone, and is pushed again. */
function pushed(phase: number): number {
  const speed = (2 * WHEEL.turn) / WHEEL.first;
  return phase < WHEEL.first ? WHEEL.turn * (phase / WHEEL.first) ** 2 : WHEEL.turn + speed * (Math.min(phase, WHEEL.let + WHEEL.turn / speed) - WHEEL.first);
}
/** Where on the rim his hand is, and how firmly it is there. */
function onRim(phase: number) {
  const speed = (2 * WHEEL.turn) / WHEEL.first;
  const again = clamp01((phase - WHEEL.let) / (WHEEL.turn / speed));
  const back = ease(phase, WHEEL.first, WHEEL.let);
  const turned = phase < WHEEL.first ? pushed(phase) : phase < WHEEL.let ? WHEEL.turn * (1 - back) : WHEEL.turn * again;
  const off = Math.max(Math.sin(back * Math.PI), ease(phase, WHEEL.let + WHEEL.turn / speed, 0.75));
  return { angle: WHEEL.from + turned, off };
}

// ---- a balance: silver is counted into the empty pan until it lies level
const PIVOT = [2.48, 0.86, 0.38] as const;
const ARM = 1.16;
const PANS = { width: 0.72, spot: 4.66, most: 0.27 } as const;
const PAN_TALL = boxOf("pan", PANS.width)[1];
const INGOT = 0.29;
/** A stone weight lies in the other pan. */
const DUCK = 0.42;
const INGOT_TALL = boxOf("ingot", INGOT)[1];
const COINED = 3;
/** Two bars side by side on the floor of the pan, one on top. They lie toward the front, where the rim does not hide them. Measured from the ring the pan hangs by. */
const IN_PAN: readonly Spot[] = [0, 1, 2].map((i): Spot => [i === 2 ? 0.02 : 0.03, -(PAN.floor - PAN.ring) * PAN_TALL + INGOT_TALL * (i === 2 ? 1.52 : 0.62) + 0.012, i === 2 ? 0.11 : i ? 0.03 : 0.2]);

// ---- a tower: the last course of bricks
const BRICK = 0.31;
const COLUMN = (i: number): number => 2.02 + i * BRICK;
const LAID = 8;
const BRICKS: readonly Spot[] = Array.from({ length: 12 }, (_, i): Spot => [COLUMN(i % 4), 0.47 + Math.floor(i / 4) * 0.172, 0.3]);
const BUILD = { spot: 3.34 } as const;
/** Terraces of the tower: where each stair stands, and how high each terrace is. */
const TERRACE = [-1.12, -0.63, -0.13, 0.37] as const;
const FLIGHT = { wide: 0.45, from: [0, 0.45, 0.9] } as const;
/** The tower's own people, small enough for its steps. */
const SMALL = 0.37;
const WAY = { from: -0.12, to: 1.72 } as const;
/** Height of the ground under someone climbing the tower, over three flights of stairs. */
export function climb(x: number): number {
  const flight = Math.floor(x / FLIGHT.wide);
  if (flight < 0) return TERRACE[0];
  if (flight > 2) return TERRACE[3];
  const step = Math.min(((x - flight * FLIGHT.wide) / FLIGHT.wide) * 6 + 0.5, 6);
  const whole = Math.floor(step);
  // he stands on a step, then rises to the next
  return mix(TERRACE[flight], TERRACE[flight + 1], (whole + ramp(step - whole, 0.55, 1)) / 6);
}

// ---- a letter is signed by rolling a seal across it
const LETTER = { x: 3.74, y: 0.3, z: 0.34, width: 0.84, spot: 4.52, from: 0.24, to: 0.72 } as const;
const SEAL = { width: 0.15, hand: 0.2, radius: 0.057 } as const;
const LETTER_TALL = boxOf("blank", LETTER.width)[1];
function rolling(phase: number) {
  const rolled = ease(phase, LETTER.from, LETTER.to);
  const x = LETTER.x + LETTER.width * mix(-0.4, 0.4, rolled);
  const y = LETTER.y - LETTER_TALL * 0.02;
  const face = LETTER.z + LETTER.width * 0.105 + swellAt(x - LETTER.x, y - LETTER.y, LETTER.width * 0.98, LETTER_TALL * 0.97, LETTER.width * 0.028);
  const touch = ease(phase, 0.04, LETTER.from) * (1 - ease(phase, LETTER.to, 0.92));
  return { rolled, x, y: y + boxOf("handseal", SEAL.width)[1] * (0.5 - SEAL.hand), z: face + SEAL.radius + 0.004, touch };
}

// ---- a question is answered with the tablet it came from
const ASK = { spot: 3.56, traveller: 1.35, height: 2.9, z: 0.42, width: 0.42 } as const;
/** He follows the craftsman in along the wall, never beside him, and stops at his place. `lead`: how far the craftsman has got when he pushes. */
const CAME = { from: -7.5, first: 0.1, last: 5.6, front: LANE - 0.42 } as const;
const asker: Worker = { at: [ASK.traveller, GROUND, ASK.z], height: ASK.height };
const SOURCE: Spot = [3.02, GROUND + 1.4, 0.4];
const HANDED: Spot = [2.42, GROUND + 1.98, 0.68];
const READ: Spot = [1.96, GROUND + 1.86, 0.72];
/** Where the tablet is; how upright; and whose it is. */
function answer(phase: number) {
  const given = ease(phase, 0.16, 0.48);
  const taken = ease(phase, 0.6, 0.85);
  const at = taken > 0 ? ([mix(HANDED[0], READ[0], taken), mix(HANDED[1], READ[1], taken), mix(HANDED[2], READ[2], taken)] as const) : lifted(SOURCE, HANDED, given, 0.06);
  return { at, upright: ease(given, 0.05, 0.6), taken, theirs: ease(phase, 0.34, 0.5), mine: ease(phase, 0.02, 0.14) * (1 - ease(phase, 0.56, 0.74)) };
}

// ---- shelves are filled with tablets
const TABLET = 0.25;
const SHELVES = [0.51, -0.23, -0.97] as const;
const ON_SHELF = 0.196;
const SLOTS: readonly Spot[] = Array.from({ length: 9 }, (_, i): Spot => [3.64 + (i % 3) * 0.27, SHELVES[Math.floor(i / 3)] + ON_SHELF, 0.27]);
const FILLED = 3;
const FILE = { spot: 4.76 } as const;

/** From the seal's middle to the feet of the man pushing it. */
export const SEAL_TO_MAN = 1.975;
/** How far to the left of the seal's middle a thing can be and still be hidden by it. */
const HIDDEN = 0.25;

interface Tray {
  readonly wide: number;
  readonly ahead: number;
  readonly up: number;
}
const onStand = (spot: number, { ahead }: Tray): Spot => [spot - ahead, GROUND + STAND_TALL + 0.03, 0.3];
const inHand = (spot: number, { ahead, up }: Tray): Spot => [spot - ahead, GROUND + up, 0.62];
const STAND = 0.47;
const STAND_TALL = boxOf("stand", STAND)[1];
const TRAYS = {
  silver: { wide: 0.68, ahead: 0.4, up: 1.5 },
  bricks: { wide: 0.68, ahead: 0.5, up: 1.46 },
  tablets: { wide: 0.5, ahead: 0.44, up: 1.5 },
} as const satisfies Record<string, Tray>;

/** Everything the scene draws beyond the wall and the man. It comes after the doors have opened. */
interface Things {
  update(view: View, phases: readonly number[], shown: (panel: number, x: number) => boolean, pressed: number): void;
}

export async function makeActs(kit: Kit): Promise<Acts> {
  const group = new THREE.Group();
  const panels = Array.from({ length: 8 }, (_, i) => {
    const panel = new THREE.Group();
    panel.position.x = i * PANEL;
    group.add(panel);
    return panel;
  });
  const prop = await loadProps(kit, 0.4);
  // one object and the water are made at once, so that their shaders are ready before the doors open
  const guffa = prop("quffa", GUFFA.width);
  const water = makeWater(kit, RIVER.to - RIVER.from, RIVER.front - 0.06);
  water.mesh.position.set(0, GROUND, RIVER.front);
  water.mesh.geometry.translate((RIVER.from + RIVER.to) / 2, 0, 0);
  panels[1].add(guffa, water.mesh);
  const paddle = new THREE.Group().add(prop("paddle", PADDLE.width, [0.5, PADDLE.hand]));
  const seal = new THREE.Group();
  const cylinder = prop("handseal", SEAL.width, [0.5, SEAL.hand]);
  seal.add(cylinder);

  // the balance is weighed out here, because his hands have to follow the pans
  let tilt: Sway | null = null;
  let swings: readonly [Sway, Sway] = [STILL, STILL];
  let hooks: readonly [number, number] = [0, 0];
  const hookAt = (side: 0 | 1): Spot => {
    const angle = tilt?.at ?? PANS.most;
    const way = side ? 1 : -1;
    return [PIVOT[0] + way * Math.cos(angle) * ARM, PIVOT[1] + way * Math.sin(angle) * ARM, PIVOT[2]];
  };
  const inPan = (side: 0 | 1, [x, y, z]: Spot): Spot => {
    const [hx, hy, hz] = hookAt(side);
    const { at } = swings[side];
    return [hx + x * Math.cos(at) - y * Math.sin(at), hy + x * Math.sin(at) + y * Math.cos(at), hz + z];
  };

  const silver = carrying({
    worker: workerAt(PANS.spot), count: COINED, high: 0.1, grasp: [0.05, 0.05, 0.02],
    tray: inHand(PANS.spot, TRAYS.silver), stand: onStand(PANS.spot, TRAYS.silver),
    pile: (i) => [i === 2 ? 0.15 : i ? -0.15 : 0, INGOT_TALL * (i === 0 ? 1.55 : 0.55), 0],
    place: (i) => inPan(1, IN_PAN[i]),
  });
  const bricks = carrying({
    worker: workerAt(BUILD.spot), count: BRICKS.length - LAID, high: 0.1, grasp: [0.1, 0.05, 0.05],
    tray: inHand(BUILD.spot, TRAYS.bricks), stand: onStand(BUILD.spot, TRAYS.bricks),
    pile: (i) => [i % 2 ? 0.157 : -0.157, 0.086 + (i < 2 ? 0.172 : 0), 0],
    place: (i) => BRICKS[LAID + i],
  });
  const tablets = carrying({
    worker: workerAt(FILE.spot), count: SLOTS.length - FILLED, high: 0.08, grasp: [0.1, 0.0, 0.05],
    tray: inHand(FILE.spot, TRAYS.tablets), stand: onStand(FILE.spot, TRAYS.tablets),
    pile: (i) => [((i * 7) % 5) * 0.006 - 0.012, 0.028 + (SLOTS.length - FILLED - 1 - i) * 0.053, 0],
    place: (i) => SLOTS[FILLED + i],
  });

  const pose = (near: Reach, far: Reach, more: Partial<Pose> = {}): Pose => ({ near, far, tool: 0, lean: 0.04, look: 0, ...more });
  const list: readonly (Act | null)[] = [
    null,
    {
      spot: RIVER.spot,
      way: -1,
      travel: rowed,
      pose: (phase) => {
        const { near, tool, ahead, pull } = paddling(phase);
        return pose(near, along(near, tool, PADDLE.gap), { tool, lean: 0.24 + ahead * 0.12 - pull * 0.04, look: 0.08, sit: 1 });
      },
    },
    {
      spot: WHEEL.spot,
      way: 1,
      pose: (phase) => {
        const { angle, off } = onRim(phase);
        const [x, y] = WHEELS[0];
        const far = WHEEL.grip + off * 0.14;
        const [f, u, aside] = reachTo(workerAt(WHEEL.spot), [x + Math.cos(angle) * far, y + Math.sin(angle) * far, WHEEL.z + 0.05 + off * 0.16], "near");
        const rest = ease(phase, 0.72, 0.95);
        const [forward, up] = [mix(f, idle[0], rest), mix(u, idle[1], rest)];
        return pose([forward, up, mix(aside ?? 0, idle[2] ?? 0, rest)], hangs, { lean: leanFor(forward, up, TALL), look: lookAt(forward, up, TALL) * (1 - rest * 0.6), grip: 1 - off });
      },
    },
    { spot: PANS.spot, way: 1, pose: silver.pose },
    { spot: BUILD.spot, way: 1, pose: bricks.pose },
    {
      spot: LETTER.spot,
      way: 1,
      pose: (phase) => {
        const { x, y, z, touch } = rolling(phase);
        const me = workerAt(LETTER.spot);
        const [f, u, aside = 0] = reachTo(me, [x, y, z], "near");
        // the other hand steadies the letter by its edge
        const [ff, fu, fa = 0] = reachTo(me, [LETTER.x + LETTER.width * 0.5, LETTER.y - 0.16, LETTER.z + 0.06], "far");
        const near: Reach = [mix(0.44, f, touch), mix(1.72, u, touch), mix(0.1, aside, touch)];
        return pose(near, [mix(hangs[0], ff, touch), mix(hangs[1], fu, touch), mix(hangs[2] ?? 0, fa, touch)], { lean: mix(0.04, leanFor(near[0], near[1], TALL), touch), look: lookAt(near[0], near[1], TALL) + 0.05, grip: 1 });
      },
    },
    {
      spot: ASK.spot,
      way: 1,
      pose: (phase) => {
        const { at: [x, y, z], mine } = answer(Math.min(phase, 0.6));
        const [f, u, aside = 0] = reachTo(workerAt(ASK.spot), [x + ASK.width * 0.42, y - 0.09, z - 0.05], "near");
        const near: Reach = [mix(idle[0], f, mine), mix(idle[1], u, mine), mix(idle[2] ?? 0, aside, mine)];
        return pose(near, hangs, { lean: mix(0.04, leanFor(near[0], near[1], TALL), mine), look: mix(-0.02, lookAt(near[0], near[1], TALL) * 0.7, mine) });
      },
    },
    { spot: FILE.spot, way: 1, pose: tablets.pose },
  ];

  /** Weighs what lies in the pans and lets everything that hangs swing. */
  const weigh = ({ delta, time }: View, phase: number) => {
    const load = [0, 1, 2].reduce((sum, i) => sum + silver.settled(phase, i), 0);
    const goal = leaning(COINED, load, PANS.most);
    // a jump, or a page at rest, shows the balance where it would have settled
    tilt = tilt === null || delta <= 0 ? { at: goal, speed: 0 } : sway(tilt, goal, 22, 2.6, delta);
    const next = [hookAt(0)[0], hookAt(1)[0]] as const;
    const idle = Math.sin(time * 1.1) * 0.0006;
    swings = delta <= 0 ? [STILL, STILL] : [hang(swings[0], next[0] - hooks[0] + idle, 0.8, 1.1, delta), hang(swings[1], next[1] - hooks[1] - idle, 0.8, 1.1, delta)];
    hooks = next;
  };

  const tools = [null, paddle, null, null, null, seal, null, null];
  let things: Things | null = null;
  /** Panels whose things came late, while someone was looking: they step out of the wall. */
  const late = panels.map(() => 1);
  let looking = 0;

  const bring = async () => {
    // nothing here is needed until the doors have swung open
    await kit.opened;
    const [traveller, ...people] = await Promise.all([
      makeFigure(kit, "traveller", ASK.height, 0.7),
      ...Array.from({ length: kit.small ? 2 : 4 }, (_, i) => makeFigure(kit, i % 2 ? "youth" : "mason", SMALL, 0.1)),
    ]);
    const { fill, made } = await furnish(prop, traveller, people, { silver, bricks, tablets, inPan, hookAt, tiltAt: () => tilt?.at ?? PANS.most, swingAt: (side) => swings[side].at });
    for (const picture of [...kit.fresh]) {
      kit.fresh.delete(picture);
      kit.renderer.initTexture(picture);
      await nextFrame();
    }
    let scene: THREE.Object3D = group;
    while (scene.parent) scene = scene.parent;
    const stage = new THREE.Group().add(...made.flat());
    if (scene instanceof THREE.Scene) await linkAll({ renderer: kit.renderer, scene, camera: new THREE.PerspectiveCamera() }, stage);
    made.forEach((list, i) => {
      if (!list.length) return;
      if (Math.abs(looking - i) < 1.3 && i !== 1) late[i] = 0;
      panels[i].add(...list);
    });
    things = fill;
  };
  bring().catch((error: unknown) => console.error("The objects of the first scene did not load", error));

  return {
    list,
    group,
    tools,
    trays: panels.map(() => null),
    update(view, phases, pressed, position, fold) {
      looking = position;
      const shown = (panel: number, x: number): boolean => pressed - panel * PANEL - x > -HIDDEN;
      panels.forEach((panel, i) => {
        const [x, y] = fold.shift(i);
        panel.visible = Math.abs(position - i) < 1.3 || fold.shown(i) > 0.5;
        late[i] = Math.min(1, late[i] + view.delta / 1.4);
        panel.position.set(i * PANEL + x, y, (ramp(late[i], 0, 1) - 1) * 1.7);
      });

      const row = phases[1];
      const { tip, pull, down } = paddling(row);
      // the scene lets him bob on the same slow wave
      const bob = Math.sin(view.time * 1.3) * 0.015;
      const x = RIVER.spot + rowed(row) - GUFFA.back;
      const busy = row > 0 && row < 1 ? 1 : 0;
      water.mesh.visible = shown(1, RIVER.from + 0.6);
      water.update({ time: view.time, drift: -view.time * 0.12, rush: 0, high: RIVER.deep, low: RIVER.deep, gate: -99, from: RIVER.from, to: Math.min(RIVER.to, pressed - PANEL + 0.7), dip: [RIVER.spot + rowed(row) + tip[0], busy * down * (0.35 + pull * 0.65)] });
      guffa.visible = shown(1, RIVER.spot - GUFFA.back);
      guffa.position.set(x, GROUND + RIVER.deep - GUFFA.draught + boxOf("quffa", GUFFA.width)[1] / 2 + bob, GUFFA.z);
      guffa.rotation.set(Math.sin(view.time * 0.9) * 0.012, 0, Math.sin(view.time * 1.3 + 0.9) * 0.012 - busy * pull * 0.045);

      const { x: rolled } = rolling(phases[5]);
      cylinder.rotation.y = (rolled - LETTER.x) / SEAL.radius;
      weigh(view, phases[3]);
      things?.update(view, phases, shown, pressed);
    },
  };
}

interface Shared {
  readonly silver: Carrying;
  readonly bricks: Carrying;
  readonly tablets: Carrying;
  inPan(side: 0 | 1, spot: Spot): Spot;
  hookAt(side: 0 | 1): Spot;
  tiltAt(): number;
  swingAt(side: 0 | 1): number;
}

/** Builds what stands at each panel, a few pieces a frame, so the page never stops for it. */
async function furnish(prop: MakeProp, traveller: Figure, people: readonly Figure[], { silver, bricks, tablets, inPan, hookAt, tiltAt, swingAt }: Shared): Promise<{ readonly made: readonly THREE.Object3D[][]; readonly fill: Things }> {
  const made: THREE.Object3D[][] = Array.from({ length: 8 }, () => []);
  const put = <T extends THREE.Object3D>(panel: number, thing: T, [x, y, z]: Spot = [0, 0, 0]): T => {
    thing.position.set(x, y, z);
    made[panel].push(thing);
    return thing;
  };
  const move = (thing: THREE.Object3D, [x, y, z]: Spot) => thing.position.set(x, y, z);
  /** A trestle and the tray that waits on it. */
  const serve = (panel: number, spot: number, tray: Tray) => ({
    stand: put(panel, prop("stand", STAND, [0.5, 1]), [spot - tray.ahead, GROUND, 0.3]),
    tray: put(panel, prop("tray", tray.wide, [0.5, 1 - TRAY.floor])),
    at: spot - tray.ahead,
  });

  const kerbs = Array.from({ length: KERBS }, (_, i) => put(1, prop("kerb", KERB), [RIVER.from + KERB * (i + 0.5), GROUND + 0.062, RIVER.front + 0.06]));
  const piers = [RIVER.from - 0.06, RIVER.to + 0.06].map((x) => put(1, prop("pier", 0.26, [0.5, 1]), [x, GROUND, RIVER.front - 0.1]));
  const landings = ([[RIVER.from - 0.18, 1], [RIVER.to + 0.18, -1]] as const).map(([x, way]) => {
    const steps = put(1, prop("steps", BANK.wide), [x - (way * BANK.wide) / 2, GROUND + BANK.high / 2, LANE - 0.06]);
    steps.scale.x = way;
    return steps;
  });
  await nextFrame();

  const wheels = WHEELS.map(([x, y]) => put(2, prop("wheel", WHEEL.width), [x, y, WHEEL.z]));
  const speeds = WHEELS.map(() => 0);
  const spins = WHEELS.map(() => 0);
  await nextFrame();

  const beam = put(3, prop("beam", 2.45), PIVOT);
  const pans = ([0, 1] as const).map((side) => put(3, prop("pan", PANS.width, [0.5, PAN.ring]), hookAt(side)));
  const weight = put(3, prop("duck", DUCK, [0.5, 1]));
  const ingots = IN_PAN.map(() => put(3, prop("ingot", INGOT)));
  const coins = serve(3, PANS.spot, TRAYS.silver);
  await nextFrame();

  const wall = BRICKS.map((spot) => put(4, prop("brick", BRICK), spot));
  const hod = serve(4, BUILD.spot, TRAYS.bricks);
  const stairs = FLIGHT.from.map((x, i) => put(4, prop("steps", FLIGHT.wide), [x + FLIGHT.wide / 2, (TERRACE[i] + TERRACE[i + 1]) / 2, 0.27]));
  const loads = people.map(() => put(4, prop("brick", 0.1)));
  people.forEach((person) => put(4, person.group));
  await nextFrame();

  const blank = put(5, prop("blank", LETTER.width), [LETTER.x, LETTER.y, LETTER.z]);
  const imprint = put(5, prop("imprint", LETTER.width), [LETTER.x, LETTER.y, LETTER.z]);
  const shelf = put(5, prop("shelf", 1.1, [0.5, 0]), [LETTER.x, LETTER.y - LETTER_TALL * 0.485, LETTER.z - 0.06]);
  const figures = imprint.getObjectByProperty("type", "Mesh");
  await nextFrame();

  put(6, traveller.group, [ASK.traveller, GROUND, ASK.z]);
  traveller.face(-1);
  traveller.wall(WALL);
  const source = put(6, prop("tablet", ASK.width));
  const rest = put(6, prop("stand", STAND * 0.86, [0.5, 1]), [SOURCE[0], GROUND, 0.36]);

  const books = SLOTS.map((spot) => put(7, prop("tablet", TABLET), spot));
  const kept = SLOTS.map(([x, y, z]) => put(7, prop("tablet", TABLET), [x - 2.87, y, z]));
  const file = serve(7, FILE.spot, TRAYS.tablets);
  await nextFrame();

  return {
    made,
    fill: {
      update({ time, delta }, phases, shown, pressed) {
        kerbs.forEach((kerb) => { kerb.visible = shown(1, kerb.position.x - 0.1); });
        piers.forEach((pier) => { pier.visible = shown(1, pier.position.x - 0.1); });

        landings.forEach((steps) => { steps.visible = shown(1, steps.position.x); });

        wheels.forEach((wheel, i) => {
          const [x] = WHEELS[i];
          // each one rolls out from behind the seal and stops at its place
          const seen = shown(2, x);
          const out = seen ? 1 - (rollOut.get(wheel) ?? 0) : 1;
          rollOut.set(wheel, seen ? Math.min(1, (rollOut.get(wheel) ?? 0) + delta / 1.1) : 0);
          const still = delta <= 0 ? 0 : out * out * 0.42;
          const drive = ease(phases[2], 0.4 + i * 0.05, 0.56 + i * 0.05);
          speeds[i] = coast(speeds[i], drive * 1.7, delta);
          spins[i] += speeds[i] * delta;
          wheel.visible = seen;
          wheel.position.x = x + still;
          wheel.rotation.z = spins[i] + (i ? 0 : pushed(phases[2])) - still / (WHEEL.width / 2);
        });

        const weighing = phases[3];
        beam.rotation.z = tiltAt();
        // it is uncovered from the left; the part still to come stays behind the seal
        beam.visible = shown(3, PIVOT[0] - 0.4);
        pans.forEach((pan, side) => {
          const which = side ? 1 : 0;
          move(pan, hookAt(which));
          pan.rotation.z = swingAt(which);
          pan.visible = shown(3, pan.position.x);
        });
        move(weight, inPan(0, [0, -(PAN.floor - PAN.ring) * PAN_TALL + 0.02, 0.1]));
        weight.rotation.z = swingAt(0);
        weight.visible = pans[0].visible;
        ingots.forEach((ingot, i) => {
          const { at, turned } = silver.thing(weighing, i);
          move(ingot, at);
          ingot.rotation.set(0, (i === 2 ? 1.35 : 0) * turned, swingAt(1) * turned);
        });
        for (const [{ stand, tray, at }, panel, carried] of [[coins, 3, silver], [hod, 4, bricks], [file, 7, tablets]] as const) {
          stand.visible = tray.visible = shown(panel, at);
          move(tray, carried.tray(phases[panel]));
        }
        ingots.forEach((ingot) => { ingot.visible = coins.tray.visible; });

        wall.forEach((brick, i) => {
          if (i >= LAID) move(brick, bricks.thing(phases[4], i - LAID).at);
          brick.visible = i < LAID ? shown(4, BRICKS[i][0]) : hod.tray.visible;
        });
        stairs.forEach((stair) => { stair.visible = shown(4, stair.position.x); });
        if (made[4][0].parent?.visible) people.forEach((person, i) => {
          // up with a brick on the shoulder, down with empty hands
          const t = (time * 0.028 + i / people.length) % 1;
          const up = t < 0.5;
          const x = mix(WAY.from, WAY.to, up ? t * 2 : 2 - t * 2);
          const turn = ramp(Math.min(t % 0.5, 0.5 - (t % 0.5)), 0, 0.02);
          const walked = up ? x - WAY.from : 2 * (WAY.to - WAY.from) - (x - WAY.from);
          move(person.group, [x, climb(x), up ? 0.36 : 0.24]);
          person.face(up ? -turn : turn);
          const walk = strolling(person, walked, 1);
          person.act(up ? { ...walk, near: [0.1 * SMALL, 0.93 * SMALL, 0.02], grip: 1, lean: 0.12 } : walk, { distance: walked, amount: turn, time: time + i });
          person.group.visible = shown(4, x);
          move(loads[i], [x + 0.02, climb(x) + 0.96 * SMALL, 0.41]);
          loads[i].visible = up && person.group.visible;
        });

        blank.visible = imprint.visible = shelf.visible = shown(5, LETTER.x);
        const { rolled } = rolling(phases[5]);
        if (figures instanceof THREE.Mesh) {
          const whole = figures.geometry.index?.count ?? 0;
          figures.geometry.setDrawRange(0, (whole / 9) * Math.floor(clamp01((rolled * 0.8 - 0.4 + 0.36) / 0.09 / 8 + 0.08) * 9));
        }

        const asks = phases[6];
        const { at, upright, taken, theirs } = answer(asks);
        move(source, at);
        source.rotation.set(-PRESS * (1 - upright) - taken * 0.25, 0, 0);
        source.visible = rest.visible = shown(6, SOURCE[0]);
        const lead = pressed - 6 * PANEL - SEAL_TO_MAN;
        const came = ramp(lead, CAME.first, CAME.last);
        const walked = mix(CAME.from, ASK.traveller, came);
        const walks = ramp(came, 0, 0.03) * (1 - ramp(came, 0.94, 1));
        traveller.group.visible = came > 0;
        // in front of what stands at the wall, then back to it
        traveller.group.position.set(walked, GROUND, ASK.z + CAME.front * (1 - ramp(came, 0.6, 0.95)));
        traveller.open("near", theirs < 0.3);
        const talk = Math.sin(time * 2.2) * 0.05;
        const [f, u, aside = 0] = reachTo(asker, [at[0] - ASK.width * 0.42, at[1] - 0.1, at[2] - 0.03], "near", -1);
        const near: Reach = [mix(0.58, f, theirs), mix(1.75 + talk, u, theirs), aside * theirs];
        const asking: Pose = { near, far: mixReach(hanging(traveller, "far"), [0.42, 1.62, -0.05], taken), tool: 0, lean: mix(0.05, leanFor(near[0], near[1], ASK.height), theirs), look: mix(-0.04, 0.14, theirs), grip: theirs };
        traveller.act(mixPose(asking, strolling(traveller, walked, walks), walks), { distance: walked, amount: walks, time });

        books.forEach((book, i) => {
          if (i < FILLED) {
            book.visible = shown(7, SLOTS[i][0]);
            return;
          }
          const { at: spot, turned } = tablets.thing(phases[7], i - FILLED);
          move(book, spot);
          book.rotation.x = -PRESS * (1 - turned);
          book.visible = file.tray.visible;
        });
        kept.forEach((book) => { book.visible = shown(7, book.position.x); });
      },
    },
  };
}
/** How far each wheel has rolled out from behind the seal. */
const rollOut = new WeakMap<THREE.Object3D, number>();
