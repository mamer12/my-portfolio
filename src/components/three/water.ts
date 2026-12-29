import * as THREE from "three";
import { patch, type Kit } from "./kit";
import { DROP, WAVES, levelAt, type Levels } from "./props/swell";

/** River water seen from the side, as through the wall of a tank: a dark, silty body and a bright moving surface. */
interface Stream extends Levels {
  readonly time: number;
  /** How far the current has carried things; it only ever shifts the pattern. */
  readonly drift: number;
  /** 0 still, 1 pouring through the gate. */
  readonly rush: number;
  /** The ends of the water. */
  readonly from: number;
  readonly to: number;
  /** Where a paddle cuts the surface, and how hard. */
  readonly dip?: readonly [x: number, strength: number];
}
export interface Water {
  readonly mesh: THREE.Mesh;
  /** Height of the surface over the bed, where the boats are. */
  level(x: number): number;
  update(stream: Stream): void;
}

const float = (value: number): string => (Number.isInteger(value) ? `${value}.` : String(value));

export function makeWater(kit: Kit, width: number, depth: number): Water {
  const uniforms = {
    uTime: { value: 0 },
    uDrift: { value: 0 },
    uBank: { value: new THREE.Vector4(0, 0, -99, 0) },
    uEnds: { value: new THREE.Vector2(-width, width) },
    uDip: { value: new THREE.Vector2(-99, 0) },
  };
  const SURFACE = /* glsl */ `uniform float uTime,uDrift;uniform vec4 uBank;uniform vec2 uEnds,uDip;varying float vLevel,vX;
  float surface(float x){float t=smoothstep(${float(DROP[0])},${float(DROP[1])},x-uBank.z),d=mix(uBank.y,uBank.x,t),past=uBank.z-x;
    float s=(${WAVES.map(([many, fast, high]) => `sin(x*${float(many)}+uTime*${float(fast)})*${float(high)}`).join("+")})*min(1.,d*4.);
    if(past>0.)s+=uBank.w*exp(-past*1.1)*.035*(sin(x*11.+uTime*9.)+.6*sin(x*23.+uTime*14.));
    float r=abs(x-uDip.x);return max(d+s+uDip.y*.03*cos(r*26.-uTime*7.)*exp(-r*5.),0.);}`;
  const material = patch(new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false }), kit, {
    uniforms,
    vertexHead: SURFACE,
    vertex: "transformed.x=clamp(position.x,uEnds.x,uEnds.y);vX=transformed.x;vLevel=surface(vX);transformed.y=position.y*vLevel;",
    head: `${SURFACE}float gTop,gFoam,gLine;vec2 gS;vec4 gN;`,
    colour: /* glsl */ `if(uEnds.y-uEnds.x<.02||vLevel<.004)discard;gTop=step(.5,vN.y);vec2 w=vec2(vX+uDrift,gTop>.5?vW.z:vW.y);float under=vLevel*(1.-vO.y);
    vec4 a=texture2D(uNoise,w*vec2(.10,.23)+vec2(uTime*.02,uTime*.013)),b=texture2D(uNoise,w*vec2(.34,.8)+vec2(uTime*.05,-uTime*.02));gN=b;
    float past=uBank.z-vX,churn=past>0.?uBank.w*exp(-past*1.5):0.;churn=max(churn,uDip.y*.62*exp(-abs(vX-uDip.x)*9.));
    float px=fwidth(under)+.002;gLine=(1.-gTop)*smoothstep(.055+px,0.,under)*(.55+.45*b.g);
    /* light comes down through the ripples in wavering bands and dies away with depth */
    float c1=1.-abs(a.r*2.-1.),c2=1.-abs(b.g*2.-1.),beams=pow(c1*c2,3.)*exp(-under*4.5);
    gFoam=smoothstep(.55,.75,b.r*.55+a.g*.35+churn*.55)*smoothstep(.02,.3,churn)*mix(smoothstep(past>0.?.34:.07,.02,under),1.,gTop);
    vec3 deep=mix(vec3(.003,.018,.026),vec3(.008,.040,.042),a.g),near=mix(vec3(.010,.070,.076),vec3(.020,.115,.108),b.r);
    vec3 c=mix(near,deep,1.-exp(-under*5.))*mix(1.,.45,smoothstep(.1,.62,under))+vec3(.16,.30,.23)*beams*.32;if(gTop>.5)c=mix(vec3(.004,.04,.06),vec3(.02,.15,.16),a.r);
    c=mix(c,vec3(.07,.30,.28),gLine*.7);c=mix(c,vec3(.80,.84,.78),gFoam);
    gS=(a.ba-.502)*.5+(b.ba-.502)*.6;
    diffuseColor=vec4(c,mix(mix(.80,.98,1.-exp(-under*7.)),.88,gTop)+gFoam*.3);diffuseColor.a=min(diffuseColor.a,1.);`,
    rough: "mix(mix(.22,.09,gTop),.8,gFoam)",
    metal: "0.",
    light: "reflectedLight.directSpecular*=mix(.03,1.,gTop);reflectedLight.indirectSpecular*=mix(.03,.55,gTop);",
    normal: "normalize(vN+vec3(-gS.x,0.,0.)*mix(.35,1.,gTop)-(gTop>.5?vec3(0.,0.,gS.y):vec3(0.,gS.y*.35,0.)))",
  });
  const columns = Math.round(width * (kit.small ? 7 : 12));
  // the front, from the bed to the surface, then the surface, from the front to the back
  const front = new THREE.PlaneGeometry(width, 1, columns, 1).translate(0, 0.5, 0);
  const top = new THREE.PlaneGeometry(width, depth, columns, 1).rotateX(-Math.PI / 2).translate(0, 1, -depth / 2);
  const geometry = new THREE.BufferGeometry();
  for (const name of ["position", "normal"]) geometry.setAttribute(name, new THREE.Float32BufferAttribute([...front.getAttribute(name).array, ...top.getAttribute(name).array], 3));
  const first = front.getAttribute("position").count;
  geometry.setIndex([...Array.from(top.index?.array ?? [], (at) => at + first), ...(front.index?.array ?? [])]);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3; // over the shadows that fall behind it
  let now: Stream = { time: 0, drift: 0, rush: 0, high: 0, low: 0, gate: -99, from: 0, to: 0 };
  return {
    mesh,
    level: (x) => levelAt(x, now.time, now),
    update(stream) {
      now = stream;
      uniforms.uTime.value = stream.time;
      uniforms.uDrift.value = stream.drift;
      uniforms.uBank.value.set(stream.high, stream.low, stream.gate, stream.rush);
      uniforms.uEnds.value.set(stream.from, stream.to);
      uniforms.uDip.value.set(...(stream.dip ?? ([-99, 0] as const)));
    },
  };
}
