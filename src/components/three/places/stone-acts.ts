import * as THREE from "three";
import { ramp } from "@/lib/frame";
import { phase, presence } from "@/lib/gait";
import { loadProps } from "../cutout";
import { hanging, makeFigure, mixPose, mixReach, strolling, type Pose, type Reach } from "../figure";
import { mix, nextFrame, type Kit, type View } from "../kit";
import type { Action } from "../perform";
import { posture, reachTo, relay, type Spot, type Worker } from "../props/carry";
import { boxOf } from "../props/index";
import { FLOOR } from "../room";

/** Hammurabi's Babylon: a house begun, a harvest sealed, a craft handed on. */
export interface StoneActs {
  readonly group: THREE.Group;
  readonly poses: readonly Action[];
  update(view: View, position: number): void;
}

const carver: Worker = { at: [2.1, FLOOR, 0.35], height: 3.3 };
/** Everything he works on stands between the stone and himself, so no line of the stone is covered. */
const LEFT_CLEAR = 0.9;

// ---- the corner of a house: two bricks to a course, each course laid across the one below
const SLAB = 0.44;
const COURSE = boxOf("slab", SLAB)[1];
const CORNER = { x: LEFT_CLEAR + SLAB / 2 + 0.02, z: 0.6 } as const;
const COURSES = 6;
const TO_LAY = 3;
interface Slab {
  readonly at: Spot;
  /** Turned to lie away from the viewer. */
  readonly across: boolean;
}
const SLABS: readonly Slab[] = Array.from({ length: COURSES * 2 + 1 }, (_, i) => {
  const row = Math.floor(i / 2);
  const across = row % 2 === 1;
  const off = ((i % 2) - 0.5) * SLAB * 0.46;
  return { at: [CORNER.x + (across ? off : 0), FLOOR + (row + 0.5) * COURSE, CORNER.z - (across ? 0 : off)], across };
});
const LAID = SLABS.length - TO_LAY;
/** Bricks and lids wait on a low bench: his hands do not come down to the ground. */
const BENCH = { x: 1.68, z: 0.79, wide: 0.56 } as const;
const BENCH_TOP = FLOOR + boxOf("bench", BENCH.wide)[1];
/** The bricks still to be laid. */
const HEAP = (i: number): Spot => [BENCH.x - 0.02 + (i % 2) * 0.02, BENCH_TOP + (TO_LAY - 1 - i + 0.5) * COURSE, 0.79];

// ---- jars, sealed one after another
const JAR = 0.42;
const JAR_TALL = boxOf("jar", JAR)[1];
/** The last was sealed before he came. */
const JARS: readonly Spot[] = [[1.14, FLOOR, 0.44], [1.36, FLOOR, 0.8], [2.72, FLOOR, 0.72]];
const TO_SEAL = 2;
const LID = 0.25;
const MOUTH = JAR_TALL * 0.97 - 0.03;
const seatOf = (i: number): Spot => [JARS[i][0], FLOOR + MOUTH, JARS[i][2]];
const LIDS = (i: number): Spot => [BENCH.x + 0.04, BENCH_TOP + 0.012 + (TO_SEAL - 1 - i) * boxOf("lid", LID)[1] * 0.62, 0.8];
/** From the rim of a lid to the knob he holds it by. */
const KNOB = boxOf("lid", LID)[1] * 0.74;

// ---- the apprentice
const YOUTH = 2.55;
const PLACE = { x: 1.34, z: 0.3 } as const;
/** Where the edge of the chisel meets the face of the stone. */
const CUT: Spot = [0.7, -0.02, 0.09];
/** Turns of the chisel in his fist: leaning back toward him, and its edge into the stone. */
const SLOPE = 0.86;
const INTO = 0.62;
const CHISEL = 0.085;
const CHISEL_LONG = boxOf("chisel", CHISEL)[1];
const MALLET = 0.26;

export async function makeStoneActs(kit: Kit): Promise<StoneActs> {
  const [prop, apprentice] = await Promise.all([loadProps(kit, 0.5), makeFigure(kit, "youth", YOUTH, 0.7)]);
  const group = new THREE.Group();
  const add = <T extends THREE.Object3D>(thing: T): T => { group.add(thing); return thing; };
  await nextFrame();
  const slabs = SLABS.map(() => add(prop("slab", SLAB)));
  await nextFrame();
  const jars = JARS.map(() => add(prop("jar", JAR, [0.5, 1])));
  await nextFrame();
  const lids = JARS.map(() => add(prop("lid", LID, [0.5, 0.86])));
  add(apprentice.group);
  await nextFrame();
  const bench = add(prop("bench", BENCH.wide, [0.5, 1]));

  // the chisel leans in his far fist; its lower end points along `edge`
  const chisel = new THREE.Group();
  const shaft = prop("chisel", CHISEL, [0.5, 0.32]);
  shaft.rotation.set(INTO, 0, SLOPE, "ZXY");
  chisel.add(shaft);
  const edge = new THREE.Vector3(0, -CHISEL_LONG * 0.68, 0).applyEuler(shaft.rotation);
  const head = new THREE.Vector3(0, CHISEL_LONG * 0.32, 0).applyEuler(shaft.rotation);
  apprentice.give("far", chisel);
  apprentice.give("near", prop("mallet", MALLET, [0.5, 0.78]));
  const MALLET_HEAD = boxOf("mallet", MALLET)[1] * (0.78 - 0.2);

  const laying = relay(TO_LAY, HEAP, (i) => SLABS[LAID + i].at, 0.16);
  const sealing = relay(TO_SEAL, LIDS, seatOf, 0.16);
  const youth: Worker = { at: [PLACE.x, FLOOR, PLACE.z], height: YOUTH };
  // the edge touches the stone, so the fist is where the chisel says
  const fist: Spot = [CUT[0] - edge.x, CUT[1] - edge.y, CUT[2] - edge.z];
  const struck: Spot = [fist[0] + head.x, fist[1] + head.y, fist[2] + head.z];

  const poses: readonly Action[] = [
    (p) => {
      // a hand on each long side of the brick, down on his knees to set it
      const [x, y, z] = laying.hand(p);
      const near = reachTo(carver, [x + 0.12, y + 0.02, z + SLAB * 0.2], "near");
      const far = reachTo(carver, [x + 0.02, y + 0.03, z - SLAB * 0.2], "far");
      return { near, far, tool: 0, grip: laying.now(p).grip * 0.7, ...posture(near[0], near[1], carver.height) };
    },
    (p) => {
      const [x, y, z] = sealing.hand(p);
      const { settled, grip } = sealing.now(p);
      const near = reachTo(carver, [x + 0.02, y + KNOB - Math.sin(settled * Math.PI) * 0.012, z + 0.02], "near");
      return { near, far: [0.36, near[1] + 0.12, 0.1], tool: 0, grip, ...posture(near[0], near[1], carver.height) };
    },
    // a hand on the boy's shoulder, the other showing him the line
    (p, time) => {
      // his arm stays down until the boy has come past him, then goes over the shoulder from above
      const laid = ramp(p, 0.4, 0.85);
      const shoulder = reachTo(carver, [PLACE.x + 0.1, FLOOR + YOUTH * 0.845 + Math.sin(time * 1.1) * 0.004, PLACE.z + 0.2], "near");
      const [f, u, aside] = mixReach(hanging(carver, "near"), shoulder, laid);
      return { near: [f, u + Math.sin(laid * Math.PI) * 0.3, aside], far: hanging(carver, "far"), tool: 0, grip: laid, lean: 0.2 * laid, look: 0.2 };
    },
  ];

  return {
    group,
    poses,
    update(view, position) {
      const house = presence(position, 0);
      const built = phase(position, 0);
      slabs.forEach((slab, i) => {
        const { at, across } = SLABS[i];
        const mine = i - LAID;
        const [x, y, z] = mine < 0 ? at : laying.at(built, mine);
        const turned = mine < 0 || laying.stage(built, mine) === "placed" ? 1 : laying.stage(built, mine) === "held" ? ramp(laying.now(built).out, 0.2, 0.8) : 0;
        slab.visible = house > 0.01;
        slab.position.set(x, y - (1 - house) * 1.8, z);
        slab.rotation.y = across ? (turned * Math.PI) / 2 : 0;
      });

      const store = presence(position, 1);
      const sealed = phase(position, 1);
      const sunk = (1 - store) * 1.8;
      const used = Math.max(house, store);
      bench.visible = used > 0.01;
      bench.position.set(BENCH.x, FLOOR - (1 - used) * 1.8, BENCH.z);
      jars.forEach((jar, i) => {
        jar.visible = lids[i].visible = store > 0.01;
        jar.position.set(JARS[i][0], FLOOR - sunk, JARS[i][2]);
        const [x, y, z] = i < TO_SEAL ? sealing.at(sealed, i) : seatOf(i);
        // it goes home with a last push
        const press = i < TO_SEAL && sealing.stage(sealed, i) === "held" ? (1 - sealing.now(sealed).settled) * 0.012 * ramp(sealing.now(sealed).out, 0.9, 1) : 0;
        lids[i].position.set(x, y + press - sunk, z);
        lids[i].rotation.y = i * 1.3;
      });

      // he comes from behind his master and stops at the edge of the stone
      const coming = ramp(position, 1.4, 1.8);
      apprentice.group.visible = coming > 0 && position > 1.4;
      if (!apprentice.group.visible) return;
      const x = mix(4.4, PLACE.x, coming);
      apprentice.group.position.set(x, FLOOR, mix(1.1, PLACE.z, ramp(x, 1.75, PLACE.x)));
      const walk = ramp(coming, 0, 0.03) * (1 - ramp(coming, 0.9, 1));
      // small steady taps: the mallet swings back slowly and comes down fast
      const beat = (view.time * 0.8) % 1;
      const away = beat < 0.62 ? ramp(beat, 0.12, 0.62) : 1 - ((beat - 0.62) / 0.2) ** 2;
      const swing = Math.max(0, beat > 0.82 ? 0 : away);
      const tool = 0.5 - swing * 0.75;
      // the face of the mallet meets the end of the handle
      const hand: Spot = [struck[0] + Math.sin(tool) * MALLET_HEAD + 0.1 + swing * 0.1, struck[1] - Math.cos(tool) * MALLET_HEAD + 0.03, struck[2]];
      const near = reachTo(youth, hand, "near");
      const far = reachTo(youth, fist, "far");
      const work: Pose = { near, far, tool, lean: 0.12, look: 0.1 };
      const carry: Reach = [0.34, 1.24];
      apprentice.act(mixPose({ ...strolling(apprentice, 4.4 - x, walk), near: carry, tool: 0.1 }, work, ramp(coming, 0.85, 1)), { distance: 4.4 - x, amount: walk, time: view.time });
      apprentice.face(1);
    },
  };
}
