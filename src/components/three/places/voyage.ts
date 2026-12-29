import * as THREE from "three";
import { roles } from "@/lib/content";
import { ramp } from "@/lib/frame";
import { makeSailboat, reflect } from "../buildings/boat";
import { makeCtesiphon } from "../buildings/ctesiphon";
import { makeGlow } from "../buildings/glow";
import { makeHatra } from "../buildings/hatra";
import { makeMalwiya } from "../buildings/malwiya";
import type { Built } from "../buildings/masonry";
import { makeMosque } from "../buildings/mosque";
import { makeMudhif } from "../buildings/mudhif";
import { makeGrove, type Grove, type PalmSpot } from "../buildings/palm";
import { sink } from "../buildings/sink";
import { loadProps } from "../cutout";
import { along, makeFigure, mixPose, type Pose, type Reach } from "../figure";
import { makeDust, mix, nextFrame, type Kit, type MakePlace } from "../kit";
import { journey } from "../perform";
import { float, makeRiver, type Floating } from "../river";
import { FLOOR, makeRoom } from "../room";
import { makeBank } from "./riverbank";

/** Down the rivers of Iraq in a round boat: one landmark for each job, and Baghdad at the end. */
const LEG = 9.5;
const STATION = 2.4;
/** Under way, the eye runs ahead of the boat, so his stroke is seen whole. */
const LEAD = 1.35;
/** Where the land begins, and how far back the night is. */
const SHORE = -1.35;
const NIGHT = -8.5;

interface Landmark {
  readonly make: (kit: Kit, turn: number) => Promise<Built>;
  /** Turned a little, so its depth is seen; `z` is its front. */
  readonly turn: number;
  readonly x: number;
  readonly z: number;
  /** Half the width of the ground it stands on. */
  readonly half: number;
}
const LANDMARKS: Readonly<Record<string, Landmark>> = {
  malwiya: { make: makeMalwiya, turn: 0.32, x: -0.55, z: -3.95, half: 2.3 },
  ctesiphon: { make: makeCtesiphon, turn: 0.2, x: -0.55, z: -2.5, half: 3.3 },
  hatra: { make: makeHatra, turn: 0.2, x: -0.5, z: -2.95, half: 3 },
  mudhif: { make: makeMudhif, turn: 0.5, x: -0.3, z: -2.6, half: 2.3 },
};

/** Palms fill the ground between two landmarks: near ones tall, far ones small and pale. */
const GROVE: readonly (readonly [x: number, z: number, height: number, turn: number])[] = [
  [3.75, -2.5, 3.5, 0.4], [4.55, -2.0, 2.7, 2.2], [5.35, -2.9, 3.9, 4.1], [4.2, -4.4, 3.3, 1.2], [6.0, -4.9, 3.1, 5.2], [3.3, -6.6, 3.0, 3.1], [5.2, -6.9, 2.7, 0.9],
];

/** The closing view. From high above the river, as a bird sees it. */
const SHOT = { turn: 0.36, near: 1.05, eye: 5.6, look: -0.9, at: 1.2, roll: -0.03 } as const;

/** One pull of the paddle for each boat length covered. */
const PULL = 1.9;
/** The boat: half its length and breadth at the waterline, how deep it sits, and how high its floor is. */
const HULL = { long: 1.05, broad: 0.775, deep: 0.1, floor: 0.14, z: 0.55 } as const;

/** The people and their things press a flat shadow on a wall behind them: their only ShaderMaterial. */
const hideWallShadow = (thing: THREE.Object3D): void =>
  thing.traverse((one) => { if (one instanceof THREE.Mesh && one.material instanceof THREE.ShaderMaterial) one.visible = false; });

export const makeVoyage: MakePlace = async (kit) => {
  const names = roles.map(({ landmark }) => landmark.name);
  const end = names.length * LEG;
  const [room, man, prop] = await Promise.all([makeRoom(kit, undefined, { wall: NIGHT, ledge: null }), makeFigure(kit, "scholar", 2.75), loadProps(kit)]);
  const { scene, camera } = room;
  await nextFrame();
  const river = makeRiver(kit, NIGHT, 6, SHORE);
  const [world, below] = [new THREE.Group(), new THREE.Group()];
  world.position.y = below.position.y = FLOOR;
  await nextFrame();
  const bank = makeBank(kit, {
    from: -13, to: end + 13, shore: SHORE, back: NIGHT + 0.2,
    trodden: [...names.map((name, i) => [i * LEG + LANDMARKS[name].x, LANDMARKS[name].half] as const), [end - 0.4, 2.8]],
  });
  world.add(bank.group);
  below.add(bank.below);
  /** Stands a building on the bank, with its likeness upside down in the water. */
  const settle = (built: Built, x: number, z: number, turn: number, glow?: THREE.BufferGeometry) => {
    for (const mirrored of [false, true]) {
      const thing = built.copy(mirrored);
      if (glow) thing.add(makeGlow(kit, glow));
      const up = bank.heightAt(x, z) - 0.02;
      thing.position.set(x, mirrored ? -up : up, z);
      thing.rotation.y = turn;
      (mirrored ? below : world).add(thing);
    }
  };
  for (const [i, name] of names.entries()) {
    const { make, turn, x, z } = LANDMARKS[name];
    await nextFrame();
    settle(await make(kit, turn), i * LEG + x, z, turn);
  }
  await nextFrame();
  const mosque = await makeMosque(kit, 0.12);
  settle(mosque, end - 0.4, -2.9, 0.12, mosque.glow);
  const groves: Grove[] = [];
  for (let i = 0; i < names.length + 2; i++) {
    await nextFrame();
    const spots = GROVE.slice(0, kit.small ? 5 : undefined).map(([x, z, height, turn], k): PalmSpot => {
      const at = (i - 1) * LEG + x + Math.sin(i * 2.3 + k) * 0.18;
      return { x: at, z, y: bank.heightAt(at, z) - 0.03, height: height * (0.94 + 0.12 * Math.sin(i * 1.7 + k * 2.1)), turn: turn + i };
    });
    const grove = makeGrove(kit, spots);
    world.add(grove.group);
    below.add(grove.below);
    groves.push(grove);
  }
  await nextFrame();

  const sails = [0.52, 2.5].map((leg) => {
    const [sail, image] = [makeSailboat(kit), makeSailboat(kit)];
    scene.add(sail);
    river.below.add(image);
    return { sail, image, x: leg * LEG };
  });
  const boat = new THREE.Group();
  const [hull, image] = [0, 1].map(() => prop("quffa", 2.5, [0.5, 0.75]));
  hull.position.z = 0.1;
  const boatBelow = new THREE.Group();
  image.position.z = 0.1;
  boatBelow.add(image);
  river.below.add(boatBelow);
  boat.add(hull, man.group);
  const paddle = prop("paddle", 0.3, [0.5, 0.36]);
  /** From his near hand down to the tip of the blade. */
  const reach = -new THREE.Box3().setFromObject(paddle).min.y;
  // out here there is no wall for a shadow to fall on
  for (const thing of [hull, image, man.group, paddle]) hideWallShadow(thing);
  man.give("near", paddle);
  const dust = makeDust(kit, "#ffc46b");
  scene.add(world, river.mesh, boat, dust.points);
  await sink(river, camera, below);

  return {
    scene,
    camera,
    update(view) {
      const { time } = view;
      const position = view.progress * names.length;
      const { travelled, moving } = journey(position, LEG);
      world.position.x = below.position.x = -travelled;
      room.travel(travelled);
      groves.forEach(({ group, below: image, update }, i) => {
        group.visible = image.visible = Math.abs((i - 1) * LEG + 4.6 - travelled) < LEG * 1.6;
        if (group.visible) update(time);
      });
      const x = room.entrance(view, STATION) - LEAD * ramp(Math.abs(position - Math.round(position)), 0.14, 0.44);
      const rowing = Math.max(moving, ramp(STATION - room.entrance(view, STATION), 0, 0.5));

      // others sail the other way, with the wind behind them
      const passing = sails.map(({ sail, image: under, x: from }): Floating => {
        const place = { x: from - travelled - ((time * 0.05) % 1.5), z: -0.78, long: 0.6, broad: 0.22 };
        float(sail, place, time, travelled, 0.03);
        sail.visible = Math.abs(place.x) < 9;
        reflect(sail, under, FLOOR);
        return { ...place, push: sail.visible ? 0.45 : 0 };
      });

      // The stroke. The blade goes in ahead of the boat, stays where it is in the water while the boat passes it, and swings forward again in the air.
      const stroke = (((travelled + x) / PULL) % 1 + 1) % 1;
      const PUSH = 0.5;
      const under = stroke < PUSH;
      const t = under ? stroke / PUSH : (stroke - PUSH) / (1 - PUSH);
      const smooth = t * t * (3 - 2 * t);
      const lift = Math.sin(Math.PI * t);
      const place: Floating = { x, z: HULL.z + 0.1, long: HULL.long, broad: HULL.broad, push: 0.3 + rowing * 0.7 };
      float(boat, place, time, travelled, HULL.deep);
      boat.position.z = HULL.z;
      // each pull lifts the bow a little and settles it again
      boat.rotation.z += (under ? lift : 0) * 0.022 * rowing;
      reflect(boat, boatBelow, FLOOR);
      const facing = mix(1, -1, rowing);
      man.face(facing);
      man.group.position.set(0.2 * rowing, HULL.floor, 0);

      const looking: Pose = { near: [0.42, 1.2], far: [0.42, 1.68], tool: 0, lean: 0.02, look: -0.08 };
      const water = HULL.deep - HULL.floor;
      const tip: Reach = [under ? mix(1.62, 1.12, t) : mix(1.12, 1.62, smooth), water + (under ? -0.1 - 0.16 * lift : -0.1 + 0.42 * lift)];
      // the pole leans back as the boat comes past the blade
      const tool = under ? mix(-0.5, 0.02, t) : mix(0.02, -0.5, smooth);
      const near: Reach = [tip[0] + Math.sin(tool) * reach, tip[1] + Math.cos(tool) * reach, 0.1];
      const pulling: Pose = { near, far: along(near, tool, 0.42), tool, lean: under ? mix(0.36, 0.06, t) : mix(0.06, 0.36, smooth), look: -0.05, sit: 1 };
      man.act(mixPose(looking, pulling, rowing), { distance: 0, amount: 0, time });
      const blade = x + man.group.position.x + 1.62 - stroke * PULL;
      river.update(view, travelled, [place, ...passing], rowing > 0.5 ? { x: blade, z: HULL.z + 0.12, age: stroke * 1.5 } : undefined);
      room.frame(view, SHOT);
      dust.update(view, 0, 0);
    },
  };
};
