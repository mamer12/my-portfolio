import * as THREE from "three";
import { MATTER, MATTER_COLOUR, MATTER_VERTEX, MATTER_VERTEX_HEAD } from "./matter-shader";
import { patch, type Kit } from "./kit";

/** Every made thing in the journey: one material, one shader. What a surface is made of travels with its points. */
export type Stuff = "gold" | "silver" | "bronze" | "clay" | "wood" | "reed" | "cloth" | "plaster" | "glaze" | "stone" | "paper" | "leaf" | "leather";

export interface Part {
  readonly geometry: THREE.BufferGeometry;
  readonly stuff: Stuff;
  /** sRGB hex; default is the natural colour of the stuff. */
  readonly tint?: string;
}

/** The number each stuff has in the shader, and its natural colour. */
const STUFFS: Readonly<Record<Stuff, readonly [id: number, tint: string]>> = {
  gold: [0, "#eeb055"],
  silver: [1, "#d6d2c8"],
  bronze: [2, "#a9743f"],
  clay: [3, "#9c7557"],
  wood: [4, "#5b412d"],
  reed: [5, "#a28a5c"],
  cloth: [6, "#c4b391"],
  plaster: [7, "#bba98b"],
  glaze: [8, "#1c3f9e"],
  stone: [9, "#8a8171"],
  paper: [10, "#c6b28c"],
  leaf: [11, "#4b5f33"],
  leather: [12, "#623820"],
};

/** Red stone set in gold: use it on glaze. */
export const GARNET = "#8e1206";

/** Parts thinner than this share of their width are flat: their grain runs straight across, not round. */
const FLAT = 0.6;
/** Edges rounder than this radius, in world units, count as fully worn. */
const WORN = 0.03;

type Triple = readonly [number, number, number];
const AXES: readonly Triple[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

/** Which way the grain runs (the longest side), and how far across it a point lies. */
function grainOf(box: THREE.Box3): { readonly along: Triple; across(x: number, y: number, z: number): number } {
  const size = box.getSize(new THREE.Vector3()).toArray();
  const middle = box.getCenter(new THREE.Vector3()).toArray();
  const [long, wide, thin] = [0, 1, 2].sort((a, b) => size[b] - size[a]);
  const isRound = size[thin] > size[wide] * FLAT;
  const radius = (size[wide] + size[thin]) / 4;
  // the seam of the angle is turned away from the viewer
  const [side, front] = thin === 2 || (wide !== 2 && thin > wide) ? [wide, thin] : [thin, wide];
  return {
    along: AXES[long],
    across(...point) {
      if (!isRound) return point[wide] - middle[wide];
      return Math.atan2(point[side] - middle[side], point[front] - middle[front]) * radius;
    },
  };
}

/** How sharply the surface bends at each point: above 0 on edges, below 0 in hollows. */
function bends(points: Float32Array, normals: Float32Array, index: Uint32Array): Float32Array {
  const count = points.length / 3;
  const same = new Map<number, number>();
  const weld = new Uint32Array(count);
  const step = (value: number) => Math.round(value * 2e3) + 65536; // half a thousandth; safe to 32 units out
  for (let i = 0; i < count; i++) {
    const key = (step(points[i * 3]) * 131072 + step(points[i * 3 + 1])) * 131072 + step(points[i * 3 + 2]);
    const known = same.get(key);
    weld[i] = known ?? i;
    if (known === undefined) same.set(key, i);
  }
  const mean = new Float32Array(points.length);
  for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) mean[weld[i] * 3 + k] += normals[i * 3 + k];
  const [sum, edges] = [new Float32Array(count), new Float32Array(count)];
  const measure = (a: number, b: number) => {
    const [dx, dy, dz] = [points[a * 3] - points[b * 3], points[a * 3 + 1] - points[b * 3 + 1], points[a * 3 + 2] - points[b * 3 + 2]];
    const far = dx * dx + dy * dy + dz * dz;
    const long = Math.hypot(mean[a * 3], mean[a * 3 + 1], mean[a * 3 + 2]);
    if (far < 1e-8 || long < 1e-6) return;
    sum[a] += (2 * (dx * mean[a * 3] + dy * mean[a * 3 + 1] + dz * mean[a * 3 + 2])) / (long * far);
    edges[a]++;
  };
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [weld[index[i]], weld[index[i + 1]], weld[index[i + 2]]];
    for (const [from, to] of [[a, b], [b, c], [c, a]]) {
      measure(from, to);
      measure(to, from);
    }
  }
  return Float32Array.from({ length: count }, (_, i) => Math.min(Math.max((sum[weld[i]] / Math.max(edges[weld[i]], 1)) * WORN, -1), 1));
}

/** Mirrored copies keep their old winding: turn every triangle to the side its normals are on. */
function faceOut(points: Float32Array, normals: Float32Array, index: Uint32Array): void {
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < index.length; i += 3) {
    const [p, q, r] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
    a.fromArray(points, p);
    b.fromArray(points, q).sub(a);
    c.fromArray(points, r).sub(a);
    b.cross(c);
    const side = b.x * (normals[p] + normals[q] + normals[r]) + b.y * (normals[p + 1] + normals[q + 1] + normals[r + 1]) + b.z * (normals[p + 2] + normals[q + 2] + normals[r + 2]);
    if (side < 0) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
  }
}

interface Piece {
  readonly points: Float32Array;
  readonly normals: Float32Array;
  readonly index: Uint32Array;
  /** Stuff, worn edge, distance across the grain, and a number of its own. */
  readonly matter: Float32Array;
  readonly along: Triple;
  readonly tint: THREE.Color;
}

function read({ geometry, stuff, tint }: Part, order: number): Piece {
  const position = geometry.getAttribute("position");
  const { count } = position;
  let normal = geometry.getAttribute("normal");
  if (!normal) {
    const bare = new THREE.BufferGeometry().setAttribute("position", position).setIndex(geometry.getIndex());
    bare.computeVertexNormals();
    normal = bare.getAttribute("normal");
  }
  const [points, normals] = [new Float32Array(count * 3), new Float32Array(count * 3)];
  for (let i = 0; i < count; i++) {
    points.set([position.getX(i), position.getY(i), position.getZ(i)], i * 3);
    normals.set([normal.getX(i), normal.getY(i), normal.getZ(i)], i * 3);
  }
  const given = geometry.getIndex();
  const index = Uint32Array.from({ length: given ? given.count : count }, (_, i) => (given ? given.getX(i) : i));
  faceOut(points, normals, index);
  const { along, across } = grainOf(new THREE.Box3().setFromArray(points));
  const bend = bends(points, normals, index);
  const [id, natural] = STUFFS[stuff];
  const own = (order * 0.618) % 1;
  const matter = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) matter.set([id, bend[i], across(points[i * 3], points[i * 3 + 1], points[i * 3 + 2]), own], i * 4);
  return { points, normals, index, matter, along, tint: new THREE.Color(tint ?? natural) };
}

/** Joins parts into one geometry for the shared material. Works for InstancedMesh and mirrored copies too. */
export function merge(parts: readonly Part[]): THREE.BufferGeometry {
  const pieces = parts.map(read);
  const count = pieces.reduce((sum, { points }) => sum + points.length / 3, 0);
  const [position, normal, along, tint] = [3, 3, 3, 3].map((size) => new Float32Array(count * size));
  const matter = new Float32Array(count * 4);
  const index = new Uint32Array(pieces.reduce((sum, piece) => sum + piece.index.length, 0));
  let [first, corner] = [0, 0];
  for (const piece of pieces) {
    position.set(piece.points, first * 3);
    normal.set(piece.normals, first * 3);
    matter.set(piece.matter, first * 4);
    const many = piece.points.length / 3;
    for (let i = first; i < first + many; i++) {
      along.set(piece.along, i * 3);
      piece.tint.toArray(tint, i * 3);
    }
    for (const at of piece.index) index[corner++] = at + first;
    first += many;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute("matter", new THREE.BufferAttribute(matter, 4));
  geometry.setAttribute("along", new THREE.BufferAttribute(along, 3));
  geometry.setAttribute("tint", new THREE.BufferAttribute(tint, 3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  return geometry;
}

const made = new WeakMap<Kit, THREE.MeshStandardMaterial>();
const ours = new WeakSet<THREE.Material>();

/** The one material. Geometry must come from merge or build. */
export function matter(kit: Kit): THREE.MeshStandardMaterial {
  const known = made.get(kit);
  if (known) return known;
  const material = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), kit, {
    uniforms: {},
    vertexHead: MATTER_VERTEX_HEAD,
    vertex: MATTER_VERTEX,
    head: MATTER,
    colour: MATTER_COLOUR,
    rough: "gR",
    metal: "gM",
    normal: "normalize(gFace*vN-(vT*gG.x+vB*gG.y+vZ*gG.z))",
    light: `reflectedLight.indirectDiffuse*=gAO;reflectedLight.indirectSpecular*=gAO;reflectedLight.directDiffuse*=mix(1.,gAO,.35);
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*gSheen*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);`,
  });
  made.set(kit, material);
  ours.add(material);
  return material;
}

const STILL = new THREE.InstancedBufferAttribute(new Float32Array(new THREE.Matrix4().elements), 16);
const PLAIN = new THREE.InstancedBufferAttribute(new Float32Array([1, 1, 1]), 3);

/** Draws a single mesh as one copy of itself, so it shares the shader of things that come in numbers. */
export function asCopy(mesh: THREE.Mesh, coloured = false): void {
  // the marks by which the renderer knows an InstancedMesh; everything else stays an ordinary mesh
  Object.assign(mesh, { isInstancedMesh: true, instanceMatrix: STILL, instanceColor: coloured ? PLAIN : null, morphTexture: null, count: 1 });
}

/**
 * One thing, many things and many things with colours of their own are three shaders to three.js, and each takes the
 * graphics card a tenth of a second to build. So everything made of matter is drawn as "many, with colours": a single
 * thing is one copy, where it stands, in white.
 */
export function likeTheRest(object: THREE.Object3D): void {
  if (!(object instanceof THREE.Mesh) || !ours.has(object.material)) return;
  if (!(object instanceof THREE.InstancedMesh)) asCopy(object, true);
  else object.instanceColor ??= new THREE.InstancedBufferAttribute(new Float32Array(object.instanceMatrix.count * 3).fill(1), 3);
}

/** Everything pressed onto one plane behind, the way the people's shadows are; writing depth there keeps it from darkening twice. */
function shadeFor(gap: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uGap: { value: gap } },
    transparent: true,
    depthFunc: THREE.LessDepth,
    side: THREE.DoubleSide,
    vertexShader: "uniform float uGap;void main(){vec4 w=modelMatrix*vec4(position,1.);w.xy+=vec2(.2,-.16)*uGap;w.z=modelMatrix[3].z-.34*uGap;gl_Position=projectionMatrix*viewMatrix*w;}",
    // two sides of one body land on the same depth only after rounding; without it the second darkens stray lines
    fragmentShader: "void main(){gl_FragDepth=floor(gl_FragCoord.z*32768.)/32768.;gl_FragColor=vec4(0.,0.,.01,.42);}",
  });
}

const shades = new Map<number, THREE.ShaderMaterial>();

/** One body and one flat shadow on the wall behind: two draw calls. `wallGap` means what it means for the people. */
export function build(kit: Kit, parts: readonly Part[], wallGap = 1): THREE.Group {
  const geometry = merge(parts);
  const shade = shades.get(wallGap) ?? shadeFor(wallGap);
  shades.set(wallGap, shade);
  const shadow = new THREE.Mesh(geometry, shade);
  shadow.renderOrder = 2;
  shadow.frustumCulled = false; // it lies beside the body, not on it
  const group = new THREE.Group();
  group.add(new THREE.Mesh(geometry, matter(kit)), shadow);
  return group;
}

/** The people and their things press a flat shadow on a wall behind them: their only ShaderMaterial. */
export const hideWallShadow = (thing: THREE.Object3D): void =>
  thing.traverse((one) => { if (one instanceof THREE.Mesh && one.material instanceof THREE.ShaderMaterial) one.visible = false; });
