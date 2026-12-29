/** The surface of every made thing, worked out from where a point is, in world units, so grain has the same size on a cup and on a boat. */
export const MATTER_VERTEX_HEAD = /* glsl */ `
attribute vec4 matter;attribute vec3 along,tint;varying vec4 vKind;varying vec3 vTint,vAlong,vNo,vZ;varying vec3 vP;`;

export const MATTER_VERTEX = /* glsl */ `vKind=matter;vTint=tint;vAlong=along;vNo=normal;vP=position;
#ifdef USE_INSTANCING
vP+=along*fract(float(gl_InstanceID)*.618)*9.;vZ=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*vec3(0.,0.,1.));
#else
vZ=normalize(mat3(modelMatrix)*vec3(0.,0.,1.));
#endif
`;

export const MATTER = /* glsl */ `
varying vec4 vKind;varying vec3 vTint,vAlong,vNo,vZ;varying vec3 vP;vec3 gG;float gR,gM,gAO,gSheen,gFace;
/* One picture seen from three sides, so it never stretches. g gets its slope. */
vec4 tri(vec3 q,vec3 w,out vec3 g){vec4 x=texture2D(uNoise,q.zy),y=texture2D(uNoise,q.xz),z=texture2D(uNoise,q.xy);
  g=w.x*vec3(0.,x.a-.502,x.b-.502)+w.y*vec3(y.b-.502,0.,y.a-.502)+w.z*vec3(z.b-.502,z.a-.502,0.);return x*w.x+y*w.y+z*w.z;}
/* The cracks, pits and sand, from the side the surface faces most. s gets the slope of the sand. */
vec4 marks(vec3 q,vec3 no,out vec3 s){vec3 a=abs(no),dx=dFdx(q),dy=dFdy(q);bool ex=a.x>a.y&&a.x>a.z,ey=!ex&&a.y>a.z;
  vec4 k=ex?textureGrad(uFlaws,q.zy,dx.zy,dy.zy):ey?textureGrad(uFlaws,q.xz,dx.xz,dy.xz):textureGrad(uFlaws,q.xy,dx.xy,dy.xy);vec2 d=k.ba-.502;
  s=ex?vec3(0.,d.y,d.x):ey?vec3(d.x,0.,d.y):vec3(d,0.);return k;}
/* A row of rounded threads or stalks: x its slope, y how deep in the gap between two. Fades out before it can flicker. */
vec2 rows(float at,float wide){float f=at/wide,see=smoothstep(.42,.2,fwidth(f)),s=(fract(f)-.5)*2.;return vec2(s*abs(s),pow(abs(s),4.))*see;}
`;

export const MATTER_COLOUR = /* glsl */ `
int kind=int(vKind.x+.5);bool metal=kind<3,woody=kind==4||kind==5||kind==11;gFace=gl_FrontFacing?1.:-1.;
vec3 no=normalize(vNo),w3=pow(abs(no),vec3(4.));w3/=w3.x+w3.y+w3.z;float bend=vKind.y,edge=smoothstep(.3,1.,bend),hollow=clamp(-bend*1.6,0.,1.),far=dot(vP,vAlong),across=vKind.z;
/* fibres: squeezed along the grain, so the same clouds become streaks */
vec3 q=vP+vKind.w*7.3;q-=vAlong*dot(q,vAlong)*(kind==5?.97:woody?.94:0.);
vec3 g1,g2,g3;vec4 n=tri(q*(woody?.5:kind==12?.3:.19),w3,g1),f=tri(q*(woody?2.2:metal?.55:.8)+.37,w3,g2),k=marks(q*(metal?.5:woody?1.4:1.),no,g3);
vec3 side=cross(vAlong,no);vec3 c=vTint*.86;gM=0.;gSheen=0.;gAO=1.-.6*hollow;gR=.8;gG=vec3(0.);
/* dust settles on what faces up and stays in the hollows */
float dust=clamp(smoothstep(.35,.95,gFace*vN.y)*.45+hollow*.5,0.,1.)*smoothstep(.3,.65,f.g*.6+n.g*.4);
if(metal){/* beaten by hand, dark where no cloth has reached it */
  float tarnish=clamp(hollow*1.1+smoothstep(.45,.8,n.g*.6+f.g*.4)*(kind==0?.45:.75)-edge*.5,0.,1.);c*=mix(.80,1.06,f.r);c=mix(c,c*(kind==0?vec3(.52,.33,.17):kind==1?vec3(.30,.28,.27):vec3(.30,.27,.20)),tarnish*.85);
  gM=1.-.22*tarnish;gR=clamp((kind==0?.25:.31)+.30*tarnish+.16*(f.b-.4)-.05*edge,.16,.9);gG=g1*.30+g2*.13+g3*.03;}
else if(kind==3){/* fired clay: patchy from the kiln, sandy, pitted, rubbed pale on the edges */
  c*=mix(vec3(.58,.54,.50),vec3(1.10,1.12,1.14),n.r*.6+f.r*.4);c=mix(c,c*vec3(.62,.50,.44),smoothstep(.56,.80,n.g)*.55);c*=1.-.5*k.g;c=mix(c,c*vec3(1.3,1.32,1.34),edge*.6);gR=.92;gG=g1*.45+g2*.42+g3*.55;}
else if(kind==4){float ring=.5+.5*sin(n.r*52.+n.g*14.);c*=mix(.48,1.10,f.r*.75+n.g*.25)*mix(.72,1.05,ring);c*=1.-.35*k.r;c=mix(c,c*1.35,edge*.45);gR=.6+.24*f.g;gG=g1*.35+g2*.55+g3*.12;}
else if(kind==5){vec2 s=rows(across,.045);float at=abs(fract(far*1.7)-.5)*.588,tie=smoothstep(.034,.026,at);vec2 r=rows(far+across*.35,.013);float one=hash2(vec2(floor(across/.045),vKind.w));
  c*=mix(.52,1.16,f.r*.65+one*.35)*(1.-.5*s.y);c=mix(c,vec3(.115,.072,.038)*(1.-.5*r.y),tie);gR=.78;gG=mix(side*s.x*.9+g2*.45,vAlong*(r.x*.6+sign(fract(far*1.7)-.5)*smoothstep(.02,.034,at)*.7),tie);gAO*=1.-.5*s.y*(1.-tie);gAO*=1.-.4*smoothstep(.055,.034,at)*(1.-tie);}
else if(kind==6){/* plain weave, thicker where the spinner was careless, and folds that hold their dust */
  vec2 u=rows(across+(f.b-.5)*.01,.016),v=rows(far+(f.a-.5)*.01,.016);c*=mix(.70,1.06,n.r*.6+f.g*.4)*(1.-.26*(u.y+v.y));gR=.95;gG=(side*u.x+vAlong*v.x)*.25+g1*.7+g2*.25;gSheen=.4;}
else if(kind==7){float crack=k.r*smoothstep(.5,.7,n.g);c*=mix(.62,1.08,n.r*.6+f.g*.4)*(1.-.45*crack)*(1.-.4*k.g);c=mix(c,c*vec3(.80,.66,.50),smoothstep(.55,.8,n.b*.4+n.g*.6)*.5);gR=.95;gG=g1*.5+g2*.45+g3*.4;}
else if(kind==8){/* the same glaze as the bricks: deep where it ran thick, pale and worn off on the edges */
  float pool=n.r*.5+f.r*.5;c*=mix(.32,1.25,smoothstep(.25,.75,pool));c=mix(c,c*.6+vec3(.03,.05,.09),clamp(edge*.6+smoothstep(.5,.8,f.g)*.4,0.,1.));c*=1.-.3*k.r;float bare=clamp(smoothstep(.62,.72,edge*.75+(f.r-.5)*.9)+smoothstep(.3,.7,k.g)*.5,0.,1.);
  c=mix(c,clayOf(n.g,f.g)*.7,bare);gR=mix(.24+.26*f.g+.1*k.r,.92,bare);gG=g1*.3+g2*.24+g3*mix(.06,.5,bare);}
else if(kind==9){c*=mix(.50,1.08,n.r*.45+f.r*.55)*(1.-.55*k.g);c=mix(c,c*vec3(.72,.70,.68),k.r*.4);c=mix(c,c*1.3,edge*.5);gR=.88;gG=g1*.5+g2*.6+g3*.45;}
else if(kind==10){c*=mix(.74,1.04,n.r*.6+f.g*.4);c=mix(c,c*vec3(.66,.50,.34),clamp(edge*.7+smoothstep(.55,.8,n.g)*.5,0.,1.));gR=.96;gG=g1*.35+g2*.22+g3*.12;}
else if(kind==11){float rib=smoothstep(.014,.003,abs(across));vec2 v=rows(far-abs(across)*1.1,.035);c*=mix(.5,1.15,n.r*.6+f.r*.4)*(1.-.22*v.y);c=mix(c,vec3(.42,.36,.15),smoothstep(.55,.85,n.g)*.45);c=mix(c,c*1.5+vec3(.03,.03,.01),rib*.5);gR=.5+.25*f.g;gG=vAlong*v.x*.22+g1*.4+g2*.2;gSheen=.25;}
else{/* leather: creased, darker where hands have oiled it, rubbed on the edges */
  c*=mix(.42,1.10,n.r*.5+f.r*.5)*(1.-.45*k.r);c=mix(c,c*vec3(1.7,1.55,1.4),edge*.55);gR=.46+.34*f.g+.1*k.r;gG=g1*.4+g2*.5+g3*.35;}
if(kind!=8&&kind!=10)c=mix(c,vec3(.26,.20,.135),dust*(metal?.35:.5));gR=mix(gR,.95,dust*.6);gM*=1.-.6*dust;
#ifdef USE_COLOR
c*=vColor.rgb;
#endif
gG-=no*dot(gG,no);gG-=vAlong*dot(gG,vAlong)*(woody&&kind!=5?.7:0.);gAO*=.62+.38*(gFace*vN.y*.5+.5);diffuseColor.rgb=c;`;
