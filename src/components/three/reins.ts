import * as THREE from "three";
import type { Kit } from "./kit";
import { matter, merge } from "./matter";

/** Leather reins, drawn anew in every frame from both ends of the bit, along the neck, to the hands that hold them. */
const ALONG = 26;
const ROUND = 6;
const WIDE = 0.0085;
const THIN = 0.0032;
/** They pass this far from the middle of the neck, and hang this low between bit and hand. */
const CLEAR = 0.2;
const SAG = 0.07;
/** So much further out when he rears. */
const WIDER = 0.05;

export interface Reins {
  readonly mesh: THREE.Mesh;
  /**
   * The bit in metres, as the horse gives it; where each rein ends in the units of the scene.
   * `rear` 0 to 1: the neck stands up between them, so they are drawn tight and stay outside it all the way back.
   */
  draw(bits: Readonly<Record<"l" | "r", THREE.Vector3>>, ends: Readonly<Record<"l" | "r", THREE.Vector3>>, rear?: number): void;
}

export function makeReins(kit: Kit, unit: number): Reins {
  const strap = () => new THREE.CylinderGeometry(WIDE, WIDE, 1, ROUND, ALONG, true);
  const geometry = merge([{ geometry: strap(), stuff: "leather", tint: "#6b2f1b" }, { geometry: strap(), stuff: "leather", tint: "#6b2f1b" }]);
  const mesh = new THREE.Mesh(geometry, matter(kit));
  mesh.frustumCulled = false;
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const each = (ROUND + 1) * (ALONG + 1);
  const [at, next, way, flat, out, end] = Array.from({ length: 6 }, () => new THREE.Vector3());
  return {
    mesh,
    draw(bits, ends, rear = 0) {
      const clear = rear * WIDER;
      (["l", "r"] as const).forEach((side, s) => {
        const aside = side === "l" ? 1 : -1;
        const from = bits[side].clone().multiplyScalar(unit);
        end.copy(ends[side]).add(out.set(0, 0, aside * 0.012 * unit));
        const path = (t: number, into: THREE.Vector3) => {
          into.lerpVectors(from, end, t);
          into.y -= Math.sin(Math.PI * t) * (SAG - clear * 0.6) * unit;
          // out round the neck and in again to the hand
          into.z += aside * (CLEAR + clear) * unit * Math.sin(Math.PI * Math.min(t * (1.06 - 0.06 * rear), 1)) ** (0.6 - 0.25 * rear);
          return into;
        };
        for (let i = 0; i <= ALONG; i++) {
          const t = i / ALONG;
          path(t, at);
          way.copy(path(Math.min(t + 0.01, 1), next)).sub(path(Math.max(t - 0.01, 0), flat)).normalize();
          // the broad side lies against the neck
          flat.set(0, 1, 0).addScaledVector(way, -way.y).normalize();
          out.crossVectors(flat, way); // this way round the strap shows its outside
          for (let k = 0; k <= ROUND; k++) {
            const angle = (k / ROUND) * Math.PI * 2;
            const [a, b] = [Math.cos(angle), Math.sin(angle)];
            const index = s * each + i * (ROUND + 1) + k;
            position.setXYZ(index, at.x + (flat.x * a * WIDE + out.x * b * THIN) * unit, at.y + (flat.y * a * WIDE + out.y * b * THIN) * unit, at.z + (flat.z * a * WIDE + out.z * b * THIN) * unit);
            normal.setXYZ(index, flat.x * a * 0.4 + out.x * b, flat.y * a * 0.4 + out.y * b, flat.z * a * 0.4 + out.z * b);
          }
        }
      });
      position.needsUpdate = true;
      normal.needsUpdate = true;
    },
  };
}
