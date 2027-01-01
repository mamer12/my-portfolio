import * as THREE from "three";
import { ramp } from "@/lib/frame";
import { COUNT, type Fold } from "@/lib/fold";
import { loadProps, type MakeProp } from "../cutout";
import { along, hanging, makeFigure, mixPose, mixReach, strolling, type Figure, type Pose, type Reach } from "../figure";
import { mix, nextFrame, type Kit, type View } from "../kit";
import { linkAll } from "../link";
import { carrying, reachTo, type Carrying, type Spot, type Worker } from "../props/carry";
import { TRAY } from "../props/works";
import { boxOf } from "../props/index";
import { leanFor, lifted, lookAt, stroke, surge } from "../props/motion";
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
  bricks: { wide: 0.68, ahead: 0.5, up: 1.46 },
} as const satisfies Record<string, Tray>;

/** Everything the scene draws beyond the wall and the man. It comes after the doors have opened. */
interface Things {
  update(view: View, phases: readonly number[], shown: (panel: number, x: number) => boolean, pressed: number): void;
}

export async function makeActs(kit: Kit): Promise<Acts> {
  const group = new THREE.Group();
  const panels = Array.from({ length: COUNT }, (_, i) => {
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

  const bricks = carrying({
    worker: workerAt(BUILD.spot), count: BRICKS.length - LAID, high: 0.1, grasp: [0.1, 0.05, 0.05],
    tray: inHand(BUILD.spot, TRAYS.bricks), stand: onStand(BUILD.spot, TRAYS.bricks),
    pile: (i) => [i % 2 ? 0.157 : -0.157, 0.086 + (i < 2 ? 0.172 : 0), 0],
    place: (i) => BRICKS[LAID + i],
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
    { spot: BUILD.spot, way: 1, pose: bricks.pose },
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
  ];

  const tools = [null, paddle, null, null];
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
    const { fill, made } = await furnish(prop, traveller, people, bricks);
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

      things?.update(view, phases, shown, pressed);
    },
  };
}

/** Builds what stands at each panel, a few pieces a frame, so the page never stops for it. */
async function furnish(prop: MakeProp, traveller: Figure, people: readonly Figure[], bricks: Carrying): Promise<{ readonly made: readonly THREE.Object3D[][]; readonly fill: Things }> {
  const made: THREE.Object3D[][] = Array.from({ length: COUNT }, () => []);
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

  const wall = BRICKS.map((spot) => put(2, prop("brick", BRICK), spot));
  const hod = serve(2, BUILD.spot, TRAYS.bricks);
  const stairs = FLIGHT.from.map((x, i) => put(2, prop("steps", FLIGHT.wide), [x + FLIGHT.wide / 2, (TERRACE[i] + TERRACE[i + 1]) / 2, 0.27]));
  const loads = people.map(() => put(2, prop("brick", 0.1)));
  people.forEach((person) => put(2, person.group));
  await nextFrame();

  put(3, traveller.group, [ASK.traveller, GROUND, ASK.z]);
  traveller.face(-1);
  traveller.wall(WALL);
  const source = put(3, prop("tablet", ASK.width));
  const rest = put(3, prop("stand", STAND * 0.86, [0.5, 1]), [SOURCE[0], GROUND, 0.36]);

  await nextFrame();

  return {
    made,
    fill: {
      update({ time }, phases, shown, pressed) {
        kerbs.forEach((kerb) => { kerb.visible = shown(1, kerb.position.x - 0.1); });
        piers.forEach((pier) => { pier.visible = shown(1, pier.position.x - 0.1); });

        landings.forEach((steps) => { steps.visible = shown(1, steps.position.x); });

        hod.stand.visible = hod.tray.visible = shown(2, hod.at);
        move(hod.tray, bricks.tray(phases[2]));

        wall.forEach((brick, i) => {
          if (i >= LAID) move(brick, bricks.thing(phases[2], i - LAID).at);
          brick.visible = i < LAID ? shown(2, BRICKS[i][0]) : hod.tray.visible;
        });
        stairs.forEach((stair) => { stair.visible = shown(2, stair.position.x); });
        if (made[2][0].parent?.visible) people.forEach((person, i) => {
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
          person.group.visible = shown(2, x);
          move(loads[i], [x + 0.02, climb(x) + 0.96 * SMALL, 0.41]);
          loads[i].visible = up && person.group.visible;
        });

        const asks = phases[3];
        const { at, upright, taken, theirs } = answer(asks);
        move(source, at);
        source.rotation.set(-PRESS * (1 - upright) - taken * 0.25, 0, 0);
        source.visible = rest.visible = shown(3, SOURCE[0]);
        const lead = pressed - 3 * PANEL - SEAL_TO_MAN;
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

      },
    },
  };
}
