// Run in Node. The traces use controller inputs, without state edits, from
// either the campaign start or the in-game factory practice button.
const assert=require('node:assert/strict');
for(const file of ['level','sim','run'])require('../js/'+file+'.js');
function race(practice,offsets,aim=false){
 const s=TrainRun.create(practice),q=s.sky,inputs=[],events=[],visited=[];
 let next=0,frames=0,last=-60;
 for(let i=0;i<4800&&!s.cleared;i++){
   const b=s.guard,p=s.p,going=p.x<6140||b.dead;
   const deck=s.L.decks.find(d=>d[0]>p.x&&d[0]-p.x<=65);
   if(p.ground&&i-last>=21){
     if(deck&&(p.x<3120||p.x>4500||offsets.length===0)){frames=17;last=i;}
     if(next<offsets.length&&p.x>=offsets[next]&&p.x<offsets[next]+100){
       next++;frames=17;last=i;
     }
   }
   const gap=b.x-p.x;
   const attack=aim?!p.atk&&s.enemies.some(e=>!e.dead&&e.x>p.x&&e.x-p.x<39&&e.y>p.y-15&&e.y<p.y+23):i%8===1;
   const input=going?{right:true,dash:true,autoDash:true,jump:frames-->0,attack}:
     {left:gap<0&&(gap<-33||p.face===1),right:gap>0&&(gap>33||p.face===-1),attack:i%8===2};
   inputs.push(input);
   TrainRun.step(s,input);
   if(q.on>=0){
     assert(p.ground);
     const d=q.decks[q.on];
     assert(p.x+4>=d.x&&p.x-4<=d.x+d.w);
     assert.equal(p.y,352-d.h);
     if(visited.at(-1)!==q.on)visited.push(q.on);
   }
   events.push(...s.events.map(e=>e.t));s.events.length=0;
 }
 return {s,q,events,inputs,visited};
}
const jumps=[3225,3500,3825,4176];
const traces={lower:race(false,[]),upper:race(false,jumps),practice:race(true,jumps,true),street:race(true,[])};
if(process.argv[2]==='--trace'){
 const trace=traces[process.argv[3]];
 if(!trace)throw Error('Expected upper, lower, practice or street');
 console.log(JSON.stringify(trace.inputs));return;
}
for(const [name,{s,q,events,visited}] of Object.entries(traces)){
 assert(s.cleared&&s.guard.dead&&q.split>0&&s.checks.every(c=>c.on));
 assert.equal(s.deaths,0);assert.equal(events.filter(t=>t==='purge').length,4);
 if(name==='lower'||name==='street'){
   assert(!q.entered&&!q.clear&&!q.drive);assert.deepEqual(visited,[]);
 }else{
   assert.deepEqual(visited,[0,1,2,3]);assert(q.clear&&q.visited===15);
   assert.equal(q.travel,144);assert.equal(q.decks[1].x+q.decks[1].w,q.decks[2].x);
   for(const t of ['haul','dock','chime'])assert.equal(events.filter(e=>e===t).length,1);
 }
 if(q.practice){assert(!s.record);assert.equal(s.best,null);}
 if(name==='lower')assert.deepEqual([s.clock,s.count,s.peak],[2437,42,15]);
 console.log('PASS',name,'route',visited,'split',q.split,'ticks',s.clock,'kills',s.count,'chain',s.peak);
}
// Surface crossing must be one-way, including the frame when the sled sets off.
const s=TrainRun.create(true),q=s.sky,p=s.p;
const step=input=>{TrainRun.step(s,input);s.events.length=0;};
Object.assign(p,{x:3678,y:282,ground:false,vy:-4});
step({jump:true});assert(p.y<280&&!p.ground&&!q.drive);
for(let i=0;i<45&&!p.ground;i++)step({});
assert.equal(q.on,1);const offset=p.x-q.decks[1].x;
for(let i=0;i<24;i++)step({});
assert(Math.abs(p.x-q.decks[1].x-offset)<1e-6);
const frozen=[p.x,q.age,q.travel];s.hitstop=3;
for(let i=0;i<3;i++)step({});
assert.deepEqual(frozen,[p.x,q.age,q.travel]);
step({jump:true,right:true});assert(p.vy<0&&q.on===-1);
assert.equal(s.L.floor(3404,15),0);assert.equal(s.L.floor(3404,67),62);
q.drive=true;s.p.dead=true;s.p.deadT=1;step({});
assert.equal(s.p.x,2856);assert(!q.drive&&!q.clear&&q.travel===0&&q.on===-1);
console.log('PASS pass-through, carry, hitstop, jump-off, lower-lane VFX, respawn');
