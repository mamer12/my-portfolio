import * as THREE from "three";
import { projects } from "@/lib/content";
import { ramp } from "@/lib/frame";
import { presence } from "@/lib/gait";
import { makeGlow } from "../buildings/glow";
import { HOUSES, makeHouse } from "../buildings/house";
import { makeAwning, makeLamps, makePaving, makePlinth, makeTable, stallParts, type Awning } from "../buildings/market";
import type { Built } from "../buildings/masonry";
import { makeGrove } from "../buildings/palm";
import { loadProps } from "../cutout";
import { makeFigure, type PersonName, type Pose } from "../figure";
import { makeDust, mix, nextFrame, type Kit, type MakePlace } from "../kit";
import { matter, merge } from "../matter";
import { journey, perform, type Action } from "../perform";
import { FLOOR, makeRoom } from "../room";

/** Al-Mutanabbi Street, Baghdad. He walks past the booksellers; each project plays in a shop window. */
const STRIDE = 7.5;
/** Readers and booksellers: who, where, which way they face, and how tall. */
const CROWD: readonly (readonly [PersonName, number, 1 | -1, number])[] = [
  ["traveller", -2.6, -1, 2.35], ["student", 3.55, -1, 2.5], ["carver", 4.6, 1, 2.45], ["youth", 11.4, -1, 2.2], ["student", 12.4, 1, 2.45], ["traveller", 18.6, 1, 2.35],
];
/** These stand in pairs and talk, one at a time. The rest read. */
const TALKING: ReadonlySet<number> = new Set([1, 2, 3, 4]);
const PLINTH = 0.62;
/** How far along the street someone can still be seen. The eye stands to the right of the middle. */
const IN_SIGHT = { left: 6.9, right: 5.6 } as const;

const SCREEN = [3.05, 1.91] as const;
/** The middle of a window, above the ground. */
const HANGS = 0.12;
/** Length of one stretch of paving. */
const PAVED = 6;
/** How far back the houses stand; every other one a little further. */
const ROW = -1.95;

interface Shop {
  readonly group: THREE.Group;
  readonly screen: THREE.Mesh;
  readonly awning: Awning;
  /** The recording runs only while someone can see it. */
  run(on: boolean): void;
}

function makeShop(kit: Kit, project: (typeof projects)[number], stall: THREE.BufferGeometry): Shop {
  const [w, h] = SCREEN;
  const video = document.createElement("video");
  Object.assign(video, { src: `${project.video}.mp4`, muted: true, loop: true, playsInline: true, preload: "none" });
  const poster = new THREE.TextureLoader().load(project.image);
  poster.colorSpace = THREE.SRGBColorSpace;
  const moving = new THREE.VideoTexture(video);
  moving.colorSpace = THREE.SRGBColorSpace;
  const glass = new THREE.MeshBasicMaterial({ map: poster, toneMapped: false });
  video.addEventListener("playing", () => { glass.map = moving; });
  const group = new THREE.Group();
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass);
  const awning = makeAwning(kit, 3.5);
  awning.group.position.set(0, h / 2 + 0.56, -0.12);
  group.add(new THREE.Mesh(stall, matter(kit)), screen, awning.group);
  kit.fresh.add(poster);
  let running = false;
  return {
    group,
    screen,
    awning,
    run(on) {
      if (on === running) return;
      running = on;
      if (on) video.play().catch(() => { running = false; }); // refused by the browser: the picture stays
      else video.pause();
    },
  };
}

/** The closing view. Looking down the street, past the shop windows. */
const SHOT = { turn: -0.5, near: 0.84, eye: -0.7, look: 0.1, at: -0.35, roll: -0.025 } as const;
export const makeStreet: MakePlace = async (kit) => {
  const [prop, room, man, poet, ...crowd] = await Promise.all([
    loadProps(kit, 0.5),
    makeRoom(kit, undefined, { wall: -5.4 }), makeFigure(kit, "scholar", 3.1),
    makeFigure(kit, "scholar", 2.3, 0.8, true, "small"),
    ...CROWD.map(([name, , , height]) => makeFigure(kit, name, height, 0.8, false, "far")),
  ]);
  const { scene, camera } = room;
  const world = new THREE.Group();
  const stand = (thing: THREE.Group, x: number, z: number, y = FLOOR) => {
    thing.position.set(x, y, z);
    world.add(thing);
    return thing;
  };
  const end = projects.length * STRIDE;
  const houses: (Built & { readonly glow: THREE.BufferGeometry })[] = [];
  for (const [i, style] of HOUSES.entries()) {
    houses.push(await makeHouse(kit, style, i + 3));
    await nextFrame();
  }
  for (let x = -8, i = 0; x < end + 9; i++) {
    const kind = i % HOUSES.length;
    const { width } = HOUSES[kind];
    const house = stand(houses[kind].copy(), x + width / 2, ROW - (i % 2) * 0.35);
    house.add(makeGlow(kit, houses[kind].glow));
    x += width - 0.02;
  }
  const [plinth, table, paving] = await Promise.all([makePlinth(kit, PLINTH), makeTable(kit, 1.3, 5), makePaving(kit, PAVED, -2.4, 0.94)]);
  for (let x = -12; x < end + 12; x += PAVED) stand(paving.copy(), x, 0);
  // the bronze of al-Mutanabbi that stands at the river end of his street
  stand(plinth.copy(), 0.25, -0.45);
  poet.group.position.set(0.25, FLOOR + PLINTH, -0.45);
  world.add(poet.group);
  poet.open("far", true);
  poet.act({ near: [0.72, 2.12], far: [0.12, 1.0], tool: 0, lean: 0, look: -0.08 }, { distance: 0, amount: 0, time: 0 });
  await nextFrame();
  const stall = merge(stallParts(...SCREEN, HANGS - FLOOR));
  await nextFrame();
  const shops = projects.map((project, i) => {
    const shop = makeShop(kit, project, stall);
    shop.group.position.set((i + 1) * STRIDE + 0.05, HANGS, -0.75);
    world.add(shop.group);
    stand(table.copy(), (i + 1) * STRIDE - 0.75, -0.25);
    return shop;
  });
  crowd.forEach((person, i) => {
    person.group.position.set(CROWD[i][1], FLOOR, -0.7);
    person.face(CROWD[i][2]);
    if (!TALKING.has(i)) person.give("near", prop("scroll", 0.5, [0.86, 0.5]));
    world.add(person.group);
  });
  await nextFrame();
  // tables between the shops, for those who only look
  for (const x of [-3.6, 5.2, 12.9]) stand(table.copy(), x, -1.05);
  await nextFrame();
  const lamps = makeLamps(kit, [-1.6, 3.9, 11.2, 18.6].map((x) => [x, 1.98, -1.02] as const), 3.8);
  // date palms of the courtyards behind look over the roofs
  await nextFrame();
  const palms = makeGrove(kit, [-5.6, -1.9, 1.7, 3.3, 7.1, 10.6, 12.5, 16.9, 20.1].map((x, i) => ({ x, z: -4 - (i % 2) * 0.5, y: FLOOR, height: 5.5 + ((i * 7) % 4) * 0.24, turn: i * 2 + 1 })));
  world.add(lamps.group, palms.group);
  const dust = makeDust(kit, "#ffc46b");
  scene.add(world, man.group, dust.points);
  const actor = perform(man, room, 2.35, Array.from({ length: projects.length + 1 }, () => ({ open: true })));
  const show: Action = (at, time) => ({ near: [mix(0.4, 1.05, ramp(at, 0, 0.5)), mix(1.3, 2.35, ramp(at, 0, 0.5)) + Math.sin(time * 1.2) * 0.02], far: [0.16, 1.46], tool: 0, lean: 0.03, look: -0.06 });
  const greet: Action = (at, time) => ({ near: [0.28, mix(1.3, 2.05, ramp(at, 0, 0.6)) + Math.sin(time) * 0.02], far: [0.16, 1.46], tool: 0, lean: 0.12 * ramp(at, 0.1, 0.7), look: 0.06 });
  const ray = new THREE.Raycaster();

  return {
    scene,
    camera,
    pick(pointer) {
      ray.setFromCamera(pointer, camera);
      const hit = ray.intersectObjects(shops.map(({ screen }) => screen), false)[0];
      return hit ? shops.findIndex(({ screen }) => screen === hit.object) + 1 : null;
    },
    leave: () => shops.forEach((shop) => shop.run(false)),
    update(view) {
      const position = view.progress * projects.length;
      const going = journey(position, STRIDE);
      world.position.x = -going.travelled;
      room.travel(going.travelled);
      shops.forEach((shop, i) => shop.run(view.delta > 0 && Math.abs(position - i - 1) < 0.7));
      // each reads or talks in place; only those near enough to be seen are moved
      crowd.forEach((person, i) => {
        const away = CROWD[i][1] - going.travelled;
        person.group.visible = away > -IN_SIGHT.left && away < IN_SIGHT.right;
        if (!person.group.visible) return;
        const h = person.height;
        // odd and even take turns: one speaks with their hand, the other listens and nods
        const turn = ramp(Math.sin(view.time * 0.55 + (i % 2) * Math.PI), -0.1, 0.35);
        const beat = Math.sin(view.time * 3.1 + i) * 0.03 * turn;
        const pose: Pose = TALKING.has(i)
          ? { near: [mix(0.06, 0.24, turn) * h, mix(0.47, 0.62, turn) * h + beat], far: [0.05 * h, 0.47 * h], tool: 0, lean: 0.02 + 0.03 * turn, look: 0.03 + (1 - turn) * Math.max(0, Math.sin(view.time * 1.6)) * 0.08 }
          : { near: [0.22 * h, 0.62 * h, 0.03], far: [0.3 * h, 0.6 * h], tool: 0, lean: 0.03, look: 0.3 + Math.sin(view.time * 0.5) * 0.05 };
        person.act(pose, { distance: 0, amount: 0, time: view.time + i });
      });
      lamps.update(view.time);
      palms.update(view.time);
      shops.forEach(({ awning }, i) => awning.update(view.time, (i + 1) * STRIDE));
      const at = Math.round(position);
      const glance = presence(position, at);
      shops.forEach(({ group }, i) => { group.rotation.y = i + 1 === at ? view.x * 0.12 * glance : 0; });
      actor.update(view, position, [greet, ...projects.map(() => show)], going);
      room.frame(view, SHOT);
      dust.update(view, 0, 0);
    },
  };
};
