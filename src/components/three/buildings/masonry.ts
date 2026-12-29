import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { matter, merge, type Part, type Stuff } from "../matter";
import { nextFrame, type Kit } from "../kit";
import { chance, tube, type Flat, type Point } from "./shapes";
import { breath } from "./breath";
import { makeShade, shadeGeometry, type Shade } from "./shade";

/** One brick or stone, laid by hand on a wall behind it. */
export interface Laid {
  readonly at: THREE.Vector3;
  /** The way its face looks. */
  readonly out: THREE.Vector3;
  readonly size: readonly [width: number, height: number, depth: number];
  readonly tone: number;
  readonly roll?: number;
  /** Its own colour, for things that are not all of one kind. */
  readonly tint?: string;
}

/** A pattern of courses. `spot` says where a place on the unrolled wall is; null leaves a gap. */
export function courses(
  [width, height]: Flat,
  [long, tall, deep]: readonly [number, number, number],
  spot: (x: number, y: number) => { readonly at: THREE.Vector3; readonly out: THREE.Vector3 } | null,
  seed = 1,
  worn = 0.04,
): Laid[] {
  const random = chance(seed);
  const laid: Laid[] = [];
  const rows = Math.max(1, Math.round(height / tall));
  const step = height / rows;
  for (let row = 0; row < rows; row++) {
    const y = (row + 0.5) * step;
    for (let x = (row % 2) * -0.5 * long; x < width; x += long) {
      const [from, to] = [Math.max(x, 0), Math.min(x + long, width)];
      const share = to - from;
      const [tone, lost, tilt] = [random(), random(), random()];
      if (share < long * 0.2 || lost < worn) continue;
      const found = spot((from + to) / 2, y);
      if (!found) continue;
      // rain and sun bleach whole patches, not single bricks
      const patch = 0.5 + 0.25 * Math.sin(x * 1.9 + seed) + 0.25 * Math.sin(y * 2.7 + x * 1.3 + seed * 2);
      laid.push({ ...found, size: [share - 0.007, step - 0.007, deep * (0.75 + tone * 0.5)], tone: tone * 0.55 + patch * 0.45, roll: (tilt - 0.5) * 0.03 });
    }
  }
  return laid;
}

/** A course follows its own height even where the wall is cut by openings. */
export const flatSpot = (left: number, z: number, isWall: (x: number, y: number) => boolean) => {
  const out = new THREE.Vector3(0, 0, 1);
  return (x: number, y: number) => (isWall(left + x, y) ? { at: new THREE.Vector3(left + x, y, z), out } : null);
};

/** Bricks set on edge all round an arch, each pointing at its middle. */
export function voussoirs(line: readonly Flat[], [long, thick, deep]: readonly [number, number, number], z: number, seed: number, spot: Flat = [0, 0]): Laid[] {
  const random = chance(seed);
  const laid: Laid[] = [];
  let carry = 0;
  for (let i = 1; i < line.length; i++) {
    const [[ax, ay], [bx, by]] = [line[i - 1], line[i]];
    const length = Math.hypot(bx - ax, by - ay);
    const [dx, dy] = [(bx - ax) / length, (by - ay) / length];
    for (; carry < length; carry += thick) {
      const tone = random();
      // outward is to the left of the way the line runs
      const [x, y] = [ax + dx * carry - dy * long * 0.5, ay + dy * carry + dx * long * 0.5];
      if (y > 0.01) laid.push({ at: new THREE.Vector3(spot[0] + x, spot[1] + y, z), out: new THREE.Vector3(0, 0, 1), size: [long - 0.008, thick - 0.008, deep * (0.8 + tone * 0.4)], tone, roll: Math.atan2(dx, -dy) });
    }
    carry -= length;
  }
  return laid;
}

/** Stones of one kind, between two colours. */
interface Masonry {
  readonly stones: readonly Laid[];
  readonly stuff: Stuff;
  readonly tints: readonly [string, string];
}

/** What a building is made of: joined parts, and masonry laid over them. */
export interface Plan {
  readonly parts: readonly Part[];
  /** Bundles whose grain follows a bend: see grown. */
  readonly bent?: readonly THREE.BufferGeometry[];
  readonly laid?: readonly Masonry[];
  /** How it is turned, so its shade falls the right way. */
  readonly turn?: number;
}

/** Ready to be drawn any number of times: copies share everything. */
export interface Built {
  copy(mirrored?: boolean): THREE.Group;
}

/** A bent bundle of stalks or a curved stem. The grain runs along the bend, not straight across it. */
export function grown(path: readonly Point[], radius: (along: number) => number, sides: number, stuff: Stuff, tint: string): THREE.BufferGeometry {
  const geometry = merge([{ geometry: tube(path, radius, sides), stuff, tint }]);
  const [along, matters] = [geometry.getAttribute("along"), geometry.getAttribute("matter")];
  const way = new THREE.Vector3();
  for (let i = 0; i < along.count; i++) {
    const ring = Math.floor(i / sides);
    const [from, to] = [path[Math.max(ring - 1, 0)], path[Math.min(ring + 1, path.length - 1)]];
    way.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
    along.setXYZ(i, way.x, way.y, way.z);
    const angle = ((i % sides) / sides) * Math.PI * 2;
    matters.setZ(i, (angle > Math.PI ? angle - Math.PI * 2 : angle) * radius(ring / (path.length - 1)));
  }
  return geometry;
}

const UP = new THREE.Vector3(0, 1, 0);
const NEAR: readonly Flat[] = [[-0.8, -0.5], [0.8, -0.5], [0, 0], [-0.8, 0.5], [0.8, 0.5]];

/** Five faces: nobody sees the side a brick lies on. Clay wears rounder than cut stone. */
function brickShape(stuff: Stuff): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  const [f, e] = [0.5, stuff === "clay" ? 0.45 : 0.482];
  const front = [[-e, -e, 1], [e, -e, 1], [e, e, 1], [-e, e, 1]];
  const back = [[-f, -f, 0], [f, -f, 0], [f, f, 0], [-f, f, 0]];
  const positions: number[] = [];
  const quad = (...corners: number[][]) => { for (const i of [0, 1, 2, 0, 2, 3]) positions.push(...corners[i]); };
  quad(front[0], front[1], front[2], front[3]);
  for (let i = 0; i < 4; i++) quad(back[i], back[(i + 1) % 4], front[(i + 1) % 4], front[i]);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Parts joined, or stones laid, before looking at the clock. */
const PARTS = 16;
const STONES = 12;

/** Joins the parts of a building a handful at a time. */
async function join(parts: readonly Part[], bent: readonly THREE.BufferGeometry[]): Promise<THREE.BufferGeometry> {
  const pieces: THREE.BufferGeometry[] = [];
  for (let i = 0; i < parts.length; i += PARTS) {
    if (breath.spent) await breath.rest();
    pieces.push(merge(parts.slice(i, i + PARTS)));
  }
  if (breath.spent) await breath.rest();
  return mergeGeometries([...pieces, ...bent]);
}

interface Wall {
  readonly shape: THREE.BufferGeometry;
  readonly places: THREE.InstancedBufferAttribute;
  readonly colours: THREE.InstancedBufferAttribute;
  readonly count: number;
}

/** Lays one kind of stone, each in the light that reaches it. */
async function lay({ stones, stuff, tints }: Masonry, shade: Shade): Promise<Wall> {
  const shape = merge([{ geometry: brickShape(stuff), stuff, tint: "#ffffff" }]);
  const places = new Float32Array(stones.length * 16);
  const colours = new Float32Array(stones.length * 3);
  const [whole, side, up, spot, colour] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Color()];
  const [dark, light] = tints.map((tint) => new THREE.Color(tint));
  for (const [i, { at, out, size, tone, roll = 0, tint }] of stones.entries()) {
    if (i % STONES === 0 && breath.spent) await breath.rest();
    side.crossVectors(UP, out);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize().applyAxisAngle(out, roll);
    up.crossVectors(out, side);
    whole.makeBasis(side.clone().multiplyScalar(size[0]), up.clone().multiplyScalar(size[1]), out.clone().multiplyScalar(size[2])).setPosition(at);
    whole.toArray(places, i * 16);
    // one sample would make neighbours jump from light to dark
    const reach = Math.min(size[0], 0.2);
    const fallen = NEAR.reduce((sum, [u, v]) => sum + shade.at(spot.copy(at).addScaledVector(out, size[2]).addScaledVector(side, u * reach).addScaledVector(up, v * reach), out), 0) / NEAR.length;
    (tint ? colour.set(tint) : colour.lerpColors(dark, light, tone)).multiplyScalar(fallen);
    colour.toArray(colours, i * 3);
  }
  return { shape, places: new THREE.InstancedBufferAttribute(places, 16), colours: new THREE.InstancedBufferAttribute(colours, 3), count: stones.length };
}

/** Joins the parts, lays the masonry and lets shade fall over all of it, with a pause whenever a frame is due. */
export async function raise(kit: Kit, { parts, bent = [], laid = [], turn = 0 }: Plan): Promise<Built> {
  await breath.rest();
  const body = await join(parts, bent);
  const shade = await makeShade([body], turn);
  await shadeGeometry(body, shade);
  const walls: Wall[] = [];
  for (const masonry of laid) if (masonry.stones.length > 0) walls.push(await lay(masonry, shade));
  await nextFrame();
  return {
    copy(mirrored = false) {
      const group = new THREE.Group();
      group.add(new THREE.Mesh(body, matter(kit)));
      walls.forEach(({ shape, places, colours, count }) => {
        const wall = new THREE.InstancedMesh(shape, matter(kit), 0);
        wall.instanceMatrix = places;
        wall.instanceColor = colours;
        wall.count = count;
        group.add(wall);
      });
      if (mirrored) group.scale.y = -1;
      return group;
    },
  };
}
