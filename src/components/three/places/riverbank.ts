import * as THREE from "three";
import type { Kit } from "../kit";
import { matter, merge } from "../matter";
import { shoreAt } from "../river";
import { makeRushes } from "../buildings/palm";
import { chance, drape, part } from "../buildings/shapes";

/** The land along the river: mud at the water, dust above it, and grass where it stays damp. y = 0 is the water. */
export interface Bank {
  readonly group: THREE.Group;
  /** Its rushes, upside down, for the water. */
  readonly below: THREE.Group;
  /** Height of the ground. */
  heightAt(x: number, z: number): number;
}

interface Land {
  /** How far it runs, and where the water ends and the land is out of sight. */
  readonly from: number;
  readonly to: number;
  readonly shore: number;
  readonly back: number;
  /** Bare, trodden ground round a building: its middle and half its width. */
  readonly trodden?: readonly (readonly [x: number, half: number])[];
}

const MUD = new THREE.Color("#33271a");
const DUST = new THREE.Color("#8f7650");
const GRASS = new THREE.Color("#56602f");

export function makeBank(kit: Kit, { from, to, shore, back, trodden = [] }: Land): Bank {
  const heightAt = (x: number, z: number): number => {
    const inland = shoreAt(x, shore) - z;
    const rise = inland < 0 ? inland * 0.5 : 0.13 * (1 - Math.exp(-inland * 2.6));
    return rise + (inland > 0.1 ? 0.018 * Math.sin(x * 2.9 + z * 1.7) + 0.012 * Math.sin(x * 6.1 - z * 3.3) : 0);
  };
  const [rows, columns] = [kit.small ? 10 : 18, Math.round((to - from) * (kit.small ? 2.5 : 5))];
  const ground = merge([part(drape(rows, columns, (row, column) => {
    const x = from + (to - from) * column;
    const edge = shoreAt(x, shore) + 0.3;
    const z = edge + (back - edge) * row ** 1.8;
    return [x, heightAt(x, z), z];
  }), "clay", "#ffffff")]);
  const [place, tint] = [ground.getAttribute("position"), ground.getAttribute("tint")];
  const colour = new THREE.Color();
  for (let i = 0; i < place.count; i++) {
    const [x, y, z] = [place.getX(i), place.getY(i), place.getZ(i)];
    const worn = trodden.reduce((least, [middle, half]) => Math.min(least, Math.max(0, Math.abs(x - middle) - half)), 9);
    const damp = 0.5 + 0.5 * Math.sin(x * 1.3 + Math.sin(z * 2.1) * 1.4);
    colour.copy(DUST).lerp(GRASS, Math.min(worn / 0.6, 1) * (0.35 + 0.5 * damp)).lerp(MUD, THREE.MathUtils.clamp(1 - (y - 0.015) / 0.055, 0, 1));
    tint.setXYZ(i, colour.r, colour.g, colour.b);
  }
  const [group, below] = [new THREE.Group(), new THREE.Group()];
  below.scale.y = -1;
  group.add(new THREE.Mesh(ground, matter(kit)));
  // rushes grow in clumps along the edge, where nobody walks
  const random = chance(from + 77);
  const clumps: [number, number, number][] = [];
  for (let x = from + 0.5; x < to; x += 0.28 + random() * (kit.small ? 1.4 : 0.7)) {
    if (trodden.some(([middle, half]) => Math.abs(x - middle) < half * 0.9) && random() < 0.82) continue;
    clumps.push([x, shoreAt(x, shore) - 0.05 + random() * 0.16, 0.22 + random() * 0.34]);
  }
  // in short lengths, so what is out of sight is not drawn
  const span = 9.5;
  for (let start = from; start < to; start += span) {
    const here = clumps.filter(([x]) => x >= start && x < start + span);
    if (here.length === 0) continue;
    const rushes = makeRushes(kit, here);
    group.add(new THREE.Mesh(rushes, matter(kit)));
    below.add(new THREE.Mesh(rushes, matter(kit)));
  }
  return { group, below, heightAt };
}
