// LAST TRAIN v0.5 | N-07 local. Distances in stage pixels, depth positive away from the camera.
// Geometry, acoustic cues, projected light and silhouette all follow the same cab position.
(function(G){
'use strict';
const pitch=242, cars=4, length=pitch*cars, track=164;
function state(){return {head:-10000,phase:0,elapsed:0,prev:0,speed:0};}
function tick(s,x){
 if(!s.phase&&x>=1392&&x<=2816){
   s.phase=1;s.head=x-493;s.prev=x;s.speed=397;
 }
 if(s.phase!==1)return;
 // Filter the runner's pace, retaining forward travel even at rest and on a U-turn.
 const run=Math.min(210,Math.max(0,(x-s.prev)*60));
 s.speed+=.036*(304+.49*run-s.speed);
 s.head+=s.speed/60;s.elapsed++;s.prev=x;
 if(s.head-x>length+720||s.head>5800)s.phase=2;
}
function reset(s){Object.assign(s,state());}
function build(S,box,bar,bake,cable){
 const dark=0x0c1322, rubber=0x100f19, steel=0x637790, trim=0xbfcfcc,
       body=0x9faeb8, glass=0x102234, rust=0x8e4833, signal=0xff3127, orange=0xff6424;
 const trains=S.express=[], black=0x13111b;
 S.rail=state();
 for(let j=0;j<cars;j++){
   // Each coach can disappear independently outside the frustum.
   const first=j===0,last=j===cars-1,dir=last?-1:1;
   const X=u=>last?u-pitch:-u;
   function slab(u,y,d,w,h,z,c,k=8.5,r=0){box(X(u),y,d,w,h,z,c,k,r*dir);}
   function line(u,y,v,t,d,h,c,k=8.5,z=1){bar(X(u),y,X(v),t,d,h,c,k,z);}
   const cab=first||last;
   const start=cab?32:4, mid=(start+238)/2, span=238-start;
   // Monocoque core, shadow gap at the sill, luminous copper belt and upper rib.
   slab(mid,88,track,span,61,44,body);
   slab(mid,95,141,span,35,3,dark);
   slab(mid,115,140,span,5,2,trim);
   slab(mid,118.1,140,span,.88,2,0x86dce8,1.37);
   slab(mid,74,140,span,5,3,0xef4113,1.55);
   slab(mid,70.6,140,span,.9,3,0xffbb56,1.72);
   slab(mid,62,141,span,5,3,0x314354);
   for(const y of [64,66,68,78,111])slab(mid,y,139,span,.6,1,y>70?steel:0x4c5664);
   slab(mid,57,151,span+2,4,27,dark);
   slab(mid,120,164,span-8,4,40,steel);
   for(const u of [73,168,206]){
     slab(u,124,164,28,6,26,steel);
     slab(u,126.6,162,29,1,29,trim);
     for(let a=0;a<7;a++)slab(u-10+a*3.2,124,150,1.7,3.5,2,dark);
   }
   if(j%2===1){
     line(113,122,133,130,163,2.7,dark,1,3);line(133,130,111,143,163,1.9,steel,1,2);
     line(132,131,120,141,163,1,dark);slab(111,143,163,19,2,15,dark);
     slab(111,144,161,17,.9,16,trim);
   }
   for(let i=0;i<6;i++){
     slab(94+3*i,67,137,1.5,3,1,i%2?dark:trim);
     slab(153+3*i,114,137,1.4,3,1,i%2?steel:dark);
   }
   if(!last){
     slab(242,87,165,9,52,33,rubber);
     for(let n=239;n<246;n+=2)slab(n,86,147,.66,51,1,steel);
     slab(242,57,161,13,4,32,rubber);
   }
   // Exposed undercarriage. The near rail occludes the bottom of each bogie.
   slab(121,52,163,106,11,29,rubber);
   for(let k=0;k<6;k++){
     slab(77+17*k,52,148,15,7,4,steel);
     slab(77+17*k,51,145,13,4,1,dark);
   }
   for(const a of [48,203]){
     slab(a,53,164,49,9,35,black);
     for(const u of [a-12,a+12]){
       slab(u,49,158,13,12,24,rubber);
       slab(u,50,145,8,7,3,steel);slab(u,50,143,4,4,2,dark);
     }
     slab(a,54,144,41,2.1,3,steel);
   }
   // Window bays, poles, frame shadows, overhead lamps and travellers.
   const panes=[60,85,110,158,183,208];if(!cab)panes.unshift(12,35);
   for(const u of panes){
     const id=Math.floor(u/10)+j*5,wd=u===12?13:21;
     const dim=id%9===1;
     slab(u,94.5,139,wd+2.2,27,1,rubber);
     slab(u,94,138,wd,23,1,dim?0xe19966:(id%3?0xffb35e:0xffce81),dim?1.48:1.78);
     slab(u,85.6,137,wd,6,1,0xf37032,dim?1.33:1.58);
     slab(u,103.8,137,wd,3,1,0xffe3ab,dim?1.7:2.22);
     slab(u,101.5,136,wd,.72,1,0x99401b);
     slab(u+wd*.27,94,135,.86,23,1,0x716052);
     if(id%2){slab(u-4,99,135,.52,5,1,black);slab(u-4,96.5,135,2.9,1.1,1,black);}
     slab(u,81,137,wd+2,1,1,0xde8256,1.38);
     if(id%4!==2&&u>15){
       const pose=(u*17+j*7+Math.floor(u/3))%8,h=[96,89,93,92,97,90,95,92][pose];
       const a=u+(pose%6)-3, side=pose%2===0?1:-1;
       if(pose===3||pose===5)slab(a+side*1.6,h-1,134,3.5,6.4,1,black,8.5,.22);
       if(pose===1||pose===4)slab(a+side*1.6,h+1,134,6.5,1.2,1,black);
       if(pose===6)line(a-2,h-4,a-5,h-2,134,2.5,black);
       slab(a,h,135,4.1,5.1,2,black,8.5,.19*side);
       slab(a+.36*side,h+1,134,4.7,3,1,black);
       slab(a+.42*side,h/2+39.6,135,6.7+.6*side,h-84,1,black,8.5,.086*side);
       line(a,h-2,a-4*side,h-6,134,2,black);
       if(h>94)line(a-3*side,h-4,u-4,99,134,1.5,black);
     }
     if(id%2===1)slab(u-5,93,133,.6,20,1,0xffebb1,1.49,.18);
   }
   // Recessed sliding doors with small warm windows.
   for(const u of [134,228]){
     const w=u>200?17:21;
     slab(u,88,137,w+2,58,2,dark);slab(u,88,135,w,55,2,steel);
     slab(u,74,133,w,4,2,orange,1.43);
     for(const a of [-1,1]){
       slab(u+a*w*.245,94,133,w*.41,24,2,dark);
       slab(u+a*w*.245,95,131,w*.31,20,1,0xffaf62,1.59);
       slab(u+a*w*.245,103.7,130,w*.32,2,1,0xffe9bd,1.81);
     }
     slab(u,88,129,1.1,55,2,dark);slab(u,60,133,w,1,3,trim);
     slab(u,112,132,w*.74,5,2,dark);slab(u,112,130,5,1,1,0xffc751,2.3);
   }
   if(cab){
     // Streamlined driving trailer. The profile is stepped in 2-unit slices.
     for(let i=0;i<16;i++){
       const u=i*2+1,lo=58+Math.max(0,11-u)*.8,hi=Math.min(118,76+u*1.39);
       slab(u,(lo+hi)/2,164,2.1,hi-lo,43,body);
       if(hi>83)slab(u,(hi+82)/2,141,2.1,hi-82,4,glass);
     }
     line(2,78,31,118,138,2.2,trim);
     line(6,84,28,114,136,1.2,0x93edff,1.5);
     line(14,83,28,105,136,2.3,steel);
     line(25,83,33,110,136,3,dark);
     slab(38,95,137,13,24,2,glass);slab(39,94,135,9,19,2,0x5aafb8,1.36);
     slab(39,90,133,5,11,2,black);slab(39,96,132,4,5,2,black);
     slab(45,93,136,1.2,40,3,rubber);
     slab(37,111,134,18,10,2,black);
     // Four strokes for 0 and two for 7. No canvas or font dependency.
     const route=u=>last?74-u:u;
     for(const y of [108,114])slab(route(40.5),y,132,4.8,.9,1,0xffb333,2.5);
     for(const u of [38.4,42.6])slab(route(u),111,132,.96,6,1,0xffae37,2.5);
     slab(route(33.5),114,132,4.9,.9,1,0xffb333,2.5);
     line(route(31.6),114,route(34.5),108,132,1,0xffb333,2.5);
     line(32,74,2,78,138,4,orange,1.62);
     line(32,70.5,2,74.5,138,.84,0xffda77,1.84);
     line(2,65,13,58,141,3.6,dark);
     slab(8,78,136,15,8,3,dark);
     for(const u of [4,10]){
       slab(u,78,133,4.7,4.8,3,last?signal:0xffeece,2.98);
       slab(u,78,131,3,2,1,last?0xff3b25:0xffffff,2.98);
     }
     slab(8,63,164,13,4,26,steel);
     slab(23,67,137,8,1,1,0x7da4b3,1.5);
     for(let a=0;a<4;a++)line(29+a*4,59,34+a*4,67,136,2,black);
   }
   trains.push(bake(true,false));
 }
 // A lower pair of rails. The front rim sits between the track and the street.
 for(let x=912;x<3240;x+=288){
   const m=x+144;
   box(m,40,164,288,6,42,dark,1);
   box(m,44,147,288,2,7,trim,1);
   box(m,37,140,288,1,3,steel,1);
   box(m,30,152,288,3,25,dark,1);
   box(m,143.5,164,288,1.1,2,dark);
   cable(x,x+288,153,153,162,6,.9);
   for(let n=0;n<8;n++){
     const a=x+n*36;
     bar(a,30,a+18,39,145,2.6,steel,1,4);bar(a+18,39,a+36,30,145,2.6,dark,1,4);
     box(a+18,40,140,3,8,2,steel,1);
     if(n%4===1)box(a,38,138,8,1,1,0x69cbe8,1.92);
   }
   box(m,8,165,14,48,34,steel,1);
   for(const k of [-1,1])bar(m,10,m+36*k,32,162,7,dark,1,12);
   bake(false,false);
 }
 // Pair each existing steel bent with a deeper rib, a row of gussets and a conductor screen.
 for(let x=1540;x<=2692;x+=288){
   for(const dir of [-1,1]){
     bar(x,92,x+dir*70,162,76,1.7,steel,1,3);
     bar(x,106,x+dir*38,153,70,2.4,dark,1,3);
     box(x+dir*11,123,81,3.4,67,12,dark,1);
     box(x+dir*8,81,72,1.8,150,4,steel,1);
   }
   box(x,101,69,24,17,3,0x33495c,1);
   for(const dx of [-9,-5,5,9])for(const y of [95,106])box(x+dx,y,66,1.5,1.5,2,trim,1);
   box(x+144,174,74,288,10,29,dark,1);
   box(x+144,170,56,288,1,6,steel,1);
   box(x+144,181,60,288,2,6,steel,1);
   for(let i=0;i<9;i++){
     box(x+15+i*32,161,65,3,14,15,dark,1);
     box(x+15+i*32,153,58,6,2,1,steel,1);
   }
   bake(false,false);
 }
 city(S,box,bar,bake,cable);
}
// A cable-stayed crossing beyond the track. Moving marker lights have their own depth.
function city(S,box,bar,bake,cable){
 const ink=0x151926,steel=0x405164,amber=0xff8a41;
 for(const [x,d] of [[1120,398],[4980,377]]){
   for(let side of [-1,1]){
     const u=x+side*96;
     bar(u,96,x+side*13,327,d,23,ink,1,33);
     bar(u-6,96,x+side*13-6,327,d-18,2,steel,1,1);
     for(let a=0;a<8;a++){
       const v=x+side*(121+43*a),y=235+12*a;
       bar(x+side*(13+(327-y)*.358),y,v,125,d,1.66,ink,0,2);
       box(v,125,d-7,5,3,4,a%4?amber:0xf7e0bd,2.24);
     }
     box(x+side*13,331,d,4,5,5,0xff4231,2.93);
     box(x+side*16,313,d-18,5,19,2,0x45cee5,1.72);
   }
   box(x,291,d,50,14,32,steel,1);
   box(x,297,d-19,43,1,3,amber,2);
   box(x,119,d+20,973,10,41,ink,1);
   box(x,124,d-5,974,1.2,4,steel,1);
   for(let i=-4;i<=4;i++)box(x+119*i,40,d,17,151,39,ink,1);
   bake(false,false);
 }
 S.ferrys=[];
 for(const [i,d] of [329,474].entries()){
    const dir=i?-1:1;
    box(0,0,d,36,8,9,ink);box(-7*dir,6,d,15,5,7,steel);
    bar(-14*dir,2,-25*dir,13,d,4,ink);bar(13*dir,3,22*dir,-2,d,5,ink);
    box(14*dir,1,d-4,9,2.5,1,0x8af1ff,2.64);
    for(const a of [-13,9])box(a,-4,d,6,3,6,amber,2.4);
    box(-25*dir,14,d,3,2,4,0xff2339,2.87);
    const m=bake(true,false);m.position.y=i?268:211;S.ferrys.push(m);
 }
 // Blurred insulators along the near top edge. None can enter the jumping line.
 for(const x of [492,1023,1723,2323,2658,3610,4860,5621]){
    cable(x-116,x+92,139,146,-101,12,1.4);
    box(x,151,-101,6,47,7,ink);
    for(let j=0;j<3;j++)box(x,128+j*4,-100,10,2,10,steel);
    bake(false,false);
 }
}
function update(S,u,x,t,flags){
 const s=S.rail;
 const active=s.phase===1&&s.head-x>-850&&s.head-x<length+850;
 S.express.forEach((m,i)=>{m.position.x=s.head-i*pitch;m.userData.hide=!active;});
 S.ferrys.forEach((m,i)=>{
   m.position.x=x+((t*(i?-69:86)-x+13000+(i?815:595))%1270+1270)%1270-635;
   m.position.y=(i?268:211)+Math.sin(t*1.51+i*3)*6;
 });
 u.uRail.value.set(s.head,Number(active&&flags('rail')),Number(flags('shadow')),s.head-length);
 // Hide the tiny commuter on the upper line during the feature pass.
 const local=x>1210&&x<2890||active;
 S.train.userData.hide=local;
 return local;
}
const glsl=`
// x and w are the two cabs, y switches light, z switches beam occlusion.
uniform vec4 uRail;
float pier(vec3 p,vec2 bulb){
 float r=(p.z+133.);
 if(r<43.||uRail.z<.5)return 1.;
 vec2 v=mix(bulb,p.xy,43./r);
 if(v.x<1450.||v.x>2778.)return 1.;
 float dx=abs(mod(v.x-1540.+144.,288.)-144.);
 float brace=abs(dx-(v.y-95.));
 float gap=min(dx-10.,max(brace-5.,95.-v.y));
 return .075+.925*smoothstep(-2.,.6+.033*r,gap);
}
float cabBeam(vec3 p){
 vec3 q=p-vec3(uRail.x-7.,78.,-133.);
 // A broad, slightly canted beam with a tight central shaft.
 float d=dot(q,vec3(.78,-.295,.55));
 vec2 axis=vec2(.576*q.x-.817*q.z,q.y+.30*d);
 float b=length(axis*vec2(.68,1.))/(6.+max(d,0.)*.322);
 return (1.-smoothstep(.51,1.17,b))*smoothstep(-3.,7.,d)*(1.-smoothstep(50.,402.,d))*pier(p,vec2(uRail.x-7.,78.));
}
vec3 trainLight(vec3 p){
 if(uRail.y<.5||p.z< -134.||p.y>151.)return vec3(0.);
 float depth=max(0.,p.z+133.);
 float d=uRail.x-p.x+.29*depth;
 float tail=abs(d-968.);
 float head=cabBeam(p);
 float bank=mod(d,242.);
 // Broaden penumbra on the pavement and blend inner window mullions at distance.
 float pen=min(25.,depth*.155);
 float opening=1.-smoothstep(29.-pen*.55,37.+pen,abs(mod(bank-33.,99.)-51.));
 float q=min(bank-47.,219.-bank);
 float win=smoothstep(-pen-1.,pen+3.,q)*(.25+.75*opening);
 float a=abs(p.y-94.+depth*.35);
 float spill=(1.-smoothstep(10.,32.+depth*.48,a))*(1.-smoothstep(92.,314.,depth));
 float ends=smoothstep(11.,57.,d)*(1.-smoothstep(915.,956.,d));
 float shade=pier(p,vec2(p.x-depth*.29,94.));
 float w=spill*ends*(.105+.895*win)*(.65+.35*smoothstep(5.,55.,depth))*shade;
 float red=(1.-smoothstep(0.,71.,tail))*spill*shade;
 return vec3(1.,.689,.427)*head*.82+vec3(1.,.465,.139)*w+vec3(.63,.03,.018)*red;
}
`;
// The same routine can be called on the live SE bus or an OfflineAudioContext.
function sound(g,s,x,paused=false,time=g.ctx.currentTime){
 const ctx=g.ctx, d=s.head-x;
 const active=!paused&&s.phase===1&&d>-650&&d<length+600;
 if(!active){
   if(g.pass){
     const old=g.pass;
     old.vol.gain.setTargetAtTime(0,time,.052);
     for(const src of old.sources)src.stop(time+.32);
     g.pass=null;
   }
   return;
 }
 if(!g.pass){
   const vol=ctx.createGain(),pan=ctx.createStereoPanner?ctx.createStereoPanner():ctx.createGain();
   vol.gain.value=0;vol.connect(pan);pan.connect(g.se);
   const sources=[];
   const feed=(src,level,filter)=>{
     const a=ctx.createGain();a.gain.value=level;
     if(filter){src.connect(filter);filter.connect(a);}else src.connect(a);
     a.connect(vol);src.start(time);sources.push(src);
   };
   const hiss=ctx.createBiquadFilter();hiss.type='bandpass';hiss.frequency.value=1250;hiss.Q.value=.73;
   const air=ctx.createBufferSource();air.buffer=g.noise;air.loop=true;feed(air,.23,hiss);
   const rum=ctx.createBufferSource();rum.buffer=g.noise;rum.loop=true;
   const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=288;lp.Q.value=2.8;feed(rum,.87,lp);
   const motor=ctx.createOscillator();motor.type='triangle';feed(motor,.033);
   g.pass={vol,pan,sources,hiss,motor,axle:-1,horn:false};
 }
 const a=g.pass,step=t=>Math.min(1,Math.max(0,t));
 const wet=step((d+564)/521)*step((length+545-d)/529);
 const dop=step((d+130)/340);
 a.vol.gain.setTargetAtTime(wet*(.66+.42*Math.exp(-Math.abs(d)*.012)),time,.043);
 if(a.pan.pan)a.pan.pan.setTargetAtTime(Math.tanh((d-450)*.003)*.69,time,.036);
 a.motor.frequency.setTargetAtTime(177-41*dop+.16*(s.speed-374),time,.042);
 a.hiss.frequency.setTargetAtTime(547+1080*wet-623*dop,time,.042);
 if(!a.horn&&d>-430&&d<-230){
   a.horn=true;
   for(const h of [264,333,528]){
     const o=ctx.createOscillator(),amp=ctx.createGain();
     o.frequency.setValueAtTime(h,time);o.frequency.exponentialRampToValueAtTime(h*.933,time+.95);
     amp.gain.setValueAtTime(0,time);amp.gain.linearRampToValueAtTime(h>400?.012:.032,time+.15);
     amp.gain.exponentialRampToValueAtTime(.0001,time+1.19);
     o.connect(amp);amp.connect(a.vol);o.start(time);o.stop(time+1.2);
   }
 }
 const axle=Math.floor((d+10)/pitch);
 if(axle>=0&&axle<cars&&a.axle!==axle){
   a.axle=axle;
   for(const delay of [0,.077,.241,.316]){
     const t=time+delay,b=ctx.createBufferSource(),amp=ctx.createGain(),f=ctx.createBiquadFilter();
     b.buffer=g.noise;f.type='lowpass';f.frequency.value=980;f.Q.value=3;
     amp.gain.setValueAtTime(.21,t);amp.gain.exponentialRampToValueAtTime(.0001,t+.128);
     b.connect(f);f.connect(amp);amp.connect(a.vol);b.start(t);b.stop(t+.132);
   }
 }
}
G.Express={state,tick,reset,build,update,glsl,sound,pitch,length};
})(globalThis);
