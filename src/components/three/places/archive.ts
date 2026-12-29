import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { ramp } from "@/lib/frame";
import { makeFigure } from "../figure";
import { perform } from "../perform";
import { TALL, makeArchiveActs } from "./archive-acts";
import { loadRelief, makeDust, mix, patch, rest, type Kit, type MakePlace } from "../kit";
import { asCopy, matter, merge, type Part } from "../matter";
import { PLINTH } from "../props/quay";
import { FLOOR, makeRoom, softShadows } from "../room";

/** Uruk. Shelves of clay tablets; four of them step forward, each with a number pressed in base 60. */
const TABLETS = ["users", "messages", "latency", "releases"] as const;
const WIDTH = 2;
const HEIGHT = 2.48;
const ROWS = 6;
const shelfY = (row: number): number => FLOOR + 0.35 + row * 1.12;

/** A hand-shaped slab: rounded edges and a swollen face. */
function slab(segments: number): THREE.BufferGeometry {
  const box = new RoundedBoxGeometry(WIDTH, HEIGHT, 0.5, segments, 0.2);
  box.deleteAttribute("uv");
  box.deleteAttribute("normal");
  const geometry = mergeVertices(box, 1e-3);
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) / (WIDTH / 2);
    const y = position.getY(i) / (HEIGHT / 2);
    const z = position.getZ(i);
    position.setZ(i, z + Math.sign(z) * 0.1 * (1 - x * x) * (1 - y * y));
  }
  geometry.computeVertexNormals();
  return geometry;
}

function clay(kit: Kit, map: THREE.Texture, brightness: number): THREE.MeshStandardMaterial {
  return patch(new THREE.MeshStandardMaterial(), kit, {
    uniforms: { uMap: { value: map }, uBright: { value: brightness } },
    vertexHead: "varying float vOwn;uniform float uBright;",
    vertex: `vOwn=uBright>.9?.45:fract(instanceMatrix[3].x*3.71+instanceMatrix[3].y*1.37);`,
    head: `varying float vOwn;uniform sampler2D uMap;uniform float uBright;vec2 gS;float gShade;float press(vec2 uv){return texture2D(uMap,uv).b;}`,
    colour: /* glsl */ `vec2 uv=vO.xy/vec2(${WIDTH.toFixed(2)},${HEIGHT.toFixed(2)})+.5;float front=smoothstep(.12,.2,vO.z);vec4 m=texture2D(uMap,uv);float h=m.b*front;
    vec2 k=vO.xy+vOwn*31.;vec4 n1=texture2D(uNoise,k*.13),n2=texture2D(uNoise,k*.55+vO.z),mark=texture2D(uFlaws,k*.5+vO.z*.3);
    /* patted flat by hand, sandy, and rubbed pale where it is held */
    gS=-(m.xy-.502)*front*2.6+(n1.ba-.502)*.8+(n2.ba-.502)*.5+(mark.ba-.502)*.42*(1.-.5*h);
    vec2 rim=abs(uv-.5)*2.;float edge=smoothstep(.86,1.,max(rim.x,rim.y)+(n2.g-.5)*.12);
    vec3 col=clayOf(n1.r*.45+n2.r*.35+vOwn*.4-.1,n2.g)*mix(vec3(1.12),vec3(.98,1.04,1.14),fract(vOwn*7.))*mix(.8,1.12,fract(vOwn*3.));col*=mix(vec3(1.),vec3(.66,.55,.50),smoothstep(.55,.78,n1.g)*.6);col=mix(col,col*vec3(1.25,1.28,1.3),edge*.5);col*=1.-.5*mark.g-.12*mark.r;
    float sh=1.;if(uBright>.9)for(int i=0;i<8;i++){float t=(float(i)+grain()+.3)/8.*.045;sh=min(sh,1.-front*smoothstep(0.,.25,h-press(uv+vec2(-.8,.75)*t)-t*9.)*.8);}
    gShade=sh;diffuseColor.rgb=mix(col,col*vec3(.50,.42,.36),h)*uBright*mix(1.,mix(1.05,.55,smoothstep(.55,1.02,uv.y+(uv.x-.5)*.12)),step(uBright,.9));`,
    rough: ".92",
    metal: "0.",
    normal: "normalize(vN-vT*gS.x-vB*gS.y)",
    light: "reflectedLight.directDiffuse*=gShade;",
  });
}

/** Just in front of the bricks. */
const SHADE_Z = -1.57;

/** Rows of tablets on cedar shelves with a gold lip. */
function shelves(kit: Kit, maps: readonly THREE.Texture[]): THREE.Group {
  const group = new THREE.Group();
  const planks = Array.from({ length: ROWS }, (_, row) => shelfY(row)).flatMap((y): Part[] => [
    { geometry: new THREE.BoxGeometry(50, 0.075, 0.48).translate(0, y - 0.01, -1.36), stuff: "wood" },
    { geometry: new THREE.BoxGeometry(50, 0.03, 0.03).translate(0, y - 0.005, -1.115), stuff: "gold" },
  ]);
  group.add(new THREE.Mesh(merge(planks), matter(kit)));
  const geometry = slab(2);
  const perMap = 48;
  const columns = (perMap * maps.length) / ROWS;
  const spot = new THREE.Object3D();
  const cast: THREE.Matrix4[] = Array.from({ length: ROWS }, (_, row) => new THREE.Matrix4().makeScale(50, 0.62, 1).setPosition(0, shelfY(row) - 0.3, SHADE_Z));
  maps.forEach((map, m) => {
    const mesh = new THREE.InstancedMesh(geometry, clay(kit, map, 0.5), perMap);
    for (let i = 0; i < perMap; i++) {
      const index = i * maps.length + m;
      const column = index % columns;
      const row = Math.floor(index / columns);
      const size = 0.3 + ((index * 37) % 11) / 110;
      spot.position.set((column - columns / 2) * 0.74 + ((index * 17) % 7) / 40, shelfY(row) + 0.03 + (size * HEIGHT) / 2, -1.3);
      spot.rotation.set(-0.1, (((index * 29) % 13) - 6) / 18, (((index * 23) % 9) - 4) / 60);
      spot.scale.setScalar(size);
      spot.updateMatrix();
      mesh.setMatrixAt(i, spot.matrix);
      // the light comes from the upper left, so its shadow lies to the right of it
      cast.push(new THREE.Matrix4().makeScale(size * WIDTH * 1.25, size * HEIGHT * 1.12, 1).setPosition(spot.position.x + 0.13, spot.position.y - 0.06, SHADE_Z));
    }
    mesh.computeBoundingSphere();
    group.add(mesh);
  });
  group.add(softShadows(cast));
  return group;
}

/** The closing view. Down at the water, looking up along the bank. */
const SHOT = { turn: 0.5, near: 0.86, eye: -1.3, look: 0.15, at: 1.1 } as const;
export const makeArchive: MakePlace = async (kit) => {
  const [room, scribe, acts, ...maps] = await Promise.all([
    makeRoom(kit),
    makeFigure(kit, "scribe", TALL),
    makeArchiveActs(kit),
    ...TABLETS.map((name) => loadRelief(`tablet-${name}`, kit)),
  ]);
  const { scene, camera } = room;
  const geometry = slab(kit.small ? 4 : 6);
  const tablets = maps.map((map) => new THREE.Mesh(geometry, clay(kit, map, 1)));
  tablets.forEach((mesh) => asCopy(mesh));
  // each large tablet darkens the shelves behind it, a little to the right and below
  const behind = [new THREE.Matrix4().makeScale(WIDTH * 1.35, HEIGHT * 1.25, 1).setPosition(0.42, -0.34, -1.4)];
  tablets.forEach((mesh) => mesh.add(softShadows(behind)));
  const dust = makeDust(kit, "#ffb85c");
  const actor = perform(scribe, room, 2.1, acts.hands);
  scene.add(shelves(kit, maps), ...tablets, scribe.group, acts.group, dust.points);

  return {
    scene,
    camera,
    update(view) {
      const position = view.progress * (TABLETS.length - 1);
      const at = rest(position);
      tablets.forEach((mesh, i) => {
        const away = i - at;
        const near = 1 - ramp(Math.abs(away), 0.05, 0.9);
        // it stands in the slot of the plinth: the old one goes down into it, the next comes up
        mesh.visible = near > 0.01;
        mesh.position.set(PLINTH.x, mix(-3.6, 0.72, near), PLINTH.z);
        mesh.scale.setScalar(0.74);
        mesh.rotation.set(-0.04, 0.05 + view.x * 0.06, 0);
      });
      acts.update(view, position);
      actor.update(view, position, acts.poses);
      room.frame(view, SHOT);
      dust.update(view, 0, 0);
    },
  };
};
