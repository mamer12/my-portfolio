import * as THREE from "three";
import { inflate } from "@/lib/solid";
import { loadRelief, patch, type Kit } from "./kit";

/** Painted, rounded bodies cut from a picture. */
export type Box = readonly [x: number, y: number, width: number, height: number];

export interface Sheet {
  readonly size: readonly [number, number];
  readonly face: THREE.Material;
  readonly shade: THREE.Material;
  readonly paint: THREE.Texture;
  readonly small: boolean;
  /** How far the hem swings, in world units. */
  readonly sway: { value: number };
}
interface Pictures {
  readonly shape: THREE.Texture;
  readonly paint: THREE.Texture;
}

const loaded = new WeakMap<Kit, Map<string, Promise<Pictures>>>();

/** Several people can wear the same costume, so each picture is fetched once. */
function loadPictures(kit: Kit, name: string): Promise<Pictures> {
  const known = loaded.get(kit) ?? new Map<string, Promise<Pictures>>();
  loaded.set(kit, known);
  const found = known.get(name);
  if (found) return found;
  const fresh = Promise.all([loadRelief(name, kit), new THREE.TextureLoader().loadAsync(`/art/${name}-paint.webp`)]).then(([shape, paint]) => {
    paint.colorSpace = THREE.SRGBColorSpace;
    paint.anisotropy = 4;
    kit.fresh.add(paint);
    return { shape, paint };
  });
  known.set(name, fresh);
  fresh.catch(() => known.delete(name)); // a second try asks the network again
  return fresh;
}

const SWAY_HEAD = "attribute float cloth;uniform float uSway;";
const SWAY = "transformed.x+=uSway*cloth*cloth;";

export async function loadSheet(kit: Kit, name: string, size: readonly [number, number], wallGap = 1): Promise<Sheet> {
  const { shape, paint } = await loadPictures(kit, name);
  const sway = { value: 0 };
  const face = patch(new THREE.MeshStandardMaterial({ map: paint, alphaTest: 0.5, side: THREE.DoubleSide }), kit, {
    uniforms: { uShape: { value: shape }, uSway: sway },
    vertexHead: SWAY_HEAD,
    vertex: SWAY,
    head: "uniform sampler2D uShape;vec2 gS;float gGold;vec4 gN;",
    colour: /* glsl */ `vec4 m=texture2D(uShape,vMapUv);gN=texture2D(uNoise,vMapUv*2.3);gS=((m.xy-.502)*3.2+(gN.ba-.502)*.14);vec3 c=diffuseColor.rgb;
    gGold=smoothstep(.5,.75,(c.r-c.b)/max(c.r,.02))*smoothstep(.1,.22,c.g);diffuseColor.rgb=c*mix(1.,mix(.9,1.12,gN.g),gGold)*(.62+.5*m.b);`,
    rough: "mix(.34+.14*gN.r,.24+.12*gN.r,gGold)",
    metal: "gGold*.55",
    normal: "normalize(vN-vT*gS.x-vB*gS.y)",
  });
  // the shadow falls the same way whichever way the piece is turned
  const shade = new THREE.ShaderMaterial({
    uniforms: { uPaint: { value: paint }, uGap: { value: wallGap }, uSway: sway },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `${SWAY_HEAD}uniform float uGap;varying vec2 vUv;void main(){vUv=uv;vec3 transformed=position;${SWAY}vec4 w=modelMatrix*vec4(transformed,1.);w.xyz+=vec3(.16,-.14,-.3)*uGap;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: "uniform sampler2D uPaint;varying vec2 vUv;void main(){gl_FragColor=vec4(0.,0.,.01,.5*smoothstep(.1,.9,texture2D(uPaint,vUv,3.).a));}",
  });
  return { size, face, shade, sway, paint, small: kit.small };
}

interface Cut {
  readonly box: Box;
  /** The point, inside the box, that sits on the origin. */
  readonly pivot: readonly [number, number];
  readonly unit: number;
  /** Half the depth of the widest parts, in world units. */
  readonly deep: number;
  /** How far the rounding reaches in from the outline, in picture units. Small: a slab with soft edges. */
  readonly round: number;
  /** Picture row, inside the box, from which it is open below; cloth there also swings. */
  readonly loose?: number;
  /** Samples along the longer side. */
  readonly detail?: number;
}

const bodies = new WeakMap<THREE.Texture, Map<string, THREE.BufferGeometry>>();

/** Reads the outline of one piece from the picture. */
function outline({ paint, size, small }: Sheet, { box: [x, y, w, h], detail = 84 }: Cut) {
  const image = paint.image as HTMLImageElement;
  const cell = Math.max(w, h) / (small ? Math.min(detail, 48) : detail);
  const [columns, rows] = [Math.ceil(w / cell) + 3, Math.ceil(h / cell) + 3];
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [columns, rows];
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) throw new Error("This browser cannot read pictures");
  pen.imageSmoothingQuality = "high";
  const [sx, sy] = [image.width / size[0], image.height / size[1]];
  pen.drawImage(image, x * sx, y * sy, w * sx, h * sy, 1.5, 1.5, w / cell, h / cell);
  const { data } = pen.getImageData(0, 0, columns, rows);
  // pixel centres; one empty cell all round
  const solid = Float32Array.from({ length: columns * rows }, (_, i) => {
    const [cx, cy] = [i % columns, Math.floor(i / columns)];
    return cx === 0 || cy === 0 || cx === columns - 1 || cy === rows - 1 ? 0 : data[i * 4 + 3] / 255;
  });
  return { cell, columns, rows, solid };
}

function body(sheet: Sheet, cut: Cut): THREE.BufferGeometry {
  const known = bodies.get(sheet.paint) ?? new Map<string, THREE.BufferGeometry>();
  bodies.set(sheet.paint, known);
  const key = JSON.stringify(cut);
  const found = known.get(key);
  if (found) return found;
  const { box: [x, y, , h], pivot, unit, deep, round, loose } = cut;
  const { cell, ...shape } = outline(sheet, cut);
  const { points, faces } = inflate(shape, { radius: round / cell, depth: deep, openFrom: loose === undefined ? undefined : loose / cell + 1 });
  const count = points.length / 3;
  const [uv, cloth] = [new Float32Array(count * 2), new Float32Array(count)];
  const place = points.slice();
  for (let i = 0; i < count; i++) {
    const [px, py] = [(points[i * 3] - 1) * cell, (points[i * 3 + 1] - 1) * cell];
    place[i * 3] = (px - pivot[0]) * unit;
    place[i * 3 + 1] = (pivot[1] - py) * unit;
    uv[i * 2] = (x + px) / sheet.size[0];
    uv[i * 2 + 1] = 1 - (y + py) / sheet.size[1];
    if (loose !== undefined) cloth[i] = Math.max(0, (py - loose) / (h - loose));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(place, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute("cloth", new THREE.BufferAttribute(cloth, 1));
  geometry.setIndex([...faces]);
  geometry.computeVertexNormals();
  known.set(key, geometry);
  return geometry;
}

/** One piece: a solid body and its shadow. Two draw calls. */
export function cutPiece(sheet: Sheet, cut: Cut): THREE.Group {
  const geometry = body(sheet, cut);
  const group = new THREE.Group();
  const [, , w, h] = cut.box;
  const flat = new THREE.PlaneGeometry(w * cut.unit, h * cut.unit);
  flat.translate((w / 2 - cut.pivot[0]) * cut.unit, (cut.pivot[1] - h / 2) * cut.unit, 0);
  const uv = flat.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (cut.box[0] + uv.getX(i) * w) / sheet.size[0], 1 - (cut.box[1] + (1 - uv.getY(i)) * h) / sheet.size[1]);
  flat.setAttribute("cloth", new THREE.BufferAttribute(new Float32Array(uv.count), 1));
  const shadow = new THREE.Mesh(flat, sheet.shade);
  shadow.renderOrder = 2;
  group.add(new THREE.Mesh(geometry, sheet.face), shadow);
  return group;
}

/** The objects people handle are modelled, not painted: see props/. */
export { loadProps, type MakeProp, type PropName } from "./props/index";

/** Grows an object into view. At 0 it is not drawn at all. */
export function show(object: THREE.Object3D, amount: number, size = 1): void {
  object.visible = amount > 0.01;
  object.scale.setScalar(Math.max(amount, 0.01) * size);
}
