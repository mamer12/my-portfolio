import * as THREE from "three";
import { loadProps } from "../cutout";
import { makeDust, mix, type Kit, type MakePlace, type View } from "../kit";
import { hideWallShadow, matter, merge } from "../matter";
import { makePlaque } from "../plaque";
import { dune } from "../props/sky";
import { makeRider } from "../rider";
import { FLOOR, makeRoom } from "../room";
import { makeSparks } from "../sparks";
import { WORDS, shotAt, smooth, wordAt, type Shot } from "../verse-time";

/** Al-Mutanabbi. Every word of his line happens as it is read: scripts and times are in verse-time.ts. */

/** The track he rides on, in front of the dunes, and where along it he stops: on a wide screen and on a phone. */
const TRACK = 0.42;
const STOP = { wide: 1.5, phone: 0.32 } as const;
/** He rides along a bank of sand this high: on the ledge itself his hooves would be lost in the dark at the foot of the screen. */
const BANK = 0.42;
const SAND = "#c79a5e";
/** The crescent: where it hangs once it has risen. */
const MOON = { away: 3.6, wide: 0.46, at: [2.5, 1.72], phone: [-0.72, 1.02] } as const;

/** Dunes, the farthest first: how far back, how wide and high, where the middle is, and how much of the night is on them. */
const DUNES = [
  { z: -1.42, wide: 11, high: 1.02, at: 2.6, tint: "#5d5268", from: 0.9 },
  { z: -1.12, wide: 9, high: 0.78, at: -1.6, tint: "#86685c", from: -0.8 },
  { z: -0.8, wide: 7.4, high: 0.56, at: 3.3, tint: "#b98c58", from: 0.6 },
] as const;

/** Views: when, how far round to the right, how far away, where along the stage it looks, height of the eye, height it looks at, tilt. */
const SHOTS: Readonly<Record<"wide" | "phone", readonly Shot[]>> = {
  wide: [
    [0, 0, 9.6, 0.1, 0.1, 0, 0],
    [0.045, 0.02, 9.6, 0.1, 0.0, 0.02, 0],
    [0.1, 0.12, 9.2, 0.35, -0.8, 0.2, 0.014],
    [0.15, 0.12, 9.2, 0.35, -0.8, 0.16, 0.014],
    [0.21, -0.05, 9.9, 0.15, 0.0, 0.2, 0],
    [0.28, -0.05, 9.9, 0.15, 0.0, 0.2, 0],
    [0.35, 0.03, 10.1, 0.25, 0.55, 0.0, 0],
    [0.44, 0.3, 7.7, 0.75, 0.3, 0.32, 0],
    [0.475, 0.3, 7.7, 0.75, 0.3, 0.32, 0],
    [0.53, 0.32, 6.5, 1.15, 0.42, 0.55, 0.012],
    [0.6, 0.3, 6.6, 1.12, 0.1, 0.62, 0.02],
    [0.65, 0.2, 7.9, 0.75, 0.2, 0.32, 0],
    [0.725, 0.16, 8.3, 0.6, -0.35, 0.34, -0.012],
    [0.8, 0.28, 7.6, 0.85, 0.5, 0.36, 0],
    [0.9, 0.32, 7.3, 0.78, 0.7, 0.5, 0],
    [0.965, 0.32, 7.3, 0.78, 0.7, 0.5, 0],
    [1, 0.27, 8.4, 0.62, -0.25, 0.22, 0.014],
  ],
  phone: [
    [0, 0, 15.6, 0.72, 0.1, 0, 0],
    [0.1, 0.06, 15.2, 0.72, -0.3, 0.05, 0],
    [0.3, 0, 15.4, 0.72, 0.1, 0.05, 0],
    [0.44, 0.16, 13.2, 0.72, 0.2, 0.32, 0],
    [0.53, 0.2, 11.6, 0.95, 0.3, 0.5, 0],
    [0.6, 0.2, 11.6, 0.95, 0.2, 0.55, 0],
    [0.715, 0.1, 13.6, 0.72, 0.1, 0.35, 0],
    [0.8, 0.14, 13, 0.7, 0.4, 0.42, 0],
    [0.9, 0.14, 12.9, 0.76, 0.6, 0.45, 0],
    [0.965, 0.14, 12.9, 0.76, 0.6, 0.45, 0],
    [1, 0.14, 14.1, 0.72, 0.1, 0.2, 0],
  ],
};

/** The bank of sand he rides on: level under the hooves, drifted against the wall, and running down to the edge of the ledge. */
function makeSand(kit: Kit): THREE.Mesh {
  const [wide, back, front] = [15, -1.58, 0.95];
  const ground = new THREE.PlaneGeometry(wide, 1, 170, 44).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  const at = ground.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i);
    const z = back + at.getZ(i) * (front - back);
    const edge = front - 0.03 - 0.05 * (Math.sin(x * 2.3) * 0.5 + Math.sin(x * 5.1 + 1) * 0.3 + 0.8);
    const fall = smooth(edge - z, 0, 0.24);
    const drift = (Math.sin(x * 1.3 + z * 2) * 0.5 + Math.sin(x * 3.1 - z * 3.4 + 1) * 0.25 + 0.75) * 0.07 * smooth(TRACK - 0.25 - z, 0, 0.7);
    const ripple = Math.sin(x * 34 + Math.sin(z * 5 + x * 2) * 1.5) * 0.003;
    at.setXYZ(i, x, (BANK + drift + ripple) * fall, z);
  }
  ground.computeVertexNormals();
  const sand = new THREE.Mesh(merge([{ geometry: ground, stuff: "clay", tint: SAND }]), matter(kit));
  sand.position.set(1, FLOOR, 0);
  return sand;
}

const makeDunes = (kit: Kit): readonly THREE.Mesh[] =>
  DUNES.map(({ wide, high, tint, z }, i) => {
    // no deeper than the room between one dune and the next
    const ridge = new THREE.Mesh(merge(dune(wide, high, i).map((part) => ({ ...part, geometry: part.geometry.scale(1, 1, 0.3 / (wide * 0.15)), tint }))), matter(kit));
    ridge.position.z = z;
    return ridge;
  });

/** The page can light the word that is spoken of: data-word on the section, 0 to 8. */
function makeTeller(): (word: number) => void {
  let said = -1;
  return (word) => {
    if (word === said) return;
    said = word;
    document.getElementById("poem")?.setAttribute("data-word", String(word));
  };
}

/** The foot of the page is dark behind the words: on a wide screen everything is seen a little higher. */
const LOW = 0.2;
function frame(camera: THREE.PerspectiveCamera, { progress, tall, x, y }: View): void {
  const [wide, phone] = [shotAt(progress, SHOTS.wide), shotAt(progress, SHOTS.phone)];
  const [, turn, away, along, eye, look, roll] = wide.map((value, i) => mix(value, phone[i], tall));
  camera.position.set(along + Math.sin(turn) * away + x * 0.5, eye - y * 0.3, Math.cos(turn) * away);
  camera.lookAt(along, look - LOW * (1 - tall), 0);
  camera.rotateZ(roll);
}

export const makeVerse: MakePlace = async (kit) => {
  const [plaque, room, rider, prop] = await Promise.all([makePlaque(kit), makeRoom(kit, undefined, { lampFixed: true }), makeRider(kit, 2.55, FLOOR + BANK), loadProps(kit, 0.3)]);
  const { scene, camera, lamp } = room;
  const moon = prop("moon", MOON.wide);
  hideWallShadow(moon); // it hangs in the sky
  const dunes = makeDunes(kit);
  const dust = makeDust(kit, "#ffb85c");
  const few = kit.small ? 0.5 : 1;
  const spread = (i: number, by: number) => (i * by) % 1;
  const stars = makeSparks(kit, { count: Math.round(190 * few), place: (i) => [spread(i, 0.7548777) * 13 - 6, spread(i, 0.5698403) * 5.2 - 0.6, -1.56], colour: "#cfe0ff", size: 150, rays: 0.5 });
  const drift = makeSparks(kit, { count: Math.round(520 * few), place: (i) => [spread(i, 0.7548777) * 18 - 9, FLOOR + BANK + 0.03 + spread(i, 0.5698403) ** 2.5 * 0.5, spread(i, 0.3819) * 1.9 - 1.1], colour: "#8a6034", size: 105, rush: 0.75 });
  const spark = makeSparks(kit, { count: 1, place: () => [0, 0, 0], colour: "#fff3d6", size: 800, rays: 1.2 });
  rider.group.add(spark.points);
  scene.add(plaque.mesh, rider.group, dust.points, makeSand(kit), moon, ...dunes, stars.points, drift.points);
  const sun = scene.children.find((thing): thing is THREE.DirectionalLight => thing instanceof THREE.DirectionalLight);
  const [day, dusk] = [new THREE.Color("#ffe3bd"), new THREE.Color("#9db4f2")];
  const [warm, clear] = [new THREE.Color("#ffd3a0"), new THREE.Color("#ffd9b4")];
  const tell = makeTeller();
  let before: number | null = null;
  let effort = 0;

  /** Night falls with the word for it: the sun goes blue and low, the lamp by his side stays. */
  const light = ({ progress: p, tall, x, y }: View, stop: number) => {
    const night = smooth(p, WORDS[1] - 0.01, WORDS[1] + 0.06);
    if (sun) {
      sun.intensity = mix(3.4, 1.6, night);
      sun.color.lerpColors(day, dusk, night);
    }
    scene.environmentIntensity = mix(0.75, 0.42, night);
    lamp.color.lerpColors(warm, clear, night);
    lamp.intensity = mix(15, 21, night);
    lamp.position.set(stop + mix(1.5, 1.2, tall) + x * 2, 0.3 - y, 2.3);
    stars.points.visible = night > 0;
    // it climbs in from beyond the edge of the picture, on the arc a moon takes, and never crosses the horse
    const risen = smooth(p, WORDS[1] + 0.005, WORDS[1] + 0.085);
    moon.position.set(mix(MOON.at[0], MOON.phone[0], tall) + (1 - risen) * MOON.away, mix(MOON.at[1], MOON.phone[1], tall) - (1 - risen) ** 2 * 0.9, -1.5);
    moon.visible = p > WORDS[1];
    return night;
  };

  /** The dunes slide apart from behind him and rise. */
  const spreadDunes = (p: number, tall: number) =>
    dunes.forEach((ridge, i) => {
      const { high, at, from } = DUNES[i];
      const far = DUNES.length - 1 - i;
      const open = smooth(p, WORDS[2] - 0.012 + far * 0.012, WORDS[2] + 0.05 + far * 0.014);
      const grown = mix(0.16, 1, open);
      ridge.scale.set(mix(0.75, 1, open), grown, 1);
      ridge.position.x = mix(from, at, open) * mix(1, 0.6, tall);
      ridge.position.y = FLOOR + BANK - 0.03 + (high / 2) * grown;
    });

  return {
    scene,
    camera,
    update(view) {
      const { progress: p, tall, time, delta } = view;
      plaque.mesh.scale.setScalar(mix(0.62, 0.445, tall));
      plaque.mesh.position.set(mix(-1.72, 0.72, tall), mix(0.98, 2.2, tall), mix(-0.9, -0.6, tall));
      plaque.update(p, time, tall);
      // he follows the seal in and stops
      const stop = mix(STOP.wide, STOP.phone, tall);
      const x = room.entrance(view, stop) - (view.seal ? 0.4 * smooth(stop - room.entrance(view, stop), 0, 0.6) : 0);
      const moved = before === null ? 0 : x - before;
      before = x;
      // a hoof is where the ground covered puts it, forward or back; it only comes down when he has stopped
      const pace = delta > 0 ? Math.min(Math.abs(moved) / delta / 0.12, 1) : 0;
      effort += (pace - effort) * (1 - Math.exp(-delta * 5));
      rider.group.scale.x = -1;
      rider.group.position.set(x, FLOOR + BANK, TRACK);
      rider.ride(x - stop, effort, time, p, tall);
      spark.points.position.copy(rider.spark.at);
      spark.update(view, rider.spark.bright);
      stars.update(view, light(view, stop));
      spreadDunes(p, tall);
      drift.update(view, smooth(p, WORDS[2] - 0.01, WORDS[2] + 0.06));
      room.frame(view, { turn: 0, near: 1, eye: 0, look: 0, at: 0 });
      frame(camera, view);
      dust.update(view, 0, 0);
      tell(view.seal ? 0 : wordAt(p));
    },
  };
};
