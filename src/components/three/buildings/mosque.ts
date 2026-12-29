import * as THREE from "three";
import type { Kit } from "../kit";
import type { Part } from "../matter";
import { panes as mergePanes } from "./glow";
import { courses, flatSpot, raise, type Built } from "./masonry";
import { archBand, archLine, block, part, pierced, plain, turned, type Flat, type Opening } from "./shapes";

/** A great mosque of Baghdad across the water: two golden domes, four golden minarets, and an arcade of tiled brick. */
const HALF = 2.35;
const WALL = 0.86;
const FACE = "#c2a071";
const BLUE = "#1d4f8f";
const TURQUOISE = "#1f8a91";
const GILT = "#e2aa55";

/** An onion: swelling a little past its drum, then drawn up to a point. */
const onion = (radius: number, height: number, from: number, steps: number): Flat[] =>
  Array.from({ length: steps + 1 }, (_, i): Flat => {
    const t = i / steps;
    const swell = Math.sin(Math.PI * (0.36 + t * 0.64)) ** 0.78 * 1.12;
    // courses of gilded tiles catch the light one by one
    return [radius * Math.min(swell, 1.09) * (1 + (i % 2) * 0.004) * (t > 0.88 ? 1 - ((t - 0.88) / 0.12) ** 2 * 0.35 : 1), from + height * (t + 0.09 * t ** 6)];
  });

/** Balls and a crescent on a rod. */
function finial(x: number, y: number, z: number, size: number): Part[] {
  const rod: Flat[] = [[0.03, 0], [0.012, 0.05], [0.045, 0.1], [0.045, 0.13], [0.012, 0.18], [0.03, 0.22], [0.03, 0.24], [0.009, 0.28], [0.006, 0.36]];
  return [
    part(turned(rod.map(([r, up]): Flat => [r * size, up * size]), 10, { x, y, z }), "gold", GILT),
    part(new THREE.TorusGeometry(0.07 * size, 0.014 * size, 6, 16, Math.PI * 1.5).rotateZ(-Math.PI * 0.25).translate(x, y + 0.43 * size, z), "gold", GILT),
  ];
}

function dome(x: number, z: number, radius: number, base: number, around: number): Part[] {
  const windows = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return part(archBand(radius * 0.24, 0.17, "pointed", 0.014, 0.02, {}, 4).translate(0, base + 0.06, radius * 0.985).rotateY(a).translate(x, 0, z), "gold", GILT);
  });
  const top = base + 0.32;
  return [
    part(turned([[radius * 1.06, base - 0.06], [radius * 1.06, base], [radius, base + 0.01], [radius, base + 0.27], [radius * 1.05, base + 0.285], [radius * 1.05, top]], around, { x, z }), "glaze", BLUE),
    part(turned([[radius * 1.02, base + 0.245], [radius * 1.07, base + 0.255], [radius * 1.07, base + 0.285], [radius * 1.02, base + 0.3]], around, { x, z }), "gold", GILT),
    ...windows,
    part(turned(onion(radius, radius * 1.75, top, 30), around, { x, z }), "gold", GILT),
    ...finial(x, top + radius * 1.88, z, 0.9),
  ];
}

function minaret(x: number, z: number, tall: number, around: number): Part[] {
  const r = 0.088;
  const balcony = tall * 0.66;
  const flare = (at: number, wide: number): Flat[] => [[r * 0.94, at - 0.14], [r * 1.12, at - 0.1], [r * 1.12, at - 0.085], [r * 1.36, at - 0.05], [r * 1.36, at - 0.035], [r * wide, at], [r * wide, at + 0.02], [r * (wide - 0.12), at + 0.02], [r * (wide - 0.12), at + 0.075], [r * wide, at + 0.075], [r * wide, at + 0.09], [r * 0.8, at + 0.09]];
  const posts = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return part(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 5).translate(x + Math.sin(a) * r * 0.78, tall - 0.12, z + Math.cos(a) * r * 0.78), "gold", GILT);
  });
  // slanting bands of tile wind up the shaft
  const bands = [0, 1].map((k) => part(turned([[r * 1.012, balcony * (0.42 + k * 0.26)], [r * 1.05, balcony * (0.43 + k * 0.26)], [r * 1.05, balcony * (0.47 + k * 0.26)], [r * 1.012, balcony * (0.48 + k * 0.26)]], around, { x, z }), "glaze", k ? BLUE : TURQUOISE));
  return [
    part(turned([[r * 1.35, 0], [r * 1.35, WALL * 0.9], [r * 1.12, WALL], [r, WALL + 0.05], [r * 0.94, balcony]], around, { x, z }), "clay", FACE),
    ...bands,
    part(turned(flare(balcony, 1.85), around, { x, z }), "gold", GILT),
    part(turned([[r * 0.8, balcony + 0.02], [r * 0.76, tall - 0.22], [r * 1.1, tall - 0.21], [r * 1.1, tall - 0.18], [r * 0.4, tall - 0.18]], around, { x, z }), "gold", GILT),
    ...posts,
    part(turned([[r * 0.35, tall - 0.2], [r * 0.35, tall - 0.02]], 10, { x, z }), "gold", GILT),
    part(turned([[r * 1.15, tall - 0.03], [r * 1.15, tall], ...onion(r * 0.98, r * 2.3, tall, 10)], around, { x, z }), "gold", GILT),
    ...finial(x, tall + r * 2.45, z, 0.55),
  ];
}

export async function makeMosque(kit: Kit, turn = 0): Promise<Built & { readonly glow: THREE.BufferGeometry }> {
  const around = kit.small ? 18 : 36;
  const bays = 4;
  const each = (HALF - 0.62) / bays;
  const openings: Opening[] = [-1, 1].flatMap((hand) => Array.from({ length: bays }, (_, i): Opening => ({ x: hand * (0.62 + each * (i + 0.5)), y: 0.12, width: each * 0.62, height: 0.52, kind: "pointed", steps: 6 })));
  const portal: Opening = { x: 0, y: 0.06, width: 0.66, height: 1.16, kind: "pointed", steps: 10 };
  const panes = [...openings, { ...portal, width: 0.34, height: 0.62 }].map(({ x, y = 0, width, height }, i, { length }) =>
    new THREE.ShapeGeometry(new THREE.Shape(archLine(width, height, "pointed", 6).map(([px, py]) => new THREE.Vector2(x + px, y + py)))).translate(0, 0, i === length - 1 ? -0.155 : -0.075));
  const drumLights = [-0.98, 0.98].flatMap((x) => [-2, -1, 0, 1, 2].map((k) => new THREE.PlaneGeometry(0.05, 0.12).translate(0, 1.19, 0.47).rotateY((k / 12) * Math.PI * 2).translate(x, 0, -0.95)));
  const glow = mergePanes([...panes, ...drumLights], 0.62);

  const frames = openings.flatMap(({ x, y = 0, width, height }) => [
    part(archBand(width, height, "pointed", 0.022, 0.018, { x, y }, 6), "glaze", TURQUOISE),
    part(pierced([[-each * 0.46, 0], [each * 0.46, 0], [each * 0.46, height + 0.09], [-each * 0.46, height + 0.09]], [{ x: 0, y: 0.002, width: width + 0.045, height: height + 0.02, kind: "pointed", steps: 6 }], 0.008, { x, y, z: 0.012 }), "glaze", BLUE),
  ]);
  const merlons = Array.from({ length: 35 }, (_, i) => (i - 17) * 0.134).filter((x) => Math.abs(x) > 0.56).map((x) => part(pierced([[-0.045, 0], [0.045, 0], [0.045, 0.05], [0, 0.1], [-0.045, 0.05]], [], 0.05, { x, y: WALL + 0.09, z: 0 }), "clay", FACE));
  const parts: Part[] = [
    part(pierced(plain(HALF * 2, WALL), openings, 0.1), "clay", FACE),
    part(block(HALF * 2, WALL, 1.9, { z: -1.12 }, 0.3), "clay", "#a98a60"),
    part(block(HALF * 2 + 0.04, 0.05, 0.12, { y: WALL, z: -0.05 }), "glaze", BLUE),
    part(block(HALF * 2 + 0.08, 0.04, 0.14, { y: WALL + 0.05, z: -0.05 }), "clay", FACE),
    ...frames,
    ...merlons,
    // the high gate in the middle, framed in tiles
    part(pierced(plain(1.08, 1.5), [portal], 0.2, { z: 0.1 }), "clay", FACE),
    part(block(1.08, 1.5, 0.3, { z: -0.33 }), "clay", "#8f7350"),
    part(pierced(plain(0.98, 1.4), [{ ...portal, y: 0.002, width: 0.74, height: 1.24 }], 0.012, { z: 0.112, y: 0.05 }), "glaze", BLUE),
    part(archBand(0.66, 1.16, "pointed", 0.03, 0.03, { y: 0.06, z: 0.1 }, 10), "gold", GILT),
    part(archBand(0.36, 0.64, "pointed", 0.03, 0.03, { y: 0.06, z: -0.18 }, 8), "glaze", TURQUOISE),
    part(block(1.16, 0.06, 0.3, { y: 1.5, z: -0.02 }), "glaze", BLUE),
    part(block(1.2, 0.035, 0.32, { y: 1.56, z: -0.02 }), "gold", GILT),
    ...[-0.56, 0.56].flatMap((x) => [part(turned([[0.045, 0], [0.045, 1.62], [0.06, 1.64], [0.06, 1.68], ...onion(0.05, 0.12, 1.68, 6)], 12, { x, z: 0.08 }), "clay", FACE)]),
    ...dome(-0.98, -0.95, 0.47, 1.06, around),
    ...dome(0.98, -0.95, 0.47, 1.06, around),
    part(block(3.1, 0.16, 1.2, { y: WALL, z: -0.95 }, 0.3), "clay", FACE),
    ...([[-1.86, -0.35, 2.75], [1.86, -0.35, 2.75], [-1.62, -1.7, 2.6], [1.62, -1.7, 2.6]] as const).flatMap(([x, z, tall]) => minaret(x, z, tall, Math.round(around * 0.6))),
    part(block(HALF * 2 + 0.3, 0.07, 0.5, { z: 0.1 }, 0.3), "stone", "#8e8268"),
  ];
  const isWall = (x: number, y: number) => y > 0.68 && y < WALL && Math.abs(x) > 0.56;
  const stones = courses([HALF * 2, WALL], [0.1, 0.038, 0.008], flatSpot(-HALF, 0, isWall), 61);
  const built = await raise(kit, { parts, laid: [{ stones, stuff: "clay", tints: ["#a88659", "#d6b88a"] }], turn });
  return { ...built, glow };
}
