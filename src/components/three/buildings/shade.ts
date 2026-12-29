import * as THREE from "three";
import { breath } from "./breath";

/**
 * Shade that never moves: how much sky and sun reaches each point of a building.
 * Worked out once, while the scene loads, and mixed into the colours, so it costs nothing to draw.
 */
const CELLS = 76;
/** Where the light of every scene comes from: see room.ts. */
const SUN = new THREE.Vector3(-6, 5.5, 6).normalize();
const REACH = 11;
/** What is left of the colour in the deepest corner, and in the shadow of something else. */
const CORNER = 0.28;
const SHADOW = 0.55;

/** The ways the sky is asked for light: even over a half ball. */
const SKY = Array.from({ length: 14 }, (_, i) => {
  const up = 1 - (i + 0.5) / 14;
  const turn = i * 2.39996;
  const out = Math.sqrt(1 - up * up);
  return new THREE.Vector3(Math.cos(turn) * out, up, Math.sin(turn) * out);
});

export interface Shade {
  /** 1 in the open, less in corners and shadows. Points and directions are the building's own. */
  at(point: THREE.Vector3, normal: THREE.Vector3): number;
}

/** Corners worked on before looking at the clock. */
const STRETCH = 48;

/** Fills a coarse grid of boxes with the building. `turn` is how far it is turned from the viewer. */
export async function makeShade(solids: readonly THREE.BufferGeometry[], turn = 0): Promise<Shade> {
  const bounds = new THREE.Box3();
  solids.forEach((solid) => bounds.union(new THREE.Box3().setFromBufferAttribute(solid.getAttribute("position") as THREE.BufferAttribute)));
  const size = bounds.getSize(new THREE.Vector3());
  const cell = Math.max(size.x, size.y, size.z) / CELLS;
  const [nx, ny, nz] = [size.x, size.y, size.z].map((length) => Math.ceil(length / cell) + 1);
  const full = new Uint8Array(nx * ny * nz);
  const { min } = bounds;
  const slot = (x: number, y: number, z: number): number => {
    const [i, j, k] = [Math.floor((x - min.x) / cell), Math.floor((y - min.y) / cell), Math.floor((z - min.z) / cell)];
    return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? -1 : (k * ny + j) * nx + i;
  };
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const solid of solids) {
    const place = solid.getAttribute("position");
    const index = solid.getIndex();
    const corners = index ? index.count : place.count;
    for (let i = 0; i < corners; i += 3) {
      if (i % STRETCH === 0 && breath.spent) await breath.rest();
      const [p, q, r] = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
      a.fromBufferAttribute(place, p);
      b.fromBufferAttribute(place, q).sub(a);
      c.fromBufferAttribute(place, r).sub(a);
      const steps = Math.max(1, Math.ceil((Math.max(b.length(), c.length()) / cell) * 1.5));
      for (let u = 0; u <= steps; u++) {
        for (let v = 0; v <= steps - u; v++) {
          const at = slot(a.x + (b.x * u + c.x * v) / steps, a.y + (b.y * u + c.y * v) / steps, a.z + (b.z * u + c.z * v) / steps);
          if (at >= 0) full[at] = 1;
        }
      }
    }
  }
  const sun = SUN.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -turn);
  const [start, way] = [new THREE.Vector3(), new THREE.Vector3()];
  /** How far a ray gets before it meets something: 1 is all the way. */
  const open = (from: THREE.Vector3, to: THREE.Vector3, reach: number): number => {
    for (let step = 0; step < reach; step++) {
      const at = slot(from.x + to.x * cell * step, from.y + to.y * cell * step, from.z + to.z * cell * step);
      if (at < 0) return 1;
      if (full[at]) return step / reach;
    }
    return 1;
  };
  return {
    at(point, normal) {
      start.copy(point).addScaledVector(normal, cell * 1.9);
      let sky = 0;
      let share = 0;
      for (const ray of SKY) {
        // half a ball round the surface, a little brighter from above
        way.copy(ray);
        const facing = way.dot(normal);
        if (facing < 0) way.addScaledVector(normal, -2 * facing);
        const weight = Math.abs(facing) * (0.7 + 0.3 * way.y);
        sky += open(start, way, REACH) * weight;
        share += weight;
      }
      let lit = 0;
      for (let i = 0; i < 3; i++) {
        way.copy(sun).applyAxisAngle(SKY[4], (i - 1) * 0.045);
        lit += open(start, way, CELLS * 1.4) < 1 ? 0 : 1 / 3;
      }
      return (CORNER + (1 - CORNER) * (sky / share)) * (SHADOW + (1 - SHADOW) * lit);
    },
  };
}

/** Darkens the colours of a merged geometry. */
export async function shadeGeometry(geometry: THREE.BufferGeometry, shade: Shade): Promise<void> {
  const [place, facing, tint] = ["position", "normal", "tint"].map((name) => geometry.getAttribute(name));
  const [point, normal] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < place.count; i++) {
    if (i % STRETCH === 0 && breath.spent) await breath.rest();
    point.fromBufferAttribute(place, i);
    normal.fromBufferAttribute(facing, i);
    const light = shade.at(point, normal);
    tint.setXYZ(i, tint.getX(i) * light, tint.getY(i) * light, tint.getZ(i) * light);
  }
}
