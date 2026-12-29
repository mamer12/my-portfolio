import * as THREE from "three";

/** What walls and things have in common: small flaws, fired clay, and brick with a blue glaze. */

const FLAWS = 1024;

/** Drawn once by the graphics card: everything in it tiles, so it repeats without a seam. */
const FLAWS_SHADER = /* glsl */ `
precision highp float;varying vec2 vUv;
vec2 hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float cloud(vec2 p,float n){p*=n;vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(mod(i,n)).x,hash(mod(i+vec2(1,0),n)).x,f.x),mix(hash(mod(i+vec2(0,1),n)).x,hash(mod(i+vec2(1,1),n)).x,f.x),f.y);}
/* x: how far to the middle of the nearest cell, squared. yz: the way there. go: which cell it is. */
vec3 nearest(vec2 i,vec2 f,float n,out vec2 go){vec3 o=vec3(9.,0,0);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),r=g+hash(mod(i+g,n))-f;float d=dot(r,r);if(d<o.x){o=vec3(d,r);go=g;}}return o;}
/* x: how far to the middle of the nearest cell. y: its own number. */
vec2 cells(vec2 p,float n){p*=n;vec2 i=floor(p),go;float d=nearest(i,fract(p),n,go).x;return vec2(sqrt(d),hash(mod(i+go,n)+57.).x);}
/* How far to the nearest crack between cells. */
float crack(vec2 p,float n){p*=n;vec2 i=floor(p),f=fract(p),go,at=nearest(i,f,n,go).yz;float line=9.;
  for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 g=go+vec2(x,y),r=g+hash(mod(i+g,n))-f;if(dot(at-r,at-r)>1e-5)line=min(line,dot(.5*(at+r),normalize(r-at)));}return line;}
/* Pits left by burnt straw and gas: few are large. */
float pits(vec2 p){vec2 a=cells(p,22.),b=cells(p+.31,70.);p+=.004*vec2(cloud(p,90.),cloud(p+.3,90.));
  return max(step(.86,a.y)*smoothstep(.06+.9*(a.y-.86),.02,a.x),step(.84,b.y)*smoothstep(.1+1.4*(b.y-.84),.05,b.x)*.8);}
/* Sand in the clay. */
float sand(vec2 p){vec2 a=cells(p,150.);return smoothstep(.6,.1,a.x)*a.y*.6+cloud(p,60.)*.5+cloud(p+.4,128.)*.35;}
void main(){vec2 p=vUv,bent=p+.006*vec2(cloud(p,24.)-.5,cloud(p+.5,24.)-.5);float pit=pits(p);
  float craze=max(smoothstep(.07,.0,crack(bent,38.))*smoothstep(.3,.6,cloud(p,6.)),.7*smoothstep(.1,.0,crack(bent+.2,74.))*smoothstep(.45,.7,cloud(p+.5,5.)));
  gl_FragColor=vec4(craze,pit,sand(p)-pit*1.3,1.);}
`;

/** Turns the heights of the first drawing into slopes. In one shader with it, this took the graphics card four times as long to build. */
const SLOPES_SHADER = /* glsl */ `
precision highp float;uniform sampler2D uFirst;
float height(ivec2 p){return texelFetch(uFirst,p&${FLAWS - 1},0).b;}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 a=texelFetch(uFirst,p,0);vec2 slope=vec2(height(p+ivec2(1,0)),height(p+ivec2(0,1)))-a.b;
  gl_FragColor=vec4(a.rg,clamp(.502+slope*.9,0.,1.));}
`;

export function makeFlaws(renderer: THREE.WebGLRenderer): THREE.Texture {
  const first = new THREE.WebGLRenderTarget(FLAWS, FLAWS, { depthBuffer: false, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const target = new THREE.WebGLRenderTarget(FLAWS, FLAWS, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 4,
  });
  const before = renderer.getRenderTarget();
  const sheet = new THREE.PlaneGeometry(2, 2);
  for (const [into, fragmentShader] of [[first, FLAWS_SHADER], [target, SLOPES_SHADER]] as const) {
    const material = new THREE.ShaderMaterial({
      uniforms: { uFirst: { value: into === target ? first.texture : null } },
      vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader,
      depthTest: false,
    });
    const mesh = new THREE.Mesh(sheet, material);
    mesh.frustumCulled = false;
    renderer.setRenderTarget(into);
    renderer.render(mesh, new THREE.Camera());
    material.dispose();
  }
  renderer.setRenderTarget(before);
  sheet.dispose();
  first.dispose();
  return target.texture;
}

/** GLSL shared by every surface. */
export const COMMON = /* glsl */ `
uniform sampler2D uNoise,uFlaws;
float hash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float grain(){return fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));}
/* Fired river clay, from the dark of a hard firing to the pale of a soft one. */
vec3 clayOf(float a,float b){return mix(mix(vec3(.185,.088,.047),vec3(.44,.265,.148),a),vec3(.55,.405,.26),smoothstep(.55,.85,b)*.42);}
/* joint: 1 in the mortar. bare: 1 where the glaze is gone and the clay shows. col and rough take both into account. */
struct Brick{vec3 r;float joint;vec2 tilt;vec4 soft;vec4 fine;float bare;vec3 col;float rough;vec4 mark;};
/* Beaten gold: bright where it is touched, dull and brown in the corners of the work. */
vec3 beatenGold(float a,float dull){return mix(mix(vec3(.80,.44,.11),vec3(1.,.71,.29),smoothstep(.25,.7,a)),vec3(.20,.10,.035),clamp(dull,0.,1.));}
/* The raised work: gold rubbed bright and dulled between, white glaze gone ivory, turquoise gone uneven. */
vec3 goldOf(Brick b){return mix(vec3(.80,.45,.12),vec3(1.,.72,.29),smoothstep(.25,.7,b.fine.g))*(1.-.3*smoothstep(.55,.8,b.fine.r));}
vec3 whiteOf(Brick b){return mix(vec3(.50,.42,.31),vec3(.80,.73,.60),smoothstep(.25,.65,b.fine.r))*(1.-.22*b.mark.r)*(1.-.5*b.mark.g);}
vec3 turqOf(Brick b){return mix(vec3(.012,.17,.19),vec3(.035,.38,.36),b.fine.r)*(1.-.25*b.mark.r)*(1.-.4*b.mark.g);}
/* Courses of glazed brick, each one shaped, fired and set by hand, then left in the weather. */
Brick brickAt(vec2 p,vec2 size,float px){
  Brick o;o.soft=texture2D(uNoise,p*.11);vec2 b=(p+vec2(0.,(o.soft.r-.5)*.035))/size;float row=floor(b.y);b.x+=.5*mod(row,2.)+(hash2(vec2(row,3.7))-.5)*.16;
  vec2 id=vec2(floor(b.x),row),f=(fract(b)-.5)*size;o.r=vec3(hash2(id),hash2(id+7.3),hash2(id+19.1));
  o.fine=texture2D(uNoise,p*.62);vec4 k=texture2D(uFlaws,p*.62+o.r.yz);o.mark=k;
  /* its own size, place and turn, and corners rounded by the mould */
  f-=(o.r.yz-.5)*vec2(.012,.008);f+=vec2(-f.y,f.x)*(o.r.x-.5)*.03;float round=.012+.02*o.r.y;
  vec2 a=abs(f)-size*.5+vec2(.006,.005)+o.r.zx*.005+round,s=sign(f);float d=round-length(max(a,0.))-min(max(a.x,a.y),0.);
  vec2 dir=a.x>0.&&a.y>0.?normalize(a)*s:a.x>a.y?vec2(s.x,0.):vec2(0.,s.y);
  float chip=smoothstep(.60,.74,o.fine.g*.7+o.r.z*.3);d-=(o.fine.r-.5)*.018+chip*.022*smoothstep(.08,.02,d);
  float aa=max(px,.0015);o.joint=1.-smoothstep(-aa,aa,d);
  /* glaze flakes off the edges here and there, not all round */
  float worn=.008*smoothstep(.54,.74,o.fine.r+(o.r.y-.5)*.34)+chip*.012;o.bare=(1.-o.joint)*max(smoothstep(0.,.003,worn)*(1.-smoothstep(worn,worn+.003+px,d)),smoothstep(.3,.7,k.g)*.55);
  float lip=exp(-max(d,0.)/.014)*(1.-o.joint),pool=smoothstep(.28,.74,o.fine.r*.55+o.soft.g*.45);
  /* thick glaze is deep, thin glaze is pale; weather leaves a chalky bloom */
  float bloom=smoothstep(.42,.75,o.fine.g*.5+o.soft.b*.2+o.r.x*.3);
  vec3 g=mix(vec3(.0035,.013,.085),vec3(.008,.052,.30),clamp(o.r.z*.62+pool*.6-.1,0.,1.));g=mix(g,vec3(.012,.080,.20),smoothstep(.9,1.,o.r.y)*.6);
  g=mix(g,vec3(.024,.062,.19),clamp(lip*.45+bloom*.38,0.,1.));g=mix(g,vec3(.075,.075,.09),k.r*(.1+.3*bloom));
  vec3 clay=clayOf(o.fine.b*.5+o.r.z*.3,o.fine.g)*mix(vec3(.30,.33,.36),vec3(.62,.66,.70),o.fine.r)*(1.-.5*k.g);
  /* sandy lime, set back: the bricks above and to the left keep the light off it */
  vec3 lime=mix(vec3(.085,.070,.054),vec3(.22,.185,.142),o.fine.r*.6+o.soft.g*.4)*(1.-.5*k.g);float open=smoothstep(-.5,.6,dot(dir,vec2(-.6,.8)));
  lime*=mix(1.,.28+.5*open,smoothstep(-.016,-.002,d));
  o.col=mix(mix(g,clay,o.bare),lime,o.joint);
  float dry=max(o.bare,o.joint);o.rough=mix(clamp(.30+.22*o.fine.g+.22*bloom+.1*k.r,0.,1.),.95,dry);
  vec2 sandy=k.ba-.502;o.tilt=mix((o.r.xy-.5)*.08+dir*lip*.5+(o.soft.ba-.502)*.3+(o.fine.ba-.502)*.24+sandy*.07,(o.fine.ba-.502)*.6+sandy*.9+dir*.3*o.bare,dry);
  return o;}
`;
