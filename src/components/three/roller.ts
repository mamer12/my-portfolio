import * as THREE from "three";
import { loadRelief, patch, type Kit } from "./kit";
import { linkAll } from "./link";

/** The gold seal that rolls across the screen and leaves the next place behind it. */
const TILE_RATIO = 384 / 144;

export interface Roller {
  render(width: number, height: number, x: number, radius: number): void;
}

export async function makeRoller(kit: Kit): Promise<Roller> {
  const [band, glaze] = await Promise.all([loadRelief("band", kit, true), loadRelief("band-glaze", kit, true)]);
  const scene = new THREE.Scene();
  scene.environment = kit.studio;
  scene.environmentIntensity = 0.9;
  const camera = new THREE.OrthographicCamera(0, 1, 1, 0, -2000, 2000);
  const u = { uBand: { value: band }, uGlaze: { value: glaze }, uSpin: { value: 0 }, uRadius: { value: 1 }, uTall: { value: 1 } };
  const material = patch(new THREE.MeshStandardMaterial(), kit, {
    uniforms: u,
    head: "uniform sampler2D uBand,uGlaze;uniform float uSpin,uRadius,uTall;vec2 gS;float gInlay,gPh,gDull;vec4 gN;",
    colour: /* glsl */ `gPh=atan(vO.x,vO.z);float tileH=uRadius*6.28318/(2.*${TILE_RATIO.toFixed(4)});vec2 uv=vec2((gPh-uSpin)/3.14159,vO.y*uTall/tileH);
    vec4 m=texture2D(uBand,uv);vec3 q=texture2D(uGlaze,uv).rgb;gN=texture2D(uNoise,uv*vec2(.8,.3));gS=-(m.xy-.502)*1.6;gInlay=smoothstep(.35,.65,q.g);
    gDull=smoothstep(.10,.42,length(m.xy-.502))*.45+smoothstep(.55,.85,gN.r)*.08;gS+=(gN.ba-.502)*.07;
    diffuseColor.rgb=mix(beatenGold(mix(.5,gN.g,.35),gDull),mix(vec3(.004,.018,.12),vec3(.010,.060,.33),gN.r),gInlay);`,
    rough: "mix(.46+.10*gN.g+.15*gDull,.26+.16*gN.g,gInlay)",
    metal: "mix(.94,0.,gInlay)",
    light: "float au=1.-gInlay;reflectedLight.directSpecular*=mix(1.,.24,au);reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,reflectedLight.indirectSpecular*.62+diffuseColor.rgb*vec3(.17,.14,.09),au);",
    normal: "normalize(vec3(sin(gPh),0.,cos(gPh))-vec3(cos(gPh),0.,-sin(gPh))*gS.x-vec3(0.,1.,0.)*gS.y)",
  });
  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 1, true), material);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "varying vec2 vUv;void main(){float d=abs(vUv.x*2.-1.);gl_FragColor=vec4(0.,0.,.01,.85*pow(1.-d,1.6));}",
    }),
  );
  const sun = new THREE.DirectionalLight("#ffe3bd", 3);
  sun.position.set(-5, 6, 7);
  // unlit, but there: every scene has one sun and one lamp, so no shader has to be linked twice
  scene.add(shadow, cylinder, sun, new THREE.PointLight("#ffb561", 0));
  await linkAll({ renderer: kit.renderer, scene, camera });

  return {
    render(width, height, x, radius) {
      camera.right = width;
      camera.top = height;
      camera.updateProjectionMatrix();
      const tall = height + 40;
      cylinder.position.set(x, height / 2, 0);
      cylinder.scale.set(radius, tall, radius);
      shadow.position.set(x + radius * 0.5, height / 2, -radius - 1);
      // its shadow comes and goes with it, never ahead of it
      const inside = Math.min(Math.max(Math.min(x + radius, width + radius - x) / radius + 0.4, 0), 1);
      shadow.scale.set(radius * (1 + 4 * inside), tall, 1);
      u.uSpin.value = x / radius;
      u.uRadius.value = radius;
      u.uTall.value = tall;
      kit.renderer.render(scene, camera);
    },
  };
}
