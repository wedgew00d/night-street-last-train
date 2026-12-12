// node test/play.cjs  [optional path to the v0.2.9 source tree]
const assert=require('node:assert/strict'), crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const source=(name,root=path.resolve(__dirname,'..'))=>fs.readFileSync(path.join(root,'js',name+'.js'),'utf8');
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const inputBlock=s=>s.split('// ---- 入力')[1].split('// 雨の音')[0];
assert.equal(hash(source('sim')),'abda85573a1f52ced4bf7c310d2989cdcaf2fca3b39ae3c592118dada1b250d2');
// v0.7 adds a drawing callback to render(). The entire actor implementation
// above it, including IK, animation and legacy drawings, remains at v0.2.9.
const actorBlock=s=>s.split('function render(')[0];
assert.equal(hash(actorBlock(source('hero'))),'a9ef696b1958241275e5f66635fa0c007bb35593ef25ed00408d0ebaf7331f25');
assert.equal(hash(inputBlock(source('main'))),'076578f36712510de9e60f44a6a632ffcb454c3f780b1175baa16240cf0f7780');
const trace=process.argv.includes("--trace");
if(!trace&&process.argv[2]&&!process.argv[2].startsWith('--')){
  assert.equal(inputBlock(source('main')),inputBlock(source('main',process.argv[2])));
  assert.equal(actorBlock(source('hero')),actorBlock(source('hero',process.argv[2])));
}
for(let name of ['level','sim','run'])require('../js/'+name+'.js');
const Z=ZankoSim;
function play(s,inp,n=1){
 const ev=[];
 for(let i=0;i<n;i++){
   TrainRun.step(s,inp);
   ev.push(...s.events.splice(0));
 }
 return ev;
}
let s=TrainRun.create();
assert.equal(s.enemies.filter(e=>!e.sky).length,45);
assert.equal(s.sky.crew.length,6);
for(const [x,w,h] of s.L.decks){
 assert.equal(Z.tile(s.L,x+3,352-h),1);
 assert.equal(Z.tile(s.L,x+3,351-h),0);
}
play(s,{right:true,dash:true},20);
assert.equal(s.p.x,222);play(s,{right:true},10);play(s,{jump:true,right:true});
assert.ok(s.p.airFast,'dash jump grace');
play(s,{jump:true},5);play(s,{});play(s,{jump:true,jumpAirDash:true});assert.ok(s.p.airDashT);
s=TrainRun.create();
play(s,{attack:true},45);play(s,{});assert.equal(s.p.atk.id,'charge');
s=TrainRun.create();
const combos=Array.from({length:33},(_,i)=>play(s,{attack:i%8===0})).flat().filter(e=>e.t==='slash');
assert.deepEqual(combos.map(e=>e.id),['s1','s2','s3']);
s=TrainRun.create();s.p.x=1018;s.p.y=345;s.p.ground=false;s.p.vy=1;
play(s,{right:true});play(s,{right:true,jump:true});assert.ok(s.p.kickT);
s=TrainRun.create();s.p.x=1464;s.p.y=306;s.p.ground=false;play(s,{right:true});assert.equal(s.spawn.x,1464);
s.p.hp=1;s.bullets.push({x:s.p.x,y:s.p.y-12,vx:1,life:5});play(s,{});assert.ok(s.p.dead);play(s,{},71);assert.equal(s.p.hp,16);assert.equal(s.p.x,1464);
s=TrainRun.create();s.p.x=6508;s.guard.x=6220;play(s,{right:true},32);assert.ok(s.p.x<6528&&!s.cleared);
s.guard.dead=true;play(s,{right:true},60);assert.ok(s.cleared);
console.log('PASS v0.2.9 fingerprints, dash jump, air dash, charge, combo, wall kick, checkpoints, respawn, boss gate');
// Complete from the actual start, no mutation of state, teleportation or debug inputs.
function race(){
 const route=[];
 const s=TrainRun.create(false,process.argv.includes("--classic"),process.argv.includes("--rush"));
 let jump=0,lastJump=-60;
 for(let frame=0;frame<4800&&!s.cleared;frame++){
  const p=s.p,b=s.guard,going=p.x<6140||b.dead;
  const next=s.L.decks.find(q=>q[0]>p.x&&q[0]-p.x<=65);
  if(p.ground&&next&&frame-lastJump>=21){jump=17;lastJump=frame;}
  const gap=b.x-p.x;
  const i=going?{right:true,dash:true,autoDash:true,jump:jump-->0,attack:frame%8===1}:
   {left:gap<0&&(gap<-33||p.face===1),right:gap>0&&(gap>33||p.face===-1),attack:frame%8===2};
  if(trace)route.push(i);
  play(s,i);
 }
 assert.ok(s.cleared&&s.guard.dead&&s.checks.every(c=>c.on));
 if(process.argv.includes('--classic'))assert.deepEqual([s.clock,s.count,s.peak,s.deaths],[2437,42,15,0]);
 console.log('PASS start → clear',s.clock,'ticks,',s.count,'kills,',s.peak,'chain,',s.deaths,'deaths');
 if(trace)console.log(JSON.stringify(route));
}
race();
