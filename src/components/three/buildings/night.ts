import * as THREE from "three";
import type { Kit } from "../kit";
import { FLOOR } from "../room";
import { SWELL_GLSL } from "../river";

/** The two things in the evening that are light and not matter: the flames, and lamps set adrift on the river. */
export interface Lit<T extends THREE.Object3D> {
  readonly body: T;
  update(time: number): void;
}

const FLAME = /* glsl */ `varying vec2 vUv;uniform float uTime;uniform sampler2D uNoise;
  float tongue(vec2 p,float at,float wide,float high,float seed){
    float up=p.y/high;float sway=(texture2D(uNoise,vec2(seed,p.y*.16-uTime*.11)).r-.5)*up*.85;
    float edge=(texture2D(uNoise,vec2(p.x*.24+seed,p.y*.20-uTime*.24)).g-.5)*.55*smoothstep(.05,.7,up);
    float body=wide*(1.-up)*(.55+1.5*sqrt(clamp(up,0.,1.))*(1.-up*.6));
    return smoothstep(0.,wide*.75,body-abs(p.x-at-sway)+edge*wide)*step(up,1.);}
  void main(){vec2 p=vec2(vUv.x*2.-1.,vUv.y);float beat=.06*sin(uTime*5.3)+.05*sin(uTime*8.9+1.);
    float heat=tongue(p,0.,.30,.86+beat,.13)+tongue(p,-.27,.19,.56-beat,.47)*.9+tongue(p,.25,.20,.62+beat*.7,.79)*.9;
    heat*=smoothstep(0.,.07,p.y)*(.72+.5*texture2D(uNoise,vec2(p.x*.35,p.y*.32-uTime*.34)).r);
    float glow=exp(-dot(vec2(p.x*1.5,p.y-.24),vec2(p.x*1.5,p.y-.24))*7.)*.10;
    vec3 c=vec3(1.,.17,.02)*smoothstep(.03,.4,heat)*.8+vec3(1.,.46,.07)*smoothstep(.3,.95,heat)*.8+vec3(1.,.80,.42)*smoothstep(.85,1.7,heat)*.8+vec3(1.,.36,.08)*glow;
    /* the edge of the card must not show */
    c*=smoothstep(1.,.75,abs(p.x))*smoothstep(1.,.86,p.y);gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`;

export function makeFlames(kit: Kit): Lit<THREE.Mesh> {
  const uniforms = { uTime: { value: 0 }, uNoise: { value: kit.noise } };
  const body = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.25).translate(0, 0.625, 0),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: FLAME,
    }),
  );
  body.renderOrder = 4; // after the river, which is also see-through
  return { body, update: (time) => { uniforms.uTime.value = time; } };
}

/** Lamps carried by the current. They ride the same swell as the boats, each with a streak of light under it. */
export function makeAdrift(kit: Kit, near: number, far: number): Lit<THREE.Points> {
  const count = kit.small ? 12 : 24;
  const at = Float32Array.from({ length: count * 3 }, (_, i) => [-9 + Math.random() * 18, 0, far + Math.random() * (near - far)][i % 3]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(at, 3));
  const uniforms = { uTime: { value: 0 }, uSize: { value: 1 } };
  const body = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uTime,uSize;varying float vA;${SWELL_GLSL}void main(){vec3 p=position;p.x=mod(p.x+9.-uTime*.09,18.)-9.;p.y=${FLOOR.toFixed(2)}+.035+swellAt(p.xz,uTime).x;vA=(.8+.2*sin(uTime*3.+position.x*20.))*smoothstep(9.,8.,abs(p.x));vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=uSize*420./-m.z;}`,
      fragmentShader: "varying float vA;void main(){vec2 p=gl_PointCoord*2.-1.;float glow=exp(-dot(p,p)*26.)*1.4+exp(-dot(p*vec2(5.,1.2)-vec2(0.,.5),p*vec2(5.,1.2)-vec2(0.,.5))*3.)*.3*step(0.,p.y);gl_FragColor=vec4(vec3(1.,.62,.22)*glow*vA,1.);}",
    }),
  );
  body.frustumCulled = false;
  body.renderOrder = 3;
  return { body, update: (time) => { uniforms.uTime.value = time; uniforms.uSize.value = kit.renderer.domElement.height / 900; } };
}
