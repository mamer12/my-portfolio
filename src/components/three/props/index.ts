import * as THREE from "three";
import { build } from "../matter";
import type { Kit } from "../kit";
import layout from "../props.json";
import { dune, moon, star } from "./sky";
import { basket, bench, duck, hank } from "./store";
import { chisel, compass, mallet, paddle, pen, spear, stylus, sword, tube } from "./tools";
import { boat, jar, lid, quffa, skiff, type Maker } from "./vessels";
import { beam, board, brick, desk, ingot, kerb, pan, pier, rack, shelf, silver, slab, sluice, stand, steps, tray, wheel } from "./works";
import { blank, cover, envelope, handseal, imprint, mark, scroll, sheet, tablet } from "./writing";

/** Every object in the journey, really built: thrown, carved, planked or cast. Sizes come from props.json. */
const BOXES = {
  ...layout.boxes,
  tray: [0, 0, 300, 40],
  ingot: [0, 0, 130, 56],
  duck: [0, 0, 130, 92],
  basket: [0, 0, 100, 84],
  bench: [0, 0, 100, 92],
  hank: [0, 0, 100, 190],
  blank: [0, 0, 150, 110],
  imprint: [0, 0, 150, 110],
  stand: [0, 0, 200, 560],
  shelf: [0, 0, 300, 24],
  steps: [0, 0, 100, 110],
  kerb: [0, 0, 100, 13],
  pier: [0, 0, 30, 60],
  rack: [0, 0, 200, 355],
  skiff: [0, 0, 100, 42],
  desk: [0, 0, 100, 300],
} as const satisfies Record<string, readonly number[]>;
export type PropName = keyof typeof BOXES;
/** Makes an object `width` wide. The pivot is a share of its box, from the top left. */
export type MakeProp = (name: PropName, width: number, pivot?: readonly [number, number]) => THREE.Group;

const MAKERS: Readonly<Record<PropName, Maker>> = {
  paddle, spear, sword, pen, boat, sluice, pan, sheet, cover, scroll, jar, board, star, wheel, quffa, stylus, chisel, compass, mallet, tablet, moon, dune, handseal, envelope, slab, beam, silver, lid, brick, mark, tube, tray, ingot, blank, imprint, stand, shelf, steps, kerb, pier, rack, desk, skiff, basket, bench, duck, hank,
};
/** Bowls and boats reach far back: their shadow has to fall behind them, not through them. */
const DEEP: ReadonlySet<PropName> = new Set(["quffa", "jar", "sluice", "boat", "skiff", "basket"]);
/** Hand-made things of which no two are quite alike: how many different ones there are. */
const COPIES: Partial<Record<PropName, number>> = { brick: 4, slab: 5, tablet: 3, envelope: 2, sheet: 2, scroll: 2, ingot: 3 };

export const boxOf = (name: PropName, width: number): readonly [number, number] => {
  const [, , w, h] = BOXES[name];
  return [width, (width * h) / w];
};

export async function loadProps(kit: Kit, wallGap = 0.6): Promise<MakeProp> {
  const made = new Map<string, THREE.Group>();
  const asked = new Map<PropName, number>();
  return (name, width, [px, py] = [0.5, 0.5]) => {
    const [w, h] = boxOf(name, width);
    const turn = asked.get(name) ?? 0;
    asked.set(name, turn + 1);
    const copy = turn % (COPIES[name] ?? 1);
    const key = `${name} ${width} ${copy}`;
    // copies share their geometry
    const first = made.get(key) ?? build(kit, MAKERS[name](w, h, copy), wallGap);
    if (!made.has(key) && DEEP.has(name)) {
      const [body, shadow] = first.children;
      shadow.position.z = Math.min(0, new THREE.Box3().setFromObject(body).min.z);
    }
    made.set(key, first);
    const thing = first.clone();
    thing.position.set((0.5 - px) * w, (py - 0.5) * h, 0);
    const group = new THREE.Group();
    group.add(thing);
    return group;
  };
}
