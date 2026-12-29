import * as THREE from "three";
import { ramp } from "@/lib/frame";
import { LETTER } from "@/lib/story";
import { makeSailboat, reflect } from "../buildings/boat";
import { makeHearth, makeKerb, makeTea } from "../buildings/feast";
import { makeFish } from "../buildings/fish";
import { makeGlow } from "../buildings/glow";
import { makePaving } from "../buildings/market";
import { makeMosque } from "../buildings/mosque";
import { makeAdrift, makeFlames } from "../buildings/night";
import { makeGrove } from "../buildings/palm";
import { sink } from "../buildings/sink";
import { loadProps } from "../cutout";
import { makeFigure } from "../figure";
import { makeDust, mix, nextFrame, type MakePlace } from "../kit";
import { perform, type Action } from "../perform";
import { float, makeRiver, type Floating } from "../river";
import { FLOOR, makeRoom } from "../room";
import { makeBank } from "./riverbank";

/** Night on the Tigris. Fish roasts round the fire, golden domes stand across the water, and he waits for a letter. */
const QUAY = -0.95;
const NIGHT = -8.5;
/** Where the far bank begins. */
const SHORE = -4.3;
const SAILING = 9;
/** Where the fire burns. */
const FIRE = -3.5;
/** How far back he passes the fire on his way in. */
const BEHIND = -0.6;
const PAVED = 6;
/** The mosque across the water. */
const DOMES = { x: -5.6, z: -5.3, turn: 0.22 } as const;
const PALMS: readonly (readonly [x: number, z: number, height: number])[] = [
  [-10.6, -5.4, 2.7], [-9.4, -5.9, 3.2], [-8.6, -5.0, 2.4], [-2.7, -5.2, 2.9], [-1.9, -6.0, 3.4], [-0.9, -5.1, 2.5], [0.8, -5.7, 3.1], [2.2, -5.3, 2.7], [3.6, -6, 3.3],
];
/** Fish on their stakes: how far from the fire, how near the eye, and how much each one turns to the heat. */
const ROAST = [[-1.24, 0.3, 0.62], [-0.72, -0.12, 0.34], [0.72, -0.12, -0.34], [1.2, 0.34, -0.58]] as const;

/** The closing view. Down beside the fire, far enough over that the form leaves him in sight. */
const SHOT = { turn: 0.3, near: 0.76, eye: -1.0, look: -0.5, at: -0.62 } as const;

export const makeEvening: MakePlace = async (kit) => {
  const [room, prop, man] = await Promise.all([
    makeRoom(kit, undefined, { wall: NIGHT, ledge: QUAY, light: -3, lampFixed: true }),
    loadProps(kit),
    makeFigure(kit, "scholar", 2.5),
  ]);
  const { scene, camera, lamp } = room;
  // the sun of the other scenes is the moon here
  const moonlight = scene.children.find((one): one is THREE.DirectionalLight => one instanceof THREE.DirectionalLight);
  moonlight?.color.set("#a9bdf0");
  if (moonlight) moonlight.intensity = 1.5;
  lamp.color.set("#ff9548");

  await nextFrame();
  const river = makeRiver(kit, NIGHT, QUAY, SHORE);
  /** Everything here moves over on a phone; `below` is its likeness in the water. */
  const [shore, below] = [new THREE.Group(), new THREE.Group()];
  shore.position.y = below.position.y = FLOOR;
  const stand = (thing: THREE.Object3D, x: number, z: number, y = 0) => {
    thing.position.set(x, y, z);
    shore.add(thing);
    return thing;
  };
  await nextFrame();
  const bank = makeBank(kit, { from: -16, to: 9, shore: SHORE, back: NIGHT + 0.2, trodden: [[DOMES.x, 2.7]] });
  shore.add(bank.group);
  below.add(bank.below);
  await nextFrame();
  const mosque = await makeMosque(kit, DOMES.turn);
  for (const mirrored of [false, true]) {
    const copy = mosque.copy(mirrored);
    copy.add(makeGlow(kit, mosque.glow));
    const up = bank.heightAt(DOMES.x, DOMES.z) - 0.02;
    copy.position.set(DOMES.x, mirrored ? -up : up, DOMES.z);
    copy.rotation.y = DOMES.turn;
    (mirrored ? below : shore).add(copy);
  }
  await nextFrame();
  const grove = makeGrove(kit, PALMS.map(([x, z, height], i) => ({ x, z, y: bank.heightAt(x, z) - 0.03, height, turn: i * 1.9 })));
  shore.add(grove.group);
  below.add(grove.below);
  await nextFrame();

  const paving = await makePaving(kit, PAVED, QUAY + 0.24, 0.94);
  for (let x = -18; x < 12; x += PAVED) stand(paving.copy(), x, 0);
  stand(makeKerb(kit, -14, 9, QUAY + 0.12), 0, 0);
  await nextFrame();
  const [hearth, flames] = [makeHearth(kit), makeFlames(kit)];
  stand(hearth.group, FIRE, 0.15);
  stand(flames.body, FIRE, 0.17, 0.05);
  await nextFrame();
  const fish = makeFish(kit, ROAST.length);
  fish.forEach((one, i) => stand(one, FIRE + ROAST[i][0], ROAST[i][1]));
  await nextFrame();
  stand(makeTea(kit), FIRE - 0.95, 0.68).scale.setScalar(0.92);

  await nextFrame();
  const sails = [0.95, 0.8].map((size) => {
    const [sail, image] = [makeSailboat(kit, size), makeSailboat(kit, size)];
    scene.add(sail);
    river.below.add(image);
    return { sail, image };
  });
  const [letter, letterBelow] = [makeSailboat(kit), makeSailboat(kit)];
  const envelope = prop("envelope", 0.52);
  // tied to the foot of the mast, high enough to be seen over the fish
  envelope.position.set(-0.08, 0.66, 0.4);
  envelope.rotation.set(-0.12, 0, 0.06);
  letter.add(envelope);
  letter.visible = letterBelow.visible = false;
  river.below.add(letterBelow);
  const moon = prop("moon", 0.8);
  const adrift = makeAdrift(kit, QUAY - 0.4, SHORE + 0.3);
  const dust = makeDust(kit, "#ff9d42");
  scene.add(shore, letter, moon, river.mesh, adrift.body, man.group, dust.points);
  const actor = perform(man, room, -1.7);
  const tend: Action = (at, time) => {
    // down by the fire, he turns the nearest fish on its stake
    const down = ramp(at, 0, 0.4);
    return { near: [mix(0.17, 0.52, down), mix(1.2, 0.72, down) + Math.sin(time * 0.6) * 0.015, 0.05], far: [mix(0.1, 0.34, down), mix(1.2, 0.5, down)], grip: 1, tool: 0, sit: down, lean: 0.05 + down * 0.22, look: 0.12 };
  };
  let clock = 0;
  let sent = -1;
  const onLetter = () => { sent = clock; };
  window.addEventListener(LETTER, onLetter);
  await sink(river, camera, below);

  return {
    scene,
    camera,
    update(view) {
      const { time, tall } = view;
      clock = time;
      // on a phone the fire comes to the middle
      const move = tall * 4;
      shore.position.x = below.position.x = move;
      moon.position.set(mix(-3.1, 1.9, tall), mix(1.95, 2.6, tall), NIGHT + 0.5);
      flames.update(time);
      hearth.update(time);
      adrift.update(time);
      grove.update(time);
      // the fire breathes, and all it lights breathes with it; the light shifts a little too
      const flicker = Math.sin(time * 9) * 0.5 + Math.sin(time * 14.3) * 0.35 + Math.sin(time * 3.1) * 0.6;
      lamp.intensity = 11.5 + flicker * 1.3;
      lamp.position.set(FIRE + move + Math.sin(time * 6.1) * 0.02, FLOOR + 0.95 + flicker * 0.03, 1.05);
      river.follow(lamp, moonlight);
      fish.forEach((one, i) => { one.rotation.y = ROAST[i][2] + Math.sin(time * 0.6 + (i === 3 ? 0 : i)) * (i === 3 ? 0.2 : 0.02); });

      const afloat = sails.map(({ sail, image }, i): Floating => {
        const place = { x: 9 - ((time * (0.13 + i * 0.04) + i * 9 + 5.5) % 19), z: -2.5 - i * 0.95, long: 0.6, broad: 0.22 };
        float(sail, place, time, 0, 0.03);
        reflect(sail, image, FLOOR);
        return { ...place, push: 0.45 };
      });
      // a sealed letter leaves with the next boat; the current takes hold of it slowly
      const gone = sent < 0 ? 1 : (time - sent) / SAILING;
      letter.visible = gone < 1;
      const course = { x: mix(-0.8, -9.5, gone * gone * 0.4 + gone * 0.6) + move, z: -1.6, long: 0.62, broad: 0.23 };
      float(letter, course, time, 0, 0.03);
      reflect(letter, letterBelow, FLOOR);
      river.update(view, 0, [...afloat, { ...course, push: letter.visible ? 0.8 : 0 }]);
      actor.update(view, 0, [tend]);
      // he arrives behind the fire and the fish, then comes round to them
      man.group.position.z = mix(BEHIND, man.group.position.z, ramp(man.group.position.x, -2.75, -1.75));
      man.group.position.x += move * 0.85;
      room.frame(view, SHOT);
      dust.update(view, -2, 0);
    },
    leave: () => { sent = -1; },
  };
};
