import * as THREE from "three";
import { loadPixels, loadRelief } from "./pictures";
import { COMMON, makeFlaws } from "./surface";

export { COMMON, loadPixels, loadRelief };

/** What a place needs to know to draw one frame. */
export interface View {
  /** 0 when the section pins, 1 when it lets go. */
  readonly progress: number;
  readonly time: number;
  readonly delta: number;
  /** Pointer, -0.5 to 0.5. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** 0 on a wide screen, 1 on a phone. */
  readonly tall: number;
  /** While the seal rolls in ahead of this scene: its middle and radius on screen, in pixels. */
  readonly seal: { readonly x: number; readonly radius: number } | null;
  /** How far the camera is carried along with the seal. */
  readonly slide: number;
  /** The number of the last passage. */
  readonly last: number;
}

export interface Place {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  update(view: View): void;
  /** The passage that belongs to the thing under the pointer, if any. */
  pick?(pointer: THREE.Vector2): number | null;
  /** Called when another scene takes over the screen. */
  leave?(): void;
}

/** Follows the scroll all the way, slower at each stop, so the picture never stands still under a moving hand. */
export const glide = (position: number): number => mix(position, rest(position), 0.6);

export interface Kit {
  readonly renderer: THREE.WebGLRenderer;
  readonly small: boolean;
  readonly noise: THREE.DataTexture;
  readonly studio: THREE.Texture;
  /** Pictures that still have to be sent to the graphics card, one per frame. */
  readonly fresh: Set<THREE.Texture>;
  readonly opened: Promise<void>;
}

export type MakePlace = (kit: Kit) => Promise<Place>;

export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Rests on whole steps and moves between them, so there is time to read. */
export function rest(position: number, from = 0.18, to = 0.82): number {
  const step = Math.floor(position);
  const t = Math.min(Math.max((position - step - from) / (to - from), 0), 1);
  return step + t * t * (3 - 2 * t);
}

export const nextFrame = (): Promise<unknown> => new Promise((done) => requestAnimationFrame(done));

/** Four tiling noises in one texture: two heights, and the slope of a third. */
export function makeNoise(): THREE.DataTexture {
  const size = 512;
  // the same numbers every time, so the photographs of the scenes show the same bricks as the scenes
  let seed = 575;
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /** Five layers of random dots, each finer and fainter, blended smoothly between dots. */
  const cloud = (first: number): Float32Array => {
    const out = new Float32Array(size * size);
    for (let k = 0; k < 5; k++) {
      const period = first * 2 ** k;
      const weight = 0.5 ** (k + 1) / 0.97;
      const grid = Float32Array.from({ length: period * period }, next);
      // the same for rows and columns, so it is worked out once
      const [here, after, ease] = [new Int32Array(size), new Int32Array(size), new Float32Array(size)];
      for (let p = 0; p < size; p++) {
        const at = (p / size) * period;
        const t = at - Math.floor(at);
        here[p] = Math.floor(at);
        after[p] = (here[p] + 1) % period;
        ease[p] = t * t * (3 - 2 * t);
      }
      for (let y = 0; y < size; y++) {
        const [low, high] = [here[y] * period, after[y] * period];
        for (let x = 0; x < size; x++) {
          const [i, j, u] = [here[x], after[x], ease[x]];
          const below = grid[low + i] + (grid[low + j] - grid[low + i]) * u;
          const above = grid[high + i] + (grid[high + j] - grid[high + i]) * u;
          out[y * size + x] += (below + (above - below) * ease[y]) * weight;
        }
      }
    }
    return out;
  };
  const [a, b, height] = [cloud(4), cloud(7), cloud(12)];
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const [row, up, down] = [y * size, ((y + 1) % size) * size, ((y + size - 1) % size) * size];
    for (let x = 0; x < size; x++) {
      const at = (row + x) * 4;
      data[at] = a[row + x] * 255;
      data[at + 1] = b[row + x] * 255;
      data[at + 2] = 128 + (height[row + ((x + 1) % size)] - height[row + ((x + size - 1) % size)]) * 900;
      data[at + 3] = 128 + (height[up + x] - height[down + x]) * 900;
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** A dark room with a few light panels, so metal has something to reflect. */
export function makeStudio(renderer: THREE.WebGLRenderer): THREE.Texture {
  const room = new THREE.Scene();
  room.background = new THREE.Color("#04060f");
  const panels: ReadonlyArray<readonly [number, number, number, number, number, string, number]> = [
    [1.6, 9, -7, 3, 5, "#ffd9a6", 16],
    [0.6, 10, 6, 1, 6, "#cfe0ff", 12],
    [10, 2, 0, 8, 4, "#fff1dc", 5],
    [5, 1.2, 4, -5, 7, "#ffb45e", 5],
    [16, 16, 0, -2, -9, "#1a2f7a", 1.2],
    [3, 3, -3, 2, 11, "#ffe9c8", 3],
  ];
  for (const [w, h, x, y, z, colour, power] of panels) {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    room.add(panel);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const { texture } = generator.fromScene(room, 0.015);
  generator.dispose();
  return texture;
}

export const GOLD = { color: "#f0b04a", metalness: 1, roughness: 0.2 } as const;

interface Patch {
  readonly vertexHead?: string;
  /** Moves `transformed` before anything else uses it. */
  readonly vertex?: string;
  readonly uniforms: Record<string, THREE.IUniform>;
  readonly head: string;
  /** Sets diffuseColor and any globals declared in head. */
  readonly colour: string;
  readonly rough: string;
  readonly metal: string;
  /** A world-space normal. */
  readonly normal: string;
  readonly light?: string;
}

const flaws = new WeakMap<Kit, THREE.Texture>();
/** Cracks, pits and sand: drawn once, when the first surface needs them. */
function flawsOf(kit: Kit): THREE.Texture {
  const known = flaws.get(kit) ?? makeFlaws(kit.renderer);
  flaws.set(kit, known);
  return known;
}

/** Rewrites a standard material so its surface is computed from `vW` (world) and `vO` (object) positions. */
export function patch<T extends THREE.MeshStandardMaterial>(material: T, kit: Kit, parts: Patch): T {
  const marks = flawsOf(kit); // drawn now, not in the middle of a frame
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uNoise: { value: kit.noise }, uFlaws: { value: marks } }, parts.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vW;varying vec3 vO;varying vec3 vN;varying vec3 vT;varying vec3 vB;${parts.vertexHead ?? ""}`)
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed=position;${parts.vertex ?? ""}vO=position;mat4 whole=modelMatrix;
        #ifdef USE_INSTANCING
        whole=modelMatrix*instanceMatrix;
        #endif
        vW=(whole*vec4(transformed,1.)).xyz;vN=normalize(mat3(whole)*normal);vT=normalize(mat3(whole)*vec3(1.,0.,0.));vB=normalize(mat3(whole)*vec3(0.,1.,0.));`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vW;varying vec3 vO;varying vec3 vN;varying vec3 vT;varying vec3 vB;\n${COMMON}${parts.head}`)
      .replace("#include <color_fragment>", parts.colour)
      .replace("#include <roughnessmap_fragment>", `float roughnessFactor=${parts.rough};`)
      .replace("#include <metalnessmap_fragment>", `float metalnessFactor=${parts.metal};`)
      .replace("#include <normal_fragment_maps>", `normal=normalize((viewMatrix*vec4(${parts.normal},0.)).xyz);`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${parts.light ?? ""}`);
  };
  // Each patched material is its own program.
  material.customProgramCacheKey = () => parts.head + parts.colour + parts.normal + (parts.vertex ?? "");
  return material;
}

/** Gold dust drifting in the light. */
export function makeDust(kit: Kit, colour: string): { readonly points: THREE.Points; update(view: View, x: number, y: number): void } {
  const count = kit.small ? 160 : 420;
  const positions = Float32Array.from({ length: count * 3 }, (_, i) => Math.random() * [18, 9, 4.5][i % 3]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("seed", new THREE.BufferAttribute(Float32Array.from({ length: count }, Math.random), 1));
  const uniforms = { uT: { value: 0 }, uC: { value: new THREE.Vector2() }, uP: { value: 1 }, uK: { value: new THREE.Color(colour) } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `attribute float seed;uniform float uT,uP;uniform vec2 uC;varying float vA;void main(){vec3 p=position;p.y+=uT*(.05+seed*.09);p.x+=sin(uT*.3+seed*40.)*.3;p.x=mod(p.x-uC.x+9.,18.)-9.+uC.x;p.y=mod(p.y-uC.y+4.5,9.)-4.5+uC.y;vA=pow(.5+.5*sin(uT*(.6+seed*1.6)+seed*90.),3.);vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=uP*(14.+seed*26.)/-m.z;}`,
    fragmentShader: `uniform vec3 uK;varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(uK*smoothstep(.5,0.,d)*vA*.75,1.);}`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return {
    points,
    update(view, x, y) {
      uniforms.uT.value = view.time;
      uniforms.uC.value.set(x, y);
      uniforms.uP.value = kit.renderer.domElement.height / 900;
    },
  };
}

/** Frames the subject beside the words on a wide screen and below them on a phone. */
export function frameBeside(camera: THREE.PerspectiveCamera, view: View, right = 0.21, down = 0.2): void {
  camera.aspect = view.width / view.height;
  camera.setViewOffset(
    view.width,
    view.height,
    -view.width * right * (1 - view.tall),
    -view.height * down * view.tall,
    view.width,
    view.height,
  );
}
