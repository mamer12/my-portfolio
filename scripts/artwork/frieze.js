// Shapes for the glazed frieze, drawn in a 1536 x 922 space.
// Each drawing runs twice: once for height (all white), once for glaze (red gold, green white, blue turquoise).
export const P=Math.PI*2;
const BW=1536,BH=922;
// one drawing, two passes: height (all white) and glaze (red gold, green white, blue turquoise)
let glaze=false;export const setGlaze=on=>{glaze=on};const INK={gold:'#f00',white:'#0f0',turq:'#00f'};
export const ink=(g,n)=>{g.fillStyle=g.strokeStyle=glaze?INK[n]:'#fff'};
export const rosette=(g,x,y,r,n=12)=>{ink(g,'white');for(let i=0;i<n;i++){const a=i/n*P;g.beginPath();g.ellipse(x+Math.cos(a)*r*.64,y+Math.sin(a)*r*.64,r*.36,r*.135,a,0,P);g.fill()}ink(g,'gold');dot(g,x,y,r*.24)};
export const poly=(g,p)=>{g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
export const dot=(g,x,y,r)=>{g.beginPath();g.arc(x,y,r,0,P);g.fill()};
export const line=(g,w,...p)=>{g.lineWidth=w;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke()};
export const ring=(g,x,y,r,w)=>{g.lineWidth=w;g.beginPath();g.arc(x,y,r,0,P);g.stroke()};
export const cut=(g,f)=>{g.save();g.fillStyle=g.strokeStyle='#000';f();g.restore()};
export const MOTIF={
 // the gate itself: two crenellated towers and an arch
 gate(g){const X=865;const tower=(x,w,t)=>{g.fillRect(x-w/2,t,w,755-t);const n=5,s=w/n;for(let i=0;i<n;i+=1)if(i%2===0){g.fillRect(x-w/2+i*s,t-34,s,36);g.fillRect(x-w/2+i*s+s*.25,t-60,s*.5,30)}};
  ink(g,'gold');tower(X,430,330);tower(X-300,250,250);tower(X+300,250,250);tower(X-540,130,430);tower(X+540,130,430);
  cut(g,()=>{g.beginPath();g.arc(X,520,112,Math.PI,0);g.lineTo(X+112,760);g.lineTo(X-112,760);g.fill();for(const s of[-1,1]){g.fillRect(X+s*170-5,372,10,384);g.fillRect(X+s*300-88,300,176,9);g.fillRect(X+s*300-88,700,176,9)}});
  ink(g,'turq');g.lineWidth=16;g.beginPath();g.arc(X,520,134,Math.PI,0);g.stroke();line(g,16,[X-134,520],[X-134,755]);line(g,16,[X+134,520],[X+134,755]);
  for(const s of[-1,1])for(let k=0;k<4;k++){cut(g,()=>dot(g,X+s*300,365+k*92,45));rosette(g,X+s*300,365+k*92,40)}
  for(let k=-2;k<=2;k++){if(k===0)continue;cut(g,()=>dot(g,X+k*62,372,28));rosette(g,X+k*62,372,24,8)}
  // open doors, light between them
  ink(g,'white');for(const s of[-1,1])poly(g,[[X+s*96,545],[X+s*44,570],[X+s*44,755],[X+s*96,755]]);
  for(const s of[-1,1]){ink(g,'turq');line(g,14,[X+s*540,740],[X+s*540,520]);ink(g,'white');for(let k=0;k<4;k++)for(const q of[-1,1])line(g,10,[X+s*540,560+k*40],[X+s*540+q*36,535+k*40])}},
 // two rivers, two lands: remote work between Iraq and the US
 rivers(g){for(let k=0;k<7;k++){ink(g,k%2?'white':'turq');g.lineWidth=22;g.beginPath();for(let x=330;x<=1400;x+=6){const y=265+k*62+Math.sin(x/62+k*.0)*20;x===330?g.moveTo(x,y):g.lineTo(x,y)}g.stroke()}
  cut(g,()=>{dot(g,560,450,150);dot(g,1170,450,150)});for(const x of[560,1170]){ink(g,'gold');ring(g,x,450,118,18);dot(g,x,450,64);ink(g,'white');for(let i=0;i<16;i++){const a=i/16*P;dot(g,x+Math.cos(a)*91,450+Math.sin(a)*91,9)}}},
 // eight bulls' worth of work: eight identical linked wheels, automation
 wheels(g){for(let i=0;i<8;i++){const x=420+(i%4)*280,y=315+Math.floor(i/4)*290;ink(g,'turq');if(i%4<3)line(g,18,[x+118,y],[x+162,y])}},
 // the balance: a bank built from nothing
 balance(g){ink(g,'gold');line(g,30,[865,240],[865,720]);poly(g,[[700,745],[1030,745],[960,690],[770,690]])},
 // the stepped tower: ten million records, one course at a time
 ziggurat(g){const rows=[26,26,26,20,20,20,14,14,14,8,8,8];rows.forEach((n,r)=>{if(r>8)return;ink(g,r%3===1?'white':'gold');for(let i=0;i<n;i++)dot(g,865+(i-(n-1)/2)*41,726-r*43,15.5)});
  cut(g,()=>poly(g,[[826,770],[904,770],[886,330],[844,330]]));ink(g,'turq');for(let i=0;i<13;i++)line(g,13,[846-(17-i)*1.2,738-i*31],[884+(17-i)*1.2,738-i*31])},
 // the eye: identity
 eye(g){ink(g,'gold');g.beginPath();g.moveTo(370,455);g.quadraticCurveTo(865,60,1360,455);g.quadraticCurveTo(865,850,370,455);g.fill();cut(g,()=>{g.beginPath();g.moveTo(450,455);g.quadraticCurveTo(865,135,1280,455);g.quadraticCurveTo(865,775,450,455);g.fill()});
  ink(g,'turq');ring(g,865,455,148,22);ink(g,'white');for(let i=0;i<36;i++){const a=i/36*P;line(g,8,[865+Math.cos(a)*78,455+Math.sin(a)*78],[865+Math.cos(a)*132,455+Math.sin(a)*132])}ink(g,'turq');dot(g,865,455,58);ink(g,'gold');
  for(let i=0;i<13;i++){const t=(i+1)/14,x=370+990*t,y=(1-t)*(1-t)*455+2*t*(1-t)*60+t*t*455;const a=(t-.5)*1.3;line(g,14,[x+Math.sin(a)*16,y-24],[x+Math.sin(a)*70,y-24-Math.cos(a)*54])}},
 // the star of Ishtar: the assistant
 star(g){const X=865,Y=455;for(let i=0;i<8;i++){const a=i/8*P;ink(g,'gold');const c=(r,d)=>[X+Math.sin(a+d)*r,Y-Math.cos(a+d)*r];poly(g,[c(300,0),c(112,.36),c(80,0),c(112,-.36)]);
   const b=a+P/16;ink(g,'turq');for(let k=-1;k<=1;k++){g.lineWidth=11;g.beginPath();for(let r=135;r<=285;r+=5){const w=Math.sin(r/15)*8+k*24;const x=X+Math.sin(b)*r+Math.cos(b)*w,y=Y-Math.cos(b)*r+Math.sin(b)*w;r===135?g.moveTo(x,y):g.lineTo(x,y)}g.stroke()}}
  cut(g,()=>dot(g,X,Y,92));ink(g,'gold');ring(g,X,Y,74,14);ink(g,'white');dot(g,X,Y,40);ink(g,'white');ring(g,X,Y,322,14);ink(g,'gold');
  for(const s of[-1,1])for(let k=0;k<3;k++)dot(g,X+s*440,Y-90+k*90,26)},
 // the palm: knowledge that keeps giving
 palm(g){const X=865;ink(g,'gold');line(g,44,[X,740],[X,330]);cut(g,()=>{for(let y=360;y<730;y+=30)line(g,7,[X-24,y+10],[X,y],[X+24,y+10])});
  for(const s of[-1,1])for(let k=0;k<5;k++){ink(g,'turq');const a=.35+k*.42,L=300-k*14;g.lineWidth=16;const ex=X+s*Math.sin(a)*L,ey=335-Math.cos(a)*L*.55+k*k*5;g.beginPath();g.moveTo(X,330);g.quadraticCurveTo(X+s*Math.sin(a)*L*.5,320-Math.cos(a)*L*.75,ex,ey);g.stroke();
   for(let j=2;j<9;j++){const t=j/9,mx=(1-t)*(1-t)*X+2*t*(1-t)*(X+s*Math.sin(a)*L*.5)+t*t*ex,my=(1-t)*(1-t)*330+2*t*(1-t)*(320-Math.cos(a)*L*.75)+t*t*ey;line(g,7,[mx,my],[mx+s*18,my+40])}}
  for(const s of[-1,1]){ink(g,'gold');for(let r=0;r<4;r++)for(let i=0;i<4-r;i++)dot(g,X+s*(62+i*20-r*0)+s*r*10,400+r*26,14);
   ink(g,'gold');for(let r=0;r<3;r++)line(g,12,[X+s*370-110,330+r*190],[X+s*370+110,330+r*190])}},
};

/** One panel of the frieze: rosette borders, the motif, and its number signs. */
export function panel(name,signs){return g=>{
 for(const y of[88,BH-88]){ink(g,'gold');line(g,11,[-20,y-50],[BW+20,y-50]);line(g,11,[-20,y+50],[BW+20,y+50]);for(let i=0;i<16;i++)rosette(g,48+i*96,y,36)}
 g.save();g.translate(BW-270,0);ink(g,'gold');line(g,11,[38,150],[38,BH-150]);line(g,11,[232,150],[232,BH-150]);
 ink(g,'white');g.font='104px "Noto Sans Cuneiform"';g.textAlign='center';g.textBaseline='middle';const st=(BH-320)/signs.length;signs.forEach((s,i)=>g.fillText(s,135,160+st*(i+.5)));
 ink(g,'turq');for(let i=1;i<signs.length;i++)line(g,6,[66,160+st*i],[204,160+st*i]);
 g.restore();g.translate(-232,0);MOTIF[name](g)}}
