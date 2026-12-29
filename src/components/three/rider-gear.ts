import * as THREE from "three";
import { loadProps } from "./cutout";
import type { Kit } from "./kit";
import { build } from "./matter";
import { boxOf } from "./props/index";
import { rod, turned, type Flat } from "./props/shapes";

/** What the poet carries, and what it is carried in. All lengths in metres. */
export const SPEAR = { long: 1.62, thin: 0.55, held: 1.16 } as const;
export const SWORD_LONG = 0.87;
const PEN_LONG = 0.2;
/** Where the hand closes on the sword and the pen: share of the length from the top of the drawing. */
const HILT = 0.862;
const PINCH = 0.62;
/** From the fist to the nib. */
export const NIB = PEN_LONG * (1 - PINCH);

/** The sheath of the sword, drawn round the blade: its origin is where the hand would close on the hilt. */
function makeScabbard(kit: Kit, unit: number): THREE.Group {
  const wide = (SWORD_LONG * 150) / 520;
  const y = (share: number) => (HILT - share) * SWORD_LONG;
  const half = wide * 0.205;
  const flat = (profile: readonly Flat[]) => turned(profile, 14).scale(1, 1, 0.42);
  const [mouth, tip] = [y(0.752), y(-0.012)];
  const group = build(kit, [
    { geometry: flat([[0, mouth], [half, mouth], [half * 0.98, y(0.5)], [half * 0.86, y(0.12)], [half * 0.5, y(0.02)], [0, tip]]), stuff: "leather", tint: "#5a1f18" },
    { geometry: flat([[half * 0.9, mouth + 0.001], [half * 1.13, mouth], [half * 1.13, mouth + 0.05], [half * 1.0, mouth + 0.056]]), stuff: "gold" },
    { geometry: flat([[half * 1.0, y(0.51)], [half * 1.1, y(0.505)], [half * 1.1, y(0.47)], [half * 0.97, y(0.465)]]), stuff: "gold" },
    { geometry: flat([[half * 0.94, y(0.16)], [half * 1.0, y(0.15)], [half * 0.62, y(0.015)], [half * 0.2, tip + 0.008], [0, tip + 0.012]]), stuff: "gold" },
  ], 0.6);
  group.scale.setScalar(unit);
  return group;
}

/** A leather bucket under the stirrup for the foot of the spear, on a strap from the saddle. Origin: the foot of the spear. */
function makeCup(kit: Kit, unit: number): THREE.Group {
  const group = build(kit, [
    { geometry: turned([[0, -0.012], [0.02, -0.012], [0.027, 0.0], [0.031, 0.11], [0.027, 0.112], [0.022, 0.01], [0, 0.004]], 12), stuff: "leather", tint: "#5c2817" },
    { geometry: turned([[0.03, 0.082], [0.034, 0.084], [0.034, 0.1], [0.031, 0.102]], 12), stuff: "bronze" },
    { geometry: rod([-0.004, 0.09, -0.028], [-0.05, 0.62, -0.13], 0.009, 0.009, 6), stuff: "leather", tint: "#5c2817" },
  ], 0.6);
  group.scale.setScalar(unit);
  return group;
}

export async function makeGear(kit: Kit, unit: number) {
  const prop = await loadProps(kit);
  const wide = (name: "sword" | "spear" | "pen", long: number) => (long * unit) / boxOf(name, 1)[1];
  const sword = prop("sword", wide("sword", SWORD_LONG), [0.5, HILT]);
  sword.scale.x = 0.82;
  const spear = prop("spear", wide("spear", SPEAR.long), [0.5, 1 - SPEAR.held / SPEAR.long]);
  spear.scale.set(SPEAR.thin, 1, SPEAR.thin);
  const pen = prop("pen", wide("pen", PEN_LONG), [0.5, PINCH]);
  // a shadow on a wall right behind them would be wrong here
  for (const thing of [sword, spear, pen]) {
    thing.traverse((part) => { if (part instanceof THREE.Mesh && part.material instanceof THREE.ShaderMaterial) part.visible = false; });
  }
  const [scabbard, cup] = [makeScabbard(kit, unit), makeCup(kit, unit)];
  for (const thing of [scabbard, cup]) {
    thing.traverse((part) => { if (part instanceof THREE.Mesh && part.material instanceof THREE.ShaderMaterial) part.visible = false; });
  }
  return { sword, spear, pen, scabbard, cup };
}
