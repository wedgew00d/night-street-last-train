// Build a second lane at the factory. Coordinates are shared with the
// one-way collision planes. All rails stay behind the actor on the way up.
(function(G){
'use strict';
function build(S,box,bar,bake,text,lamp){
 const q=S.level.sky,metal=0x56657a,ink=0x101827,rubber=0x080f19,
  edge=0xb1c4d1,ice=0xc1fffa,green=0x2fe3cb,hot=0xffb353,copper=0xb34b1f;
 const cart=S.cart={};
 function arrow(x,h,flat=false){
   for(let j=0;j<3;j++){
    const u=x+j*8,v=h+(flat?0:j*4);
    bar(u-3,v-2,u+2,v+3,6,1.9,green,2.17);
    bar(u-3,v+3,u+2,v+3,6,1.6,ice,1.98);
    bar(u+2,v-2,u+2,v+3,6,1.6,ice,1.98);
   }
 }
 for(const [i,d] of q.decks.entries()){
   const {x,w,h}=d;
   if(i===1)continue;
   const c=x+w/2;
   // Lattice and the handrail are on the far edge. Shallow front lip aligns
   // with the player's feet even at the far edge of a wide mobile viewport.
   box(c,h-2,9,w,4,15,metal,1);
   box(c,h-.8,1.25,w,1.5,1,ice,1.81);
   box(c,h-4.5,2,w,1.5,2,rubber);
   box(c,h-10,7,w-9,1.4,3,metal,1);
   box(c,h-10,4,w-14,.65,1,green,1.55);
   for(let u=x+5;u<x+w-16;u+=16){
    bar(u,h-4,u+6,h-10,6,1.8,metal,1);
    bar(u+6,h-10,u+14,h-4,6,1.8,metal,1);
    box(u,h-3,1,1,1,1,edge,1.37);
   }
   box(c,h+12,20,w-4,1.3,2,metal,1);
   box(c,h+7,20,w-5,.7,2,ink);
   for(let u=x+3;u<x+w;u+=24)box(u,h+6,20,1.5,12,2,ink);
   for(const side of [-1,1]){
     const a=c+side*(w/2-13);
     box(a,h-5.5,4,24,8,5,ink);
     for(let k=-2;k<=2;k++)bar(a+k*4-1,h-8,a+k*4+1,h-3.4,1.5,1.4,hot,1.73);
     box(a,h+12.5,19,12,1,1,green,1.67);
     const u=a-side*17;
     box(u,h+45,26,3,111,3,ink);
     box(u+1,h+44,23,.6,110,1,metal,1);
     bar(u,h+35,u+side*21,h+1,24,2.7,metal,1);
     box(u,h+2,22,8,10,6,ink);
     box(u,h+5,18,6,1.2,1,green,1.83);
   }
   box(x+64,h-6,4,50,9,5,rubber);
   text(x+64,h-6,1,39,5.6,'CF  /  0'+(i+1),ice,1.34);
   lamp(x+41,h+9,10,green,.7,79);
   bake(false,false);
 }
 // Keep the directional signal visible above a group of rushing patrols.
 box(3236,93,14,75,19,4,ink,1);
 box(3236,101,11,74,1,1,green,1.65);
 box(3202,92,11,2,14,1,green,2.15);
 text(3227,93,11,35,9,'UPPER',ice,1.85);
 bar(3252,88,3262,98,10,2.1,green,2.24);
 bar(3253,98,3262,98,10,2,green,2.24);
 bar(3262,89,3262,98,10,2,green,2.24);
 bar(3202,83,3202,136,20,1,metal,1);
 bar(3268,83,3268,136,20,1,metal,1);
 arrow(3226,49);arrow(3504,77);arrow(4186,87);
 bake(false,false);
 const d=q.decks[1],h=d.h,w=d.w;
 // Guide tracks and fixed end stops. The lower path stays playable below.
 for(const y of [h-8,h-17]){
   box(3804,y,16,403,1.7,5,ink);
   box(3804,y+.85,14,402,.6,1,edge,1);
   for(let x=3610;x<4000;x+=24)box(x,y,13,3,2,2,metal,1);
 }
 for(const x of [3610,3998]){
   box(x,h-12,12,8,18,5,ink);
   box(x,h-12,9,1.5,14,2,hot,2);
 }
 for(let x=3620;x<3999;x+=48)box(x,h-17,12,19,.9,1,hot,1.62);
 bake(false,false);
 // Moving freight sled, built around its left edge.
 box(w/2,h-3,10,w,6,17,ink,1);
 box(w/2,h-.8,1.2,w,1.6,1,ice,2.11);
 box(w/2,h-6,4,w-6,5,4,copper,1);
 box(w/2,h-7,1,w-13,2,1,hot,1.7);
 for(let u=12;u<w-6;u+=16){
   box(u,h-4,1,12,2,1,ink);
   box(u-5,h-4,.6,1,1,1,edge,1.68);
 }
 for(const x of [20,w-20]){
   box(x,h-10,7,31,10,9,metal,1);
   box(x,h-10,2,27,6,2,rubber);
   for(let i=-2;i<=2;i++)bar(x+4*i-1,h-12,x+4*i+1,h-8,1,1.7,hot,1.8);
   box(x,h+1,9,16,1,1,hot,2.03);
 }
 for(const x of [47,192]){
   box(x,h-11,6,46,8,5,ink);
   for(let j=0;j<4;j++){
     const u=x-14+j*8;
     for(const sign of [-1,1])bar(u,h-11+sign*2.5,u+3,h-11,3,1.6,green,2.1);
   }
 }
 box(w/2,h-11,7,63,7,6,metal,1);
 for(let k=0;k<10;k++)box(98+6*k,h-11,3.5,4,3.6,1,ink);
 cart.mesh=bake(true,false);
 cart.last=-1;
 cart.glow=lamp(d.x+50,h-14,8,green,1.1,94);
}
// Cooling doors open in sequence. Reuse the existing fan motor, radiance
// and light rather than placing a translucent flash over the combat lane.
function shutter(S,box,bake,x,y,f,core,light,fan){
 for(let sign of [-1,1])for(let k=0;k<6;k++){
   const u=sign*(5+10*k),span=Math.sqrt(3600-u*u)*2;
   box(u,0,0,9.8,span,1.5,0x314052,1);
   box(u+3,0,-1,.9,span-.8,.6,0x192535);
   box(u-4,0,-1,.7,span-2,.8,0x87828a,1);
   if(k===0)box(u-4*sign,0,-2,.95,span-6,1,0xff7337,1.8);
   for(let a of [-1,1]){
     box(u,span*a*.36,-1,7,4,1,0x111d28);
     box(u,span*a*.36,-2,4,1,1,0xff9c43,1.47);
   }
 }
 const door=bake(true,false),ib=door.userData.ib;
 door.position.set(x,y,-63);
 const original=ib.array.slice(),plate=core.userData.ib,steel=plate.array.slice();
 S.shutters.push({door,original,plate,steel,light,fan,f,previous:-2});
}
function update(S,t){
 const q=S.level.sky,cart=S.cart;
 cart.mesh.position.x=q.decks[1].x;
 if(q.age!==cart.last){
   cart.last=q.age;
   const ib=cart.mesh.userData.ib;
   for(let j=0;j<10;j++){
     const k=ib.array.length-110+j*11;
     const a=q.age===68?1:q.drive?Math.max(0,1-Math.abs((q.age%22)/2-j)*.42):.05;
     ib.array[k+6]=.07+a*.33;ib.array[k+7]=.13+a*.83;
     ib.array[k+8]=.18+a*.77;ib.array[k+9]=1.3+a*.73;
   }
   ib.needsUpdate=true;
 }
 cart.glow.x=q.decks[1].x+45;
 cart.glow.power=.68+1.17*Math.sin(q.age*Math.PI/68);
 for(const o of S.shutters){
   const {f,door,original,plate,steel,fan,light}=o;
   const n=f.elapsed;
   if(n>=0)fan.rotation.z=t*.85+.055*Math.min(n,135)+.54*Math.sin(n*.031);
   if(o.previous===n)continue;
   o.previous=n;
   const a=Math.min(1,Math.max(0,(n-2)/33))*Math.min(1,Math.max(0,(175-n)/40));
   const k=a*a*(3-2*a);
   const ib=door.userData.ib;
   for(let i=0;i<original.length;i+=11){
     const x=original[i];
     ib.array[i]=x+Math.sign(x)*k*(63-Math.abs(x)*.78);
   }
   ib.needsUpdate=true;
   const blue=Math.min(1,k*1.6);
   for(let i=0;i<steel.length;i+=11){
     const tag=steel[i+9];
     if(tag!==4&&tag!==2)continue;
     const f=tag===4?.50:.84;
     plate.array[i+6]=steel[i+6]*(1-blue)+blue*.05;
     plate.array[i+7]=steel[i+7]*(1-blue)+blue*.78*f;
     plate.array[i+8]=steel[i+8]*(1-blue)+blue*f;
   }
   plate.needsUpdate=true;
   light.c.setRGB(1-.93*blue,.23+.62*blue,.06+.94*blue);
   light.power=1.43+.28*blue+.52*Math.sin(Math.PI*k);
 }
}
G.Freight={build,shutter,update};
})(globalThis);
