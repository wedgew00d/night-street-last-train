(function(G){
'use strict';
function build(T,S,sim){
 const {box,bake,bar}=S,iron=0x58667d,armor=0xbcbec5,dark=0x20202f,hot=0xff4227,shell=0xd56034;
 const karasu=sim.classic?null:Karasu.build(T,S,sim);
 const list=sim.enemies.filter(e=>sim.classic||(!e.boss&&!e.role)).map(e=>{
  const heavy=e.type==='heavy',boss=e.boss,top=heavy?27:12;
  if(heavy){
   box(0,17,0,16,15,11,iron,7);
   box(1,24,0,13,10,10,dark,7);
   for(const a of [-1,1]){
    box(9*a,20,0,7,9,14,boss?shell:armor,7,-.25*a);
    box(10*a,14,-1,6,10,9,iron,7);
    box(10*a,10,-2,7,6,8,dark,7);
    bar(5*a,12,8*a,2,-2,5,dark,7);
    box(a*8,2,-3,8,4,6,armor,7);
    box(10*a,16,-6.5,5,2,1,hot,2.5);
   }
   box(0,18,-6,8,7,3,dark,7);box(0,18,-8,4,4,1,hot,2.3);
   box(1,29,0,13,3,11,boss?shell:armor,7);
   if(boss){
    for(const a of [-1,1]){
     box(a*13,27,6,6,18,5,shell,7,a*-.37);
     box(a*14,28,3,2,13,1,hot,2,a*-.37);
    }
   }
  }else if(e.type==='turret'){
   box(0,3,0,18,6,11,dark,7);box(0,10,0,13,12,10,shell,7);
   box(9,11,0,10,6,8,iron,7);box(13,11,0,2,4,9,hot,2.3);
   box(0,16,0,14,4,12,armor,7);
  }else{
   box(0,9,0,19,8,11,dark,7);
   box(-1,13,0,15,5,13,shell,7);
   box(-6,16,0,7,2,13,armor,7);
   for(let a of [-1,1]){
    bar(6*a,6,10*a,2,-3,3,iron,7);
    box(10*a,2,-3,5,3,4,armor,7);
    box(8*a,8,-6,4,4,2,iron,7);
   }
   box(-5,18,0,1,6,1,iron);box(-5,21,0,1,1,1,hot,2);
  }
  box(4,top-1,-6,10,5,2,dark,7);
  box(5,top-1,-7.3,8,2,1,hot,2.45);
  box(7,top-1,-7.9,3,1,1,0xffaf78,2.6);
  const m=bake(true,false);
  return {e,m};
 });
 const shots=Array.from({length:8},()=>{
  box(0,0,0,7,4,4,hot,2);box(0,0,-2,4,2,2,0xffd89e,2.7);
  return bake(true,false);
 });
 return {list,update(Y,t,on){
  if(karasu)karasu(on);
  for(const {m,e} of list){
   m.userData.hide=e.dead;
   if(e.dead)continue;
   const walk=e.type==='patrol'?Math.sin(t*18)*.66:e.type==='heavy'?Math.sin(t*7)*.65:0;
   m.position.set(Math.round(e.x),Y-e.y+Math.abs(walk),0);
   const size=e.boss?1.21:1;m.scale.set(e.dir*size,size,1);
   m.rotation.z=e.stun?.07*Math.sin(e.stun):walk*.067;
   const ib=m.userData.ib,f=e.flash/8;
   if(e.boss||e.type==='turret'){
    const warn=e.cool<30&&Math.abs(sim.p.x-e.x)<245;
    ib.array[ib.array.length-2]=warn?2.9:2.45;
    ib.array[ib.array.length-11]=warn?7:3;
    ib.needsUpdate=true;
   }
   if(m.userData.last!==f){
    m.userData.last=f;
    for(let j=9;j<ib.array.length;j+=11)if(ib.array[j]>=7)ib.array[j]=7+f;
    ib.needsUpdate=true;
   }
  }
  shots.forEach((m,i)=>{const q=sim.bullets[i];m.userData.hide=!q||!!q.gate;if(q)m.position.set(q.x,Y-q.y,2);});
 }};
}
G.Actors={build};
})(globalThis);
