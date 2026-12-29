import * as THREE from "three";
import type { Kit } from "../kit";

/** Lamplight behind glass and lattice. It lights nothing, so it is only a colour, brightest low down. */
const made = new WeakMap<Kit, THREE.MeshBasicMaterial>();
const material = (kit: Kit): THREE.MeshBasicMaterial => {
  const known = made.get(kit) ?? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  made.set(kit, known);
  return known;
};

/** Joins panes into one. `tall` is how far up the light reaches. */
export function panes(shapes: readonly THREE.BufferGeometry[], tall: number, bright = 1.25): THREE.BufferGeometry {
  const [corners, light]: [number[], number[]] = [[], []];
  const [low, high, colour] = [new THREE.Color("#ffb45c").multiplyScalar(bright), new THREE.Color("#a8431a").multiplyScalar(bright * 0.3), new THREE.Color()];
  for (const shape of shapes) {
    const flat = Array.from((shape.getIndex() ? shape.toNonIndexed() : shape).getAttribute("position").array);
    const foot = Math.min(...flat.filter((_, i) => i % 3 === 1));
    for (let i = 0; i < flat.length; i += 3) {
      corners.push(flat[i], flat[i + 1], flat[i + 2]);
      light.push(...colour.lerpColors(low, high, Math.min((flat[i + 1] - foot) / tall, 1)).toArray());
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(corners, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(light, 3));
  return geometry;
}

export const makeGlow = (kit: Kit, geometry: THREE.BufferGeometry): THREE.Mesh => new THREE.Mesh(geometry, material(kit));
/** Many of one lamp. */
export const makeGlows = (kit: Kit, geometry: THREE.BufferGeometry, count: number): THREE.InstancedMesh => new THREE.InstancedMesh(geometry, material(kit), count);
