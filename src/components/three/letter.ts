import * as THREE from "three";
import type { Kit } from "./kit";
import { matter, merge } from "./matter";
import { block, strokes, type Flat } from "./props/shapes";
import { script } from "./props/writing";
import { WRITING, strokeAt } from "./verse-time";

/** The poet's letter: one strip of paper, rolled from both ends. Pulling the ends apart opens it. In metres. */
export const LETTER_SIZE = { high: 0.2, long: 0.36, roll: 0.0135 } as const;
/** Half the open width: shut, and pulled open. */
const SHUT = 0.0145;
const OPEN = 0.128;
const THICK = 0.0012;
/** The line he writes: from this far to the right of the middle to this far left, and how tall. */
export const LINE = { from: 0.082, to: -0.082, low: -0.035, tall: 0.024 } as const;
const INK = "#1d130c";

export const halfOpen = (amount: number): number => SHUT + (OPEN - SHUT) * amount;

export interface Letter {
  readonly mesh: THREE.Mesh;
  readonly ink: THREE.Mesh;
  /** 0 rolled up, 1 open. */
  open(amount: number): void;
  /** Shows the line as far as the pen has come. */
  write(p: number): void;
}

/** x runs along the strip, from his left hand to his right; y is up the page; z is off its face. */
export function makeLetter(kit: Kit, unit: number): Letter {
  const { high, long, roll } = LETTER_SIZE;
  const earlier = script(0.17, 0.085, 3, 5).translate(0, 0.045, THICK);
  const sheet = merge([
    { geometry: block(long, high, THICK, { edge: THICK * 0.3, cuts: [72, 2, 1] }), stuff: "paper", tint: "#e6d6ae" },
    { geometry: earlier, stuff: "paper", tint: INK },
  ]);
  const position = sheet.getAttribute("position");
  const normal = sheet.getAttribute("normal");
  const [flat, up] = [Float32Array.from(position.array), Float32Array.from(normal.array)];
  const mesh = new THREE.Mesh(sheet, matter(kit));
  mesh.frustumCulled = false;
  mesh.scale.setScalar(unit);
  let last = -1;

  const many = 150;
  const line = Array.from({ length: many }, (_, i): Flat => {
    const { across, down } = strokeAt(WRITING[0] + ((WRITING[1] - WRITING[0]) * i) / (many - 1));
    return [LINE.from + (LINE.to - LINE.from) * across, LINE.low + down * LINE.tall];
  });
  const stroke = merge([{ geometry: strokes([line], 0.0022), stuff: "paper", tint: INK }]);
  const ink = new THREE.Mesh(stroke, matter(kit));
  ink.position.z = THICK * 0.9;
  mesh.add(ink);

  return {
    mesh,
    ink,
    open(amount) {
      if (Math.abs(amount - last) < 1e-4) return;
      last = amount;
      const half = halfOpen(amount);
      for (let i = 0; i < position.count; i++) {
        const [x, y, z] = [flat[i * 3], flat[i * 3 + 1], flat[i * 3 + 2]];
        const side = Math.sign(x) || 1;
        const over = Math.abs(x) - half;
        if (over <= 0) {
          position.setXYZ(i, x, y, z);
          normal.setXYZ(i, up[i * 3], up[i * 3 + 1], up[i * 3 + 2]);
          continue;
        }
        // each turn lies inside the one before
        const angle = over / roll;
        const radius = roll * (1 - 0.035 * angle) - z;
        const [s, c] = [Math.sin(angle), Math.cos(angle)];
        position.setXYZ(i, side * (half + s * radius), y, roll - c * radius);
        const [nx, nz] = [up[i * 3] * side, up[i * 3 + 2]];
        normal.setXYZ(i, side * (nx * c - nz * s), up[i * 3 + 1], nx * s + nz * c);
      }
      position.needsUpdate = true;
      normal.needsUpdate = true;
    },
    write(p) {
      const share = Math.min(Math.max((p - WRITING[0]) / (WRITING[1] - WRITING[0]), 0), 1);
      stroke.setDrawRange(0, Math.floor((many - 1) * share) * 6);
      ink.visible = share > 0;
    },
  };
}
