// Regression tests for the independent train clock and the ACTUAL deterministic play trace.
const assert = require('node:assert/strict');
const hash = require('node:crypto'),fs=require('node:fs'),path=require('node:path');
for (const [file, expected] of [
  ['level', 'e7ed45d6746c6a5e076efbb28854a6e8a0567846313f477f4a13d3ba3f391db5'],
  // v0.8 adds Skyway hooks. The street replay below still asserts v0.7.3 timings.
  ['run', '679c71f3d8f76e79917932f36404fba85c7f1fab52f3cb385441ea6326b8c057']]) {
  const bytes=fs.readFileSync(path.join(__dirname,'..','js',file+'.js'));
  assert.equal(hash.createHash('sha256').update(bytes).digest('hex'),expected);
}
for(const mod of ['level','sim','run','express'])require('../js/'+mod+'.js');
const route=JSON.parse(require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'play.cjs'),'--trace'],{encoding:'utf8'}).trim().split('\n').at(-1));
function measure(xs){
 const s=Express.state(),times=[];
 for(const [index,x] of xs.entries()){
   let prev=s.head;
   Express.tick(s,x);
   if(!s.phase)continue;
   if(s.phase===1)assert(s.head>prev);
   if(!times.length)times.push(index+1);
   if(times.length===1&&s.head>=x)times.push(index+1);
   if(times.length===2&&s.head-Express.length>=x)times.push(index+1);
   if(times.length===3&&s.phase===2)times.push(index+1);
 }
 assert.equal(times.length,4);
 assert(times.every((t,i)=>!i||t>times[i-1]));
 Express.reset(s);assert.deepEqual(s,Express.state());
 Express.tick(s,1464);assert.equal(s.phase,1);
 return times;
}
const s=TrainRun.create(),xs=route.map(input=>{TrainRun.step(s,input);s.events.length=0;return s.p.x;});
const real=measure(xs);
assert.deepEqual(real,measure(xs));
assert(xs[real[0]-1]>=1392&&xs[real[0]-2]<1392);
assert(real[1]>460&&real[1]<560&&real[2]>730&&real[2]<840);
assert(s.cleared&&s.count===42&&s.peak===15&&s.clock===2437&&!s.deaths);
console.log('PASS normal run. Trigger, nose, tail, despawn at',real,real.map(f=>Math.round(xs[f-1])));
for(const [pattern,speed] of [['idle',0],['walking',1.23],['full dash',3.5],['turning back',-3.5]]){
 const times=measure(Array.from({length:1050},(_,i)=>Math.max(36,1464+speed*i)));
 console.log('PASS',pattern,times);
}
