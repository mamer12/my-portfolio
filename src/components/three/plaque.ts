import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { loadRelief, patch, type Kit } from "./kit";
import { WORDS, lit, shine, written } from "./verse-time";

/** The verse, tooled in blue leather like the cover of a book. Each word turns to gold when it is reached; the last one is written. */
export const PLAQUE = { width: 7.2, height: (7.2 * 1100) / 2000 } as const;

/** Red: 25 times the number of the word. Green: when the pen passes. Made by scripts/artwork/pieces.js. */
async function loadWords(kit: Kit): Promise<THREE.Texture> {
  const map = await new THREE.TextureLoader().loadAsync("/art/verse-words.webp");
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  kit.fresh.add(map);
  return map;
}

export interface Plaque {
  readonly mesh: THREE.Mesh;
  /** `veil` 1: the page is dark in front of it, so it shines more. */
  update(p: number, time: number, veil: number): void;
}

export async function makePlaque(kit: Kit): Promise<Plaque> {
  const [map, words] = await Promise.all([loadRelief("verse", kit), loadWords(kit)]);
  map.anisotropy = kit.renderer.capabilities.getMaxAnisotropy();
  const { width, height } = PLAQUE;
  const u = {
    uMap: { value: map }, uWords: { value: words }, uSweep: { value: 0 }, uPen: { value: 0 }, uVeil: { value: 0 },
    uLit: { value: new Float32Array(9) }, uShine: { value: new Float32Array(9) },
  };
  const leather = patch(new THREE.MeshStandardMaterial(), kit, {
    uniforms: u,
    head: "uniform sampler2D uMap,uWords;uniform float uSweep,uPen,uVeil;uniform float uLit[9];uniform float uShine[9];vec2 gS;float gGold,gRead;vec4 gN;",
    colour: /* glsl */ `vec2 uv=vO.xy/vec2(${width.toFixed(2)},${height.toFixed(2)})+.5;float on=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.)*step(.1,vO.z);vec4 m=texture2D(uMap,uv);
    vec3 q=texture2D(uWords,uv).rgb;int word=int(q.r*10.2+.5);float last=step(7.5,float(word));
    float made=mix(1.,1.-smoothstep(uPen*1.03-.03,uPen*1.03,q.g),last);gRead=(word==0?1.:uLit[word])*made;
    gN=texture2D(uNoise,vO.xy*.16);vec4 n2=texture2D(uNoise,vO.xy*1.5),n3=texture2D(uNoise,vO.xy*3.7);float letter=smoothstep(.16,.42,m.b)*on;gGold=letter*gRead;
    float cut=mix(1.,.22+.78*made,last*letter);gS=(m.xy-.502)*3.*on*cut*mix(-.75,1.,word==0?1.:gRead)+((n2.ba-.502)*.42+(n3.ba-.502)*.3)*(1.-.75*gGold)+(gN.ba-.502)*.3;
    vec3 hide=mix(vec3(.001,.008,.10),vec3(.002,.035,.30),gN.r*.6+n2.g*.4);
    /* not reached yet: pressed into the leather, a little paler; the last word is only drawn in outline */
    float edge=smoothstep(.10,.20,m.b)*(1.-smoothstep(.24,.42,m.b))*on;vec3 pressed=mix(hide,vec3(.075,.105,.27),mix(letter*.85,edge*.9,last));
    diffuseColor.rgb=mix(pressed,mix(vec3(.95,.56,.15),vec3(1.,.77,.34),n2.g),gGold);totalEmissiveRadiance+=vec3(.018,.026,.062)*(1.+uVeil*3.5)*mix(letter,edge*1.5,last)*(1.-gRead);
    float sweep=exp(-pow((vO.x+vO.y*.35-uSweep)*.75,2.));totalEmissiveRadiance+=vec3(1.,.62,.2)*gGold*(sweep*.3+(word==0?.05*uVeil:uShine[word]*(.42+.9*uVeil)+.07+.32*uVeil));
    totalEmissiveRadiance+=vec3(1.,.7,.3)*letter*last*made*exp(-max(uPen-q.g,0.)*22.)*step(.001,uPen)*step(uPen,.999);`,
    rough: "mix(.62+.2*gN.g,.2,gGold)",
    metal: "gGold",
    normal: "normalize(vN-vT*gS.x-vB*gS.y)",
  });
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(width + 0.12, height + 0.12, 0.36, 4, 0.09), leather);
  return {
    mesh,
    update(p, time, veil) {
      u.uVeil.value = veil;
      WORDS.forEach((_, i) => {
        u.uLit.value[i + 1] = i === WORDS.length - 1 ? 1 : lit(p, i);
        u.uShine.value[i + 1] = shine(p, i);
      });
      u.uPen.value = written(p);
      u.uSweep.value = ((time * 1.3) % 14) - 6;
    },
  };
}
