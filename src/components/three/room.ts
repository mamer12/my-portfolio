import * as THREE from "three";
import { ramp } from "@/lib/frame";
import { loadRelief, mix, patch, type Kit, type View } from "./kit";

/** The setting every scene after the gate shares: the same glazed wall, the same rosette ledge, the same light. */
export const NIGHT = "#050a24";
export const FLOOR = -1.95;
const WALL = -1.6;
const LEDGE = 0.95;
const BAND = 0.5;
/** From his feet to the thing he pushes. */
const ARM = 1.05;

export interface Room {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  /** The one lamp. Scenes that need a fire use this: a second light would make every shader link again. */
  readonly lamp: THREE.PointLight;
  frame(view: View, shot: Shot): void;
  /** Moves the wall and the ledge past, as if he had walked this far. */
  travel(distance: number): void;
  /** Where the craftsman stands: at his place, or still following the seal in. */
  entrance(view: View, station: number): number;
}

interface Shape {
  /** How far back the wall stands. */
  readonly wall?: number;
  /** Where the ledge ends behind him; null for open water. */
  readonly ledge?: number | null;
  /** Middle of the lit part of the wall. */
  readonly light?: number;
  /** True when the scene places and colours the lamp itself; otherwise it follows the pointer. */
  readonly lampFixed?: boolean;
}

/** The last view of a scene. Each scene has its own. */
export interface Shot {
  /** Radians round the subject: positive from the right, negative from the left. */
  readonly turn: number;
  /** Distance, as a share of the usual one. */
  readonly near: number;
  /** Height of the eye, and of the point it looks at. */
  readonly eye: number;
  readonly look: number;
  /** Where along the stage the subject stands. */
  readonly at: number;
  /** A slight tilt of the horizon. */
  readonly roll?: number;
}

/** 0 while he works, 1 when the scene ends and he is seen close, from the side. */
export const closing = ({ progress, last }: View): number =>
  last > 0 ? ramp(progress * last, last - 0.36, last - 0.04) : ramp(progress, 0.4, 0.95);

/** Soft-edged shadows on whatever stands behind, all in one draw call. Each matrix places and sizes one, a unit square. */
export function softShadows(spots: readonly THREE.Matrix4[]): THREE.InstancedMesh {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}",
    fragmentShader: "varying vec2 vUv;void main(){vec2 e=smoothstep(0.,.22,.5-abs(vUv-.5));gl_FragColor=vec4(0.,0.,.01,.62*e.x*e.y);}",
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, spots.length);
  spots.forEach((spot, i) => mesh.setMatrixAt(i, spot));
  mesh.frustumCulled = false;
  return mesh;
}

interface Brickwork {
  readonly band: THREE.Texture;
  readonly glaze: THREE.Texture;
  readonly pattern?: THREE.Texture;
  readonly shift?: THREE.IUniform<number>;
  readonly light?: number;
  /** The wall on both sides of the front doors: evenly lit, darker toward the edges. */
  readonly beside?: boolean;
}

/** Every wall of glazed bricks after the first scene, and the one round the front doors. */
export function brickwork(kit: Kit, { band, glaze, pattern, shift = { value: 0 }, light = 0, beside = false }: Brickwork): THREE.MeshStandardMaterial {
  return patch(new THREE.MeshStandardMaterial(), kit, {
    // numbers of one scene are uniforms, never part of the text: so all walls are one shader, built once
    uniforms: { uBand: { value: band }, uGlaze: { value: glaze }, uPattern: { value: pattern ?? band }, uShift: shift, uLit: { value: light }, uStars: { value: pattern ? 1 : 0 }, uDoor: { value: beside ? 1 : 0 } },
    head: "uniform sampler2D uBand,uGlaze,uPattern;uniform float uShift,uLit,uStars,uDoor;vec2 gS;float gGold,gRough,gPool;",
    colour: /* glsl */ `vec2 w=vW.xy+vec2(uShift,0.);vec2 dx=dFdx(w),dy=dFdy(w);bool onTop=vN.y>.5;Brick b=brickAt(onTop?vec2(w.x,-vW.z):w,onTop?vec2(.72,.52):vec2(.72,.286),max(length(dx),max(length(dy),onTop?fwidth(vW.z):0.)));vec3 lapis=mix(vec3(.004,.015,.105),vec3(.009,.055,.30),b.r.z*.5+b.fine.r*.5);
    vec3 gold=goldOf(b);gGold=0.;gRough=b.rough;gS=b.tilt;vec3 col=b.col;
    float front=onTop?0.:step(${(LEDGE - 0.1).toFixed(2)},vW.z);
    if(uStars>.5&&front<.5&&!onTop){vec4 m=texture2D(uPattern,w/3.4);gGold=smoothstep(.12,.4,m.b);gS=(m.xy-.502)*2.6+(b.soft.ba-.502)*.3;float bloom=smoothstep(.42,.75,b.fine.g*.6+b.soft.b*.4);
      vec3 tile=mix(vec3(.0035,.013,.085),vec3(.008,.052,.30),smoothstep(.25,.75,b.soft.r*.5+b.fine.r*.5));tile=mix(tile,vec3(.024,.062,.19),bloom*.5);tile=mix(tile,vec3(.075,.075,.09),b.mark.r*(.12+.3*bloom))*(1.-.5*b.mark.g);
      col=mix(tile,gold,gGold);gS+=(b.fine.ba-.502)*.22+(b.mark.ba-.502)*.07;gRough=mix(.28+.2*b.fine.g+.2*bloom,.30+.2*b.fine.r,gGold);}
    /* underfoot the glaze is scuffed and sand lies in it */
    if(onTop){float sand=smoothstep(.35,.8,b.fine.g*.6+b.soft.r*.5);gS=b.tilt;gGold=0.;col=mix(b.col,vec3(.115,.09,.066),sand*.55)*.62;gRough=mix(b.rough,.9,sand*.7);}
    else if(front>.5&&w.y>${(FLOOR - BAND).toFixed(2)}){vec2 uv=vec2(w.x/${((BAND * 384) / 144).toFixed(4)},(w.y+${(BAND - FLOOR).toFixed(2)})/${BAND.toFixed(2)});vec4 m=texture2D(uBand,uv);vec3 q=texture2D(uGlaze,uv).rgb;gS=(m.xy-.502)*2.6+(b.fine.ba-.502)*.2+(b.mark.ba-.502)*.1;gRough=mix(gRough,.24+.2*b.fine.g,step(.2,q.r+q.g));
      col=lapis*(1.-clamp(q.r+q.g,0.,1.))+gold*q.r+whiteOf(b)*q.g;gGold=q.r*.92;}
    vec2 d=(vW.xy-vec2(uLit,.1))*vec2(.72,1.);gPool=front>.5||onTop?mix(.12,.8,smoothstep(6.5,1.,abs(d.x))):mix(.05,1.,smoothstep(5.,.7,length(d)));
    if(uDoor>.5){col=b.col*mix(.9,.25,smoothstep(3.,7.5,abs(vW.x)));gGold=0.;gPool=1.;}diffuseColor.rgb=col;`,
    rough: "gRough",
    metal: "gGold",
    normal: "normalize(vN-vT*gS.x-vB*gS.y)",
    light: "reflectedLight.directDiffuse*=gPool;reflectedLight.directSpecular*=gPool;reflectedLight.indirectSpecular*=gPool;reflectedLight.indirectDiffuse*=gPool;",
  });
}

/** `pattern` replaces the bricks with a relief of gold lines on glaze. */
export async function makeRoom(kit: Kit, pattern?: THREE.Texture, { wall: back = WALL, ledge = back, light = 0.6, lampFixed = false }: Shape = {}): Promise<Room> {
  const shift = { value: 0 };
  const [band, glaze] = await Promise.all([loadRelief("band", kit, true), loadRelief("band-glaze", kit, true)]);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(NIGHT);
  scene.environment = kit.studio;
  scene.environmentIntensity = 0.75;
  const surface = brickwork(kit, { band, glaze, pattern, shift, light });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(50, 30), surface);
  wall.position.z = back;
  const top = new THREE.Mesh(new THREE.PlaneGeometry(50, LEDGE - (ledge ?? back)), surface);
  top.rotation.x = -Math.PI / 2;
  top.position.set(0, FLOOR, (LEDGE + (ledge ?? back)) / 2);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(50, 14), surface);
  front.position.set(0, FLOOR - 7, LEDGE);
  const sun = new THREE.DirectionalLight("#ffe3bd", 3.4);
  sun.position.set(-6, 5.5, 6);
  const lamp = new THREE.PointLight("#ffb561", 30, 14, 1.7);
  scene.add(wall, sun, lamp);
  if (ledge !== null) scene.add(top, front);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 100);

  return {
    scene,
    camera,
    lamp,
    travel: (distance) => { shift.value = distance; },
    frame(view, shot) {
      const { tall } = view;
      const x = mix(0, 0.72, tall);
      camera.aspect = view.width / view.height;
      camera.setViewOffset(view.width, view.height, -view.width * 0.145 * (1 - tall), -view.height * 0.2 * tall, view.width, view.height);
      const near = closing(view);
      const turn = near * shot.turn * (1 - tall * 0.3);
      const away = mix(9.6, 15.6, tall) * mix(1, mix(shot.near, 0.85, tall), near);
      const at = mix(x, mix(shot.at, x, tall), near);
      camera.position.set(at + Math.sin(turn) * away + view.x * 0.5, mix(0.1, shot.eye, near) - view.y * 0.3, Math.cos(turn) * away);
      camera.lookAt(at, near * shot.look, 0);
      camera.rotateZ(near * (shot.roll ?? 0));
      if (!lampFixed) lamp.position.set(x + view.x * 8, 0.8 - view.y * 5, 3.2);
    },
    entrance(view, station) {
      if (!view.seal) return station;
      const { tall, width, height } = view;
      const half = Math.tan((15 * Math.PI) / 180) * (mix(9.6, 15.6, tall) - 0.4) * (width / height);
      const worldAt = (px: number) => mix(0, 0.72, tall) + view.x * 0.5 + view.slide + ((px / width - 0.145 * (1 - tall)) * 2 - 1) * half;
      return Math.min(station, worldAt(view.seal.x - view.seal.radius) - ARM);
    },
  };
}
