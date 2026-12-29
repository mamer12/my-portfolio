import * as THREE from "three";
import type { Kit } from "../kit";
import { matter, merge, type Part } from "../matter";
import { makeGlows, panes } from "./glow";
import { block, chance, drape, part, pick, tube, turned, type Flat, type Point } from "./shapes";

/** What stands round the fire: logs, stones and embers, and tea for after the fish. */
export interface Hearth {
  readonly group: THREE.Group;
  update(time: number): void;
}

function ringOfStones(random: () => number): Part[] {
  return Array.from({ length: 15 }, (_, i) => {
    const a = (i / 15) * Math.PI * 2 + (random() - 0.5) * 0.12;
    const rock = new THREE.SphereGeometry(0.075 + random() * 0.045, 14, 10);
    const place = rock.getAttribute("position");
    const [sx, sy] = [random() * 9, random() * 9];
    for (let k = 0; k < place.count; k++) {
      const [x, y, z] = [place.getX(k), place.getY(k), place.getZ(k)];
      const bump = 1 + 0.16 * Math.sin(x * 38 + sx) * Math.sin(y * 34 + sy) + 0.09 * Math.sin(z * 55 + sx);
      place.setXYZ(k, x * bump * 1.2, y * bump * 0.78, z * bump);
    }
    rock.computeVertexNormals();
    return part(rock.rotateY(random() * 6).translate(Math.cos(a) * 0.5, 0.045, Math.sin(a) * 0.36), "stone", pick(["#6d655a", "#574f46", "#7d7365", "#463e37"], random));
  });
}

/** Each log leans in from the ring to the middle: where, how low, how far up, how long. */
const LOGS = [[0, 0.05, 0.35, 0.66], [2.1, 0.055, 0.4, 0.6], [4.2, 0.05, 0.38, 0.62], [1.1, 0.12, 0.72, 0.5], [3.2, 0.13, 0.8, 0.46], [5.3, 0.12, 0.75, 0.5]] as const;

function logs(random: () => number): Part[] {
  return LOGS.flatMap(([a, low, rise, long], n) => {
    const [cx, cz] = [Math.cos(a), Math.sin(a) * 0.7];
    const at = (t: number): Point => { const r = 0.43 - long * 0.86 * t; return [cx * r, low * 0.6 + rise * 0.42 * t + Math.sin(t * 7 + n) * 0.006, cz * r]; };
    const path = Array.from({ length: 9 }, (_, i) => at(i / 8));
    const thick = 0.047 + (n % 3) * 0.008;
    const knot = (t: number) => thick * (1 + 0.09 * Math.sin(t * 13 + n * 2) - 0.2 * t);
    // the inner end is burnt black
    return [
      part(tube(path.slice(0, 5), (t) => knot(t * 0.5), 9), "wood", pick(["#4d3522", "#5a3d26", "#3f2c1d"], random)),
      part(tube(path.slice(4, 7), (t) => knot(0.5 + t * 0.25) * 1.01, 9), "wood", "#271910"),
      part(tube(path.slice(6), (t) => knot(0.75 + t * 0.25) * 0.98, 9), "wood", "#100a07"),
    ];
  });
}

export function makeHearth(kit: Kit): Hearth {
  const random = chance(19);
  const ash = part(drape(4, 28, (row, column) => { const a = -column * Math.PI * 2; const r = (1 - row) * 0.47; return [Math.cos(a) * r, 0.014 + 0.035 * row + 0.008 * Math.sin(a * 7 + row * 9), Math.sin(a) * r * 0.72]; }), "clay", "#3b332d");
  const count = kit.small ? 26 : 60;
  const embers = makeGlows(kit, panes([new THREE.IcosahedronGeometry(0.02, 0)], 0.05, 1.15), count);
  const [whole, colour] = [new THREE.Matrix4(), new THREE.Color()];
  for (let i = 0; i < count; i++) {
    const [a, r, size] = [random() * Math.PI * 2, Math.sqrt(random()) * 0.3, 0.5 + random() * 0.8];
    whole.makeRotationY(random() * 6).scale(new THREE.Vector3(size, size * 0.7, size)).setPosition(Math.cos(a) * r, 0.045 + (1 - r / 0.3) * 0.05 * random(), Math.sin(a) * r * 0.72);
    embers.setMatrixAt(i, whole);
  }
  const update = (time: number) => {
    // air runs through the bed and wakes them in turn
    for (let i = 0; i < count; i++) {
      const heat = 0.42 + 0.34 * Math.sin(time * 1.3 + i * 2.4) + 0.24 * Math.sin(time * 3.7 + i * 5.1);
      embers.setColorAt(i, colour.setRGB(0.75 + heat * 0.7, 0.25 + heat * 0.42, 0.1 + heat * 0.16));
    }
    if (embers.instanceColor) embers.instanceColor.needsUpdate = true;
  };
  update(0);
  return { group: new THREE.Group().add(new THREE.Mesh(merge([...ringOfStones(random), ...logs(random), ash]), matter(kit)), embers), update };
}

const BRASS = "#c79a52";
const COPPER = "#b8733c";
const TRAY = 0.062;
const POT: readonly Flat[] = [[0.055, 0], [0.062, 0.008], [0.06, 0.018], [0.092, 0.05], [0.106, 0.09], [0.1, 0.13], [0.072, 0.165], [0.05, 0.18], [0.054, 0.19]];
const LID: readonly Flat[] = [[0.056, 0.19], [0.05, 0.203], [0.028, 0.218], [0.011, 0.226], [0.008, 0.236], [0.016, 0.246], [0.012, 0.26], [0, 0.264]];

/** A small waisted glass of tea on its saucer. */
const glass = (x: number, z: number, round: number): Part[] => [
  part(turned([[0, 0.004], [0.05, 0.006], [0.056, 0.014]], round, { x, z, y: TRAY }), "plaster", "#ddd3c0"),
  part(turned([[0, 0.01], [0.024, 0.012], [0.03, 0.03], [0.021, 0.055], [0.028, 0.082]], round, { x, z, y: TRAY }), "glaze", "#8f3510"),
  part(turned([[0.028, 0.082], [0.031, 0.096], [0.0285, 0.096], [0.026, 0.082], [0, 0.081]], round, { x, z, y: TRAY }), "glaze", "#c9b9a2"),
  part(new THREE.TorusGeometry(0.031, 0.0018, 5, 20).rotateX(Math.PI / 2).translate(x, 0.158, z), "gold", BRASS),
];

const STRIPES = ["#7a2a22", "#c2a878", "#2c3f58", "#7a2a22", "#b98a3f", "#35502f", "#7a2a22", "#c2a878", "#2c3f58", "#7a2a22"] as const;

function rug(threads: number): Part[] {
  const [long, deep] = [1.9, 0.86];
  const cloth = STRIPES.map((tint, i) => part(drape(6, 3, (row, column) => { const x = -long / 2 + ((i + column) / STRIPES.length) * long; return [x, 0.016 + 0.004 * Math.sin(x * 9 + row * 5), deep * (0.5 - row)]; }), "cloth", tint));
  const fringe = Array.from({ length: threads }, (_, i) => (i / (threads - 1) - 0.5) * deep).flatMap((z) =>
    [-1, 1].map((hand) => part(tube([[hand * (long / 2), 0.014, z], [hand * (long / 2 + 0.055), 0.008, z + 0.008 * Math.sin(z * 90)]], 0.0045, 3), "cloth", "#d0bf9c")));
  return [...cloth, ...fringe];
}

/** A pot, three glasses, sugar and flat bread, on a brass tray over a woven rug. */
export function makeTea(kit: Kit): THREE.Mesh {
  const round = kit.small ? 16 : 28;
  const loaf = (y: number, turn: number) => part(turned([[0, 0], [0.1, 0.002], [0.116, 0.012], [0.104, 0.024], [0.07, 0.02], [0, 0.017]], round, { x: -0.31, y, z: 0.05, turn, tip: 0.06, scale: [1, 1, 0.78] }), "paper", "#c98f4c");
  const sugar = Array.from({ length: 9 }, (_, i) => part(new THREE.BoxGeometry(0.018, 0.018, 0.018).rotateY(i).translate(0.33 + Math.cos(i * 2.4) * 0.018, 0.09 + (i % 3) * 0.013, -0.06 + Math.sin(i * 2.4) * 0.018), "paper", "#efe7d6"));
  return new THREE.Mesh(merge([
    ...rug(kit.small ? 14 : 34),
    part(turned([[0, 0.05], [0.42, 0.05], [0.45, 0.058], [0.462, 0.078], [0.452, 0.08], [0.436, 0.064], [0, 0.06]], round * 2, { scale: [1, 1, 0.56] }), "gold", BRASS),
    ...[0, 1, 2].map((i) => part(new THREE.SphereGeometry(0.022, 8, 6).translate(Math.cos(i * 2.1) * 0.34, 0.032, Math.sin(i * 2.1) * 0.18), "gold", BRASS)),
    part(turned(POT, round, { x: -0.14, y: TRAY }), "bronze", COPPER),
    part(turned(LID, round, { x: -0.14, y: TRAY }), "bronze", BRASS),
    part(tube([[-0.045, 0.125, 0], [0, 0.14, 0], [0.028, 0.18, 0], [0.04, 0.235, 0], [0.058, 0.25, 0]], (t) => 0.021 - t * 0.011, 9), "bronze", COPPER),
    part(tube([[-0.225, 0.22, 0], [-0.275, 0.225, 0], [-0.295, 0.18, 0], [-0.28, 0.135, 0], [-0.238, 0.12, 0]], 0.009, 7), "bronze", BRASS),
    ...glass(0.1, 0.1, round), ...glass(0.225, 0.02, round), ...glass(0.07, -0.09, round),
    loaf(TRAY, 0), loaf(TRAY + 0.022, 1),
    part(turned([[0.02, 0], [0.034, 0.006], [0.042, 0.032], [0.038, 0.032], [0.03, 0.01], [0, 0.008]], round, { x: 0.33, y: TRAY, z: -0.06 }), "silver", "#c9c4b8"),
    ...sugar,
  ]), matter(kit));
}

/** Worn stones along the edge of the quay, down into the water. Their tops are level with the ground. */
export function makeKerb(kit: Kit, from: number, to: number, z: number): THREE.Mesh {
  const random = chance(37);
  const stones: Part[] = [];
  for (let x = from; x < to; ) {
    const long = 0.55 + random() * 0.35;
    stones.push(part(block(long - 0.012, 0.42, 0.24, { x: x + long / 2, y: -0.4 + random() * 0.008, z }, 0.3), "stone", pick(["#8f8672", "#7f7664", "#9b917c"], random)));
    x += long;
  }
  return new THREE.Mesh(merge(stones), matter(kit));
}
