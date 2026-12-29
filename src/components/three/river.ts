import * as THREE from "three";
import { patch, type Kit, type View } from "./kit";
import { makeMirror } from "./mirror";
import { FLOOR } from "./room";

/** Open water at the craftsman's feet. What stands beside it is mirrored in it, broken by the waves. */
export interface River {
  readonly mesh: THREE.Mesh;
  /** Upside-down copies go in here. */
  readonly below: THREE.Scene;
  prepare(camera: THREE.Camera): Promise<void>;
  /** Copies the lights of the scene into the water: same colour and strength, upside down. */
  follow(lamp: THREE.PointLight, moon?: THREE.Light): void;
  update(view: View, travelled: number, floating?: readonly Floating[], drip?: Drip): void;
}

/** Something in the water: rings spread from its sides. */
export interface Floating {
  readonly x: number;
  readonly z: number;
  /** Half its length and half its breadth at the waterline. */
  readonly long: number;
  readonly broad: number;
  /** How hard it pushes the water aside: 0.3 at rest, 1 under way. */
  readonly push: number;
}

/** Where a blade last broke the surface, and how long ago, in seconds. */
export interface Drip {
  readonly x: number;
  readonly z: number;
  readonly age: number;
}

/** Three crossing swells: [along, across, speed, height, start]. The shader and everything that floats read the same ones. */
const SWELL = [
  [0.9, 0.5, 0.85, 0.026, 0],
  [2.1, -1.0, 1.35, 0.013, 1.1],
  [4.3, 2.3, 2.1, 0.006, 2.6],
] as const;

/** Height of the water at a place, above its usual level. */
export const swell = (x: number, z: number, time: number): number =>
  SWELL.reduce((sum, [along, across, speed, height, start]) => sum + Math.sin(x * along + z * across - time * speed + start) * height, 0);

/** Carries a thing on the water: it rises with the wave under it and tilts to its slope, less the longer it is. */
export function float(thing: THREE.Object3D, { x, z, long, broad }: Pick<Floating, "x" | "z" | "long" | "broad">, time: number, travelled = 0, settle = 0): void {
  const at = (dx: number, dz: number) => swell(x + travelled + dx, z + dz, time);
  const [bow, stern, near, far] = [at(-long, 0), at(long, 0), at(0, broad), at(0, -broad)];
  thing.position.set(x, FLOOR - settle + (bow + stern + near + far + at(0, 0)) / 5, z);
  thing.rotation.z = Math.atan2(stern - bow, long * 2) * 0.9;
  thing.rotation.x = -Math.atan2(near - far, broad * 2) * 0.7;
}

/** The edge of the land behind the river: a line that wanders. */
export const shoreAt = (x: number, back: number): number => back + 0.17 * Math.sin(x * 0.83) + 0.08 * Math.sin(x * 2.3 + 1) + 0.035 * Math.sin(x * 5.9);

const number = (value: number): string => value.toFixed(4);
const WAVES = SWELL.map(([a, b, s, h, o]) => `p=q.x*${number(a)}+q.y*${number(b)}-t*${number(s)}+${number(o)};w+=vec3(sin(p),cos(p)*${number(a)},cos(p)*${number(b)})*${number(h)};`).join("");
/** x: height; y and z: slope along and across. */
export const SWELL_GLSL = `vec3 swellAt(vec2 q,float t){vec3 w=vec3(0.);float p;${WAVES}return w;}`;
const HULLS = 3;

/** `shore` is where the land behind begins, if there is any. */
export function makeRiver(kit: Kit, back: number, front: number, shore = -99): River {
  const hulls = Array.from({ length: HULLS }, () => new THREE.Vector4(0, 0, 1, 1));
  const pushes = new THREE.Vector3();
  const mirror = makeMirror(kit);
  const screen = new THREE.Vector2(1, 1);
  const uniforms = { uTime: { value: 0 }, uShift: { value: 0 }, uHull: { value: hulls }, uPush: { value: pushes }, uDrip: { value: new THREE.Vector3(0, 0, 99) }, uShore: { value: shore }, uMirror: { value: mirror.picture }, uScreen: { value: screen } };
  const surface = patch(new THREE.MeshStandardMaterial({ transparent: true }), kit, {
    uniforms,
    vertexHead: `uniform float uTime,uShift;${SWELL_GLSL}`,
    vertex: "vec3 flatAt=(modelMatrix*vec4(position,1.)).xyz;transformed.z+=swellAt(vec2(flatAt.x+uShift,flatAt.z),uTime).x;",
    head: `uniform float uTime,uShift,uShore;uniform vec4 uHull[${HULLS}];uniform vec3 uPush,uDrip;uniform sampler2D uMirror;uniform vec2 uScreen;vec2 gS;float gFoam;vec3 gSeen;${SWELL_GLSL}`,
    colour: /* glsl */ `vec2 w=vec2(vW.x+uShift,vW.z);vec3 wave=swellAt(w,uTime);
    vec4 a=texture2D(uNoise,w*vec2(.10,.24)+vec2(uTime*.012,uTime*.021)),b=texture2D(uNoise,w*vec2(.31,.82)-vec2(uTime*.032,uTime*.011)),c=texture2D(uNoise,w*vec2(.9,2.3)+vec2(uTime*.05,-uTime*.03));
    /* far water shows less of its small ripples, or they would flicker */
    float calm=smoothstep(.09,.012,fwidth(w.y));gS=vec2(wave.y,-wave.z)*1.1+(a.ba-.502)*vec2(.5,.62)+(b.ba-.502)*vec2(.38,.5)*mix(.5,1.,calm)+(c.ba-.502)*.26*calm;gFoam=0.;
    for(int i=0;i<${HULLS};i++){float push=i==0?uPush.x:i==1?uPush.y:uPush.z;vec2 off=vW.xz-uHull[i].xy;float r=length(off/uHull[i].zw),d=(r-1.)*min(uHull[i].z,uHull[i].w);
      if(push>0.&&r<.96)discard; /* the inside of a boat is dry */
      if(d<1.6&&d>-.3){vec2 way=normalize(off/(uHull[i].zw*uHull[i].zw)+1e-4);float ring=sin(d*19.-uTime*4.6+b.r*2.5)*exp(-max(d,0.)*2.4)*push;gS+=vec2(way.x,-way.y)*ring*.3;
        gFoam+=push*smoothstep(.10+.1*c.g,.0,abs(d-.02))*smoothstep(.34,.6,c.r+.14)*.75;}}
    float since=uDrip.z;if(since<2.4){vec2 off=vW.xz-uDrip.xy;float d=length(off*vec2(1.,1.5)),front=since*.62;float ring=sin((d-front)*24.)*exp(-abs(d-front)*6.)*(1.-since/2.4);gS+=normalize(off+1e-4)*vec2(1.,-1.)*ring*.55;gFoam+=exp(-d*7.)*smoothstep(.7,0.,since)*smoothstep(.3,.6,c.g)*.9;}
    float land=vW.z-(uShore+.17*sin(w.x*.83)+.08*sin(w.x*2.3+1.)+.035*sin(w.x*5.9)),lap=.05+.035*sin(uTime*.9+w.x*1.7);gFoam+=smoothstep(.05,.0,abs(land-lap-(c.r-.5)*.09))*smoothstep(.36,.62,b.g+.1)*.4;
    gFoam=clamp(gFoam,0.,1.);
    /* seen flat, water is a mirror; where a ripple turns to the eye, it opens to the dark below */
    vec3 eye=cameraPosition-vW;float away=length(eye);eye/=away;vec3 up=normalize(vec3(-gS.x,1.,gS.y));float flatness=pow(1.-clamp(dot(eye,up),0.,1.),2.6);
    vec2 at=gl_FragCoord.xy/uScreen,bend=vec2(gS.x*.35,gS.y*1.1)/away;vec4 seen=texture2D(uMirror,at+bend)*.4+texture2D(uMirror,at+bend*1.7+vec2(0.,.006))*.3+texture2D(uMirror,at+bend*.5-vec2(0.,.006))*.3;
    vec3 night=mix(vec3(.001,.004,.020),vec3(.003,.020,.085),smoothstep(7.,0.,abs(vW.x-.8)));gSeen=(seen.rgb+night*(1.-seen.a))*mix(.10,.92,flatness)*(1.-gFoam*.8);
    vec3 deep=mix(vec3(.002,.012,.022),vec3(.006,.040,.048),a.g);diffuseColor=vec4(mix(deep,vec3(.42,.50,.50),gFoam*.55),mix(smoothstep(-.12,.42,land)*.3+.7,1.,gFoam));`,
    rough: "mix(.11,.6,gFoam)",
    metal: "0.",
    normal: "normalize(vN-vT*gS.x-vB*gS.y)",
    light: "reflectedLight.indirectSpecular*=.22;totalEmissiveRadiance+=gSeen;",
  });
  const [along, deep] = kit.small ? [110, 14] : [220, 34];
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(44, front - back, along, deep), surface);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, FLOOR, (front + back) / 2);
  mesh.renderOrder = 1;
  mesh.onBeforeRender = (renderer, _scene, camera) => {
    renderer.getDrawingBufferSize(screen);
    mirror.draw(camera);
  };
  return {
    mesh,
    below: mirror.scene,
    prepare: mirror.prepare,
    follow: mirror.follow,
    update(view, travelled, floating = [], drip) {
      uniforms.uTime.value = view.time;
      uniforms.uShift.value = travelled;
      hulls.forEach((hull, i) => {
        const one = floating[i];
        pushes.setComponent(i, one?.push ?? 0);
        if (one) hull.set(one.x, one.z, one.long, one.broad);
      });
      uniforms.uDrip.value.set(drip?.x ?? 0, drip?.z ?? 0, drip?.age ?? 99);
    },
  };
}
