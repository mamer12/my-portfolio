import * as THREE from "three";
import type { Figure } from "../figure";
import type { Part } from "../matter";
import { block } from "./shapes";

/** The ground below the ledge. People who stand here are as tall as he is, and only their upper half shows over the edge of the picture. */
export const STREET = -3.3;
/** The front of the ledge. */
const FROM = 0.95;
const FLAG = 1.6;
const PAVING = ["#6f6558", "#7a6f60", "#665d51", "#81766a"] as const;

/** Flagstones, seen when the view looks down or the screen is tall. */
export function pavementParts(ground: number = STREET, wide = 18, deep = 4.8): readonly Part[] {
  const [columns, rows] = [Math.round(wide / FLAG), 4];
  return Array.from({ length: columns * rows }, (_, i): Part => {
    const [column, row] = [i % columns, Math.floor(i / columns)];
    return {
      geometry: block(FLAG - 0.03, 0.12, deep / rows - 0.03, { edge: 0.02, cuts: [1, 1, 1] }).translate((column - (columns - 1) / 2 + (row % 2) * 0.4) * FLAG, ground - 0.06, FROM + (deep * (row + 0.5)) / rows),
      stuff: "stone", tint: PAVING[(i * 7 + row) % PAVING.length],
    };
  });
}

const CLOTH: ReadonlySet<string> = new Set(["linen", "skirt", "shawl", "sash", "turban"]);
/** Someone in the street: no wall is close behind to take a shadow, and the same clothes can be dyed another colour. */
export function toStreet(person: Figure, tint?: string): void {
  const colour = tint ? new THREE.Color(tint) : null;
  person.group.traverse((thing) => {
    if (!(thing instanceof THREE.Mesh)) return;
    if (thing.material instanceof THREE.ShaderMaterial) thing.visible = false;
    const material = thing.material as THREE.MeshStandardMaterial;
    if (!colour || !CLOTH.has(material.name)) return;
    const dyed = material.clone();
    dyed.color.multiply(colour);
    thing.material = dyed;
  });
}
