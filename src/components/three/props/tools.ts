import * as THREE from "three";
import { join, plate, rod, rope, turned, turnedAlong, type Flat, type Point } from "./shapes";
import type { Maker } from "./vessels";

/** Things made to be held. Each fills its box from top to bottom, along y. */

/** Cord wound round a shaft. */
const winding = (x: number, y: number, radius: number, long: number, turns: number, thick: number) =>
  rope(Array.from({ length: turns * 8 + 1 }, (_, i): Point => [x + Math.cos((i / 8) * Math.PI * 2) * radius, y + long * (i / (turns * 8) - 0.5), Math.sin((i / 8) * Math.PI * 2) * radius]), thick, turns * 10, 4);

export const paddle: Maker = (w, h) => {
  const r = w * 0.15;
  const y = (share: number) => h * (0.5 - share);
  const shaft: readonly Flat[] = [[0, 0.7], [0.75, 0.7], [0.95, 0.5], [0.95, 0.3], [0.9, 0.05], [1.2, 0.035], [1.35, 0.018], [1, 0.004], [0, 0]];
  const leaf: readonly Flat[] = [[0, 1], [0.24, 0.985], [0.6, 0.95], [0.9, 0.9], [1, 0.84], [0.9, 0.78], [0.62, 0.72], [0.34, 0.68], [0.22, 0.655], [0, 0.65]];
  return [
    { geometry: turned(shaft.map(([x, at]): Flat => [x * r, y(at)]), 10), stuff: "wood", tint: "#8d6236" },
    { geometry: turned(leaf.map(([x, at]): Flat => [x * w * 0.48, y(at)]), 20).scale(1, 1, 0.16), stuff: "wood", tint: "#a07243" },
    { geometry: rod([0, y(0.93), 0], [0, y(0.64), 0], w * 0.045, r * 0.95, 8).scale(1, 1, 1.15), stuff: "wood", tint: "#8d6236" },
    { geometry: winding(0, y(0.63), r * 1.02, h * 0.04, 5, w * 0.022), stuff: "reed", tint: "#c2a066" },
  ];
};

/** A reed pen: the joints of the reed, and a slanted, inky nib. */
export const pen: Maker = (w, h) => {
  const r = w * 0.24;
  const y = (share: number) => h * (0.5 - share);
  const reed: readonly Flat[] = [[0, 0.8], [0.86, 0.8], [0.9, 0.62], [1.14, 0.605], [1.14, 0.59], [0.94, 0.575], [0.94, 0.27], [1.14, 0.255], [1.14, 0.24], [0.96, 0.225], [0.96, 0.006], [0.8, 0], [0.6, 0], [0.6, 0.03], [0, 0.03]];
  const nib = plate([[-r * 0.86, y(0.79)], [r * 0.86, y(0.79)], [r * 0.8, y(0.87)], [r * 0.34, y(0.955)], [r * 0.28, y(0.995)], [-r * 0.12, y(1)], [-r * 0.3, y(0.95)], [-r * 0.8, y(0.87)]], r * 0.9, r * 0.12);
  return [
    { geometry: turned(reed.map(([x, at]): Flat => [x * r, y(at)]), 10), stuff: "reed", tint: "#b98d4b" },
    { geometry: nib, stuff: "reed", tint: "#3b2a1a" },
  ];
};

/** A cut reed for clay: three-cornered at the end, so its corner presses a wedge. */
export const stylus: Maker = (w, h) => {
  const y = (share: number) => h * (0.5 - share);
  return [
    { geometry: turned([[0, y(0.8)], [w * 0.3, y(0.8)], [w * 0.3, y(0.55)], [w * 0.35, y(0.54)], [w * 0.35, y(0.52)], [w * 0.31, y(0.51)], [w * 0.31, y(0.01)], [w * 0.24, y(0)], [0, y(0)]], 10), stuff: "reed", tint: "#c9a867" },
    { geometry: new THREE.CylinderGeometry(w * 0.36, w * 0.1, h * 0.21, 3, 1).toNonIndexed().rotateY(0.4).translate(0, y(0.895), 0), stuff: "reed", tint: "#8a6a3c" },
  ];
};

/** A bronze chisel in a wooden handle, its end mushroomed by the mallet. */
export const chisel: Maker = (w, h) => {
  const y = (share: number) => h * (0.5 - share);
  const blade = plate([[-w * 0.13, y(0.5)], [w * 0.13, y(0.5)], [w * 0.15, y(0.8)], [w * 0.27, y(0.99)], [w * 0.26, y(1)], [-w * 0.26, y(1)], [-w * 0.27, y(0.99)], [-w * 0.15, y(0.8)]], w * 0.24, w * 0.04);
  const at = blade.getAttribute("position");
  // ground down to an edge
  for (let i = 0; i < at.count; i++) at.setZ(i, at.getZ(i) * Math.min(1, 0.06 + ((at.getY(i) + h / 2) / h) * 3.4));
  blade.computeVertexNormals();
  return [
    { geometry: turned([[0, y(0.52)], [w * 0.2, y(0.52)], [w * 0.24, y(0.49)], [w * 0.3, y(0.36)], [w * 0.27, y(0.2)], [w * 0.29, y(0.08)], [w * 0.38, y(0.03)], [w * 0.36, y(0.005)], [0, y(0)]], 12), stuff: "wood", tint: "#8a5c33" },
    { geometry: turned([[w * 0.19, y(0.56)], [w * 0.27, y(0.55)], [w * 0.27, y(0.485)], [w * 0.22, y(0.475)]], 12), stuff: "bronze" },
    { geometry: blade, stuff: "bronze", tint: "#a88455" },
  ];
};

/** A carver's round mallet: one heavy turned head, dented where it strikes. */
export const mallet: Maker = (w, h) => {
  const y = (share: number) => h * (0.5 - share);
  const r = w * 0.47;
  return [
    { geometry: turned([[0, y(0.46)], [r * 0.6, y(0.455)], [r * 0.74, y(0.43)], [r * 0.95, y(0.27)], [r, y(0.17)], [r * 0.97, y(0.06)], [r * 0.86, y(0.015)], [r * 0.6, y(0)], [0, y(0)]], 20), stuff: "wood", tint: "#7a4c28" },
    { geometry: turned([[r * 0.93, y(0.3)], [r * 0.985, y(0.285)], [r * 1.005, y(0.255)], [r * 0.985, y(0.25)]], 20), stuff: "bronze", tint: "#7f5b35" },
    { geometry: turned([[0, y(1)], [w * 0.09, y(0.995)], [w * 0.12, y(0.97)], [w * 0.1, y(0.9)], [w * 0.085, y(0.7)], [w * 0.105, y(0.5)], [w * 0.1, y(0.44)]], 10), stuff: "wood", tint: "#a5743f" },
  ];
};

/** Brass dividers. */
export const compass: Maker = (w, h) => {
  const y = (share: number) => h * (0.5 - share);
  const legs = [1, -1].map((side) => join(
    rod([side * w * 0.05, y(0.1), side * w * 0.03], [side * w * 0.33, y(0.8), side * w * 0.02], w * 0.075, w * 0.05, 6),
    rod([side * w * 0.33, y(0.8), side * w * 0.02], [side * w * 0.4, y(0.995), side * w * 0.015], w * 0.045, w * 0.008, 6),
  ));
  return [
    { geometry: join(...legs), stuff: "bronze", tint: "#c39a4e" },
    { geometry: turned([[0, -w * 0.13], [w * 0.13, -w * 0.13], [w * 0.17, -w * 0.09], [w * 0.17, w * 0.09], [w * 0.13, w * 0.13], [w * 0.06, w * 0.15], [0, w * 0.16]], 14).rotateX(Math.PI / 2).translate(0, y(0.09), 0), stuff: "bronze", tint: "#d0a95a" },
    { geometry: join(...[0.42, 0.62].map((at) => new THREE.TorusGeometry(w * 0.075, w * 0.018, 5, 10).rotateX(Math.PI / 2).translate(w * (0.05 + ((at - 0.1) / 0.7) * 0.28), y(at), w * 0.022))), stuff: "gold" },
  ];
};

/** Half of a cross-section from edge to edge: a blade with a groove down its middle. */
const SECTION: readonly Flat[] = [[-1, 0], [-0.62, 0.62], [-0.26, 1], [0, 0.55], [0.26, 1], [0.62, 0.62], [1, 0]];

/** The straight two-edged sword of the tenth century, with a leather grip and a gilded guard. */
export const sword: Maker = (w, h) => {
  const y = (share: number) => h * (0.5 - share);
  const wide = (at: number) => w * 0.165 * (0.72 + 0.28 * (at / 0.76)) * Math.min(1, (at / 0.09) ** 0.62);
  const points: number[] = [];
  const faces: number[] = [];
  const stations = [0, 0.012, 0.035, 0.065, 0.09, 0.2, 0.35, 0.55, 0.76];
  const many = SECTION.length;
  for (const side of [1, -1]) {
    const first = points.length / 3;
    stations.forEach((at) => SECTION.forEach(([x, z]) => points.push(x * wide(at), y(at), side * z * w * 0.042 * (0.55 + 0.45 * Math.min(1, at / 0.3)))));
    for (let k = 1; k < stations.length; k++) for (let i = 1; i < many; i++) {
      const [a, b] = [first + (k - 1) * many + i - 1, first + k * many + i - 1];
      faces.push(...(side > 0 ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b]));
    }
  }
  const smooth = new THREE.BufferGeometry();
  smooth.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  smooth.setIndex(faces);
  const blade = smooth.toNonIndexed(); // ground flat, face by face
  blade.computeVertexNormals();
  // short, thick and turned toward the blade, the way they were made in Baghdad
  const guard = plate([[-w * 0.34, y(0.752)], [-w * 0.3, y(0.735)], [-w * 0.22, y(0.752)], [-w * 0.06, y(0.768)], [0, y(0.735)], [w * 0.06, y(0.768)], [w * 0.22, y(0.752)], [w * 0.3, y(0.735)], [w * 0.34, y(0.752)], [w * 0.27, y(0.782)], [w * 0.12, y(0.798)], [-w * 0.12, y(0.798)], [-w * 0.27, y(0.782)]], w * 0.24, w * 0.035);
  return [
    { geometry: blade, stuff: "silver", tint: "#b9bcc0" },
    { geometry: guard, stuff: "gold" },
    { geometry: turned([[0, y(0.94)], [w * 0.085, y(0.94)], [w * 0.105, y(0.87)], [w * 0.09, y(0.78)]], 12), stuff: "leather", tint: "#4d2516" },
    { geometry: winding(0, y(0.862), w * 0.1, h * 0.13, 8, w * 0.011), stuff: "gold" },
    { geometry: turned([[0, y(1)], [w * 0.07, y(0.996)], [w * 0.13, y(0.98)], [w * 0.145, y(0.962)], [w * 0.12, y(0.944)], [w * 0.08, y(0.935)], [0, y(0.935)]], 14), stuff: "gold" },
  ];
};

/** A long cane lance with a socketed steel head. */
export const spear: Maker = (w, h) => {
  const y = (share: number) => h * (0.5 - share);
  const r = w * 0.095;
  const joints = [0.36, 0.52, 0.68, 0.84].flatMap((at): readonly Flat[] => [[r, y(at + 0.008)], [r * 1.16, y(at)], [r, y(at - 0.008)]]).reverse();
  const cane: readonly Flat[] = [[0, y(0.995)], [r, y(0.995)], ...joints.sort((a, b) => a[1] - b[1]), [r * 0.92, y(0.24)], [0, y(0.24)]];
  const half = (z: number): readonly Point[] => [[0, y(0), 0], [w * 0.2, y(0.06), 0], [w * 0.4, y(0.13), 0], [w * 0.17, y(0.19), 0], [0, y(0.205), z * 0.8], [-w * 0.17, y(0.19), 0], [-w * 0.4, y(0.13), 0], [-w * 0.2, y(0.06), 0]];
  const head = new THREE.BufferGeometry();
  const faces = [1, -1].flatMap((side) => {
    const ridge: Point = [0, y(0.12), side * w * 0.12];
    const edge = half(side * w * 0.1);
    return edge.flatMap((point, i) => [...ridge, ...point, ...edge[(i + 1) % edge.length]]);
  });
  head.setAttribute("position", new THREE.Float32BufferAttribute(faces, 3));
  head.computeVertexNormals();
  const normal = head.getAttribute("normal");
  const position = head.getAttribute("position");
  for (let i = 0; i < normal.count; i += 3) {
    const front = position.getZ(i) > 0;
    if (normal.getZ(i) > 0 !== front) for (let k = i; k < i + 3; k++) normal.setXYZ(k, -normal.getX(k), -normal.getY(k), -normal.getZ(k));
  }
  return [
    { geometry: turned(cane, 9), stuff: "reed", tint: "#a67c43" },
    { geometry: head, stuff: "silver", tint: "#b4b8bd" },
    { geometry: turned([[r * 1.05, y(0.27)], [r * 1.3, y(0.265)], [r * 1.15, y(0.22)], [r * 0.9, y(0.18)]], 10), stuff: "silver", tint: "#9da1a6" },
    { geometry: join(winding(0, y(0.285), r * 1.1, h * 0.025, 4, w * 0.02), winding(0, y(0.6), r * 1.1, h * 0.05, 8, w * 0.018)), stuff: "leather", tint: "#5c2415" },
  ];
};

/** A brass sighting tube, open at both ends. Lies along x. */
export const tube: Maker = (w, h) => {
  const r = h * 0.36;
  const x = (share: number) => w * (share - 0.5);
  const body: readonly Flat[] = [[r * 0.86, x(0.03)], [r * 0.86, x(0.004)], [r, x(0)], [r, x(1)], [r * 0.86, x(0.996)], [r * 0.86, x(0.97)]];
  const collar = (at: number, long: number, tall: number) => turnedAlong([[r * 0.98, x(at - long)], [r * tall, x(at - long * 0.8)], [r * tall, x(at + long * 0.8)], [r * 0.98, x(at + long)]], 18);
  return [
    { geometry: turnedAlong(body, 18), stuff: "bronze", tint: "#c79c4c" },
    { geometry: join(collar(0.022, 0.022, 1.36), collar(0.978, 0.022, 1.36), collar(0.35, 0.012, 1.18), collar(0.66, 0.012, 1.18)), stuff: "gold" },
    { geometry: turnedAlong([[r * 1.01, x(0.4)], [r * 1.09, x(0.405)], [r * 1.09, x(0.6)], [r * 1.01, x(0.605)]], 18), stuff: "leather", tint: "#55301b" },
    { geometry: turnedAlong([[0, x(0.028)], [r * 0.87, x(0.03)]], 14), stuff: "glaze", tint: "#05070d" },
  ];
};

