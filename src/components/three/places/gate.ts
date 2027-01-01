import * as THREE from "three";
import { clamp01, ramp } from "@/lib/frame";
import { hanging, makeFigure, mixPose, pushing, strolling, type Pose } from "../figure";
import { glide, loadPixels, makeDust, mix, nextFrame, patch, rest, type Kit, type MakePlace } from "../kit";
import { GARNET, matter, merge, type Part } from "../matter";
import { career } from "@/lib/story";
import { fillLayer, makeLayers } from "../pictures";
import { LANE, SEAL_TO_MAN as ARMS, WALL, footing, makeActs } from "./gate-acts";
import { BAND, COUNT, PANEL as LENGTH, ROW, foldFor, panelAt } from "@/lib/fold";
import { makeNames } from "./gate-fold";

/** Babylon. A gold seal rolls across glazed brick and leaves the career behind it. */
const PANELS = ["gate", "rivers", "ziggurat", "star"] as const;
const N = PANELS.length;
/** The seal shows the third panel already when the doors open. */
const FIRST = 3;
const RADIUS = LENGTH / (Math.PI * 2);
const ROLL_IN = 2.6;
/** How far past the finished panel the seal stops, so the man pushing it has room. */
const AHEAD = 2.05;
const GROUND = -BAND / 2 + 0.16;
/** The share of each stop he spends at his work, measured from its middle. */
const ACT = [-0.24, 0.12] as const;
const LEAVE = 0.32;

/** Palms flat on the gold, as far out as the seal is round there. */
const onSeal: Pose = { ...pushing({ height: 3.05 }), near: [1.1, 1.92], far: [1.06, 1.68], lean: 0.62 };
/** How far in front of the wall he works. */
const DEPTH = 0.5;

/** Where the seal, the man and his work have got to. Only the scroll decides, so it all runs backward too. */
function plot(position: number, spots: readonly number[], roll: number) {
  const k = Math.min(Math.round(position), N - 1);
  const d = position - k;
  const settled = Math.min(rest(position, LEAVE, 0.82), N - 1);
  const seal = mix(-1.6, (settled + 1) * LENGTH + AHEAD, roll);
  const spot = k * LENGTH + spots[k];
  const man = d <= 0 ? Math.min(seal - ARMS, spot) : d < LEAVE ? mix(spot, (k + 1) * LENGTH + AHEAD - ARMS, ramp(d, ACT[1] + 0.03, LEAVE)) : seal - ARMS;
  return { k, d, seal, man, acting: ramp(d, ACT[0] - 0.1, ACT[0]) * (1 - ramp(d, ACT[1], ACT[1] + 0.06)) };
}
const phaseOf = (position: number, k: number): number => clamp01((position - k - ACT[0]) / (ACT[1] - ACT[0]));

interface Atlas {
  readonly shape: THREE.DataArrayTexture;
  readonly glaze: THREE.DataArrayTexture;
}

/** The first panels are enough to open; the rest arrive while the visitor reads. */
async function loadAtlas(kit: Kit): Promise<Atlas> {
  const read = (index: number) =>
    Promise.all([loadPixels(`gate-${PANELS[index]}`, kit.small), loadPixels(`gate-${PANELS[index]}-glaze`, kit.small)]);
  const opening = await Promise.all(Array.from({ length: FIRST }, (_, i) => read(i)));
  const room = ({ width, height }: ImageData) => makeLayers(kit.renderer, width, height, N);
  const layers = { shape: room(opening[0][0]), glaze: room(opening[0][1]) };
  // nothing moves in front of the shut doors, so these go side by side
  await Promise.all(opening.flatMap(([shape, glaze], i) => [fillLayer(kit.renderer, layers.shape, i, shape, nextFrame), fillLayer(kit.renderer, layers.glaze, i, glaze, nextFrame)]));
  const others = async () => {
    // each is unpacked while the one before it goes to the graphics card
    let next = read(FIRST);
    for (let i = FIRST; i < N; i++) {
      const [shape, glaze] = await next;
      if (i + 1 < N) next = read(i + 1);
      await fillLayer(kit.renderer, layers.shape, i, shape);
      await fillLayer(kit.renderer, layers.glaze, i, glaze);
    }
  };
  // the doors swing first; until they are out of the way nothing else is fetched
  kit.opened.then(others).catch((error: unknown) => console.error("Some panels of the gate did not load", error));
  return layers;
}

const HEAD = /* glsl */ `
uniform highp sampler2DArray uAtlas,uGlaze;uniform float uX,uDim,uCam,uSpin,uFold,uCols;uniform vec2 uLook;uniform vec3 uSun;
const float LEN=${LENGTH.toFixed(1)},BAND=${BAND.toFixed(4)},DEPTH=.2,ROWS=${ROW.toFixed(4)},COUNTS=${COUNT.toFixed(1)},RAD=${RADIUS.toFixed(5)};const vec4 FLAT=vec4(.502,.502,0.,1.);
bool inside(vec2 w){return w.x>0.&&w.x<LEN*${N.toFixed(1)}&&abs(w.y)<BAND*.5;}
vec3 uvw(vec2 w){return vec3(fract(w.x/LEN),w.y/BAND+.5,floor(w.x/LEN));}
/* The rows above the frieze show its older panels again: turns a place on the wall into a place on the frieze. */
vec2 foldAt(vec2 w){float r=floor((w.y+BAND*.5)/ROWS),last=LEN*COUNTS;if(uFold<=0.||r<1.||r*uCols>=COUNTS||w.x<last-uCols*LEN||w.x>last)return w;
  vec2 f=vec2(w.x-r*uCols*LEN,w.y-r*ROWS);return f.x<uFold*(COUNTS-uCols+1.)*LEN?f:w;}
float hAt(vec2 w,float l){return inside(w)&&w.x<uX?textureLod(uAtlas,uvw(w),l).b:0.;}
vec4 reliefAt(vec2 w,vec2 dx,vec2 dy){if(!inside(w))return FLAT;vec2 s=vec2(1./LEN,1./BAND);return textureGrad(uAtlas,uvw(w),dx*s,dy*s);}
vec3 glazeAt(vec2 w,vec2 dx,vec2 dy){if(!inside(w))return vec3(0);vec2 s=vec2(1./LEN,1./BAND);return textureGrad(uGlaze,uvw(w),dx*s,dy*s).rgb;}
`;

function makeWall(kit: Kit, uniforms: Record<string, THREE.IUniform>): THREE.Mesh {
  const material = patch(new THREE.MeshStandardMaterial(), kit, {
    uniforms,
    head: `${HEAD}float gGold,gRough,gShade,gPool;vec2 gSlope;`,
    colour: /* glsl */ `vec2 w=vW.xy,dx=dFdx(w),dy=dFdy(w);float px=max(length(dx),length(dy));vec2 fw=foldAt(w);float pr=smoothstep(uX+.02,uX-.25,fw.x);
    vec4 rl=mix(FLAT,reliefAt(fw,dx,dy),pr);vec3 gl=glazeAt(fw,dx,dy)*pr;
    Brick b=brickAt(w,vec2(.72,.286),px);gSlope=(rl.xy-.502)*3.45+b.tilt+(b.mark.ba-.502)*.12*pr;
    vec3 gold=goldOf(b),white=whiteOf(b),turq=turqOf(b);
    float body=clamp(gl.r+gl.g+gl.b,0.,1.);vec3 col=mix(b.col,gold*gl.r+white*gl.g+turq*gl.b,body);
    float j=b.joint*(1.-.6*body);col=mix(col,b.col,j*step(.01,body));
    col*=1.-.45*clamp(hAt(fw,4.)*1.8,0.,1.)*(1.-body);
    gGold=gl.r*.92*(1.-j);gRough=mix(b.rough,.2+.22*b.fine.g+.1*gl.r,body*(1.-j));
    /* Walk from here toward the sun: soft shadows straight from the relief. */
    float h0=rl.b*DEPTH,sh=1.;vec2 sd=uSun.xy/max(uSun.z,.05);
    /* Short steps near the wall, longer ones further out, each reading a copy as blurred as the step is long: smooth without any noise. */
    float reach=DEPTH*1.02-h0,dots=length(sd)*reach*float(textureSize(uAtlas,0).x)/LEN;
    if(abs(fw.y)<BAND*.5+.5&&fw.x<uX+.6&&reach>0.)for(int i=0;i<13;i++){float t=(float(i)+1.)/13.,z=t*t*reach;float o=hAt(fw+sd*z,log2(max(1.,dots*(2.*t/13.)*1.3)))*DEPTH-(h0+z);sh=min(sh,1.-smoothstep(-.008,.016+z*.30,o));}
    /* The seal's own shadow: distance from the ray to the cylinder's axis. */
    vec2 o2=vec2(w.x-uX,h0-RAD),d2=uSun.xz;float l2=dot(d2,d2),t=-dot(o2,d2)/l2,near=abs(o2.x*d2.y-o2.y*d2.x)/sqrt(l2),y=abs(w.y+uSun.y*t),s=.02+.05*max(t,0.);
    sh*=1.-step(0.,t)*smoothstep(RAD+s,RAD-s,near)*smoothstep(BAND*.5+.3+s,BAND*.5+.3-s,y);
    /* Light pools on the work and falls away around it, so words above stay clear. */
    float top=BAND*.5+(1.-uDim)*(COUNTS/uCols-1.)*ROWS;float up=smoothstep(top+.05,top+1.7,w.y),down=smoothstep(BAND*.5,BAND*.5+2.4,-w.y),side=smoothstep(2.6,8.,abs(w.x-uCam));
    gPool=(1.-.86*up)*(1.-.7*down)*mix(.95+.9*exp(-pow(length(w-uLook)/3.6,2.)),1.-.55*side,uDim);gShade=sh;diffuseColor.rgb=col;`,
    rough: "gRough",
    metal: "gGold",
    normal: "normalize(vec3(-gSlope,1.))",
    light: /* glsl */ `reflectedLight.directDiffuse*=mix(.10,1.,gShade)*gPool;reflectedLight.directSpecular*=gShade*gPool*mix(.25,1.,uDim);reflectedLight.indirectSpecular*=mix(.45,1.,gShade)*gPool*mix(.3,1.,uDim);reflectedLight.indirectDiffuse*=gPool;`,
  });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  wall.frustumCulled = false;
  wall.renderOrder = 1; // after the seal, so nothing is shaded twice
  return wall;
}

/** Gold, with the pictures cut into it and filled with lapis. */
function makeSeal(kit: Kit, uniforms: Record<string, THREE.IUniform>): { readonly seal: THREE.Group; readonly caps: THREE.Group } {
  const material = patch(new THREE.MeshStandardMaterial(), kit, {
    uniforms,
    head: `${HEAD}float gInlay,gPh,gDull;vec2 gG;vec4 gN;`,
    colour: /* glsl */ `gPh=atan(vO.x,-vO.z);if(gPh<-1.5708)gPh+=6.28318;vec2 w=vec2(uX+RAD*gPh,vO.y);w.x=mod(w.x,LEN*${N.toFixed(1)});vec2 dx=dFdx(w),dy=dFdy(w);if(length(dx)>.5||length(dy)>.5){dx=vec2(.002);dy=vec2(.002);}
    vec4 e=reliefAt(w,dx,dy);vec3 q=glazeAt(w,dx,dy);gG=e.xy-.502;gInlay=smoothstep(.35,.65,q.r+q.g+q.b);gN=texture2D(uNoise,vec2(RAD*(gPh+uSpin),vO.y)*.5);
    gDull=smoothstep(.10,.42,length(gG))*.45+smoothstep(.55,.85,gN.r)*.08;
    diffuseColor.rgb=mix(beatenGold(mix(.5,gN.g,.35),gDull),mix(vec3(.004,.018,.12),vec3(.010,.060,.33),gN.r),gInlay);`,
    // satin, not a mirror: a mirror would show the dark of the room as burnt patches
    rough: "mix(.46+.10*gN.g+.15*gDull,.26+.16*gN.g,gInlay)",
    metal: "mix(.94,0.,gInlay)",
    light: "float au=1.-gInlay;reflectedLight.directSpecular*=mix(1.,.24,au);reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,reflectedLight.indirectSpecular*.62+diffuseColor.rgb*vec3(.17,.14,.09),au);",
    normal: "normalize(normalize(vec3(vO.x,0.,vO.z))+vec3(cos(gPh),0.,sin(gPh))*(gG.x*1.5+(gN.b-.502)*.07)+vec3(0,1,0)*(gG.y*1.5+(gN.a-.502)*.07))",
  });
  const seal = new THREE.Group();
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(RADIUS, RADIUS, BAND, 160, 1, true), material);
  // it starts outside the picture: without this it counts as out of view, and the doors open before its shader is there
  roll.frustumCulled = false;
  seal.add(roll);
  const caps = new THREE.Group();
  const profile = [[0, 0.42], [0.2, 0.42], [0.24, 0.4], [0.26, 0.34], [0.5, 0.31], [0.88, 0.27], [1.02, 0.2], [1.05, 0.13], [1.03, 0.07], [1.045, 0.03], [1.02, -0.02]].map(
    ([x, y]) => new THREE.Vector2(x * RADIUS, y),
  );
  const beads = 48;
  const parts = [1, -1].flatMap((side): Part[] => {
    const cap = new THREE.LatheGeometry(profile, 96);
    if (side < 0) cap.rotateX(Math.PI);
    return [
      { geometry: cap.translate(0, (side * BAND) / 2, 0), stuff: "gold" },
      ...Array.from({ length: beads }, (_, i): Part => {
        const angle = (i / beads) * Math.PI * 2;
        const bead = new THREE.SphereGeometry(0.052, 14, 10).translate(Math.cos(angle) * RADIUS * 1.04, side * (BAND / 2 + 0.1), Math.sin(angle) * RADIUS * 1.04);
        return { geometry: bead, stuff: "glaze", tint: GARNET };
      }),
    ];
  });
  const ends = new THREE.Mesh(merge(parts), matter(kit));
  ends.frustumCulled = false;
  caps.add(ends);
  seal.add(caps);
  return { seal, caps };
}

interface Shot {
  readonly from: THREE.Vector3;
  readonly to: THREE.Vector3;
}
const FOV = 30;
const HALF = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
/** How far the last view turns to look back along the wall. */
const TURN = THREE.MathUtils.degToRad(40);
const WALL_END = N * LENGTH + 4;
/** Any closer, and a very wide window cuts off the top of the wall. */
const NEAREST = 12;

/** From beside the seal, back along the wall, with the first panel and the seal both just inside the frame. */
function alongWall(aspect: number): Shot {
  const [c, s, t] = [Math.cos(TURN), Math.sin(TURN), HALF * aspect * 0.9];
  const near = Math.max((WALL_END * (c - t * s)) / (2 * t), NEAREST);
  const from = new THREE.Vector3(WALL_END - near * (t * c - s), -2.6, near * (c + t * s));
  return { from, to: from.clone().add(new THREE.Vector3(-s, HALF * 0.66, -c).multiplyScalar(near)) };
}

/** Straight on, far enough back for every row. */
function facingRows(columns: number, middle: number, tall: number, aspect: number): Shot {
  const high = Math.max((columns * LENGTH + (columns > 2 ? 5 : 3.6)) / aspect, ((COUNT / columns) * ROW) / 0.56);
  const y = -BAND / 2 - (ROW - BAND) - high * mix(0.125, 0.1, tall) + high / 2;
  return { from: new THREE.Vector3(middle + 1.2, y, high / 2 / HALF), to: new THREE.Vector3(middle, y, 0) };
}

export const makeGate: MakePlace = async (kit) => {
  const [atlas, mason, acts] = await Promise.all([loadAtlas(kit), makeFigure(kit, "mason", 3.05, 0.7), makeActs(kit)]);
  const spots = acts.list.map((act) => act?.spot ?? LENGTH + AHEAD - ARMS);
  let holding = 0;
  mason.wall(WALL);
  const u = {
    uAtlas: { value: atlas.shape },
    uGlaze: { value: atlas.glaze },
    uX: { value: 0 },
    uDim: { value: 1 },
    uCam: { value: 0 },
    uSpin: { value: 0 },
    uLook: { value: new THREE.Vector2(12, 0) },
    uFold: { value: 0 },
    uCols: { value: N as number },
    uSun: { value: new THREE.Vector3(0, 0, 1) },
  };
  const names = makeNames(career.beats.flatMap(({ label }) => label ?? []));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#050a24");
  scene.environment = kit.studio;
  scene.environmentIntensity = 0.8;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 500);
  const wall = makeWall(kit, u);
  const { seal, caps } = makeSeal(kit, u);
  const sun = new THREE.DirectionalLight("#ffe3bd", 3);
  const lamp = new THREE.PointLight("#ffb561", 30, 14, 1.7);
  const dust = makeDust(kit, "#ffb85c");
  scene.add(wall, seal, sun, sun.target, lamp, dust.points, mason.group, acts.group, names.group);
  let born = 0;
  let ending = 0;
  const ray = new THREE.Raycaster();
  const face = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const spot = new THREE.Vector3();
  const wallAt = (pointer: THREE.Vector2) => {
    ray.setFromCamera(pointer, camera);
    return ray.ray.intersectPlane(face, spot);
  };

  return {
    scene,
    camera,
    /** In the last view, each panel leads back to its passage. */
    pick(pointer) {
      const hit = ending > 0.9 ? wallAt(pointer) : null;
      return hit && panelAt(hit.x, hit.y, u.uCols.value);
    },
    update(view) {
      const { tall } = view;
      const position = view.progress * N; // four panels, then a look back along them all
      const end = ramp(position, N - 1 + LEAVE, N);
      const intro = 1 - ramp(position, 0, 0.7);
      born = Math.min(1, born + view.delta / ROLL_IN);
      const { k, d, seal: x, man, acting } = plot(position, spots, 1 - (1 - born) ** 3);
      const act = acts.list[k];
      const phase = phaseOf(position, k);
      const phases = acts.list.map((_, i) => phaseOf(position, i));
      const manX = man + (act?.travel && d < ACT[1] + 0.03 ? act.travel(phase) : act?.travel && d < LEAVE ? act.travel(1) * (1 - ramp(d, ACT[1] + 0.03, LEAVE)) : 0);
      seal.position.set(x, 0, RADIUS + 0.01);
      caps.rotation.y = x / RADIUS;
      const fold = foldFor(view, ramp(position, N - 1 + LEAVE, N - 0.2));
      acts.update(view, phases, x, position, fold);
      names.update(fold);

      // he lets go of the seal, does his work, then catches it up
      const looking = ramp(position, N - 1 + LEAVE, N - 1 + 0.6);
      const working = act ? acting : 0;
      // his arms come up only for the last step, so he never pushes at air
      const push = 1 - ramp(x - manX - ARMS, 0.03, 0.3);
      const stand = Math.max(working, looking);
      const step = { distance: manX, amount: 1 - stand, time: view.time };
      const tool = working > 0.4 ? k : 0;
      if (tool !== holding) {
        mason.give("near", acts.tools[tool]);
        mason.give("far", acts.trays[tool]);
      }
      holding = tool;
      const at = (px: number, py: number) => [Math.abs(k * LENGTH + px - manX), py - GROUND, -0.32] as const;
      const walk = mixPose(strolling(mason, manX, 1), onSeal, push);
      const work: Pose = act && working > 0 ? mixPose(walk, act.pose(phase, view.time, at), working) : walk;
      const gaze: Pose = { near: hanging(mason, "near"), far: hanging(mason, "far"), tool: 0, lean: 0.05, look: -0.06 };
      mason.open("near", looking > 0.5 || (k === 3 && working > 0.5));
      mason.face(mix(-1, 1, Math.max(act?.way === 1 ? ramp(working, 0, 0.5) : 0, looking)));
      mason.group.position.set(manX, GROUND + footing(manX) + (k === 1 ? working * Math.sin(view.time * 1.3) * 0.015 : 0), mix(LANE, DEPTH, stand));
      mason.act(mixPose(work, gaze, looking), step);

      const goal = (Math.min(glide(position), N - 1) + 1) * LENGTH + AHEAD;
      const aspect = view.width / view.height;
      const wide = 1 + tall * 1.25;
      const cx = goal - mix(mix(3.1, 2.65, intro), mix(3.7, 2.55, intro), tall);
      camera.aspect = aspect;
      const middle = N * LENGTH - (fold.columns * LENGTH) / 2 + 1.7;
      const last = fold.columns === COUNT ? alongWall(aspect) : facingRows(fold.columns, middle, tall, aspect);
      camera.position.set(
        mix(cx + mix(-0.3, -1.6, intro), last.from.x, end) + view.x * mix(0.6, 0.25, end),
        mix(mix(-2.5, -2.9, intro), last.from.y, end) - view.y * 0.4,
        mix(mix(11.6, 10.4, intro) * wide, last.from.z, end),
      );
      // he looks straight ahead and the picture is moved up instead, or the seal would seem to topple
      const up = mix(1.5, 1.42, intro) + tall * 1.2;
      const level = 1 - end;
      const rise = (level * (up - camera.position.y)) / (camera.position.z * 2 * HALF);
      camera.setViewOffset(view.width, view.height, 0, -rise * view.height, view.width, view.height);
      camera.lookAt(mix(cx + mix(0, -0.5, intro), last.to.x, end), mix(mix(up, last.to.y, end), camera.position.y, level), mix(mix(0.1, 0.4, intro), last.to.z, end));
      wall.scale.set(mix(24, 110, end) * Math.max(1, aspect / 1.6), mix(22 * wide * 1.15, 90, end), 1);
      wall.position.x = mix(cx, middle, end);

      const day = clamp01(view.progress);
      sun.position.set(cx - 9, mix(5.5, 8, day), mix(4.2, 6.4, day));
      sun.target.position.set(cx, 0, 0);
      sun.intensity = mix(2.6, 5.2, day);
      lamp.position.set(cx + view.x * 9, 1.2 - view.y * 6, 2.6);
      lamp.intensity = mix(34, 14, day) * (1 - end);
      u.uX.value = x;
      u.uSpin.value = x / RADIUS;
      u.uDim.value = 1 - end;
      ending = end;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const look = end > 0 ? wallAt(new THREE.Vector2(view.x * 2, -view.y * 2)) : null;
      if (look) u.uLook.value.set(Math.min(Math.max(look.x, (N - fold.columns) * LENGTH + 3), N * LENGTH - 3), Math.min(Math.max(look.y, 0), (N / fold.columns - 1) * ROW));
      u.uCam.value = mix(goal - 3.2, middle, end);
      u.uFold.value = fold.amount;
      u.uCols.value = fold.columns;
      u.uSun.value.set(-9, sun.position.y, sun.position.z).normalize();
      dust.update(view, cx, 0);
    },
  };
};
