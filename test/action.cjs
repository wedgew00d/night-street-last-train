// Real animation calls and triangle data under Node. Does not require a GPU.
const assert=require('node:assert/strict'),path=require('node:path');
const T=require('../lib/three.min.js');
for(const mod of ['level','sim','run','hero','costume','echo','current'])require('../js/'+mod+'.js');
const inputs=JSON.parse(require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'play.cjs'),'--trace'],{encoding:'utf8'}).trim().split('\n').at(-1));
const on=()=>true,off=()=>false;
function track(list,look,reverse=false){
 const sim=TrainRun.create(),p=sim.p,Y=sim.L.GY*16,scene=new T.Scene();
 const v=Current.build(T,{level:sim.L,scene},Y);
 const actor=Hero.mkActor(1,0);
 if(look)actor.look=look;
 actor.lastX=p.x;Hero.actorStep(actor,sim);
 const types=new Set(),skills=new Set();
 let accented=0,peakParticles=0,peakVertices=0,peakTriangles=0,frozen=0;
 for(let k=0;k<list.length;k++){
   const input=list[k],prev=sim.frame;
   TrainRun.step(sim,input);
   const pose0=[p.x,p.y,p.hp,p.vx,p.vy,p.atk?.id,p.atk?.f,p.charge,sim.hitstop,sim.clock];
   for(const e of sim.events){
     types.add(e.t);if(e.t==='slash')skills.add(e.id);
     v.dispatch(e,p,actor);
   }
   sim.events.length=0;Hero.actorStep(actor,sim);Hero.fxStep();
   v.step(p,actor);
   const active=v.state.waves.filter(o=>o.type==='hit');
   if(prev===sim.frame&&active.length)frozen++;
   v.draw(actor,p,on);
   const mesh=v.mesh.geometry,verts=v.state.vertices,tri=v.state.triangles;
   assert(verts<=16384&&tri*3===mesh.drawRange.count&&tri<=16384);
   peakParticles=Math.max(peakParticles,v.state.spray.length);
   peakVertices=Math.max(verts,peakVertices);peakTriangles=Math.max(tri,peakTriangles);
   if(k%17===0||list.length<400){
     const parts=Hero.R.parts;
     const render=v.sprite(actor,sim,on);
     assert.equal(Hero.R.parts,parts);
     assert.ok(Math.abs(render.x-p.x)<=.5);
     if(render.light)assert(Number.isFinite(render.light.x+render.light.y));
     for(const b of Object.values(mesh.attributes)){
       for(let i=0;i<b.itemSize*verts;i++)if(!Number.isFinite(b.array[i]))throw Error('invalid vertex at '+k);
     }
     for(let i=0;i<tri*3;i++)assert(mesh.index.array[i]<verts);
     const base=key=>key!=='extra';
     const vertsCopy=mesh.attributes.position.array.slice(0,verts*3);
     v.draw(actor,p,base);
     assert(v.state.vertices<=verts);
     if(v.state.vertices<verts)accented++;
     assert.deepEqual(mesh.attributes.position.array.slice(0,v.state.vertices*3),vertsCopy.slice(0,v.state.vertices*3));
     v.draw(actor,p,k=>k==='extra');
     assert(!v.mesh.visible&&v.lens.w===0);
     v.draw(actor,p,off);
     assert(!v.mesh.visible&&v.lens.w===0);
     v.draw(actor,p,on);
     assert.equal(v.state.vertices,verts);
     assert.deepEqual(mesh.attributes.position.array.slice(0,verts*3),vertsCopy);
   }
   assert.deepEqual(pose0,[p.x,p.y,p.hp,p.vx,p.vy,p.atk?.id,p.atk?.f,p.charge,sim.hitstop,sim.clock]);
 }
 assert(accented>0);
 assert(peakParticles<360&&peakVertices<16384&&peakTriangles<16384);
 if(reverse)assert(p.face===-1);
 console.log('PASS',look||'default',list.length,Array.from(skills).join('/'),peakParticles,'particles',peakVertices,'vertices',peakTriangles,'triangles');
 return {sim,types,skills,peakParticles,peakVertices,peakTriangles,frozen};
}
for(const look of [null,'white']){
 const a=track(inputs,look);
 assert.equal(a.sim.cleared,true);
 assert.deepEqual([a.sim.clock,a.sim.count,a.sim.peak,a.sim.deaths],[2437,42,15,0]);
 for(const e of ['dash','hit','kill','cut','jump','land'])assert(a.types.has(e));
 assert(a.frozen>0);
}
const combo=Array.from({length:138},(_,i)=>({left:i===0,attack:[0,8,16].includes(i)||i>=49&&i<=99}));
const b=track(combo,null,true);
for(const q of ['s1','s2','s3','charge'])assert(b.skills.has(q));
assert(b.types.has('charged'));
const c=track(Array.from({length:92},(_,i)=>({right:true,jump:i<12,dash:i>=17&&i<25,attack:i===30})),null);
assert(c.types.has('airdash')&&c.skills.has('air'));
