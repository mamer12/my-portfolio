import * as THREE from "three";
import type { Kit } from "../kit";
import { courses, flatSpot, raise, type Built, type Laid } from "./masonry";
import { archBand, block, drape, part, pierced, plain, turned } from "./shapes";

/** The spiral minaret of the great mosque of Samarra, about 850: a ramp climbs five times round a cone of sandy brick. */
const TURNS = 5;
const BASE = { width: 3.2, height: 0.46 } as const;
const FOOT = 1.42;
const SHRINK = 0.176;
const RISE = 0.655;
const RAMP = 0.17;
const FULL = Math.PI * 2;
/** The lowest turn begins at the back, so the front shows whole storeys. */
const START = -2.2;

const radiusAt = (climbed: number): number => FOOT - SHRINK * climbed;
const levelAt = (climbed: number): number => BASE.height + RISE * climbed;

/** Which turn of the ramp stands above a place on the wall. */
function storey(angle: number, y: number): number {
  const part = (angle - START) / FULL;
  return Math.max(Math.ceil((y - BASE.height) / RISE - part), part < 0 ? 1 : 0) + part;
}

const SAND = ["#93744d", "#d0b083"] as const;
const MORTAR = "#8b6d49";
const DUST = "#c6a97c";

export function makeMalwiya(kit: Kit, turn = 0): Promise<Built> {
  const around = kit.small ? 40 : 72;
  const steps = around * TURNS;
  const spiral = (climbed: number, radius: number, y: number): readonly [number, number, number] => {
    const angle = START + climbed * FULL;
    return [Math.sin(angle) * radius, y, Math.cos(angle) * radius];
  };
  // each wall stands on the ramp of the turn below
  const wall = drape(5, steps, (row, column) => {
    const climbed = column * TURNS;
    const below = Math.max(levelAt(climbed - 1), BASE.height);
    return spiral(climbed, radiusAt(climbed) + (1 - row) * 0.012, below + (levelAt(climbed) - below) * row);
  });
  const top = drape(1, steps, (row, column) => {
    const climbed = column * TURNS;
    return spiral(climbed, radiusAt(climbed) + 0.018 - row * (RAMP + 0.05), levelAt(climbed) + 0.004);
  });
  const kerb = drape(2, steps, (row, column) => {
    const climbed = column * TURNS;
    return spiral(climbed, radiusAt(climbed) + [0.004, 0.022, 0.018][row * 2], levelAt(climbed) + [-0.055, -0.045, 0.006][row * 2]);
  });
  const crown = levelAt(TURNS);
  const lantern = radiusAt(TURNS) - 0.13;
  const [half, side] = [BASE.width / 2, BASE.width];
  const niches = Array.from({ length: 7 }, (_, i) => ({ x: (i - 3) * 0.43, y: 0.1, width: 0.24, height: 0.27, kind: "pointed" as const, steps: 4 }));
  const faces = [0, 1, 3].flatMap((quarter) => {
    const spot = { turn: (quarter * Math.PI) / 2, x: Math.sin((quarter * Math.PI) / 2) * half, z: Math.cos((quarter * Math.PI) / 2) * half };
    return [part(pierced(plain(side, BASE.height), niches, 0.07, spot), "clay", DUST), ...niches.map(({ x, y, width, height }) => part(archBand(width, height, "pointed", 0.022, 0.012, { x, y }, 4).applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, half)).applyMatrix4(new THREE.Matrix4().makeRotationY(spot.turn)), "clay", DUST))];
  });
  // eight pointed niches ring the little house on top
  const doors = Array.from({ length: 9 }, (_, i) => (i / 8) * FULL);
  const house = doors.flatMap((angle) => [
    part(archBand(0.13, 0.3, "pointed", 0.03, 0.035, { y: 0 }, 4).applyMatrix4(new THREE.Matrix4().makeTranslation(0, crown - 0.02, lantern - 0.012)).applyMatrix4(new THREE.Matrix4().makeRotationY(angle)), "clay", DUST),
    part(block(0.125, 0.25, 0.01).applyMatrix4(new THREE.Matrix4().makeTranslation(0, crown - 0.02, lantern + 0.001)).applyMatrix4(new THREE.Matrix4().makeRotationY(angle)), "clay", "#2c1f16"),
  ]);
  const parts = [
    part(wall, "clay", MORTAR),
    part(top, "clay", DUST),
    part(kerb, "clay", DUST),
    part(block(side - 0.14, BASE.height - 0.01, side - 0.14, {}, 0.3), "clay", "#6d4f33"),
    part(block(side, 0.03, side, { y: BASE.height - 0.03 }, 0.2), "clay", DUST),
    part(block(side + 0.22, 0.09, side + 0.22, {}, 0.2), "clay", "#8b6a48"),
    ...faces,
    part(turned([[lantern, crown - RISE], [lantern, crown + 0.36], [lantern + 0.035, crown + 0.375], [lantern + 0.035, crown + 0.42], [lantern - 0.01, crown + 0.425], [0, crown + 0.44]], 32), "clay", DUST),
    ...house,
  ];

  const size = kit.small ? ([0.2, 0.085, 0.014] as const) : ([0.115, 0.044, 0.01] as const);
  const height = levelAt(TURNS) - BASE.height;
  const cone: Laid[] = courses([FULL * 1.2, height], [size[0], size[1], size[2]], (x, y) => {
    // the back is never seen; bricks keep their size, so upper courses have fewer
    const up = BASE.height + y;
    const wide = radiusAt((up - BASE.height) / RISE + 0.5);
    const angle = (x - FULL * 0.6) / wide;
    if (Math.abs(angle) > 1.9) return null;
    const climbed = storey(angle, up);
    if (climbed > TURNS || levelAt(climbed) - up < 0.06 || up - levelAt(climbed - 1) < 0.02) return null;
    const out = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
    return { at: out.clone().multiplyScalar(radiusAt(climbed) + 0.009).setY(up), out };
  }, 3);
  const tower = courses([FULL * lantern, RISE - 0.04], size, (x, y) => {
    const angle = x / lantern - Math.PI;
    const out = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
    const up = crown - RISE + y;
    return Math.abs(angle) < 1.9 ? { at: out.clone().multiplyScalar(lantern + 0.004).setY(up), out } : null;
  }, 13);
  const isWall = (x: number, y: number) => y > 0.09 && !niches.some((n) => Math.abs(x - n.x) < n.width / 2 + 0.05 && y > n.y - 0.02 && y < n.y + n.height + 0.03);
  const front = courses([side, BASE.height - 0.04], size, flatSpot(-half, half, isWall), 5);
  const flank = [-1, 1].flatMap((hand) => courses([side, BASE.height - 0.04], size, (x, y) => (isWall(x - half, y) ? { at: new THREE.Vector3(hand * half, y, hand * (half - x)), out: new THREE.Vector3(hand, 0, 0) } : null), 7 + hand));
  return raise(kit, { parts, laid: [{ stones: [...cone, ...tower, ...front, ...flank], stuff: "clay", tints: SAND }], turn });
}
