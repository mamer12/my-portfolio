import * as THREE from "three";
import { bend } from "./shapes";
import type { Maker } from "./vessels";

/** A new moon, round in the hand: thick in the middle, two sharp horns. Open to the upper left. */
export const moon: Maker = (w) => {
  const [along, round] = [36, 12];
  const points: number[] = [];
  const faces: number[] = [];
  for (let i = 0; i <= along; i++) {
    const t = i / along;
    const turn = -2.36 + t * 3.93 - 0.0;
    const thick = Math.sin(Math.PI * t) ** 0.8 * w * 0.13 + 1e-4;
    const middle = w * 0.49 - thick;
    for (let k = 0; k < round; k++) {
      const angle = (k / round) * Math.PI * 2;
      const r = middle + Math.cos(angle) * thick;
      points.push(Math.cos(turn) * r, Math.sin(turn) * r, Math.sin(angle) * thick * 0.75);
      if (i === 0) continue;
      const [a, b, next] = [(i - 1) * round + k, i * round + k, (k + 1) % round];
      faces.push(a, b, (i - 1) * round + next, b, i * round + next, (i - 1) * round + next);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return [{ geometry, stuff: "plaster", tint: "#fbf3df" }];
};

const SAND = "#c79a5e";
/** Two dunes. The wind comes from the left: a long slope up to the crest, a steep one behind it, ripples across. */
export const dune: Maker = (w, h) => {
  const [columns, rows] = [110, 16];
  const ground = new THREE.PlaneGeometry(1, 1, columns, rows);
  const deep = w * 0.3;
  /** One hill: `at` is where its crest is, `tall` how high; the crest bends away from the viewer at its ends. */
  const hill = (x: number, z: number, at: number, tall: number, windward: number, lee: number) => {
    const crest = at + z * 0.07 + z * z * 0.1;
    const d = x - crest;
    // the wind rounds the near side; behind the edge the sand lies as steep as it can
    const slope = d < 0 ? Math.max(0, 1 + d / windward) : Math.max(0, 1 - d / lee);
    const line = d < 0 ? slope * slope * (2.1 - 1.1 * slope) : slope ** 1.25;
    return tall * line * Math.max(0, 1 - z * z) ** 0.8;
  };
  const surface = bend(ground, (sx, sy) => {
    const [x, z] = [sx, -sy * 2]; // -1 behind, 1 in front
    const first = hill(x, z, -0.09, 1, 0.41, 0.2);
    const second = hill(x, z, 0.24, 0.66, 0.4, 0.2);
    const high = Math.max(first, second) + Math.min(first, second) * 0.12;
    const ripple = Math.sin(x * 120 + Math.sin(z * 4 + x * 9) * 1.6) * 0.007 * Math.min(1, high * 3) * (1 - high * 0.7);
    return [x * w, -h / 2 + Math.min(high + ripple, 1.02) * h * 0.97, z * deep * 0.5];
  });
  return [{ geometry: surface, stuff: "clay", tint: SAND }];
};
