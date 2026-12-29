import * as THREE from "three";
import { clamp01, ramp } from "@/lib/frame";
import { loadRelief, mix, patch, type Kit } from "./kit";
import { startLink } from "./link";
import { matter, merge, type Part } from "./matter";
import { brickwork } from "./room";

/**
 * The front doors: two leaves of blue glaze and gold, banded like the bronze gates of Balawat,
 * with the star of the frieze across the seam. Light breaks through, they swing inward, and the view goes in.
 */
export const OPENING = 2.3;
const LEAF = 2.9;
const TALL = 7.4;
const FAR = 11.2;
const [STAR_X, STAR_R, STAR_Y] = [0.412, 1.25, 0.62];

export interface Doors {
  /** `opened` is seconds since they started to open. Draws over whatever is on the canvas. */
  render(width: number, height: number, opened: number, x: number, y: number): void;
}

const SHAPE = /* glsl */ `
uniform sampler2D uBand,uBandGlaze,uStar,uStarGlaze;uniform float uOff;vec2 gS;float gGold,gRough;
float bar(float d,float w){d=d/w;d=max(0.,1.-d*d);return d*d*w;}
/* Height of the plain gold work: mouldings along the edges, a ring round the star, rows of studs. */
float doorH(vec2 p){float ax=abs(p.x),r=length(p-vec2(0.,${STAR_Y.toFixed(2)}));
  float h=max(bar(ax-.11,.075),bar(ax-2.76,.09));
  if(r<1.52&&r>1.28)h=max(bar(r-1.44,.07),bar(r-1.33,.025));else if(r<=1.28)h=0.;
  vec2 s=vec2(ax-2.52,mod(p.y+.21,.42)-.21);h=max(h,bar(length(s),.062));
  for(int i=0;i<2;i++){float y=i==0?-1.62:2.62;h=max(h,step(.18,ax)*step(ax,2.68)*max(bar(p.y-y-.33,.035),bar(p.y-y+.33,.035)));}
  return h;}
`;

export async function makeDoors(kit: Kit): Promise<Doors> {
  const [band, bandGlaze, star, starGlaze] = await Promise.all([
    loadRelief("band", kit, true), loadRelief("band-glaze", kit, true), loadRelief("gate-star", kit), loadRelief("gate-star-glaze", kit),
  ]);
  const scene = new THREE.Scene();
  scene.environment = kit.studio;
  scene.environmentIntensity = 0.75;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const glazed = (offset: number) =>
    patch(new THREE.MeshStandardMaterial(), kit, {
      uniforms: { uBand: { value: band }, uBandGlaze: { value: bandGlaze }, uStar: { value: star }, uStarGlaze: { value: starGlaze }, uOff: { value: offset } },
      head: SHAPE,
      colour: /* glsl */ `vec2 p=vec2(vO.x+uOff,vO.y);float front=step(.14,vO.z);vec4 n1=texture2D(uNoise,p*.16),n2=texture2D(uNoise,p*.7);
      float e=max(.004,fwidth(p.y)),h=doorH(p);gS=vec2(doorH(p+vec2(e,0.))-doorH(p-vec2(e,0.)),doorH(p+vec2(0.,e))-doorH(p-vec2(0.,e)))/(2.*e);gS=clamp(gS,-1.6,1.6)*front;
      float on=smoothstep(.0005,.008,h);gGold=on;/* cedar planks under lapis paint; the paint has worn through along the grain */
      float board=floor(p.x/.31),gap=(.5-abs(fract(p.x/.31)-.5))*.31;vec4 n3=texture2D(uNoise,vec2(p.x*1.5+board*.37,p.y*.09+board*.61)),mark=texture2D(uFlaws,p*vec2(.62,.3));
      vec3 gold=mix(vec3(.80,.46,.12),vec3(1.,.73,.30),n2.g);float worn=smoothstep(.60,.72,n3.r*.72+n1.g*.28+.10*smoothstep(.02,.0,gap)),own=hash2(vec2(board,3.));
      vec3 lapis=mix(vec3(.0035,.014,.095),vec3(.008,.048,.27),clamp(n1.r*.4+n3.g*.5+own*.25-.08,0.,1.));lapis=mix(lapis,vec3(.024,.062,.19),smoothstep(.5,.8,n2.r)*.4);
      vec3 wood=mix(vec3(.05,.024,.011),vec3(.17,.092,.045),n3.b);float seam=smoothstep(.010,.002,gap);
      vec3 flat1=lapis;lapis=mix(mix(lapis,wood,worn*.8),vec3(.002,.002,.004),seam);vec3 col=lapis;float dry=(1.-on)*smoothstep(1.27,1.33,length(p-vec2(0.,${STAR_Y.toFixed(2)})));
      gS+=((n1.ba-.502)*.18+vec2((n3.b-.502)*.5+sign(fract(p.x/.31)-.5)*smoothstep(.022,.004,gap)*-.35,0.)+(mark.ba-.502)*.10)*dry*front;
      vec2 c=p-vec2(0.,${STAR_Y.toFixed(2)});float r=length(c);
      if(r<1.29){vec2 k=vec2(-abs(c.x),c.y)*.94;vec2 uv=vec2(${STAR_X}+k.x/6.,.51+k.y/3.6);vec4 m=texture2D(uStar,uv);vec3 q=texture2D(uStarGlaze,uv).rgb;float in1=smoothstep(${STAR_R.toFixed(2)},1.22,r);
        q*=in1;gS+=(m.xy-.502)*3.*in1;col=mix(lapis,flat1*.8,in1)*(1.-clamp(q.r+q.g+q.b,0.,1.))+gold*q.r+vec3(.78,.71,.58)*q.g+vec3(.025,.33,.33)*q.b;gGold=max(gGold,q.r*.92);}
      for(int i=0;i<2;i++){float y=i==0?-1.62:2.62;float ax=abs(p.x);vec2 uv=vec2(ax/1.6,(p.y-y)/.6+.5);vec4 m=texture2D(uBand,uv);vec3 q=texture2D(uBandGlaze,uv).rgb;if(abs(p.y-y)<.3&&ax>.4&&ax<2.4&&r>1.52){
        gS=(m.xy-.502)*vec2(sign(p.x),1.)*2.6;col=flat1*(1.-clamp(q.r+q.g,0.,1.))+gold*q.r+vec3(.78,.71,.58)*q.g;gGold=max(gGold,q.r*.92);}}
      col=mix(col,gold,on);if(front<.5){col=gold*.8;gGold=.95;gS=vec2(0.);}gRough=mix(mix(.42+.2*n2.g,.8,max(worn,seam)),.22+.2*n1.g,gGold);diffuseColor.rgb=col;`,
      rough: "gRough",
      metal: "gGold",
      normal: "normalize(vN-vT*gS.x-vB*gS.y)",
    });
  const leaf = (side: -1 | 1) => {
    const hinge = new THREE.Group();
    const geometry = new THREE.BoxGeometry(LEAF, TALL, 0.3);
    geometry.translate((-side * LEAF) / 2, 0, 0);
    hinge.add(new THREE.Mesh(geometry, glazed(side * LEAF)));
    hinge.position.x = side * LEAF;
    scene.add(hinge);
    return hinge;
  };
  const leaves = [leaf(-1), leaf(1)] as const;
  // the wall on both sides: the same bricks as the first scene
  const wall = brickwork(kit, { band, glaze: bandGlaze, beside: true });
  for (const side of [-1, 1]) {
    const brick = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), wall);
    brick.position.set(side * (LEAF + 0.1 + 7), 0, 0.12);
    scene.add(brick);
  }
  const posts = [-1, 1].map((side): Part => ({ geometry: new THREE.CylinderGeometry(0.17, 0.17, 12, 40).translate(side * (LEAF + 0.13), 0, 0.12), stuff: "gold" }));
  scene.add(new THREE.Mesh(merge(posts), matter(kit)));
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(LEAF * 5, TALL * 2),
    new THREE.ShaderMaterial({
      uniforms: { uPower: { value: 0 } },
      transparent: true,
      depthWrite: false,
      vertexShader: "varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform float uPower;varying vec2 vP;void main(){float d=length(vP*vec2(.62,.4));vec3 c=mix(vec3(1.,.93,.78),vec3(1.,.6,.2),smoothstep(0.,1.5,d));gl_FragColor=vec4(c,uPower*mix(1.,0.,smoothstep(.4,3.2,d)));
      #include <colorspace_fragment>
      }`,
    }),
  );
  glow.position.z = -3.3; // behind the leaves, however far they swing
  const sun = new THREE.DirectionalLight("#ffe3bd", 2.6);
  sun.position.set(-6, 5, 7);
  const lamp = new THREE.PointLight("#ffb561", 40, 16, 1.6);
  scene.add(glow, sun, lamp);
  // nothing moves in front of the shut doors, so here all shaders are built side by side
  await Promise.all(scene.children.filter((thing) => !(thing instanceof THREE.Light)).map((thing) => startLink({ renderer: kit.renderer, scene, camera }, thing)));

  return {
    render(width, height, opened, x, y) {
      const { renderer } = kit;
      const open = ramp(opened, 0.2, 1.7);
      const into = ramp(opened, 0.35, OPENING);
      leaves[0].rotation.y = open * 1.8 + ramp(opened, 0, 0.2) * 0.02;
      leaves[1].rotation.y = -leaves[0].rotation.y;
      glow.material.uniforms.uPower.value = clamp01(opened / 0.3) * (1 - ramp(opened, 0.5, 1.6));
      camera.aspect = width / height;
      camera.position.set(x * 0.7 * (1 - into), -y * 0.4 * (1 - into), mix(FAR, 0.5, into * into));
      camera.lookAt(0, 0, camera.position.z - 10);
      camera.updateProjectionMatrix();
      lamp.position.set(x * 8, 0.8 - y * 5, 3.4);
      renderer.clearDepth();
      renderer.autoClear = false;
      renderer.render(scene, camera);
      renderer.autoClear = true;
    },
  };
}
