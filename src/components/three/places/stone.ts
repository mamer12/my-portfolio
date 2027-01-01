import * as THREE from "three";
import { ramp } from "@/lib/frame";
import { phase } from "@/lib/gait";
import { makeFigure } from "../figure";
import { perform } from "../perform";
import { makeStoneActs } from "./stone-acts";
import { loadRelief, makeDust, mix, patch, rest, type MakePlace } from "../kit";
import { FLOOR, makeRoom, softShadows } from "../room";

/** Hammurabi's stone. The toolkit, cut in basalt and filled with gold. */
const WIDTH = 2.6;
const HEIGHT = (WIDTH * 2600) / 1400;
const SCALE = 0.8;
/** Height of the light, two rows of tools at a time: it goes down one step while the house is built, and another for the apprentice. */
const ROWS = [0.95, -0.35, -1.55] as const;
const STOPS = 2;

function slab(): THREE.BufferGeometry {
  const w = WIDTH / 2;
  const h = HEIGHT / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-w, -h);
  shape.lineTo(w, -h);
  shape.lineTo(w * 0.97, h - 0.9);
  shape.bezierCurveTo(w * 0.95, h - 0.2, w * 0.5, h, 0, h);
  shape.bezierCurveTo(-w * 0.5, h, -w * 0.95, h - 0.2, -w * 0.97, h - 0.9);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth: 0.6, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 5, curveSegments: 40 });
}

/** The closing view. From the ground on the left, up the face of the stone. */
const SHOT = { turn: -0.58, near: 0.74, eye: -1.5, look: 0.3, at: 0.35, roll: -0.03 } as const;
export const makeStone: MakePlace = async (kit) => {
  const [map, room, carver, acts] = await Promise.all([loadRelief("stele", { ...kit, small: false }), makeRoom(kit), makeFigure(kit, "carver", 3.3), makeStoneActs(kit)]);
  const { scene, camera } = room;
  const u = { uMap: { value: map }, uLit: { value: 0 } };

  const basalt = patch(new THREE.MeshStandardMaterial(), kit, {
    uniforms: u,
    head: "uniform sampler2D uMap;uniform float uLit;vec2 gS;float gCut,gRough;vec4 gN;",
    colour: /* glsl */ `vec2 uv=vO.xy/vec2(${WIDTH.toFixed(3)},${HEIGHT.toFixed(3)})+.5;float front=smoothstep(.8,.95,normalize(vN).z);vec4 m=texture2D(uMap,uv);gN=texture2D(uNoise,vO.xy*.21+vO.z);vec4 n2=texture2D(uNoise,vO.xy*.9+vO.z),mark=texture2D(uFlaws,vO.xy*.55+vO.z*.7);
    /* polished once, dulled since: gas pores, pale crystals, dust in the lower half */
    gCut=smoothstep(.12,.42,m.b)*front;gS=-(m.xy-.502)*2.4*front+(gN.ba-.502)*.34+(n2.ba-.502)*.22+(mark.ba-.502)*.30*(1.-gCut);
    float lit=smoothstep(1.15,.35,abs(vO.y-uLit)),dull=smoothstep(.35,.75,gN.g*.55+n2.r*.45);vec3 stone=mix(vec3(.010,.0105,.013),vec3(.040,.039,.041),gN.r*.5+n2.g*.5)+smoothstep(.62,.8,n2.b)*vec3(.04,.038,.034);
    stone=mix(stone,vec3(.085,.072,.056),dull*(.10+.3*smoothstep(1.,-2.4,vO.y)));stone*=1.-.6*mark.g;float worn=gCut*smoothstep(.55,.75,n2.r)*.55;
    diffuseColor.rgb=mix(stone,mix(mix(vec3(.55,.33,.12),vec3(.95,.66,.27),lit),vec3(.16,.10,.05),worn*(1.-lit)),gCut);totalEmissiveRadiance+=vec3(.9,.42,.09)*gCut*lit*.30;gRough=mix(mix(.40,.78,dull)+.1*mark.r,.34+.2*n2.g,gCut);`,
    rough: "gRough",
    metal: "gCut*.7",
    normal: "normalize(vN-vT*gS.x-vB*gS.y)",
  });
  const stone = new THREE.Mesh(slab(), basalt);
  stone.scale.setScalar(SCALE);
  stone.position.set(-0.25, FLOOR + (HEIGHT / 2 + 0.06) * SCALE, -0.35);
  // its shadow on the bricks, and the darkness where it meets the floor
  const cast = softShadows([
    new THREE.Matrix4().makeScale(WIDTH * SCALE * 1.45, HEIGHT * SCALE * 1.2, 1).setPosition(0.3, stone.position.y - 0.25, -1.57),
    new THREE.Matrix4().makeRotationX(-Math.PI / 2).scale(new THREE.Vector3(WIDTH * SCALE * 1.4, 1.1, 1)).setPosition(-0.05, FLOOR + 0.006, -0.2),
  ]);
  const actor = perform(carver, room, 2.1, [{}, { open: true }]);
  const dust = makeDust(kit, "#ffb85c");
  scene.add(stone, cast, acts.group, carver.group, dust.points);

  return {
    scene,
    camera,
    update(view) {
      const position = view.progress * (STOPS - 1);
      const y = mix(mix(ROWS[0], ROWS[1], ramp(phase(position, 0), 0.2, 0.8)), ROWS[2], rest(position));
      u.uLit.value = y;
      stone.rotation.set(0, view.x * 0.25 + 0.1, 0);
      acts.update(view, position);
      actor.update(view, position, acts.poses);
      room.frame(view, SHOT);
      dust.update(view, 0, 0);
    },
  };
};
