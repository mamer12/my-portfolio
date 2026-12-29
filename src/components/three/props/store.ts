import * as THREE from "three";
import { block, join, rod, rope, turned, type Flat, type Point } from "./shapes";
import type { Maker } from "./vessels";
import { stand } from "./works";

const COILS = 9;

/** A mail basket: coils of reed sewn one on another, a thick rim, two rope handles. Open at the top. */
export const basket: Maker = (w, h) => {
  const [foot, belly] = [w * 0.36, w * 0.47];
  const wall = (t: number): number => foot + (belly - foot) * Math.sin(t * Math.PI * 0.62);
  const coiled: readonly Flat[] = Array.from({ length: COILS * 2 + 1 }, (_, i) => {
    const t = i / (COILS * 2);
    return [wall(t) + Math.abs(Math.sin((i / 2) * Math.PI)) * w * 0.018, (t - 0.5) * h] as const;
  });
  const inside: readonly Flat[] = [1, 0.75, 0.5, 0.25, 0.06].map((t): Flat => [wall(t) - w * 0.03, (t - 0.5) * h]);
  const top = wall(1);
  const around = (y: number, r: number, thick: number) => new THREE.TorusGeometry(r, thick, 5, 24).rotateX(Math.PI / 2).translate(0, y, 0);
  const handles = [1, -1].map((side) => rope([[side * top, h * 0.36, w * 0.13], [side * (top + w * 0.07), h * 0.3, w * 0.09], [side * (top + w * 0.09), h * 0.24, 0], [side * (top + w * 0.07), h * 0.3, -w * 0.09], [side * top, h * 0.36, -w * 0.13]], w * 0.018, 14, 6));
  return [
    { geometry: turned([[0, -h / 2], ...coiled, ...inside, [0, -h * 0.44]], 24), stuff: "reed", tint: "#b08a4f" },
    { geometry: around(h / 2, top - w * 0.01, w * 0.027), stuff: "reed", tint: "#8f6a36" },
    { geometry: join(around(h * 0.16, wall(0.66) + w * 0.012, w * 0.012), around(-h * 0.2, wall(0.3) + w * 0.012, w * 0.012)), stuff: "reed", tint: "#7a4a2a" },
    { geometry: join(...handles), stuff: "reed", tint: "#c7a468" },
  ];
};

/** A low bench of two planks, so that nobody has to work from the ground. */
export const bench: Maker = (w, h, copy) => {
  const thick = h * 0.09;
  const deep = w * 0.68;
  return [
    ...stand(w * 0.92, h - thick, copy).map((part) => ({ ...part, geometry: part.geometry.translate(0, -thick / 2, 0) })),
    ...[1, -1].map((side) => ({
      geometry: block(w, thick, deep * 0.49, { edge: thick * 0.25, rough: thick * 0.06, seed: side + 5, cuts: [4, 1, 1] }).translate(0, h / 2 - thick / 2, side * deep * 0.25),
      stuff: "wood" as const, tint: side > 0 ? "#8d6238" : "#7f5731",
    })),
  ];
};

/** A weight of polished stone in the shape of a sleeping duck, as they were made in Mesopotamia: the neck lies back along the body. */
export const duck: Maker = (w, h) => {
  const body = new THREE.SphereGeometry(1, 30, 20);
  const at = body.getAttribute("position");
  const floor = -h / 2;
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    // pointed at the tail, full at the breast, flat below
    const slim = 1 - 0.42 * Math.max(0, x) ** 1.6;
    at.setXYZ(i, x * w * 0.5, Math.max(floor, -h * 0.12 + y * h * 0.42 * slim + Math.max(0, x) ** 2 * h * 0.14), z * w * 0.31 * slim);
  }
  body.computeVertexNormals();
  const neck: readonly Point[] = [[-w * 0.4, -h * 0.06, 0], [-w * 0.43, h * 0.18, 0], [-w * 0.33, h * 0.36, 0], [-w * 0.17, h * 0.37, 0], [-w * 0.05, h * 0.32, 0]];
  return [
    { geometry: body, stuff: "stone", tint: "#8a7f78" },
    { geometry: join(rope(neck, w * 0.068, 18, 10), new THREE.SphereGeometry(w * 0.088, 14, 10).scale(1.25, 0.9, 0.95).translate(-w * 0.03, h * 0.325, 0), rod([w * 0.05, h * 0.31, 0], [w * 0.19, h * 0.265, 0], w * 0.042, w * 0.018, 10)), stuff: "stone", tint: "#92867e" },
  ];
};

/** A mooring rope taken off its post: a hank of turns hanging from the hand, and its free end. The hand holds it at the top. */
export const hank: Maker = (w, h) => {
  const turns = Array.from({ length: 5 }, (_, i) => {
    const [wide, low, z] = [w * (0.3 + i * 0.03), h * (0.78 + ((i * 3) % 5) * 0.04), (i - 2) * w * 0.05];
    return rope([[0, h / 2, z], [wide, h * 0.32, z * 1.4], [wide * 0.96, h * 0.5 - low * 0.72, z], [0, h * 0.5 - low, z * 0.6], [-wide * 0.96, h * 0.5 - low * 0.72, z], [-wide, h * 0.32, z * 1.2]], w * 0.034, 26, 5, true);
  });
  return [
    { geometry: join(...turns), stuff: "reed", tint: "#c2a06a" },
    { geometry: rope([[w * 0.06, h * 0.46, w * 0.12], [w * 0.2, h * 0.2, w * 0.15], [w * 0.16, -h * 0.2, w * 0.13], [w * 0.22, -h * 0.5, w * 0.12]], w * 0.034, 18, 6), stuff: "reed", tint: "#b18f5a" },
    { geometry: new THREE.TorusGeometry(w * 0.13, w * 0.032, 6, 14).rotateX(Math.PI / 2).translate(0, h * 0.34, 0), stuff: "reed", tint: "#9a7946" },
  ];
};
