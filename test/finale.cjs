// Re-run a saved input trace, using the same storage calls as the browser.
const assert=require('node:assert/strict');
const cp=require('node:child_process'), path=require('node:path');
for(const m of ['level','sim','run'])require('../js/'+m);
const db=new Map();
globalThis.localStorage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,String(v))};
function run(script,args,practice=false,hard=false,classic=false){
 const inp=JSON.parse(cp.execFileSync(process.execPath,[path.join(__dirname,script+'.cjs'),'--trace',...args],
   {encoding:'utf8'}).trim().split('\n').at(-1));
 const s=TrainRun.create(practice,classic,hard);
 for(const i of inp){TrainRun.step(s,i);s.events.length=0;}
 assert(s.cleared);assert.equal(s.trip.legs.reduce((a,l)=>a+l.time,0),s.clock);
 console.log('PASS',s.key,practice||args[0],s.clock,s.trip.rank,s.deaths,s.trip.hits,s.trip.legs.map(l=>l.time));
 return s;
}
const a=run('skyway',['lower']);
assert.equal(a.clock,3052);assert.equal(a.trip.rank,'S');
assert.equal(a.trip.hits,5);assert(!a.trip.baseline&&a.record);
const b=run('skyway',['upper']);
assert.equal(b.trip.hits,3);assert.equal(b.clock,2931);assert.equal(b.trip.rank,'S');
assert.equal(b.trip.prev,a.clock);assert(b.record);
assert.deepEqual(b.trip.baseline,a.trip.legs.map(l=>l.time));
assert.equal(b.trip.legs.reduce((n,l)=>n+l.diff,0),b.clock-a.clock);
const c=run('skyway',['lower']);
assert(!c.record);assert.equal(c.best,b.clock);assert.equal(c.trip.prev,b.clock);
assert.deepEqual(TrainRun.create().trip.baseline,b.trip.legs.map(l=>l.time));
const rush=run('play',['--rush'],false,true);
assert.equal(rush.clock,3505);assert.equal(rush.deaths,1);assert.equal(rush.trip.rank,'B');
const legacy=run('play',['--classic'],false,false,true);
assert.equal(legacy.clock,2437);assert.equal(db.size,6);
const snapshot=[...db];
for(const p of [run('skyway',['practice'],true),run('gate',['--rush'],'gate',true)]){
 assert(!p.best&&!p.record&&!p.trip.prev&&!p.trip.rank);assert.deepEqual([...db],snapshot);
}
db.set(a.key+'.splits','[1,2,3,4,5]');
assert.equal(TrainRun.create().trip.baseline,null);assert.equal(TrainRun.create().best,2931);
db.set(a.key,'broken');
assert.equal(TrainRun.create().best,null);
delete globalThis.localStorage;
assert.equal(run('skyway',['upper']).clock,2931);
for(const [ticks,peak,hits,deaths,expected] of [[3600,12,0,0,'S+'],[3600,12,1,0,'S'],[3601,12,0,0,'A'],[4800,11,0,0,'A'],[4801,16,0,0,'B'],[3200,16,0,2,'C']]){
 const s=TrainRun.create();Object.assign(s,{clock:ticks,peak,deaths,events:[{t:'clear'}]});
 s.trip.hits=hits;Timetable.record(s);assert.equal(s.trip.rank,expected);
}
const meter=Timetable.budget();
let q=3;
function batch(dt,n){for(let i=0;i<n;i++)q=meter.sample(dt,q);return q}
assert.equal(batch(1000/60,240),3);
meter.reset();
assert.equal(batch(40,48),3);assert.equal(batch(500,1),3);assert.equal(batch(40,71),3);
assert.equal(batch(40,1),2);assert.equal(batch(40,72),1);assert.equal(batch(40,120),1);
assert.equal(batch(1000/120,1000),1);
console.log('PASS split integrity, ranks, isolated records, missing storage, performance thresholds');
