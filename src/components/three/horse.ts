import * as THREE from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { LEGS, SINK, STRIDE, hoofAt, placeLeg, swayAt, type Leg, type Limb, type Point, type Sway } from "./horse-gait";
import { addShadow, loadBody, readBones, settle, type Bones } from "./human";
import { mix, type Kit } from "./kit";
import { softShadows } from "./room";
import { smooth, type HorseAct } from "./verse-time";

/** The black Arabian of the poem. Built by scripts/blender/horse.py; every step is worked out from the ground he has covered. */

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
/** Hair and small metal are too fine to matter in the shadow. */
const UNSHADED: ReadonlySet<string> = new Set(["eyes", "gold", "wool"]);
/** Bones of a leg, from the top. */
const CHAIN = { fore: ["humerus", "radius", "cannon", "pastern", "hoof"], hind: ["femur", "tibia", "cannon", "pastern", "hoof"] } as const;
/** From the top of the hoof forward to its tip. */
const TOE = { fore: 0.09, hind: 0.085 } as const;
/** Middle of the tread of a stirrup, on the near side. Must match scripts/blender/horse_tack.py */
const TREAD = { x: -0.165, y: 0.757, z: 0.33 } as const;
/** The leathers are taken up this much, so his knees bend and he is seen to sit. */
export const TAKEN_UP = 0.135;
/** How far the upper lid comes down. */
const LID = 0.68;
const TAILS = 6;
/** Lifts the painted black a little. */
const COAT = 1.1;
/** Short hair scatters light: it glows softly at a slant and never mirrors the lamp as polished stone would. */
const HAIR = { relief: 2.4, specular: 0.7, sheen: 0.14, sheenRough: 0.4, tint: "#5a5560" } as const;

const about = (axis: THREE.Vector3, angle: number) => new THREE.Quaternion().setFromAxisAngle(axis, angle);
/** A short pulse every `every` seconds: a blink, an ear turned to a sound. */
const pulse = (time: number, every: number, long: number): number => {
  const t = (time % every) / long;
  return t < 1 ? Math.sin(Math.PI * t) ** 2 : 0;
};

/** How far he goes up, in radians, and where his hips go meanwhile: back over the hind hooves and down. */
const UP = 0.62;
const HAUNCH = { back: 0.2, down: 0.17 } as const;
/** A foreleg folded in the air: upper arm, forearm, cannon, pastern, hoof. The near one is held higher. */
const FOLDED = { l: [0.95, 1.5, -0.7, -1.25, -1.6], r: [0.8, 1.12, -0.95, -1.4, -1.7] } as const;
/** The hind hooves are side by side at this point of the stride: from here he can go up. */
export const GATHERED = STRIDE * 0.815;
/** Forehooves of a horse standing square, forward of where they are drawn. */
const SQUARE = { l: 0.03, r: -0.05 } as const;

/** Where things on the horse are now, in metres: he faces -x, the ground is at 0, the near side is +z. */
export interface Mount {
  readonly seat: THREE.Vector3;
  readonly sway: Sway;
  readonly stirrups: Readonly<Record<"l" | "r", THREE.Vector3>>;
  readonly bits: Readonly<Record<"l" | "r", THREE.Vector3>>;
  /** How far his body is tipped. Nose down is positive. */
  readonly pitch: number;
  /** Turns a step away from the seat as his body is turned, and says where it leads. */
  body(step: THREE.Vector3): THREE.Vector3;
}
export interface Horse {
  readonly group: THREE.Group;
  /** `distance` in metres. `effort` 0 stands, 1 walks: a hoof still in the air when he stops is lowered straight down. */
  ride(distance: number, effort: number, time: number, act: HorseAct): Mount;
}

/**
 * The shadow the sun draws on the ground, all of it at one height; writing depth there keeps overlapping limbs from darkening it twice.
 * It grows faint away from the hooves, where light comes in from the sides.
 */
export const makeGroundShade = (ground: number): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    uniforms: { uGround: { value: ground + 0.012 } },
    transparent: true,
    depthFunc: THREE.LessDepth,
    side: THREE.DoubleSide,
    vertexShader: "#include <common>\n#include <skinning_pars_vertex>\nuniform float uGround;varying float vFar;void main(){\n#include <skinbase_vertex>\nvec3 transformed=position;\n#include <skinning_vertex>\nvec4 w=modelMatrix*vec4(transformed,1.);float up=max(w.y-uGround,0.);w.x+=up*.95;w.z-=up*.95;w.y=uGround;vFar=modelMatrix[3].z-w.z;gl_Position=projectionMatrix*viewMatrix*w;}",
    fragmentShader: "varying float vFar;void main(){gl_FragDepth=floor(gl_FragCoord.z*32768.)/32768.;gl_FragColor=vec4(0.,0.,.01,.62*(1.-smoothstep(-.2,2.2,vFar)));}",
  });

/** Moonlight along the edge of his body. Without it a black horse is lost before a dark wall. */
function lightEdge(material: THREE.Material): void {
  if (!(material instanceof THREE.MeshPhysicalMaterial) || material.name !== "horse") return;
  material.color.setScalar(COAT);
  material.normalScale.setScalar(HAIR.relief);
  material.specularIntensity = HAIR.specular;
  material.sheen = HAIR.sheen;
  material.sheenRoughness = HAIR.sheenRough;
  material.sheenColor.set(HAIR.tint);
  material.onBeforeCompile = (shader) => {
    // the painted gloss runs from 0.27 up: groomed, but hair
    shader.fragmentShader = shader.fragmentShader.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=.38+roughnessFactor*.42;").replace(
      "#include <emissivemap_fragment>",
      "#include <emissivemap_fragment>\nfloat edge=1.-abs(dot(normal,normalize(vViewPosition)));totalEmissiveRadiance+=vec3(.10,.16,.32)*edge*edge*edge+vec3(.002,.003,.005);",
    );
  };
  material.customProgramCacheKey = () => "horse-hair";
}

interface Shank {
  readonly leg: Leg;
  readonly names: readonly string[];
  readonly limb: Limb;
}

function readLeg({ joint }: Bones, leg: Leg): Shank {
  const names = CHAIN[leg.end].map((bone) => `${leg.end === "fore" ? "f" : "h"}_${bone}_${leg.side}`);
  const points = names.map((name): Point => [-joint(name).at.x, joint(name).at.y]);
  const [a, b, c, d, e] = points;
  return { leg, names, limb: { joints: [a, b, c, d, e], toe: [e[0] + TOE[leg.end], 0] } };
}

/** Neck and head nod with the forehand; ears, lids and a slow look round go on while he stands. */
function moveHead({ pose }: Bones, sway: Sway, body: number, effort: number, time: number, act: HorseAct): void {
  const nod = sway.nod * effort;
  const calm = Math.sin(time * 0.8) * 0.008;
  const look = 0.07 + Math.sin(time * 0.23) * 0.05 + act.look * 0.13;
  // going up he arches his neck and keeps his face down; coming down he throws the head up
  const [pitch, arch] = [body * (1 - 0.3 * act.rear), act.rear * 0.13 - act.surge * 0.1 + act.land * 0.07];
  const lean = (angle: number, twist: number) => about(Z, angle).multiply(about(Y, twist));
  pose("neck_1", lean(pitch + nod * 0.03 + calm, look * 0.4));
  pose("neck_2", lean(pitch + arch + nod * 0.055 + calm * 1.4, look));
  pose("neck_3", lean(pitch + arch * 2 + nod * 0.05 + calm, look * 1.7));
  const face = pitch + arch * 3.1 + nod * 0.02 - calm;
  pose("head", lean(face, look * 2.3));
  (["l", "r"] as const).forEach((side, i) => {
    const out = i === 0 ? 1 : -1;
    const turned = lean(face, look * 2.3);
    const flick = pulse(time + i * 2.9, 6.1 + i * 1.7, 0.5) * 0.5 + Math.sin(time * 0.5 + i * 2) * 0.06;
    pose(`ear_${side}`, turned.clone().multiply(about(Y, out * flick)).multiply(about(Z, nod * 0.05 - act.rear * 0.35)));
    pose(`lid_${side}`, turned.clone().multiply(about(X, out * LID * pulse(time + 1.3, 5.3, 0.24))));
    pose(`bit_${side}`, turned);
  });
}

/** The tail and the mane follow late, each part later than the one above it. */
function moveHair({ pose }: Bones, distance: number, effort: number, time: number, pitch: number, act: HorseAct): void {
  let [back, aside] = [pitch * 0.55, 0];
  for (let i = 0; i < TAILS; i++) {
    const late = swayAt(distance, 0.1 + i * 0.07);
    back += (0.018 * i + late.rise * 0.012) * effort + Math.sin(time * 0.9 - i * 0.5) * 0.006 + act.surge * 0.075 - pitch * 0.06;
    aside += late.side * 0.035 * effort + Math.sin(time * 1.15 - i * 0.55) * 0.014 * i ** 0.5;
    pose(`tail_${i + 1}`, about(X, aside).multiply(about(Z, back)));
  }
  for (let i = 0; i < 3; i++) {
    const late = swayAt(distance, 0.5 + i * 0.05);
    pose(`mane_${i + 1}`, about(Z, pitch * 0.7 + act.surge * 0.16 + late.nod * 0.07 * effort + Math.sin(time * 0.8 + i) * 0.012).multiply(about(X, -Math.max(0, late.rise) * 0.06 * effort)));
  }
}

/** Soft dark spots where he touches the ground, and a wide faint one under his belly. */
function makeContacts() {
  const flat = new THREE.Quaternion().setFromAxisAngle(X, -Math.PI / 2);
  const place = (x: number, z: number, w: number, d: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, 0.016, z), flat, new THREE.Vector3(w, d, 1));
  const spots = softShadows([place(0.05, 0, 2.3, 0.95), ...LEGS.map(() => place(0, 0, 0.01, 0.01))]);
  return {
    spots,
    set(index: number, x: number, z: number, lift: number) {
      const near = Math.max(0.02, 1 - lift * 7);
      spots.setMatrixAt(index + 1, place(x, z, 0.36 * near, 0.27 * near));
      spots.instanceMatrix.needsUpdate = true;
    },
  };
}

export async function makeHorse(kit: Kit, unit: number, shade: THREE.Material): Promise<Horse> {
  const model = clone(await loadBody(kit, kit.small ? "horse-s" : "horse"));
  const [group, form] = [new THREE.Group(), new THREE.Group()];
  model.rotation.y = -Math.PI / 2;
  form.add(model);
  group.add(form);
  form.updateMatrixWorld(true);
  form.traverse((bone) => {
    if (!(bone instanceof THREE.Bone) || !bone.name.startsWith("stirrup_") || !bone.parent) return;
    const higher = bone.getWorldPosition(new THREE.Vector3());
    higher.y += TAKEN_UP;
    bone.position.copy(bone.parent.worldToLocal(higher));
  });
  const bones = readBones(form, "horse");
  const { joint, pose, carry } = bones;
  form.scale.setScalar(unit);
  const skins: THREE.SkinnedMesh[] = [];
  model.traverse((thing) => { if (thing instanceof THREE.SkinnedMesh) skins.push(thing); });
  skins.forEach((mesh) => {
    settle(mesh);
    lightEdge(mesh.material as THREE.Material);
    if (!UNSHADED.has((mesh.material as THREE.Material).name)) addShadow(mesh, shade);
  });
  const contacts = makeContacts();
  form.add(contacts.spots);
  const legs = LEGS.map((leg) => readLeg(bones, leg));
  const sides = <T,>(make: (side: "l" | "r", out: number) => T): Record<"l" | "r", T> => ({ l: make("l", 1), r: make("r", -1) });
  const treads = sides((side, out) => new THREE.Vector3(TREAD.x, TREAD.y + TAKEN_UP, TREAD.z * out).sub(joint(`stirrup_${side}`).at));

  return {
    group,
    ride(distance, effort, time, act) {
      const sway = swayAt(distance);
      const pitch = sway.pitch * 0.012 * effort - act.rear * UP + act.crouch * 0.035 + act.land * 0.05;
      const breath = Math.sin(time * 1.1) * 0.0025;
      const body = about(Z, pitch);
      // the hips stay over the hind hooves, and everything in front of them turns about them
      const hips = joint("h_femur_l").at.clone().setZ(0).sub(joint("root").at);
      const shift = hips.clone().sub(hips.clone().applyQuaternion(body));
      shift.x += HAUNCH.back * act.rear;
      shift.y -= HAUNCH.down * act.rear + 0.075 * act.crouch + 0.035 * act.land;
      carry("root", body, shift.add(new THREE.Vector3(0, -SINK + sway.rise * 0.013 * effort + breath, 0)));
      pose("croup", about(Z, pitch * (1 - 0.1 * act.rear)));
      pose("chest", about(Z, pitch * (1 + 0.08 * act.rear)));
      pose("seat", body);
      moveHead(bones, sway, pitch, effort, time, act);
      moveHair(bones, distance, effort, time, pitch, act);
      const aloft = smooth(act.rear, 0, 0.55);
      legs.forEach(({ leg, names, limb }, i) => {
        const hoof = hoofAt(distance, leg);
        const forward = leg.end === "fore" ? mix(hoof.forward, SQUARE[leg.side], act.square) : hoof.forward;
        const load = leg.end === "fore" ? mix(hoof.load, 0.55 + act.land * 0.6, act.square) : hoof.load + act.rear * 0.5 + act.land * 0.2;
        const now = { forward, load, lift: hoof.lift * effort, roll: hoof.roll * effort, fold: hoof.fold * effort };
        if (leg.end === "fore") {
          // the shoulder blade swings with its leg
          pose(`f_scapula_${leg.side}`, about(Z, pitch - forward * 0.26 - aloft * 0.24));
        }
        pose(names[0], body);
        const { x, y } = joint(names[0]).now;
        const { bones: turns, pastern, hoof: sole } = placeLeg(limb, leg.end, now, [-x, y]);
        // off the ground a foreleg hangs folded from the shoulder, and strikes
        const strike = act.paw * (leg.side === "l" ? 0.22 : -0.22);
        const free = leg.end === "fore" ? aloft : 0;
        [...turns, pastern, sole].forEach((angle, k) => pose(names[k], about(Z, -mix(angle, FOLDED[leg.side][k] + strike * (k === 0 ? 0.5 : k === 1 ? 1 : 1.5), free))));
        const foot = joint(names[4]);
        contacts.set(i, -(limb.toe[0] + forward - 0.07), foot.now.z, now.lift + free);
      });
      const stirrups = sides((side, out) => {
        // the leathers hang down, whatever the horse does
        const swing = about(Z, pitch * 0.35 + act.surge * 0.06 + swayAt(distance, 0.12).pitch * 0.02 * effort).multiply(about(X, out * 0.004 * sway.side * effort));
        pose(`stirrup_${side}`, swing);
        return treads[side].clone().applyQuaternion(swing).add(joint(`stirrup_${side}`).now);
      });
      const seat = joint("seat");
      return { pitch, body: (step) => step.applyQuaternion(body).add(seat.now), seat: seat.now, sway, stirrups, bits: sides((side) => joint(`bit_${side}`).now) };
    },
  };
}
