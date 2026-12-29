import * as THREE from "three";
import type { Kit, View } from "./kit";

/** Points of light drawn by one shader: the stars of the night, the sand the wind carries, and the light on a blade. */
interface Kind {
  readonly count: number;
  /** Where each one is; `i` counts them. */
  readonly place: (i: number) => readonly [x: number, y: number, z: number];
  readonly colour: string;
  /** Size in pixels, one unit away, on a screen 900 high. */
  readonly size: number;
  /** World units a second. 0 stays and twinkles. */
  readonly rush?: number;
  /** How strong the four rays are. */
  readonly rays?: number;
}
export interface Sparks {
  readonly points: THREE.Points;
  /** `amount` 0 to 1: they come out one after another. */
  update(view: View, amount: number): void;
}

const VERTEX = `attribute float seed;uniform float uT,uP,uShow,uRush;varying float vA;void main(){vec3 p=position;
float here=smoothstep(seed*.75,seed*.75+.25,uShow);
if(uRush>0.){p.x=mod(p.x+uT*uRush*(.55+seed*.9)+9.,18.)-9.;p.y+=sin(uT*1.7+seed*60.)*.05;vA=here*(.35+.65*pow(.5+.5*sin(p.x*1.3-uT*.5+seed*3.),2.));}
else vA=here*(.55+.45*sin(uT*(.5+seed*1.4)+seed*90.));
vec4 m=viewMatrix*modelMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=uP*(.35+seed*seed*1.3)/-m.z;}`;
const FRAGMENT = `uniform vec3 uK;uniform float uRays,uRush;varying float vA;void main(){vec2 c=(gl_PointCoord-.5)*2.;c.y*=uRush>0.?3.5:1.;float d=length(c);
float light=smoothstep(uRays>0.?.45:1.,0.,d)+uRays*smoothstep(1.,0.,d)*(exp(-abs(c.x)*22.)+exp(-abs(c.y)*22.))*.8;gl_FragColor=vec4(uK*light*vA,1.);}`;

export function makeSparks(kit: Kit, { count, place, colour, size, rush = 0, rays = 0 }: Kind): Sparks {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(Array.from({ length: count }, (_, i) => place(i)).flat()), 3));
  geometry.setAttribute("seed", new THREE.BufferAttribute(Float32Array.from({ length: count }, (_, i) => (count === 1 ? 0.75 : (i * 0.618034) % 1)), 1));
  const uniforms = { uT: { value: 0 }, uP: { value: 1 }, uShow: { value: 0 }, uRush: { value: rush }, uRays: { value: rays }, uK: { value: new THREE.Color(colour) } };
  const material = new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: VERTEX, fragmentShader: FRAGMENT });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return {
    points,
    update(view, amount) {
      uniforms.uT.value = view.time;
      uniforms.uP.value = (size * kit.renderer.domElement.height) / 900;
      uniforms.uShow.value = amount;
    },
  };
}
