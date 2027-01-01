import * as THREE from "three";
import { ramp } from "@/lib/frame";
import { makeFigure } from "../figure";
import { perform } from "../perform";
import { makeWisdomActs, RULE } from "./wisdom-acts";
import { loadRelief, makeDust, mix, patch, nextFrame, type MakePlace } from "../kit";
import { GARNET, matter, merge, type Part } from "../matter";
import { makeRoom } from "../room";

/** Baghdad. A brass astrolabe before a wall of stars: many moving parts, one instrument, one hand. */
const RADIUS = 2.1;
const RETE = 4.15;
/** Where the throne sits on the rim. */
const THRONE = RADIUS + 0.12;
const STOPS = 2;
/** How far up it hangs while it is out of the way. */
const HOISTED = 4.4;

/** The closing view. From the gallery, down onto the desks. */
const SHOT = { turn: -0.3, near: 0.72, eye: 4.6, look: -0.7, at: 1, roll: 0.03 } as const;
export const makeWisdom: MakePlace = async (kit) => {
  const [mater, rete, girih, scholar, acts] = await Promise.all([
    loadRelief("mater", kit),
    loadRelief("rete", kit),
    loadRelief("girih", kit, true),
    makeFigure(kit, "scholar", 3.4),
    makeWisdomActs(kit),
  ]);
  const room = await makeRoom(kit, girih);
  const { scene, camera } = room;
  const u = { uMap: { value: mater }, uRete: { value: rete }, uTurn: { value: 0 } };

  const plate = patch(new THREE.MeshStandardMaterial(), kit, {
    uniforms: u,
    head: "uniform sampler2D uMap,uRete;uniform float uTurn;vec2 gS;float gCut;vec4 gN;",
    colour: /* glsl */ `vec2 uv=vO.xy/${(RADIUS * 2).toFixed(2)}+.5;vec4 m=texture2D(uMap,uv);gN=texture2D(uNoise,vO.xy*.4);gCut=smoothstep(.1,.6,m.b);
    gS=-(m.xy-.502)*2.2+(gN.ba-.502)*.22;float dull=smoothstep(.5,.8,gN.r)*.3+smoothstep(.7,1.,length(vO.xy)/${RADIUS.toFixed(2)})*.2;
    vec2 q=vO.xy+vec2(-.07,.075);float c=cos(-uTurn),s=sin(-uTurn);q=vec2(q.x*c-q.y*s,q.x*s+q.y*c);float shade=smoothstep(.02,.3,texture2D(uRete,q/${RETE.toFixed(2)}+.5,2.).b);
    diffuseColor.rgb=beatenGold(gN.g,dull)*(1.-.82*gCut)*(1.-.72*shade);`,
    rough: ".30+.22*gN.r+.3*gCut",
    metal: "1.-.6*gCut",
    normal: "normalize(vN-vT*gS.x-vB*gS.y)",
  });
  const star = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), kit, {
    uniforms: u,
    head: "uniform sampler2D uRete;vec2 gS;vec4 gN;",
    colour: /* glsl */ `vec4 m=texture2D(uRete,vO.xy/${RETE.toFixed(2)}+.5);if(m.b<.2)discard;gN=texture2D(uNoise,vO.xy*.7);gS=(m.xy-.502)*2.8+(gN.ba-.502)*.2;diffuseColor.rgb=beatenGold(gN.g,smoothstep(.55,.8,gN.r)*.3);`,
    rough: ".20+.16*gN.r",
    metal: "1.",
    normal: "normalize(vN-vT*gS.x-vB*gS.y)",
  });

  await nextFrame();
  const instrument = new THREE.Group();
  const face = new THREE.Mesh(new THREE.CircleGeometry(RADIUS, 128), plate);
  const gold = (geometry: THREE.BufferGeometry): Part => ({ geometry, stuff: "gold" });
  const frame = new THREE.Mesh(merge([
    gold(new THREE.TorusGeometry(RADIUS + 0.03, 0.1, 20, 160)),
    gold(new THREE.CylinderGeometry(RADIUS, RADIUS, 0.2, 96, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.1)),
    // the throne: three lobes and a ring to hang it by
    ...[[0, 0.3, 0.3], [-0.34, 0.12, 0.24], [0.34, 0.12, 0.24]].map(([x, y, r]) => gold(new THREE.TorusGeometry(r, 0.07, 16, 48).translate(x, y + THRONE, 0))),
    gold(new THREE.TorusGeometry(0.36, 0.05, 16, 64).rotateY(0.5).translate(0, 0.98 + THRONE, 0)),
  ]), matter(kit));

  await nextFrame();
  const stars = new THREE.Group();
  for (const z of [0.05, 0.075, 0.1]) {
    const layer = new THREE.Mesh(new THREE.PlaneGeometry(RETE, RETE), star);
    layer.position.z = z;
    stars.add(layer);
  }
  const arm = new THREE.Shape([[-1.95, 0], [-1.7, 0.07], [-0.24, 0.07], [0, 0.17], [0.24, 0.07], [1.7, 0.07], [1.95, 0], [1.7, -0.07], [-1.7, -0.07]].map(([x, y]) => new THREE.Vector2(x, y)));
  const rule = new THREE.Mesh(merge([
    gold(new THREE.ExtrudeGeometry(arm, { depth: 0.04, bevelSize: 0.012, bevelThickness: 0.012 })),
    ...[-1.2, 1.2].map((x) => gold(new THREE.BoxGeometry(0.05, 0.2, 0.2).translate(x, 0, 0.12))),
    { geometry: new THREE.SphereGeometry(0.11, 32, 20).translate(0, 0, 0.1), stuff: "glaze", tint: GARNET },
  ]), matter(kit));
  rule.position.z = 0.14;
  instrument.add(face, frame, stars, rule);

  const dust = makeDust(kit, "#ffb85c");
  const actor = perform(scholar, room, 2.1, acts.hands);
  instrument.scale.setScalar(RULE.scale);
  scene.add(instrument, acts.group, scholar.group, dust.points);

  return {
    scene,
    camera,
    update(view) {
      const position = view.progress * STOPS;
      const turn = -position * 0.5 - view.time * 0.015;
      stars.rotation.z = turn;
      rule.rotation.z = RULE.angle(position);
      u.uTurn.value = turn;
      // it is drawn up out of the picture for the copies in the middle, and let down again for the last word
      const down = Math.max(1 - ramp(position, 0.3, 0.56), ramp(position, 1.42, 1.72));
      instrument.visible = down > 0.01;
      instrument.rotation.set(view.y * 0.2 - 0.04, view.x * 0.3 - 0.06, 0);
      instrument.position.set(RULE.x, RULE.y + mix(HOISTED, 0, down), 0);
      acts.update(view, position, room.entrance(view, 2.1));
      actor.update(view, position, acts.poses);
      room.frame(view, SHOT);
      dust.update(view, 0, 0);
    },
  };
};
