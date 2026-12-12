// 舞台：夜の街の一角を 3D で組む。絵（テクスチャ）は全部コードでドットとして描く。
// 単位は pixel-field と同じ（1 = 遊ぶ面での 1 画素）。x=横、y=上、D=奥行き（手前が負、奥が正。three.js の z は -D）。
(function (G) {
'use strict';
const SEED = 7;
function hash2(x, y) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + SEED * 1442695 | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// 周期つきの値ノイズ（per で折り返すので、タイルにしても継ぎ目が出ない）
function pnoise(x, y, per, s) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const h = (a, b) => hash2(((a % per) + per) % per + s * 131, ((b % per) + per) % per + s * 17);
  return (h(ix, iy) * (1 - ux) + h(ix + 1, iy) * ux) * (1 - uy) + (h(ix, iy + 1) * (1 - ux) + h(ix + 1, iy + 1) * ux) * uy; }
function fbm(x,y,per,s){return pnoise(x,y,per,s)*.5+pnoise(x*2,y*2,per*2,s+1)*.3+pnoise(x*4,y*4,per*4,s+2)*.2;}
G.Stage={build,hash2,pnoise,fbm};
function build(T,level){
 const scene=new T.Scene(), rng=mulberry(147), pick=a=>a[Math.floor(rng()*a.length)];
 const S={scene,level,lamps:[],floors:[],lights:[],halos:[],shafts:[],ambient:new T.Vector3(.36,.39,.47),count:0,
  zones:[],fans:[],trains:[],gates:[],cps:[],vents:[],lit:[],dynamic:[]};
 const L=level.W*16, ink=0x11141f,metal=0x526074,tar=0x24212c,pale=0xb7b5b0,orang=0xf05621,
 amber=0xff8636,moon=0x85edff,red=0xff2345,pink=0xff3475,cyan=0x22e3ff,gold=0xffca74;
 function lamp(x,y,d,c,power,r,shaft=0){
   const q={x,y,d,c:new T.Color(c),power,r,shaft};S.lamps.push(q);return q;
 }
 // Each span is culled separately. Local XYZ instance data: D always grows away from viewer.
 let decals=[],data=[],lo=Infinity,hi=-Infinity,dep=0;
 function box(x,y,d,w,h,z,c,k=0,rot=0){
  (k>=10?decals:data).push(x,y,-d,w,h,z,((c>>16)&255)/255,((c>>8)&255)/255,(c&255)/255,k,rot);
  lo=Math.min(lo,x-w*.51);hi=Math.max(hi,x+w*.51);dep=Math.max(dep,d+z*.5);
 }
 const cube=new T.BoxBufferGeometry(1,1,1);
 function bake(mobile=false,casts=true){
  if(decals.length){
    const old=data;data=decals;decals=[];
    const sheet=freeze(false,false);
    sheet.userData.decal=true;data=old;
  }
  const m=freeze(mobile,casts);
  data=[];lo=Infinity;hi=-Infinity;dep=0;return m;
 }
 function freeze(mobile,casts){
  const g=new T.InstancedBufferGeometry();g.index=cube.index;
  for(const a of ['position','normal','uv'])g.setAttribute(a,cube.attributes[a]);
  const ib=new T.InstancedInterleavedBuffer(new Float32Array(data),11);
  for(const [a,n,i] of [['aPlace',3,0],['aSize',3,3],['aPaint',3,6],['aInfo',2,9]])g.setAttribute(a,new T.InterleavedBufferAttribute(ib,n,i));
  g.instanceCount=data.length/11;S.count+=g.instanceCount;
  const m=new T.Mesh(g,null);m.frustumCulled=false;scene.add(m);
  m.userData={lo,hi,dep,casts,ib};(mobile?S.dynamic:S.zones).push(m);
  return m;
 }
 // thin beams, catenary cables, ducts
 function bar(x,y,x1,y1,d,h,c,k=0,z=h){
  box((x+x1)*.5,(y+y1)*.5,d,Math.hypot(x1-x,y1-y)+.25,h,z,c,k,Math.atan2(y1-y,x1-x));
 }
 function cable(x,x1,y,y1,d,sag,w=.8){
  let a=x,b=y;
  for(let i=1;i<=20;i++){let f=i/20,u=x+(x1-x)*f,v=y+(y1-y)*f-4*sag*f*(1-f);bar(a,b,u,v,d,w,ink);a=u;b=v;}
 }
 function pipe(x,y,d,h,w,c=metal){
  box(x,y+h/2,d,w,h,w,c,1);box(x-w*.32,y+h/2,d-w/2,.6,h,.5,0x9b9ba2,1);
  for(let a=y+9;a<y+h;a+=31){box(x,a,d,w+2,3,w+2,tar);box(x,a+1.5,d,w+2,.6,w+2,pale,1);}
 }
 // A single monochrome decal atlas for painted signs and emissive typography.
 const atlas=document.createElement('canvas');atlas.width=atlas.height=1024;
 const ctx=atlas.getContext('2d'),slots=new Map();ctx.fillStyle='black';
 function text(x,y,d,w,h,str,c,gain=1){
   const name=str+'|'+w/h;let id=slots.get(name);
   if(id===undefined){
    id=slots.size;slots.set(name,id);if(id>=64)throw new Error('atlas full');
    ctx.save();ctx.translate((id%8)*128,Math.floor(id/8)*128);ctx.textAlign='center';ctx.textBaseline='middle';
    
    if(str==='BAR'){
      // One bent glass tube per letter plus the narrow hot core.
      ctx.translate(0,-1);ctx.lineJoin='round';ctx.lineCap='round';
      const lettering=new Path2D('M 9 103 L 9 24 L 28 24 Q 38 24 38 42 Q 38 61 28 61 L 15 61 M 29 61 Q 40 61 40 83 Q 40 103 27 103 L 14 103 M 49 104 L 62 24 L 67 24 L 80 104 M 56 74 L 73 74 M 91 104 L 91 24 L 110 24 Q 120 24 120 44 Q 120 66 110 66 L 96 66 M 105 67 L 120 103');
      for(let i=0;i<2;i++){
       ctx.save();ctx.scale(1,1.86);const p=new Path2D();p.addPath(lettering,new DOMMatrix().scale(1,1/1.86));ctx.lineWidth=i?1.65:4.25;ctx.strokeStyle=i?'white':'black';ctx.stroke(p);ctx.restore();
      }
    }else if(str==='@'){
      ctx.strokeStyle='black';ctx.lineWidth=4;ctx.lineCap='round';ctx.lineJoin='round';
      ctx.stroke(new Path2D('M 20 59 L 19 17 L 46 37 Q 62 31 82 37 L 108 17 L 107 59 Q 116 97 64 109 Q 11 97 20 59 M 35 61 L 48 68 M 93 61 L 80 68 M 59 79 L 64 83 L 69 79 M 39 84 L 9 80 M 39 89 L 11 99 M 89 84 L 119 80 M 89 89 L 117 99'));
    }else{
     ctx.font='bold 105px "Noto Sans JP","Hiragino Sans","Yu Gothic",sans-serif';
     const m=ctx.measureText(str),sz=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
     ctx.translate(64,64);ctx.scale(114/m.width,108/sz);ctx.fillText(str,0,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
    } ctx.restore();
   }
   box(x,y,d,w,h,.24,c,10+id+gain*.1);
 }
 function sign(x,y,d,w,h,str,c,vertical=false){
   box(x,y,d,w+4,h+5,5,0x433239,1);
   for(const i of [-1,1]){
    box(x+i*(w*.5+1),y,d-2.6,.68,h+3,.4,c,1.22);
    box(x,y+i*(h*.5+1),d-2.6,w+2,.58,.4,c,1.19);
   }
   if(vertical)Array.from(str).forEach((a,i)=>text(x,y+h/2-(i+.5)*h/str.length,d-3.2,w-1,h/str.length-1,a,c,1.62));
   else text(x,y,d-3.2,w,h,str,c,1.48);
   lamp(x,y,d-6,c,.76,Math.max(74,h*1.35));
 }
 function railing(x,x1,d,y,h=19){
  box((x+x1)/2,y+h,d,x1-x,1.8,2,metal,1);box((x+x1)/2,y+h*.42,d,x1-x,1,1,ink);
  for(let u=x;u<=x1;u+=19)box(u,y+h/2,d,1.6,h+1,2,tar,1);
 }
 function air(x,y,d){
  box(x,y,d,27,15,14,0x747788,1);
  for(let i=0;i<7;i++)box(x-6,y-5+i*1.7,d-7,12,.65,1,ink);
  box(x+6,y,d-7,10,10,1,tar,4);
  for(let i=0;i<3;i++)box(x+6,y-3+i*3,d-8,10,.55,1,metal);
  box(x,y-8,d,30,1.2,15,ink);box(x-12,y-4,d-8,1,1,1,amber,2);
 }
 function win(x,y,d,w,h,lit){
   box(x,y,d,w+4,h+4,4,ink);
   box(x,y,d-2,w,h,.8,lit?pick([0xffab68,0xff7942,0xffc17a,0x5ca3bb]):0x364559,lit?1.51:3);
   box(x,y,d-3,1.6,h+2,2,tar);box(x,y+h*.19,d-3,w+2,1,2,tar);
   box(x,y-h/2-2,d-2,w+8,2,7,metal);
   for(let i=0;i<Math.floor(rng()*9);i++)box(x,y+h*.45-i*1.6,d-3,w,1,.5,tar);
   for(let i=0;i<4;i++){const hh=rng()*h*.45;box(x+(rng()-.5)*w*.78,y-h/2+hh*.5,d-3,rng()*5+2,hh,1,ink);}
 }
 function tower(x,d,w,h,v){
   const base=-80,fac=pick([0x253348,0x344357,0x272a3a,0x344054]);
   box(x,(base+h)/2,d+w*.45,w,h-base,w*.9,fac,5);
   for(let i=0;i<5;i++){
    const u=x+(rng()-.5)*w*.91,hh=(.08+rng()*.22)*w;
    box(u,h+hh/2,d+w*.31,w*.19,hh,w*.31,fac);if(i%2)box(u,h+hh,d+w*.31,2,hh*3,2,tar);
   }
   if(rng()>.55){box(x,h+w*.36,d+5,3,w*.76,3,tar);box(x,h+w*.74,d+5,4,4,4,red,2.6);}
   if(v){box(x-w*.37,h*.5,d-1,w*.16,h,6,ink);
    for(let i=0;i<3;i++)box(x+w*.33,h-i*8-24,d-1,w*.31,2.1,2,cyan,1.65);
    if(rng()>.48)box(x-w*.4,h*.68,d-5,2,h*.39,3,pink,1.6);}
 }
 // Deep, middle and near skyline. No scrolling wallpaper.
 for(let [d,w] of [[1560,192],[846,118],[465,84]]){
  for(let x=-2700;x<L+2700;x+=w*.92){
   const h=24+(rng()**1.36)*(.23*d+147);
   tower(x,d+rng()*w*2,w*(.65+.53*rng()),h,d<900);
   if(data.length>770)bake(false,false);
  }bake(false,false);
 }
 // Elevated ribbon railway and hanging contact lines
 for(let x=-640;x<L+740;x+=320){
  const y=92,d=238;
  for(const p of [-5,2,8])box(x+160,y+p,d,320,p===-5?9:2,35,p===-5?tar:metal,1);
  box(x,y-83,d,19,155,21,tar,1);
  for(let a of [-1,1])bar(x,y-44,x+a*48,y-8,d-2,9,metal,1,14);
  for(let k=0;k<8;k++){
   const u=x+20+40*k;box(u,y-4,d-19,2,10,3,metal);
   if(k%2===0)box(u,y-9,d-19,6,2,3,amber,2.4);
  }
  box(x,y+36,d,3,65,3,tar);box(x,y+67,d,23,2,7,tar);
  cable(x,x+320,159,159,d,9,1.2);bake(false,false);
 }
 for(let j=0;j<6;j++){
  let x=-j*145;
  box(x,119,236,141,34,23,0x80796e,1);box(x,120,223,141,21,4,ink);
  box(x,108,223,142,3,4,orang,1.45);box(x,135,235,130,4,16,metal);
  for(let k=-3;k<=3;k++){
   box(x+k*18,120,220,15,13,1,k%3?gold:0xfff1d0,1.78);
   box(x+k*18,125,219,14,2,1,pale,2);
   box(x+k*18+rng()*5,116,219,4,7,2,tar);
  }
  for(let a of [-50,50])box(x+a,102,234,19,7,17,tar);
 }
 box(72,114,230,4,6,13,gold,2.76);
 box(69,115,218,6,3,2,gold,2.47);
 box(65,133,218,3,2,1,red,2.29);
 S.train=bake(true,false);
 // Service road and layers behind the playable ledge
 for(let x=-512;x<L+512;x+=256){
  box(x+128,-26,133,256,14,147,0x363749,1);
  for(let a=0;a<256;a+=32){
    const h=8+rng()*36;
    box(x+a,h/2-13,161,30,h,25,pick([metal,tar,ink]),1);
    box(x+a,h-12,161,31,2,28,metal);
    if(rng()>.5)box(x+a,h-9,146,7,1.3,2,amber,2.2);
  }
  railing(x,x+256,54,0);bake(false,false);
 }
 function pole(x,y=113,d=22,c=gold,side=-1){
  pipe(x,0,d,y,3,tar);box(x,9,d,7,18,7,tar);
  box(x+side*13,y,d,30,2,3,ink);bar(x,y-15,x+side*16,y,d,1.5,tar);
  box(x+side*26,y-1,d,17,4,8,tar);
  box(x+side*26,y-3.3,d,14,1.5,7,c,2.8);
  for(const k of [-1,1])box(x+side*26+k*8,y-3,d,1.3,3,8,tar,1,.38*k);
  box(x+side*26,y+1.4,d,11,1.6,8,metal,1);
  box(x-2,36,d-2,6,10,5,metal,1);box(x-2,36,d-5,4,8,1,ink);
  lamp(x+side*26,y-6,d-5,c,1.75,193,1);
  for(let i=0;i<3;i++)box(x,26+i*3,d,4,1,4,orang);
 }
 function power(x,d,y){
   box(x,y/2,d,4,y,4,tar,1);
   for(let k=0;k<3;k++){
    box(x,y-k*11,d,29,1.6,4,tar);
    for(let side of [-1,1])box(x+side*11,y-k*11+2,d,3,5,3,metal);
   }
   box(x+5,y-39,d,8,15,8,metal);box(x+6,y-38,d-5,1,2,1,red,2);
 }
 function trash(x,d){
  for(let k=0;k<7;k++){
    const u=x+rng()*27,h=3+rng()*6,w=5+rng()*6;
    box(u,h*.5,d+rng()*6,w,h,6,pick([tar,metal,ink]),1,rng()*.4);
    box(u,h,d+3,w*.65,2,4,tar);
  }
 }
 function block(a,b,d,c,seed){
  let w=b-a,x=(a+b)*.5;
  box(x,110,d+35,w,228,70,c,seed%2?6:0);
  for(const y of [5,65,123,177]){
   box(x,y,d-1,w+2,4,6,tar);box(x,y+2,d-2,w+4,1,6,metal,1);
  }
  for(let i=0;i<2;i++)for(let p=a+20;p<b-10;p+=49){
   if(i===0&&a<0&&p>25)continue;
   win(p,99+57*i,d-1,25,32,rng()<.25||a<0&&p>140&&p<203);
  }
  for(const p of [a+6,a+12,b-7])pipe(p,0,d-5,220,rng()*4+2);
  for(let i=0;i<4;i++)box(x,74+i*2.1,d-1,w,1.1,3,tar,1);
  for(let u=a+23;u<b-26;u+=66){if(rng()>.45)air(u,122,d-8);}
  for(let u=a+15;u<b;u+=34){
    box(u,47,d-2,8,12,5,metal);box(u,47,d-5,6,8,1,ink);
    box(u+2,48,d-5.5,1,1,1,red,1.8);
  }
  trash(a+11,d-16);trash(b-44,d-16);
 }
 function arcade(x,d,w,col){
  box(x,31,d,w,62,8,ink);box(x,33,d-5,w-7,46,2,col,1.46);
  // uneven internal glow and a sunblind under the awning
  for(let j=0;j<6;j++)box(x,53-j*1.55,d-9.6,w-6,.88,1,tar);
  for(let i=0;i<3;i++){
   box(x,16+i*12,d-8,w-6,2,4,tar);
   for(let j=-w/2+7;j<w/2-5;j+=3){
    const h=rng()*6+2;box(x+j,17+i*12+h*.5,d-7,1.9,h,2,pick([ink,tar,0x525044]));box(x+j,17+i*12+h,d-7,1,h*.47,2,tar);
    if(rng()<.57)box(x+j,17+i*12+h*.43,d-8,1.7,h*.32,.4,pale,1.21);
   }
  }
  for(let i=0;i<4;i++){
    const u=x-w/2+(i+.5)*w*.25;
    box(u,48,d-8,1,14,1,ink);
    box(u,43,d-9,6,2,2,tar);
    box(u,42,d-9,4,1.6,1,gold,2.23);
  }
  for(let j=-w/2;j<=w/2;j+=w/4)box(x+j,32,d-9,2,55,5,tar);
  box(x,10,d-10,w,20,8,tar,6);box(x,20,d-10,w,2,10,metal);
  box(x,59,d-14,w+8,8,32,tar);box(x,57,d-30,w+8,1,1,col,1.26);
  for(let j=-w/2+2;j<w/2;j+=8)box(x+j,60,d-15,4,8,32,0x853c32);
  lamp(x,35,d-25,col,1.12,116);
  for(let j=0;j<6;j++)box(x-w/2+6+rng()*(w-12),32,d-11,.6,20+rng()*6,1,metal,1,-.11);
 }
 function vending(x){
   const d=33;box(x,23,d,24,46,14,0x465c67,1);box(x,25,d-7,22,39,1,tar);
   box(x,33,d-8,19,19,1,0xb8f1ff,2.08);
   for(let i=0;i<3;i++)for(let j=0;j<6;j++)box(x-7.6+3*j,27+6*i,d-9,2.25,3.9,1,pick([orang,0x719191,ink,pale]),1.53);
   box(x,18,d-8,17,1,1,cyan,2);box(x,10,d-8,9,3,1,metal);
   text(x,49,d-8,8,8,'✚',0x58ffb8,1.85);
   for(let j=0;j<3;j++)box(x,24+6*j,d-10,21,.65,2,tar);
   box(x+6,16,d-9,4,3,1,ink);box(x+6,16,d-10,2,.8,1,gold,2);
   box(x,4,d-8,21,2,1,metal);
   lamp(x,33,d-13,moon,1.19,86);
 }
 // The v0.2.9 BAR and vending machine, rebuilt in relief
 block(-65,265,62,0x974f41,1);
 arcade(72,57,61,0xff823e);
 box(167,35,55,100,68,14,tar);box(167,35,46,88,66,2,amber,2);
 for(let i=0;i<5;i++)box(129+i*19,35,44,3,63,2,tar);
 box(167,38,44,90,2,2,ink);
 bake();
 for(let i=0;i<11;i++)box(167,3+i*6,42,89,5.7,3,0x434458,1);
 S.shutter=bake(true);
 // Alternating metal slats and a faded, torn bank of posters.
 for(let i=0;i<11;i++){
    box(167,5.6+i*6,40.4,88,.51,.9,metal,1);
    box(167,4.2+i*6,40.4,88,.57,.6,0x1a1825,1);
 }
 S.louvre=bake(true);
 for(let j=0;j<3;j++){
   const x=17+j*12;
   box(x,27+j*3,50,10,17,1,pick([0x898384,0x887961,pale]));
   for(let k=0;k<4;k++)box(x,23+j*3+k*2,49,8,.85,1,tar);
   box(x,32+j*3,49,8,4,1,j===2?red:orang);
 }
 for(let j=0;j<2;j++){
  const x=100+j*126;
  box(x,61,26,5,9,5,ink);
  box(x,61,23,2.4,5.5,1,0xffbf7b,2.21);
  lamp(x,54,22,0xff9750,1.15,83);
 }
 box(167,69,39,109,6,27,ink);
 box(167,66,27,91,.85,1,red,1.22);
 for(let i of [-1,1]){pipe(167+i*48,0,34,75,4);box(167+i*48,39,31,.66,46,1,pink,1.35);}
 box(218,27,27,7,13,4,metal);box(218,29,24,5,4,1,amber,2);
 // BAR. Rimless bent glass on blackened steel, with a projecting cat seal by the door.
 for(const x of [138,194]){
  box(x,95,51,2,26,18,tar,1);
  for(const y of [83,107])box(x,y,46,3,4,23,metal,1);
 }
 for(const y of [85,94,103])box(166,y,40,68,1.05,1.3,ink);
 text(166,94,38,65,38,'BAR',0xff368f,3.18);
 lamp(166,92,32,0xff237f,2.28,161);
 lamp(184,90,40,0xff219f,.71,91);lamp(146,88,40,0xff1983,.76,89);
 box(81,82,34,29,28,5,0x381f25,1);
 for(const i of [-1,1])box(81+i*13,83,38,1.5,33,27,metal,1);
 text(81,82,30,27,26,'@',0xff582e,2.3);
 lamp(81,83,25,0xff552a,.88,72);
 sign(243,123,26,14,53,'夜光',0xff672b,true);
 for(let i=0;i<4;i++)box(244,99+i*15,45,3,1,32,tar,1);
 power(262,16,163);for(let a=0;a<3;a++)cable(-16,262,142+a*6,157+a*3,15+a,10+a*7,.59+a*.21);
 pole(343,117,20,0xff9c47);
 power(380,52,139);
 box(374,32,45,14,20,2,pale);text(374,34,43,12,8,'07',ink,.1);
 cable(260,380,145,139,46,21,1.4);
 for(let i=0;i<3;i++)cable(380,589,139-i*6,160-i*3,50-i,20+i*6,.7);
 bake();S.shutter.userData.lo=121;S.shutter.userData.hi=211;
 // A passing foreground rail and exposed track, then a procession of cooling fans.
 for(const [a,b,j,word,c] of [[585,922,1,'24H',cyan],[1130,1370,2,'市場',red],[4616,4864,2,'駅前',cyan],[4980,5255,1,'HOTEL',pink],[5536,5792,1,'電脳',red]]){
   block(a,b,69,j===1?0x613d41:metal,j);
   arcade(a+93,60,128,j===1?0xff9156:moon);sign(a+89,82,30,65,18,word,c);
   sign(b-22,93,32,18,72,j===1?'営業中':'夜行線',j===1?red:cyan,true);
   pole(b-88,114,17,j===1?moon:gold);
   power(a+4,21,161);
   cable(a+4,b+7,153,142,18,30,1.4);bake();
 }
 for(let x=530;x<L;x+=496){
  if(x>2800&&x<4500)continue;
  pole(x+4,117+rng()*18,28,x%3?moon:amber,1);
  power(x+164,40,170);
  for(let i=0;i<3;i++)cable(x+164,x+660,174-i*5,174-i*4,42-i,23+i*7,.74);
  trash(x+19,22);bake();
 }
 for(let x=1540;x<=2840;x+=288){
  box(x,93,92,15,190,24,metal,1);pipe(x-7,0,76,187,4);
  for(let side of [-1,1]){
    bar(x,95,x+side*68,161,85,9,tar,1,17);
    box(x+side*6,89,79,2,120,4,ink);box(x+side*6,118,76,1,44,2,cyan,1.9);
  }
  box(x+144,162,92,288,15,43,tar,1);box(x+144,155,65,288,2,7,metal);
  for(let k=0;k<8;k++){
    const u=x+18+k*36;
    bar(u-18,155,u+18,170,68,3,metal,1);
    box(u,151,82,4,3,23,pale,1);
  }
  box(x+22,148,65,25,2,7,cyan,2);lamp(x+22,144,62,moon,1.5,238,1);
  text(x,62,78,11,13,'07',pale,.65);bake();
 }
 S.shutters=[];
 function fan(x){
   const y=84,d=84;
   box(x,y,d+7,139,143,9,ink,1);box(x,y,d+1,119,119,4,0xff5326,4);
   for(let k=0;k<40;k++){
    let a=k*Math.PI/20;
    box(x+57*Math.cos(a),y+57*Math.sin(a),d-4,7,10,8,metal,1,a);
    box(x+53*Math.cos(a),y+53*Math.sin(a),d-8,1.6,9,1,amber,2,a);
   }
   for(let dx=-50;dx<=50;dx+=10)box(x+dx,y,d-16,1,110,2,ink);
   const light=lamp(x,y,d-22,0xff531a,2.5,197,2),core=bake();
   for(let k=0;k<9;k++){
    let a=k*Math.PI*2/9;
    box(29*Math.cos(a),29*Math.sin(a),0,44,13,4,tar,1,a+.29);
    box(44*Math.cos(a),44*Math.sin(a),-3,12,8,3,0x49342c,1,a+.29);
    box(47*Math.cos(a),47*Math.sin(a),-5,4,1.7,1,0xda6039,1,a+.29);
   }
   for(let j=0;j<18;j++){
     let a=j*Math.PI/9;
     box(11*Math.cos(a),11*Math.sin(a),-7,4.2,5,2,0x84563b,1,a);
     if(j%3===0)box(11*Math.cos(a),11*Math.sin(a),-9,1,1,1,pale,1);
   }
   box(0,0,-4,19,19,6,metal,1);box(0,0,-8,17,17,4,ink);box(0,0,-11,4,4,3,red,2);
   const m=bake(true,false);m.position.set(x,y,-d+9);S.fans.push(m);
   const f=level.sky.fans.find(q=>q.x===x);
   if(f)G.Freight.shutter(S,box,bake,x,y,f,core,light,m);
 }
 for(let x=2912;x<4480;x+=352){
  fan(x+100);
  for(let k=0;k<6;k++){
   const u=x+182+k*19;pipe(u,0,79,153+rng()*24,k%2?16:9,k<3?0x9c5039:metal);
   box(u,17,64,17,3,18,0xbd511e);
   box(u,149,73,6,2,19,red,2.2);
  }
  for(let y of [48,125,161]){
   box(x+166,y,73,352,6,19,tar,1);box(x+166,y-4,63,352,.9,2,metal);
   railing(x+174,x+337,63,y,12);
  }
  box(x+263,112,52,78,22,3,0x773e2a,1);
  text(x+263,112,49,61,13,'CF / 0'+Math.round((x-2912)/352+1),0xffb145,1.12);
  bake();
 }
 // Rail terminal. Watch the signal turn green when the guardian is down.
 for(let x=5856;x<6750;x+=144){
  box(x,134,51,144,23,58,tar,1);
  for(let a of [-66,-61,61,66])box(x+a,65,61,4,132,9,metal,1);
  for(let a of [-1,1])bar(x+a*25,123,x+a*62,89,55,6,metal,1,9);
  box(x,119,48,66,1.4,13,moon,1.78);
  lamp(x,114,40,moon,1.35,163,1);
  if(x%288===96){
   box(x,77,57,57,17,4,ink);text(x,77,54,41,12,'東口 ➜',amber,1.4);
  }else{box(x,76,57,24,24,4,ink);text(x,76,54,16,14,'07',pale,.67);}bake();
 }
 sign(6352,98,30,128,21,'LAST TRAIN',red);sign(6576,84,40,63,16,'EXIT',cyan);
 for(const a of [-1,1])pipe(6576+a*34,0,27,102,4);
 bake();
 for(let k=0;k<3;k++){box(6529+k*6,43,0,5.8,86,18,tar,1);box(6529+k*6,43,-10,1,86,1,red,1.82);}
 S.gate=bake(true);
 for(const q of level.ents)if(q.type==='heal')vending(q.x);
 bake();
 for(const q of level.ents)if(q.type==='check'){
  const x=q.x;
  pipe(x,0,16,84,2);box(x,63,15,26,26,4,ink,1,Math.PI/4);
  text(x,63,12,21,18,'➜',cyan,2.6);
  box(x,23,13,1.5,40,1,cyan,1.9);
  lamp(x,45,11,cyan,1.2,94);bake();
 }
 for(const [x,w,h] of level.decks){
  box(x+w/2,h/2,0,w,h,32,0x424758,1);
  box(x+w/2,h-1,-16,w,2,1,pale,1.22);
  box(x+w/2,h-3,-16,w,1.6,1,ink);
  for(let u=x+8;u<x+w;u+=16){
    box(u,h*.45,-16,11,h-9,2,tar,1);
    box(u,h*.45,-17,5,h-12,.4,ink);
    if((u-x)%64===8)box(u,h-6,-17,8,1.5,1,amber,2);
    if(u<x+52)box(u,h+1,0,8,1,26,0xd79143);
  }
  for(const side of [-1,1])box(x+side*(w/2-2)+w/2,h/2,-16,3,h,3,orang,1.4);
  for(let a=0;a<2;a++)bar(x-39+a*9,h+18,x-33+a*9,h+24,10,2,gold,2);
  for(let a=0;a<2;a++)bar(x-27+a*9,h+18,x-33+a*9,h+24,10,2,gold,2);
  bake();
 }
 // Lower frame: road furniture, curb, drainage grates, broken guidance strips. Keep the combat lane clear.
 for(let x=-270;x<L+288;x+=288){
   for(let k=0;k<6;k++){
    let u=x+24+k*48;
    box(u,.45,-39,47,1.5,5,0x424653,1);
    box(u,.06,-50,26,.1,1.7,0x7e6445);
    if(k%2===0){
     box(u,.1,-32,19,.15,6,ink);
     for(let n=-8;n<9;n+=2)box(u+n,.25,-32,1,.25,6,metal,1);
    }
   }
   if(rng()<.53){box(x,3,-80,73,6,16,tar);railing(x-64,x+26,-87,0,10);}
   bake(false,false);
 }
 for(let x=289;x<L;x+=211){
  if(level.floor(x))continue;
  S.vents.push(x);
  box(x,.3,12,24,.6,8,ink);
  for(let i=-10;i<=10;i+=2)box(x+i,.8,12,.85,.7,8,metal,1);
  bake();
 }
 // Ivy catches a little of the spill. Kept on the architecture side of the lane.
 const toss=mulberry(30077);
 function ivy(x,y,d,w,h,density=1){
  for(let j=0;j<w*density/4;j++){
   const u=x+(toss()-.5)*w,l=2+h*toss()**1.5;
   const slope=toss()*6-3;
   bar(u,y,u+slope,y-l,d,.49,0x243631);
   for(let a=0;a<l;a+=1.95+toss()){
    const flip=toss()>.5?1:-1;
    box(u+a/l*slope+flip*1.09,y-a+toss()*2,d-.8-toss()*1.6,2.1+toss()*3,1.5+toss(),1.4,[0x31463b,0x607952,0x435a47,0x859254,0x293b36][toss()*5|0],0,flip*(toss()+.21));
   }
  }
 }
 function poster(x,y,d,i){
  const col=[0xc9af85,0x80988e,0x994536][i%3];
  box(x,y,d,13,19,.7,col,0,.04*Math.sin(i));
  box(x,y+3,d-.57,11,10,.4,i%2?0x414153:0x9a3535);
  box(x-1,y+3,d-.86,5,7,.2,col,0,.26);
  box(x,y+4,d-.98,4,5,.2,ink,0,.81);
  for(let j=0;j<4;j++)box(x,y-j*1.27-3.5,d-.6,6+toss()*5,.6,.31,ink);
 }
 for(let i=0;i<3;i++)poster(17+11*i,28+i*2,44-i,i);
 for(let i=0;i<2;i++)poster(227+i*12,37+i*3,54-i,i+2);
 for(const [x,y,w,h] of [[14,124,52,41],[96,125,46,19],[210,126,42,36],[56,65,32,14],[252,70,34,22]]){
  box(x,y+1,47,w,4,13,0x55453f,1);
  ivy(x,y+3,38,w,h);
 }
 cable(190,242,120,134,34,7,.51);
 cable(113,216,119,123,33,7,.55);
 cable(8,55,108,127,36,23,.8);
 for(const u of [107,114,221])pipe(u,10,46,111,1.42,0x81533a);
 for(let y=86;y<104;y+=3.8)box(227,y,55,14,2.5,2,metal,1);
 for(let j=0;j<2;j++){
  box(21+j*10,18,21,9,28,8,0x5d6867,1);
  box(21+j*10,18,16,7,24,1,0x393c3b,1);
  for(let a=0;a<3;a++)box(21+j*10,9+2*a,15,5,.87,1,ink);
 }
 bake(false,false);
 // Closed lots. Keep the train visible through a mesh fence.
 function fence(x,w,d,h){
  for(let u=x;u<=x+w;u+=38)pipe(u,0,d,h+4,1.7,0x464749);
  for(let u=x;u<x+w;u+=6.2){
    for(let a of [-1,1]){
     let k=Math.min(h-4,a<0?u-x:x+w-u);
     if(k>1)bar(u,4,u+a*k,4+k,d,.53,0x262a32,1);
    }
  }
  box(x+w/2,h,d,w,1.3,2,metal,1);
 }
 for(const [x,w] of [[324,176],[946,164],[1308,163],[2019,97],[2730,161],[4440,153],[5271,194],[5816,183],[6380,108]]){
  fence(x,w,83,40);
  ivy(x+w*.15,41,81,43,26);
  ivy(x+w*.84,41,81,30,11);
  bake(false,false);
 }
 for(const u of [601,1144,4628,4998,5548]){
  ivy(u+12,122,47,47,33);ivy(u+144,123,45,41,25);
  for(let j=0;j<3;j++)poster(u+159+j*13,28+toss()*4,48-j,j);
  cable(u+2,u+188,119,131,34,17,.63);
  bake(false,false);
 }
 // Riveted bridge, inspection lights and grime on the foreground faces.
 for(const [x,w,h] of level.decks){
  for(let u=x+6;u<x+w-10;u+=16){
   if(h>20)bar(u,h-7,u+9,4,-18,2.2,0x616a78,1);
   for(let j of [3,h-5])box(u,j,-18,1.11,1.08,1,0x969386,1);
  }
  box(x+w/2,1.42,-18,w,1.34,2,metal,1);
  if(h>20){
   box(x+w-30,15,-20,43,15,2,0x55473f,1);
   text(x+w-30,15,-22,34,9,'N–07',pale,.37);
  }
  bake(false,false);
 }
 for(let x=1540;x<2840;x+=288){
   for(let i=0;i<4;i++){
    box(x-4+i*3,93,72,1,127,1,0x555865,1);
    box(x+49+i*28,147,73,23,7,9,metal,1);
   }
   ivy(x+72,153,65,59,35,.81);
   cable(x+2,x+111,131,149,62,21,.65);
   cable(x+4,x+99,131,148,64,17,1.1);
   box(x-10,36,60,8,28,17,0x8a573a,1);
   poster(x+4,41,59,2);
   bake(false,false);
 }
 // The old waterfront wheel behind the viaduct. The rail cuts across the lower chord.
 function wheel(x,y,d,r){
   const step=Math.PI/30;
   const mark=(a,b=1)=>[x+r*Math.cos(a)*b,y+r*Math.sin(a)*b];
   for(let j=0;j<60;j++){
    const a=step*j;
    for(const k of [1,.93,.25])bar(...mark(a,k),...mark(a+step,k),d,2.7,tar,1,5);
    bar(...mark(a,j%2?.93:1),...mark(a+step,j%2?1:.93),d,1.65,metal);
    if(j%3===0){
      bar(x,y,...mark(a,.93),d+3,1.35,tar);
      const [u,v]=mark(a,1.05);
      box(u,v-3,d-6,2,9,2,ink);
      box(u,v-12,d-6,13,12,12,tar,1);
      box(u,v-11,d-13,10,6,1,j%4?0xff8144:0xffc476,j%4?1.81:1.4);
      box(u,v-11,d-14,1.8,7,1,ink);
    }
    box(...mark(a,.965),d-5,3,3,3,j%5?0xff7841:0xffc880,j%5?1.65:2.67);
    if(j%5===0)box(...mark(a,.25),d-5,3,4,2,gold,2);
   }
   for(let a of [-1,1])bar(x,y,x+a*53,-20,d-11,12,tar,1,26);
   box(x,y,d-13,26,26,12,metal,1,Math.PI/4);
   box(x,y,d-21,9,9,7,0xff7b41,2.32,Math.PI/4);
   bake(false,false);
 }
 wheel(290,119,391,116);
 // The edge of the neighbouring block passes above the camera at a different rate.
 for(const x of [-15,792,1361,1953,2897,3764,4413,5262,5973,6610]){
  const d=-77, y=x>3200&&x<4500?189:145;
  box(x,y,d,152,34,20,ink,1);box(x,128,d-12,156,4,7,tar,1);
  bar(x-62,138,x-23,118,d,4,tar);bar(x-23,118,x+5,138,d,3,ink);
  cable(x-59,x+76,135,138,d,19,1.37);
  cable(x-34,x+152,133,158,d-3,18,.84);
  if(x<2800||x>4500)ivy(x+48,133,d,38,13,1.1);
  bake(false,false);
 }
 for(let x=53;x<L;x+=521){
  // Skim the very bottom of frame. Neither silhouettes nor cables cross the blade.
  box(x,0,-96,66,5,15,tar,1);box(x,12,-97,69,1.6,3,tar,1);
  for(let j=-29;j<=29;j+=14)box(x+j,6,-97,2,12,3,ink);
  for(let j=0;j<12;j++){
   const u=x-38+toss()*38;
   box(u,6,-94,1.5+toss()*2.7,5+toss()*21,2,0x18262a,0,toss()-.5);
  }
  bake(false,false);
 }

 G.Express.build(S,box,bar,bake,cable);
 G.Freight.build(S,box,bar,bake,text,lamp);
 const tex=new T.CanvasTexture(atlas);tex.minFilter=T.LinearFilter;tex.generateMipmaps=false;S.atlas=tex;
 S.box=box;S.bake=bake;S.bar=bar;
 return S;
}
})(globalThis);
