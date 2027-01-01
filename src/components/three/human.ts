import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { shellOf, wayOut, type Point, type Shell } from "@/lib/body";
import { armSwing, hipHeight, stride, type Limbs } from "@/lib/gait";
import { along, type Detail, type Figure, type Hold, type Pose, type Reach, type Saddle, type Side, type Step } from "./figure";
import { mix, type Kit } from "./kit";

/** People built in Blender: scripts/blender. One skeleton moves skin, cloth, hair and jewellery together. */

/** The walk is worked out for someone this tall, then scaled. */
const MODEL = 3.05;
/** He stands a little towards the viewer, so his face and chest are seen. */
const TWIST = 0.42;
/** Cut-out hair, fringes and brows: how solid a point must be to be drawn. */
const CUT: Readonly<Record<string, number>> = { hair: 0.38, skirt: 0.5, shawl: 0.5 };
/** Everything else is tested as well, so that it can share the shader, but always passes. */
const SOLID = 1e-4;
const SOFT_EDGED: ReadonlySet<string> = new Set(["brows", "lashes"]);
/** Too small to matter in the shadow on the wall. */
const UNSHADED: ReadonlySet<string> = new Set(["brows", "lashes", "eyes", "lapis", "braid", "hair"]);
/** How far a shoulder can go along with the hand. */
const SHRUG = 0.42;
const soft = (value: number): number => { const t = Math.min(Math.max(value, 0), 1); return t * t * (3 - 2 * t); };
const FINGERS = ["index", "middle", "ring", "pinky"] as const;
const FIST = [1.15, 1.45, 0.9] as const;
const EASY = [0.16, 0.2, 0.12] as const;

const files = new WeakMap<Kit, Map<string, Promise<THREE.Group>>>();

const blanks = new WeakMap<Kit, { readonly white: THREE.Texture; readonly flat: THREE.Texture }>();
/** Pictures of a single pixel, for whatever has no picture of its own. */
function blanksOf(kit: Kit) {
  const known = blanks.get(kit);
  if (known) return known;
  const dot = (r: number, g: number, b: number) => {
    const texture = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
    texture.needsUpdate = true;
    kit.fresh.add(texture);
    return texture;
  };
  const made = { white: dot(255, 255, 255), flat: dot(128, 128, 255) };
  blanks.set(kit, made);
  return made;
}

/**
 * The same material, with every feature the others have switched on. Linking a shader takes long and each set of features is a shader
 * of its own, so all people and the horse's tack share one, brows and lashes a second, the horse's coat a third.
 */
export function alike(kit: Kit, source: THREE.MeshStandardMaterial): THREE.MeshPhysicalMaterial {
  const material = new THREE.MeshPhysicalMaterial();
  if (source instanceof THREE.MeshPhysicalMaterial) material.copy(source);
  else {
    THREE.MeshStandardMaterial.prototype.copy.call(material, source);
    material.defines = { STANDARD: "", PHYSICAL: "" };
  }
  const { white, flat } = blanksOf(kit);
  material.map ??= white;
  material.normalMap ??= flat;
  material.side = THREE.DoubleSide;
  material.forceSinglePass = true; // or see-through hair would be drawn twice, with two more shaders
  material.alphaTest = Math.max(material.alphaTest, SOLID);
  return material;
}

async function fetchHuman(kit: Kit, file: string): Promise<THREE.Group> {
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/people/${file}.glb`);
  scene.traverse((thing) => {
    if (!(thing instanceof THREE.Mesh)) return;
    const made = thing.material as THREE.MeshStandardMaterial;
    const kind = made.name;
    // mane and tail stand against a bright wall: their ends fade
    const isMane = kind === "hair" && file.startsWith("horse");
    made.transparent = SOFT_EDGED.has(kind) || isMane;
    made.alphaTest = isMane ? 0.22 : CUT[kind] ?? 0;
    made.depthWrite = !made.transparent || isMane;
    if (made.map) made.map.anisotropy = 8;
    [made.map, made.normalMap, made.roughnessMap].forEach((picture) => { if (picture) kit.fresh.add(picture); });
    thing.material = alike(kit, made);
  });
  return scene;
}

/** Several people can share a costume, so each file is fetched once. The horse comes the same way. */
export function loadBody(kit: Kit, name: string): Promise<THREE.Group> {
  const known = files.get(kit) ?? new Map<string, Promise<THREE.Group>>();
  files.set(kit, known);
  const found = known.get(name);
  if (found) return found;
  const fresh = fetchHuman(kit, name);
  known.set(name, fresh);
  fresh.catch(() => known.delete(name)); // a second try asks the network again
  return fresh;
}

/** How far behind him his shadow falls, for a gap of 1. */
const BEHIND_HIM = 0.34;
/** All of him pressed onto one plane behind him; writing depth there keeps overlapping limbs from darkening it twice. */
const makeShade = (gap: THREE.IUniform<number>, floor: THREE.IUniform<number>) =>
  new THREE.ShaderMaterial({
    uniforms: { uGap: gap, uFloor: floor },
    transparent: true,
    depthFunc: THREE.LessDepth,
    side: THREE.DoubleSide,
    vertexShader: `#include <common>\n#include <skinning_pars_vertex>\nuniform float uGap,uFloor;void main(){\n#include <skinbase_vertex>\nvec3 transformed=position;\n#include <skinning_vertex>\nvec4 w=modelMatrix*vec4(transformed,1.);w.xy+=vec2(.2,-.16)*uGap;w.z=uFloor-${BEHIND_HIM}*uGap;gl_Position=projectionMatrix*viewMatrix*w;}`,
    // the depth is rounded: two triangles of one plane never agree to the last digit, and thin dark lines would show
    fragmentShader: "void main(){gl_FragDepth=floor(gl_FragCoord.z*32768.)/32768.;gl_FragColor=vec4(0.,0.,.01,.42);}",
  });

interface Arm {
  readonly side: "l" | "r";
  /** Ways the hand pointed when he was made. */
  readonly finger: THREE.Vector3;
  readonly thumb: THREE.Vector3;
  readonly palm: THREE.Vector3;
  readonly fist: THREE.Vector3;
  readonly upper: THREE.Vector3;
  readonly fore: THREE.Vector3;
  readonly grip: THREE.Group;
  readonly out: number;
  isOpen: boolean;
  holds: boolean;
}

/** Kneeling low: how high the hips are, as a share of his height, and how thigh and shin lie. */
const SEAT = { hip: 0.2, thigh: 1.42, shin: -1.35 } as const;
/** Pushing, his legs drive from behind him. */
const DRIVE = 0.24;
/** In the saddle he sits square to the horse. */
const RIDING = 0.1;
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const DOWN = new THREE.Vector3(0, -1, 0);

/** A bone, and how it stood when the body was made. Directions are seen from the figure: he faces -x, the viewer is at +z. */
export interface Joint {
  readonly bone: THREE.Bone;
  readonly rest: THREE.Quaternion;
  readonly at: THREE.Vector3;
  /** Where it stands now. */
  readonly turned: THREE.Quaternion;
  readonly now: THREE.Vector3;
}
export interface Bones {
  joint(bone: string): Joint;
  has(bone: string): boolean;
  /** Turns a bone by `turn` from the way it was made, and works out where that leaves it. Parents first. */
  pose(bone: string, turn: THREE.Quaternion): void;
  /** Moves and turns the first bone, and so the whole body. */
  carry(bone: string, turn: THREE.Quaternion, shift: THREE.Vector3): void;
}

/** Reads the skeleton as it stands. Nothing above it may be scaled or moved yet. */
export function readBones(form: THREE.Object3D, name: string): Bones {
  form.updateMatrixWorld(true);
  const joints = new Map<string, Joint>();
  form.traverse((thing) => {
    if (!(thing instanceof THREE.Bone)) return;
    const rest = thing.getWorldQuaternion(new THREE.Quaternion());
    const at = thing.getWorldPosition(new THREE.Vector3());
    joints.set(thing.name, { bone: thing, rest, at, turned: rest.clone(), now: at.clone() });
  });
  const joint = (bone: string): Joint => {
    const found = joints.get(bone);
    if (!found) throw new Error(`${name} has no bone called ${bone}`);
    return found;
  };
  const scratch = new THREE.Quaternion();
  const homes = new Map<string, { readonly turn: THREE.Quaternion; readonly place: THREE.Matrix4 }>();
  return {
    joint,
    has: (bone) => joints.has(bone),
    pose(bone, turn) {
      const it = joint(bone);
      const parent = it.bone.parent ? joints.get(it.bone.parent.name) : undefined;
      it.turned.multiplyQuaternions(turn, it.rest);
      if (!parent) {
        it.now.copy(it.at);
        return;
      }
      scratch.copy(parent.turned).multiply(parent.rest.clone().invert());
      it.now.copy(it.at).sub(parent.at).applyQuaternion(scratch).add(parent.now);
      it.bone.quaternion.copy(parent.turned).invert().multiply(it.turned);
    },
    carry(bone, turn, shift) {
      const it = joint(bone);
      const above = it.bone.parent;
      if (!above) throw new Error(`${bone} hangs in the air`);
      // what is above the skeleton never moves, so it is measured once
      const home = homes.get(bone) ?? { turn: it.rest.clone().multiply(it.bone.quaternion.clone().invert()).invert(), place: above.matrixWorld.clone().invert() };
      homes.set(bone, home);
      it.turned.multiplyQuaternions(turn, it.rest);
      it.now.copy(it.at).add(shift);
      it.bone.quaternion.copy(home.turn).multiply(it.turned);
      it.bone.position.copy(it.now).applyMatrix4(home.place);
    },
  };
}

/** A body that bends, and its shadow made of the same shape. Both are told their size, or three.js would measure every point of them. */
export function addShadow(mesh: THREE.SkinnedMesh, shade: THREE.Material): void {
  const shadow = new THREE.SkinnedMesh(mesh.geometry, shade);
  shadow.bind(mesh.skeleton, mesh.bindMatrix);
  shadow.position.copy(mesh.position);
  shadow.quaternion.copy(mesh.quaternion);
  shadow.scale.copy(mesh.scale);
  shadow.renderOrder = 2;
  settle(shadow);
  mesh.parent?.add(shadow);
}
export function settle(mesh: THREE.SkinnedMesh): void {
  mesh.frustumCulled = false;
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  if (mesh.geometry.boundingSphere) mesh.boundingSphere = mesh.geometry.boundingSphere.clone();
}

/** What hands and forearms may not pass through, by the bone that carries it. */
const SOLID_BONES = ["pelvis", "spine_01", "spine_02", "spine_03", "neck_01", "head", "thigh_l", "thigh_r", "calf_l", "calf_r"] as const;
/** Points looked at in each mesh: enough to know its outline. */
const LOOKS = 6000;
/** Half as thick as a fist, and as a forearm in its sleeve; and what is left between them and the cloth. In metres. */
const FIST_THICK = 0.05;
const FORE_THICK = 0.045;
const FINGER_THICK = 0.03;
/** The most the elbow is pushed out from where it would hang. */
const WING = 1.15;
const shells = new Map<string, ReadonlyMap<string, Shell>>();

/** The outline of body and clothes as they were made, kept for everyone who wears the same. */
function shellsOf(name: string, model: THREE.Object3D): ReadonlyMap<string, Shell> {
  const known = shells.get(name);
  if (known) return known;
  const clouds = new Map<string, Point[]>(SOLID_BONES.map((bone) => [bone, []]));
  const spot = new THREE.Vector3();
  model.traverse((thing) => {
    if (!(thing instanceof THREE.SkinnedMesh)) return;
    const { position, skinIndex, skinWeight } = thing.geometry.attributes;
    const every = Math.max(1, Math.floor(position.count / LOOKS));
    for (let i = 0; i < position.count; i += every) {
      const heaviest = [0, 1, 2, 3].reduce((best, k) => (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best) ? k : best), 0);
      const cloud = clouds.get(thing.skeleton.bones[skinIndex.getComponent(i, heaviest)].name);
      if (!cloud) continue;
      thing.getVertexPosition(i, spot).applyMatrix4(thing.matrixWorld);
      cloud.push([spot.x, spot.y, spot.z]);
    }
  });
  const found = new Map([...clouds].flatMap(([bone, points]) => { const shell = shellOf(points); return shell ? [[bone, shell] as const] : []; }));
  shells.set(name, found);
  return found;
}

/** Seen from far off, a much lighter copy does. */
const DISTANT = 1.6;
const BRONZE = { color: "#c08040", metalness: 0.8, roughness: 0.38 } as const;

/** Which copy of a body to fetch: "" is the full one, -s is for phones and for the background, -t for a crowd far off. */
const copyFor = (kit: Kit, height: number, detail: Detail): string => {
  if (height < DISTANT || detail === "far") return "-t";
  if (detail === "small") return kit.small ? "-t" : "-s";
  return kit.small ? "-s" : "";
};

interface Extras {
  /** Default is "full". */
  readonly detail?: Detail;
  /** Draws his shadow in some other way than on the wall right behind him. */
  readonly shade?: THREE.Material;
}

export async function makeHuman(kit: Kit, name: string, height: number, wallGap: number, bronze = false, { detail = "full", shade: given }: Extras = {}): Promise<Figure> {
  const model = clone(await loadBody(kit, `${name}${copyFor(kit, height, detail)}`));
  if (bronze) {
    const cast = alike(kit, new THREE.MeshStandardMaterial(BRONZE));
    model.traverse((thing) => {
      if (!(thing instanceof THREE.Mesh)) return;
      if (SOFT_EDGED.has((thing.material as THREE.Material).name)) thing.visible = false;
      thing.material = cast;
    });
  }
  const group = new THREE.Group();
  const form = new THREE.Group();
  model.rotation.y = -Math.PI / 2;
  form.add(model);
  group.add(form);
  const { joint, has, pose } = readBones(form, name);
  const solid = [...shellsOf(name, form)].map(([bone, shell]) => ({ shell, bone: joint(bone) }));
  const scratch = new THREE.Quaternion();
  const [within, moved, turnBack] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion()];
  /** How far a ball at a point has to move to be clear of body and clothes, as they are now. */
  const clear = (at: THREE.Vector3, radius: number, side: number, into: THREE.Vector3): THREE.Vector3 => {
    into.set(0, 0, 0);
    for (const { shell, bone } of solid) {
      turnBack.copy(bone.turned).multiply(scratch.copy(bone.rest).invert());
      within.copy(at).add(into).sub(bone.now).applyQuaternion(scratch.copy(turnBack).invert()).add(bone.at);
      const out = wayOut(shell, [within.x, within.y, within.z], radius, side);
      if (out) into.add(moved.set(out[0], 0, out[1]).applyQuaternion(turnBack));
    }
    return into;
  };
  const tall = joint("head").at.y / 0.915; // to the crown of the cap
  const unit = height / tall;
  const size = height / MODEL;
  form.scale.setScalar(unit);

  const floor = { value: 0 };
  const gap = { value: wallGap };
  let wall: number | null = null;
  const shade = given ?? makeShade(gap, floor);
  const skins: THREE.SkinnedMesh[] = [];
  model.traverse((thing) => { if (thing instanceof THREE.SkinnedMesh) skins.push(thing); });
  skins.forEach((mesh) => {
    settle(mesh);
    if (!UNSHADED.has((mesh.material as THREE.Material).name)) addShadow(mesh, shade);
  });

  const span = (from: string, to: string) => joint(from).at.distanceTo(joint(to).at);
  const [THIGH, SHIN, UPPER, FORE] = [span("thigh_l", "calf_l"), span("calf_l", "foot_l"), span("upperarm_l", "lowerarm_l"), span("lowerarm_l", "hand_l")];
  const ankle = joint("foot_l").at.y;
  const limbs: Limbs = { thigh: (THIGH * unit) / size, shin: (SHIN * unit) / size };
  const aim = (from: string, to: string) => joint(to).at.clone().sub(joint(from).at).normalize();

  const turnY = new THREE.Quaternion();
  const lean = (angle: number, twist: number) => new THREE.Quaternion().setFromAxisAngle(Z, angle).multiply(turnY.setFromAxisAngle(Y, twist));

  const legs = (["l", "r"] as const).map((side, i) => ({
    side,
    index: i as 0 | 1,
    // the body was made with its feet apart: bring them under him first
    thigh: new THREE.Quaternion().setFromUnitVectors(aim(`thigh_${side}`, `calf_${side}`), DOWN),
    shin: new THREE.Quaternion().setFromUnitVectors(aim(`calf_${side}`, `foot_${side}`), DOWN),
    toes: new THREE.Quaternion().setFromAxisAngle(Y, side === "l" ? -0.12 : 0.12),
  }));

  const arms = Object.fromEntries((["near", "far"] as const).map((which) => {
    const side = which === "near" ? "l" : "r";
    const finger = aim(`middle_01_${side}`, `middle_03_${side}`);
    const thumb = joint(`index_01_${side}`).at.clone().sub(joint(`pinky_01_${side}`).at);
    thumb.addScaledVector(finger, -thumb.dot(finger)).normalize();
    // the palm faced the ground when he was made
    const palm = thumb.clone().cross(finger);
    if (palm.y > 0) palm.negate();
    const grip = new THREE.Group();
    group.add(grip);
    return [which, {
      side, finger, thumb, palm, grip,
      out: which === "near" ? 1 : -1,
      upper: aim(`upperarm_${side}`, `lowerarm_${side}`),
      fore: aim(`lowerarm_${side}`, `hand_${side}`),
      // the middle of a closed fist
      fist: joint(`middle_01_${side}`).at.clone().sub(joint(`hand_${side}`).at).multiplyScalar(0.92).addScaledVector(palm, 0.028),
      isOpen: false,
      holds: false,
    }];
  })) as unknown as Record<Side, Arm>;

  /** Turns the hand so its fingers and the side of its thumb point given ways. */
  const [made, wanted3, third] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Vector3()];
  const handTurn = ({ finger, thumb }: Arm, toFinger: THREE.Vector3, toThumb: THREE.Vector3) => {
    toThumb.addScaledVector(toFinger, -toThumb.dot(toFinger)).normalize();
    made.makeBasis(finger, thumb, third.crossVectors(finger, thumb));
    wanted3.makeBasis(toFinger, toThumb, third.crossVectors(toFinger, toThumb));
    return new THREE.Quaternion().setFromRotationMatrix(wanted3.multiply(made.transpose()));
  };

  const [push, within2] = [new THREE.Vector3(), new THREE.Vector3()];
  /** Bends an arm so its fist or palm lands on a point, the elbow down and a little out. */
  const reachFor = (which: Side, [forward, up, aside = 0]: Reach, tool: number, palms: number, holds: number, pinch = 0, told?: Hold) => {
    const arm = arms[which];
    const { side, palm, grip, out, upper, fore, fist, isOpen } = arm;
    const [shoulder, elbow, hand] = [`upperarm_${side}`, `lowerarm_${side}`, `hand_${side}`];
    const trunk = joint("spine_03").turned.clone().multiply(joint("spine_03").rest.clone().invert());
    pose(`clavicle_${side}`, trunk);
    pose(shoulder, new THREE.Quaternion());
    const from = joint(shoulder).now;
    const goal = new THREE.Vector3(-forward / unit, up / unit - lift, (told ? 0 : from.z * 0.45 + out * 0.05) + aside / unit);
    if (!told) {
      // the shoulder goes along with the hand: up when it is raised, forward when it reaches out
      const whole = UPPER + FORE;
      const raise = SHRUG * soft((goal.y - from.y) / whole);
      const bring = SHRUG * soft((from.x - goal.x) / whole - 0.35);
      pose(`clavicle_${side}`, new THREE.Quaternion().setFromAxisAngle(X, -out * raise).multiply(new THREE.Quaternion().setFromAxisAngle(Y, -out * bring)).multiply(trunk));
      pose(shoulder, new THREE.Quaternion());
    }
    const swing3 = told?.swing ?? 0;
    const free = !told;
    if (free) goal.add(clear(goal, FIST_THICK, out, push)).add(clear(goal, FIST_THICK, out, push));
    const aside3 = new THREE.Vector3();
    const offset = new THREE.Vector3();
    const hold = new THREE.Quaternion();
    // the wrist has to stop short of the point by the length of the hand, which depends on how the arm lies
    for (let pass = 0; pass < (told ? 9 : 5); pass++) {
      const target = goal.clone().sub(offset).sub(from);
      const far = Math.min(Math.max(target.length(), Math.abs(UPPER - FORE) + 0.01), (UPPER + FORE) * 0.995);
      const way = target.normalize();
      const reach = (UPPER ** 2 + far ** 2 - FORE ** 2) / (2 * far);
      const pole = new THREE.Vector3(told ? 0.08 : 0.35, -1, out * (told?.wing ?? elbows));
      pole.add(aside3).addScaledVector(way, -pole.dot(way)).normalize();
      const bent = way.clone().multiplyScalar(reach).addScaledVector(pole, Math.sqrt(Math.max(0, UPPER ** 2 - reach ** 2)));
      const ahead = way.clone().multiplyScalar(far).sub(bent).normalize();
      // where elbow or forearm would sink into him, the arm swings out until it does not
      if (free) for (const share of [0, 0.35, 0.7]) aside3.addScaledVector(clear(within2.copy(from).add(bent).addScaledVector(ahead, FORE * share), FORE_THICK, out, push), 6);
      if (aside3.length() > WING) aside3.setLength(WING); // no higher than an elbow goes by itself
      pose(shoulder, new THREE.Quaternion().setFromUnitVectors(upper, bent.normalize()));
      const swing = new THREE.Quaternion().setFromUnitVectors(fore, ahead);
      // at rest the thumb leads and the palm faces the body
      const easy = handTurn(arm, ahead.clone(), told ? new THREE.Vector3(-0.35, 0.9, -out * 0.35).lerp(new THREE.Vector3(0.3, 0.2, out), told.raised ?? 0) : new THREE.Vector3(-1, 0.6, 0));
      if (holds > 0) {
        // the fist closes round the pole: thumb side toward its upper end
        const pole3 = new THREE.Vector3(-Math.sin(tool) * Math.cos(swing3), Math.cos(tool) * Math.cos(swing3), Math.sin(swing3));
        const across = ahead.clone().addScaledVector(pole3, -ahead.dot(pole3));
        if (told) {
          // a pole nearly in line with the forearm: the fingers close over it forward and inward
          const over = new THREE.Vector3(-0.6, -0.35, -out * 0.7);
          across.addScaledVector(over.addScaledVector(pole3, -over.dot(pole3)), Math.max(0, 1 - across.lengthSq() * 2.2) ** 2);
        } else if (across.lengthSq() < 0.05) across.set(-1, 0, 0).addScaledVector(pole3, pole3.x);
        hold.copy(easy).slerp(handTurn(arm, across.normalize(), pole3), 0.85 * holds);
      } else hold.copy(easy);
      if (palms > 0) hold.slerp(handTurn(arm, new THREE.Vector3(-0.18, 1, 0).normalize(), new THREE.Vector3(0, 0, -out)), palms);
      if (told?.heart) hold.slerp(handTurn(arm, new THREE.Vector3(0.2, 0.32, -out).normalize(), new THREE.Vector3(-0.1, 1, 0)), told.heart);
      // the forearm takes up half of the turn, as real ones do
      pose(elbow, swing.clone().slerp(easy, 0.5));
      pose(hand, hold);
      third.copy(fist).applyQuaternion(hold);
      // told exactly, it closes in on the point by what it missed
      if (told && pass > 0) offset.addScaledVector(third.add(joint(hand).now).sub(goal), 0.7);
      else offset.copy(third);
      // the fingers stay out as well: the whole hand gives way
      if (free) {
        within2.copy(joint(hand).now).addScaledVector(third, 1.15 + (isOpen ? 1 : 0.55) * 0.5);
        goal.addScaledVector(clear(within2, FINGER_THICK, out, push), 0.8);
      }
    }
    const bend = new THREE.Vector3().crossVectors(arm.finger, palm).normalize();
    const closed = (isOpen ? 0 : 1) * (1 - palms) * (told ? Math.min(1 + told.shut, 1) : 1);
    FINGERS.forEach((finger, k) => {
      let curl = 0;
      FIST.forEach((angle, i) => {
        curl += mix(mix(EASY[i], 0.03, palms), mix(angle * mix(0.42, 0.85, pinch) + k * 0.03, angle, holds), closed);
        pose(`${finger}_0${i + 1}_${side}`, hold.clone().multiply(new THREE.Quaternion().setFromAxisAngle(bend, curl)));
      });
    });
    // a fist told exactly also lays the thumb across the fingers
    const over = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3().crossVectors(arm.thumb, arm.finger), told ? 0.85 * holds : 0);
    ([0.25, 0.5, 0.75] as const).forEach((angle, i) => pose(`thumb_0${i + 1}_${side}`, hold.clone().multiply(over).multiply(new THREE.Quaternion().setFromAxisAngle(bend, angle * mix(0.1, mix(0.5, 1, holds), closed)))));
    // what he holds is measured in the units of the scene
    grip.position.copy(fist).applyQuaternion(hold).add(joint(hand).now);
    grip.position.y += lift;
    grip.position.multiplyScalar(unit);
    grip.quaternion.setFromAxisAngle(Z, tool).multiply(new THREE.Quaternion().setFromAxisAngle(X, swing3));
  };

  /** Astride: thighs round the saddle, knees forward and out, feet where the stirrups are. */
  const straddle = ({ feet }: Saddle) => legs.forEach(({ side }) => {
    const out = side === "l" ? 1 : -1;
    const [thigh, calf, foot] = [`thigh_${side}`, `calf_${side}`, `foot_${side}`];
    pose(thigh, new THREE.Quaternion());
    const from = joint(thigh).now;
    const [forward, up, aside] = feet[side];
    const way = new THREE.Vector3(-forward / unit, up / unit - lift, aside / unit).sub(from);
    const far = Math.min(way.length(), (THIGH + SHIN) * 0.998);
    way.normalize();
    const reach = (THIGH ** 2 + far ** 2 - SHIN ** 2) / (2 * far);
    const pole = new THREE.Vector3(-1, 0, out * 0.45);
    pole.addScaledVector(way, -pole.dot(way)).normalize();
    const knee = way.clone().multiplyScalar(reach).addScaledVector(pole, Math.sqrt(Math.max(0, THIGH ** 2 - reach ** 2)));
    pose(thigh, new THREE.Quaternion().setFromUnitVectors(aim(thigh, calf), knee.clone().normalize()));
    pose(calf, new THREE.Quaternion().setFromUnitVectors(aim(calf, foot), way.multiplyScalar(far).sub(knee).normalize()));
    // the toe a little up and out
    const turn = new THREE.Quaternion().setFromAxisAngle(Y, out * 0.16).multiply(new THREE.Quaternion().setFromAxisAngle(Z, -0.1));
    pose(foot, turn);
    pose(`ball_${side}`, turn);
  });

  let lift = 0;
  /** How far the elbows stand out. */
  let elbows = 0.45;
  return {
    group,
    height,
    face(way) {
      // he turns through facing the viewer
      const side = way < 0 ? -1 : 1;
      // keep whatever size the scene gave him: only the side changes
      group.scale.x = side * Math.abs(group.scale.y);
      group.rotation.y = (side * (1 - Math.min(Math.abs(way), 1)) * Math.PI) / 2;
    },
    act(wanted: Pose, { distance: covered, amount, time }: Step) {
      const distance = covered / size;
      const breath = Math.sin(time * 1.4);
      const beat = -armSwing(distance);
      const still = wanted.saddle ? 0 : 1 - amount;
      // nobody stands like a post: he shifts his weight now and then, and his head drifts
      const shift = (Math.sin(time * 0.47 + height * 9) + Math.sin(time * 0.29 + height * 5)) * 0.5 * still;
      const drift = Math.sin(time * 0.37 + height * 3) * Math.sin(time * 0.23) * still;
      // pushing, he throws himself into every step
      const effort = (wanted.palms ?? 0) * amount * (1 - beat * beat) * 0.05;
      const tilt = wanted.lean + breath * 0.008 + effort;
      const sit = wanted.sit ?? 0;
      const palms = wanted.palms ?? 0;
      const hip = joint("thigh_l").at.y;
      const { saddle } = wanted;
      const twist = saddle ? RIDING : TWIST;
      elbows = saddle ? 0.22 : 0.45;
      lift = saddle ? saddle.up / unit - hip : mix((hipHeight(distance, limbs, amount) * size) / unit + ankle, SEAT.hip * tall, sit) - hip - palms * (THIGH + SHIN) * (1 - Math.cos(DRIVE));
      const drive = palms * DRIVE;
      form.position.y = lift * unit;
      floor.value = group.position.z;
      if (wall !== null) gap.value = Math.max(0, group.position.z - wall) / BEHIND_HIM;

      pose("Root", new THREE.Quaternion());
      pose("pelvis", saddle ? lean(saddle.tilt, 0) : lean(tilt * 0.35, 0.12 - beat * 0.1 * amount + shift * 0.035));
      ([["spine_01", 0.4], ["spine_02", 0.75], ["spine_03", 1]] as const).forEach(([bone, share]) => pose(bone, lean(tilt * share, (twist + beat * 0.12 * amount - shift * 0.03) * share)));
      const look = wanted.look + tilt * 0.4 + breath * 0.008 + shift * 0.02;
      pose("neck_01", lean(mixed(tilt, look), saddle ? saddle.gaze * 0.38 : TWIST * 0.95));
      pose("head", lean(look, saddle ? saddle.gaze : TWIST * 0.9 - beat * 0.02 * amount + drift * 0.09));
      if (saddle && has("cloak_1")) {
        // it hangs from the shoulders but lies on the horse
        pose("cloak_1", lean(saddle.cloak, twist * 0.5 + saddle.open));
        pose("cloak_2", lean(saddle.cloak * 1.5, saddle.open));
      }
      if (saddle) straddle(saddle);
      else legs.forEach(({ side, index, thigh, shin, toes }) => {
        const angles = stride(distance, index, limbs, amount);
        const [a, b] = [mix(drive - angles.thigh, -SEAT.thigh, sit), mix(drive - angles.thigh - angles.shin, -SEAT.shin, sit)];
        pose(`thigh_${side}`, new THREE.Quaternion().setFromAxisAngle(Z, a).multiply(thigh));
        pose(`calf_${side}`, new THREE.Quaternion().setFromAxisAngle(Z, b).multiply(shin));
        const foot = new THREE.Quaternion().setFromAxisAngle(Z, mix(drive * 0.5 - angles.thigh - angles.shin - angles.foot, 0.9, sit)).multiply(toes);
        pose(`foot_${side}`, foot);
        // the toes stay on the ground while the heel comes up
        pose(`ball_${side}`, new THREE.Quaternion().setFromAxisAngle(Z, -angles.toes * (1 - sit)).multiply(foot));
      });
      if (wanted.hands) {
        for (const side of ["near", "far"] as const) {
          const told = wanted.hands[side];
          reachFor(side, told.at, told.tool, 0, Math.max(told.shut, 0), 0, told);
        }
        return;
      }
      // a far hand resting on the same pole closes round it too
      const [df, du] = [wanted.far[0] - wanted.near[0], wanted.far[1] - wanted.near[1]];
      const shares = arms.near.holds && !arms.far.holds && Math.abs(df * Math.cos(wanted.tool) - du * Math.sin(wanted.tool)) < 0.02 * height;
      reachFor("near", wanted.near, wanted.tool, Math.max(palms, wanted.wave ?? 0), Number(arms.near.holds), wanted.grip);
      // the pole is wherever the near hand really got to
      const at = arms.near.grip.position;
      if (shares) reachFor("far", along([-at.x, at.y, at.z - (joint(`upperarm_r`).now.z * 0.45 - 0.05) * unit], wanted.tool, Math.hypot(df, du)), wanted.tool, palms, 1);
      else reachFor("far", wanted.far, 0, palms, Number(arms.far.holds));
    },
    give(side, thing) {
      arms[side].grip.clear();
      arms[side].holds = thing !== null;
      if (thing) arms[side].grip.add(thing);
    },
    wall(z) { wall = z; },
    open(side, isOpen) { arms[side].isOpen = isOpen; },
    grips: { near: arms.near.grip, far: arms.far.grip },
  };
}

const mixed = (a: number, b: number): number => (a + b) / 2;
