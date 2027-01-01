import * as THREE from "three";
import type { Hold } from "./figure";
import { GATHERED, TAKEN_UP, makeGroundShade, makeHorse } from "./horse";
import { makeHuman } from "./human";
import { mix, type Kit } from "./kit";
import { halfOpen, makeLetter, LETTER_SIZE, LINE } from "./letter";
import { makeReins } from "./reins";
import { NIB, SPEAR as CANE, makeGear } from "./rider-gear";
import { LETTER, PEN, REAR, SPEAR, SWORD, WORDS, glint, horseAct, opened, pathAt, smooth, strokeAt, swell, type Key } from "./verse-time";

/** Al-Mutanabbi on his black horse, facing left. */
export interface Rider {
  /** Stands on y = 0. */
  readonly group: THREE.Group;
  /**
   * `distance` is the ground still to cover, so hooves stay where they are set down; at 0 he stands. `effort` 0 stands, 1 walks.
   * `p` is the progress of the poem: everything he does follows from it. `low` 1 keeps the spear down, where there is little room above him.
   */
  ride(distance: number, effort: number, time: number, p: number, low: number): void;
  /** Where the light on the sword is, in the units of the group, and how bright. */
  readonly spark: { readonly at: THREE.Vector3; bright: number };
}

/** The two were measured together: scripts/blender/riding.py. All in metres, from the ground under the middle of the horse. */
const MAN = 1.716;
/** His hips over the mark on the saddle, and his ankle from the middle of the tread: forward, up, out. */
const HIPS_OVER = 0.096;
const ANKLE = [-0.127, 0.06, -0.018] as const;
/** From the crown of the turban to the ground. */
const BOTH = 2.49;

type Triple = readonly [number, number, number];
type Way = readonly [tool: number, swing: number];
/** Places are forward, up and toward the viewer, in metres from the middle of his hips. */
const add = (a: Triple, b: Triple, by = 1): Triple => [a[0] + b[0] * by, a[1] + b[1] * by, a[2] + b[2] * by];
/** Which way a pole points: turned forward from upright, and leaned toward the viewer. */
const pointing = ([tool, swing]: Way): Triple => [Math.sin(tool) * Math.cos(swing), Math.cos(tool) * Math.cos(swing), Math.sin(swing)];

const THIGH: Triple = [0.36, 0.135, 0.17];
const REINS = { near: [0.36, 0.2, 0.05], far: [0.37, 0.17, -0.045] } as const;
/** Up and forward, when the neck comes up toward him; and the hands apart, one on either side of it. */
const TIGHT = { near: [0.03, 0.12, 0.1], far: [0.03, 0.12, -0.06] } as const;
const HEART: Triple = [0.15, 0.37, 0.0];
/** The reins lie here, over the front of the saddle, while he needs both hands. */
const LAID: Triple = [0.31, 0.075, -0.05];

/** In the sheath the sword points down and back, away from the viewer. Held up, it leans a little forward. */
const SHEATHED: Way = [3.6, -0.45];
const HELD: Way = [0.34, 0.12];
const HILT: Triple = [0.21, 0.15, -0.1];
const PULL = 0.67;
const HIGH: Triple = [0.5, 0.63, 0.32];

/** The spear in its bucket: where its foot is, and how it leans. */
const CUP: Triple = [0.03, -1.0 + TAKEN_UP, 0.44];
const LEANS: Way = [-0.2, 0];
const RAISED = { wide: [0.42, 0.55, 0.38], low: [0.4, 0.42, 0.4] } as const;
const AIMED = { wide: 0.3, low: 1.02 } as const;

/** The letter, rolled up in his sash; and open in front of him, its top away from him. */
const SASH: Triple = [0.2, 0.17, -0.02];
const TUCKED: Way = [0.3, -0.35];
const PAGE: Triple = [0.36, 0.25, 0.0];
const PAGE_WAY: Way = [1.12, 0];
/** Off the page, toward his face. */
const FACE: Triple = [-Math.cos(PAGE_WAY[0]), Math.sin(PAGE_WAY[0]), 0];
/** Fists on the rolled letter, one above the other. */
const STACK = 0.052;
const QUARTER = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);

/** The pen, pushed into the turban over his ear, and in his hand. */
const TURBAN: Triple = [-0.005, 0.72, 0.125];
const STUCK: Way = [-1.25, 0.05];
const WRITES: Way = [-0.35, 0.42];

export async function makeRider(kit: Kit, height: number, ground: number): Promise<Rider> {
  const unit = height / BOTH;
  const shade = makeGroundShade(ground);
  const [horse, man, gear] = await Promise.all([makeHorse(kit, unit, shade), makeHuman(kit, "poet", MAN * unit, 1, false, { shade }), makeGear(kit, unit)]);
  // his knees lift the robe: what is under it would show through
  man.group.traverse((thing) => { if (thing instanceof THREE.Mesh && (thing.material as THREE.Material).name === "trousers") thing.visible = false; });
  const group = new THREE.Group();
  const reins = makeReins(kit, unit);
  const letter = makeLetter(kit, unit);
  const { sword, spear, pen, scabbard, cup } = gear;
  group.add(horse.group, man.group, reins.mesh);
  man.group.add(sword, spear, pen, letter.mesh, scabbard);
  group.add(cup);
  const bones = new Map<string, THREE.Object3D>();
  group.traverse((thing) => { if (thing.name === "pelvis" || thing.name === "head" || thing.name === "stirrup_l") bones.set(thing.name, thing); });
  const bone = (name: string): THREE.Object3D => {
    const found = bones.get(name);
    if (!found) throw new Error(`The rider has no ${name}`);
    return found;
  };

  /** Height of his hips above the ground, in metres. */
  let hips = 0;
  /** From forward, up, aside to the space of his group. */
  const spot = ([forward, up, aside]: Triple, into = new THREE.Vector3()) => into.set(-forward, hips + up, aside).multiplyScalar(unit);
  const turnOf = ([tool, swing]: Way) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), tool).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), swing));
  const wayOf = (turn: THREE.Quaternion): Way => {
    const { x, y, z } = new THREE.Vector3(0, 1, 0).applyQuaternion(turn);
    return [Math.atan2(-x, y), Math.asin(Math.min(Math.max(z, -1), 1))];
  };
  const back = ({ x, y, z }: THREE.Vector3): Triple => [-x / unit, y / unit - hips, z / unit];

  /** Things that hang on a bone while no hand has them. */
  const rests = {
    sword: new THREE.Object3D(),
    spear: new THREE.Object3D(),
    letter: new THREE.Object3D(),
    pen: new THREE.Object3D(),
  };
  const [inverse, matrix, size] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Vector3()];
  /** Where each of them is now, in the space of his group. */
  const now = {
    sword: { at: new THREE.Vector3(), turn: new THREE.Quaternion() },
    spear: { at: new THREE.Vector3(), turn: new THREE.Quaternion() },
    letter: { at: new THREE.Vector3(), turn: new THREE.Quaternion() },
    pen: { at: new THREE.Vector3(), turn: new THREE.Quaternion() },
  };
  type Name = keyof typeof now;
  const names = Object.keys(now) as Name[];
  const readRests = () => {
    group.updateWorldMatrix(true, true);
    inverse.copy(man.group.matrixWorld).invert();
    names.forEach((name) => matrix.multiplyMatrices(inverse, rests[name].matrixWorld).decompose(now[name].at, now[name].turn, size));
  };

  const spark = { at: new THREE.Vector3(), bright: 0 };
  const [hand, nearEnd, held] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4()];

  /** What the body does, with the horse under it. */
  const sit = (distance: number, effort: number, time: number, p: number, hands: { readonly near: Hold; readonly far: Hold }) => {
    const act = horseAct(p);
    const { sway, stirrups, bits, pitch, body } = horse.ride(distance / unit + GATHERED, effort, time, act);
    const middle = body(new THREE.Vector3(0, HIPS_OVER, 0));
    man.group.position.x = middle.x * unit;
    hips = middle.y;
    const foot = (side: "l" | "r") => {
      const tread = stirrups[side];
      return [(middle.x - tread.x + ANKLE[0]) * unit, (tread.y + ANKLE[1]) * unit, (tread.z + (side === "l" ? 1 : -1) * ANKLE[2]) * unit] as const;
    };
    // his back gives where the horse pushes, so the head stays quiet
    const give = sway.pitch * 0.03 * effort;
    const know = swell(p, WORDS[3], WORDS[3] + 0.028, WORDS[4] - 0.022, WORDS[4] + 0.004);
    const reads = smooth(p, LETTER.find - 0.004, LETTER.open);
    const up = swell(p, WORDS[1] + 0.012, WORDS[1] + 0.04, WORDS[2] - 0.02, WORDS[2] + 0.02);
    const watch = swell(p, SPEAR.clear, SPEAR.high, SPEAR.back, SPEAR.over);
    const end = smooth(p, 0.978, 0.996);
    const lean = 0.02 - give + act.rear * 0.4 + act.crouch * 0.08 + act.land * 0.14 + reads * 0.07 - watch * 0.03;
    man.act({
      near: [0, 0], far: [0, 0], tool: 0,
      hands,
      // he goes with the horse: forward as it rises, and a nod when it lands
      lean,
      look: 0.03 + give * 0.5 - act.rear * 0.12 - up * 0.2 + reads * 0.3 * (1 - end * 0.75) - know * 0.02,
      saddle: {
        up: hips * unit, tilt: give + pitch * 0.42,
        feet: { l: foot("l"), r: foot("r") },
        gaze: mix(mix(0.42, 1.08, know), mix(0.36, 0.95, end), reads) - up * 0.12,
        // it hangs behind him however he leans, and lifts as he comes down
        cloak: Math.max(lean, 0) * 0.8 - pitch * 0.2 + act.land * 0.12 - Math.min(act.surge, 0) * 0.12 + sway.nod * 0.02 * effort + Math.sin(time * 0.9) * 0.006,
        // from the first thing his arm has to do until the end
        open: 0.72 * smooth(p, WORDS[3] - 0.005, WORDS[3] + 0.03),
      },
    }, { distance: 0, amount: 0, time });
    return bits;
  };
  const easy = (at: Triple): Hold => ({ at, tool: 0, swing: 0, shut: 0 });

  // sit him down once, to fasten his things where they belong
  hips = horse.ride(GATHERED, 0, 0, horseAct(0)).seat.y + HIPS_OVER;
  const scene = (at: Triple): Hold["at"] => [at[0] * unit, (hips + at[1]) * unit, at[2] * unit];
  sit(0, 0, 0, 0, { near: easy(scene(THIGH)), far: easy(scene(REINS.far)) });
  const fasten = (thing: THREE.Object3D, to: string, at: Triple, way: Way) => {
    man.group.add(thing);
    spot(at, thing.position);
    thing.quaternion.copy(turnOf(way));
    group.updateWorldMatrix(true, true);
    bone(to).attach(thing);
  };
  fasten(scabbard, "pelvis", HILT, SHEATHED);
  fasten(rests.sword, "pelvis", HILT, SHEATHED);
  fasten(rests.letter, "pelvis", SASH, TUCKED);
  fasten(rests.pen, "head", TURBAN, STUCK);
  fasten(cup, "stirrup_l", CUP, LEANS);
  fasten(rests.spear, "stirrup_l", add(CUP, pointing(LEANS), CANE.held), LEANS);

  /** The near hand through the whole poem. */
  const nearHand = (p: number, low: number): Hold => {
    const holding = add(REINS.near, TIGHT.near, horseAct(p).rear);
    const [hilt, shaft, roll, quill] = [back(now.sword.at), back(now.spear.at), back(now.letter.at), back(now.pen.at)];
    const out = add(hilt, pointing(SHEATHED), -PULL);
    const clear = add(shaft, pointing(LEANS), 0.2);
    const high = add(RAISED.wide, add(RAISED.low, RAISED.wide, -1), low);
    const up: Way = [mix(HELD[0], 0.85, low), HELD[1]];
    const grips = add(PAGE, pointing(PAGE_WAY), STACK);
    const { across, down, lift } = strokeAt(p);
    const nib = add(add(add(PAGE, FACE, 0.004 + lift * 0.014), pointing(PAGE_WAY), LINE.low + down * LINE.tall), [0, 0, 1], mix(LINE.from, LINE.to, across));
    const writes = add(nib, pointing(WRITES), NIB);
    const keys: readonly Key[] = [
      { at: REAR.gather - 0.02, to: THIGH }, { at: REAR.gather, to: holding }, { at: REAR.still - 0.018, to: holding }, { at: REAR.still + 0.006, to: THIGH },
      { at: WORDS[3], to: THIGH }, { at: WORDS[3] + 0.022, to: HEART }, { at: WORDS[4] - 0.024, to: HEART },
      { at: SWORD.take, to: hilt, round: [0.12, 0.04, 0.05] }, { at: SWORD.draw, to: hilt }, { at: SWORD.out, to: out }, { at: SWORD.high, to: HIGH }, { at: SWORD.back, to: HIGH },
      { at: SWORD.over, to: out }, { at: SWORD.home, to: hilt }, { at: SWORD.leave, to: hilt },
      { at: SPEAR.take, to: shaft, round: [0.12, 0, 0.16] }, { at: SPEAR.take + 0.003, to: shaft }, { at: SPEAR.clear, to: clear }, { at: SPEAR.high, to: high }, { at: SPEAR.back, to: high },
      { at: SPEAR.over, to: clear }, { at: SPEAR.home, to: shaft }, { at: SPEAR.leave, to: shaft },
      { at: LETTER.find - 0.009, to: [0.32, 0.24, 0.32] }, { at: LETTER.find, to: roll }, { at: LETTER.take, to: roll }, { at: LETTER.ready, to: grips, round: [0.05, 0.02, 0.02] }, { at: LETTER.pinch, to: grips },
      { at: LETTER.open, to: add(add(grips, pointing(PAGE_WAY), -0.02), [0, 0, 1], halfOpen(1) - halfOpen(0)) }, { at: PEN.reach, to: add(add(grips, pointing(PAGE_WAY), -0.02), [0, 0, 1], halfOpen(1) - halfOpen(0)) },
      { at: PEN.take, to: quill, round: [-0.02, -0.05, 0.2] }, { at: PEN.take + 0.002, to: quill }, { at: PEN.out, to: add(quill, pointing(STUCK), 0.09) }, { at: PEN.down, to: [0.27, 0.42, 0.4] }, { at: PEN.paper, to: writes }, { at: PEN.paper + 0.001, to: writes },
    ];
    const ways: readonly Key[] = [
      { at: SWORD.out - 0.004, to: [...SHEATHED, 0] }, { at: SWORD.high, to: [...up, 0], round: [0, 1.4, 0] }, { at: SWORD.back, to: [...up, 0] }, { at: SWORD.over + 0.003, to: [...SHEATHED, 0], round: [0, 1.4, 0] },
      { at: SWORD.leave + 0.006, to: [...SHEATHED, 0] }, { at: SPEAR.take - 0.008, to: [LEANS[0], LEANS[1], 0] }, { at: SPEAR.clear - 0.004, to: [LEANS[0], LEANS[1], 0] }, { at: SPEAR.high, to: [mix(AIMED.wide, AIMED.low, low), 0, 0] },
      { at: SPEAR.back, to: [mix(AIMED.wide, AIMED.low, low), 0, 0] }, { at: SPEAR.over + 0.003, to: [LEANS[0], LEANS[1], 0] }, { at: SPEAR.leave + 0.004, to: [LEANS[0], LEANS[1], 0] }, { at: LETTER.find - 0.003, to: [...TUCKED, 0] },
      { at: LETTER.take, to: [...TUCKED, 0] }, { at: LETTER.ready, to: [...PAGE_WAY, 0] }, { at: LETTER.open + 0.004, to: [...PAGE_WAY, 0] }, { at: PEN.take - 0.004, to: [...wayOf(now.pen.turn), 0] }, { at: PEN.out, to: [...wayOf(now.pen.turn), 0] }, { at: PEN.paper, to: [...WRITES, 0] },
    ];
    const [tool, swing] = p < SWORD.reach ? [0.35, 0] : pathAt(p, ways);
    const shut = Math.max(
      swell(p, REAR.gather - 0.006, REAR.gather + 0.002, REAR.still - 0.02, REAR.still - 0.01),
      swell(p, SWORD.take - 0.007, SWORD.take + 0.001, SWORD.leave - 0.003, SWORD.leave + 0.005),
      swell(p, SPEAR.take - 0.006, SPEAR.take + 0.001, SPEAR.leave - 0.003, SPEAR.leave + 0.004),
      swell(p, LETTER.find - 0.002, LETTER.take - 0.001, LETTER.open, LETTER.open + 0.004),
      0.86 * smooth(p, PEN.take - 0.004, PEN.take),
    );
    // on his heart it lies flat, the elbow out
    const heart = swell(p, WORDS[3], WORDS[3] + 0.022, WORDS[4] - 0.024, WORDS[4]);
    // to and from the spear his elbow stays in front of the cloak
    const tight = 0.35 * Math.max(swell(p, SPEAR.reach, SPEAR.reach + 0.008, SPEAR.take - 0.006, SPEAR.take), swell(p, SPEAR.leave, SPEAR.leave + 0.004, LETTER.find - 0.006, LETTER.find));
    return { at: scene(pathAt(p, keys)), tool, swing, shut: shut - heart * 0.7, wing: 0.22 - tight + heart * 1.1 + 3 * swell(p, PEN.reach, PEN.take - 0.008, PEN.out, PEN.down), heart, raised: swell(p, PEN.reach, PEN.reach + 0.007, PEN.out, PEN.down) };
  };

  /** The far hand keeps the reins until he needs it for the letter. */
  const farHand = (p: number): Hold => {
    const holding = add(REINS.far, TIGHT.far, horseAct(p).rear);
    const grips = add(PAGE, pointing(PAGE_WAY), -STACK);
    const pulled = add(add(grips, pointing(PAGE_WAY), 0.03), [0, 0, 1], halfOpen(0) - halfOpen(1));
    const keys: readonly Key[] = [
      { at: LETTER.reins, to: holding }, { at: LETTER.find - 0.004, to: LAID }, { at: LETTER.find, to: LAID },
      { at: LETTER.pinch, to: grips, round: [0.02, -0.03, -0.08] }, { at: LETTER.pull, to: grips }, { at: LETTER.open, to: pulled },
    ];
    const toPage = smooth(p, LETTER.find + 0.004, LETTER.ready);
    return {
      at: scene(pathAt(p, keys)),
      tool: mix(0.55, PAGE_WAY[0], toPage), swing: 0,
      shut: 1 - swell(p, LETTER.find, LETTER.find + 0.006, LETTER.ready + 0.002, LETTER.pinch),
    };
  };

  const turnNear = new THREE.Quaternion();
  /** Gives a thing to the hand from `take` until `leave`; before and after that it rests in its own place. */
  const carry = (thing: THREE.Object3D, name: Name, p: number, take: number, leave: number) => {
    const isHeld = p >= take && p < leave;
    thing.position.copy(isHeld ? man.grips.near.position : now[name].at);
    thing.quaternion.copy(isHeld ? turnNear : now[name].turn);
  };
  const [ahead, across, off] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  /** Rolled up it goes with the near hand; open, it is held by the far one. */
  const placeLetter = (p: number) => {
    const { mesh } = letter;
    letter.open(opened(p));
    letter.write(p);
    const isHeld = p >= LETTER.take;
    mesh.quaternion.copy(isHeld ? turnNear : now.letter.turn).multiply(QUARTER);
    ahead.set(0, 1, 0).applyQuaternion(mesh.quaternion);
    off.set(0, 0, 1).applyQuaternion(mesh.quaternion);
    if (p < LETTER.pull) mesh.position.copy(isHeld ? man.grips.near.position : now.letter.at).addScaledVector(ahead, -STACK * unit);
    else {
      // its own axes: along the strip toward the near hand, up the page, off its face
      ahead.set(-Math.sin(PAGE_WAY[0]), Math.cos(PAGE_WAY[0]), 0);
      off.crossVectors(across.set(0, 0, -1), ahead);
      mesh.quaternion.setFromRotationMatrix(held.makeBasis(across, ahead, off));
      const open = opened(p);
      mesh.position.copy(man.grips.far.position).addScaledVector(ahead, (STACK - 0.03 * open) * unit).addScaledVector(across, (halfOpen(0) - halfOpen(open)) * unit);
    }
    mesh.position.addScaledVector(off, -LETTER_SIZE.roll * unit);
    mesh.scale.set(-unit, unit, unit);
  };

  return {
    group,
    spark,
    ride(distance, effort, time, p, low) {
      readRests();
      const bits = sit(distance, effort, time, p, { near: nearHand(p, low), far: farHand(p) });
      readRests();
      turnNear.copy(man.grips.near.quaternion);
      carry(sword, "sword", p, SWORD.take, SWORD.leave);
      carry(spear, "spear", p, SPEAR.take, SPEAR.leave);
      carry(pen, "pen", p, PEN.take, 2);
      placeLetter(p);
      // a point of light runs up the blade
      const run = glint(p);
      spark.bright = run < 0 ? 0 : Math.sin(run * Math.PI);
      spark.at.set(0, mix(0.12, 0.78, Math.max(run, 0)) * unit, 0).applyQuaternion(sword.quaternion).add(sword.position).add(man.group.position);
      // the reins go to the far hand, and stay on the saddle when it leaves them
      spot(LAID, hand);
      if (p < LETTER.find) hand.copy(man.grips.far.position);
      // when he rears each hand has its own rein
      nearEnd.lerpVectors(hand, man.grips.near.position, swell(p, REAR.gather, REAR.up, REAR.down, REAR.still - 0.018)).add(man.group.position);
      reins.draw(bits, { l: nearEnd, r: hand.add(man.group.position) }, horseAct(p).rear);
    },
  };
}
