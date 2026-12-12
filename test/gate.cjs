// Full input-only route for practice and movie, then targeted edge cases.
const assert=require('node:assert/strict');
for(const u of ['level','sim','run'])require('../js/'+u);
function trial(hard=false){
 const s=TrainRun.create("gate",false,hard),q=s.duel,path=[],ev=[],stats={};
 let prev='',jump=0,jd=0;
 for(let i=0;i<5000&&!s.cleared&&s.deaths===0;i++){
 const b=s.guard,p=s.p,x=b.x-p.x,gap=Math.abs(x),f=x>0?1:-1,going=p.x<6140||b.dead;
 const j=going?{right:true,dash:true,autoDash:true,attack:i%8===1}:
     {left:x<0&&(x<-33||p.face===1),right:x>0&&(x>33||p.face===-1),attack:i%8===2};
 if(!going){
  if(q.mode==='wind'&&q.age>=q.len-(gap<58?9:4)&&p.ground&&!jump&&!p.atk){jump=18;jd=f;}
  if(q.mode==='aim'&&q.age>=q.len-18&&p.ground&&!jump){jump=28;jd=p.x<6310?1:-1;}
  if(q.mode==='dive'&&q.age<12&&p.ground&&!jump){jump=19;jd=p.x<6310?1:-1;}
  if(['focus','fire'].includes(q.mode)&&q.phase){
    const orb=s.bullets.find(l=>l.gate==='orb');
    j.left=f<0&&(p.face===1||gap>82);j.right=f>0&&(p.face===-1||gap>82);
    j.attack=!!orb&&Math.abs(orb.x-p.x)<50&&Math.abs(orb.x-p.x)>16&&!p.atk;
  }else{
   const run=gap>56&&['rest','crack','aim','molt'].includes(q.mode);
   j.attack=i%8===2&&gap<54&&q.mode!=='wind'&&q.mode!=='molt';
   j.dash=run;j.autoDash=run;
   if(q.mode==='wind'&&gap<82){j.left=false;j.right=false;}
  }
  if(jump>0){
   jump--;j.left=jd<0;j.right=jd>0;
   if(q.mode==='aim'||q.mode==='dive'){j.dash=p.ground;j.autoDash=p.ground;}
   j.jump=true;j.attack=gap<48&&!p.atk;
  }
 }
 const inp=j;
 path.push(inp); TrainRun.step(s,inp);
 const events=s.events.splice(0).map(e=>e.t).filter(t=>!['land','dash','airdash','slash'].includes(t));
 for(const t of events)stats[t]=(stats[t]||0)+1;
 if(q.mode!==prev||events.length){
  ev.push([i+1,q.mode,q.phase,q.age,Math.round(p.x),Math.round(b.x),b.hp,p.hp,events.join('/')]);
  prev=q.mode;
 }
 }

 return {s,ev,path,stats};
}
const {s,ev,path,stats}=trial(process.argv.includes("--rush"));
if(process.argv.includes("--log")){console.log(s.clock,s.cleared,s.p.hp,s.deaths,stats,ev.filter(x=>x[8]));return;}
if(process.argv.includes('--trace')){console.log(JSON.stringify(path));return;}
assert(s.cleared&&s.guard.dead&&s.p.hp===16&&s.deaths===0&&!stats.hurt);
const rush=process.argv.includes('--rush')?{s,stats}:trial(true);
assert(rush.s.cleared&&rush.s.guard.dead&&rush.s.hard&&!rush.stats.hurt);
assert.equal(rush.s.clock,953);
assert.equal(rush.s.p.hp,16);
assert.equal(rush.s.trip.air,3);
assert.equal(rush.stats.slam,3);
assert.equal(rush.stats.parry,2);
assert.equal(rush.stats.fracture,2);
assert.equal(rush.stats.collapse,1);
console.log('PASS RUSH no damage, consecutive dives, both armor plates, air dashes',rush.s.clock);
if(process.argv.includes('--rush'))return;
assert.equal(s.clock,901);
assert.equal(stats.slam,2);
assert.equal(stats.parry,2);
assert.equal(s.duel.deflect,2);
assert.equal(stats.collapse,1);
assert.equal(stats.molt,1);
assert.equal(stats.skid,3);
assert.equal(stats.kill,1);
assert(!stats.purge&&s.duel.phase===2);
assert(s.gate&&!s.record&&s.best===null&&s.bullets.length===0);
const modes=new Set(ev.map(x=>x[1]));
for(const k of ['wind','rush','aim','dive','focus','fire','crack','molt','down'])assert(modes.has(k),k);
console.log('PASS no damage, two counters, turn, finish and exit',s.clock,ev.filter(x=>x.at(-1).includes('parry')).map(x=>x[0]));
function step(t,i={}){
 TrainRun.step(t,i);return t.events.splice(0);
}
function gate(){
 const t=TrainRun.create('gate');
 assert(t.p.x===6016&&t.checks.every(c=>c.on));
 assert(t.enemies.filter(e=>!e.dead).length===1);
 return t;
}
{
 const t=gate();t.p.x=6310;
 for(let k=0;k<10;k++)step(t);
 assert.equal(t.duel.mode,'wind');
 t.p.charge=45;
 let e=[];for(let k=0;k<12;k++)e.push(...step(t));
 assert(e.some(e=>e.t==='rebound'));
 assert.equal(t.duel.mode,'crack');assert.equal(t.guard.hp,48);
 const stamp=[t.duel.age,t.guard.x,t.frame];
 for(let k=0;k<3;k++)step(t);
 assert.deepEqual([t.duel.age,t.guard.x,t.frame],stamp);
 console.log('PASS red tell interrupted by charge, hitstop freezes motion');
}
{
 const t=gate();t.p.x=6222;
 const first=t.guard.hp;
 for(let i=0;i<300;i++){
   step(t);
   if(t.duel.mode==='aim'&&t.duel.age===24)break;
 }
 assert.equal(t.duel.mode,'aim');
 const lock=t.duel.mark;
 for(let i=0;i<22;i++)step(t,{right:true,dash:true,autoDash:true});
 assert.equal(t.duel.mark,lock);assert(t.p.x!==lock);
 assert.equal(t.guard.hp,first);
 t.p.hp=1;t.p.inv=0;t.bullets.push({x:t.p.x,y:t.p.y-14,vx:1,life:50});
 step(t);assert(t.p.dead);for(let i=0;i<71;i++)step(t);
 assert.equal(t.p.x,6016);assert.equal(t.duel.mode,'idle');
 assert.equal(t.guard.x,6352);assert.equal(t.bullets.length,0);
 console.log('PASS locked landing point, respawn and dissipation');
}
{
 const a=TrainRun.create(),old=TrainRun.create(false,true);
 assert.notEqual(a.key,old.key);
 assert.equal(old.guard.hp,24);assert(!old.duel);
 assert.equal(a.pack.filter(e=>e.role==='kite').length,4);
 assert.equal(a.pack.filter(e=>e.role==='ram').length,2);
 const buf=require('child_process').execFileSync(process.execPath,[require('path').join(__dirname,'play.cjs'),'--trace'],{encoding:'utf8'});
 let over=0;
 for(const input of JSON.parse(buf.trim().split('\n').at(-1))){
   const e=step(a,input);if(a.p.x<6000&&e.some(c=>c.t==='rebound'))over++;
 }
 assert.equal(over,2);
 assert(a.cleared&&!a.deaths&&a.record);
 console.log('PASS two ram counters, new record and separate v0.8 key');
}
{
 const t=gate();t.p.x=6315;
 const attacks=[];
 for(let i=0;i<32;i++){
  const e=step(t,{attack:i%8===0});
  attacks.push(...e.filter(c=>c.t==='slash').map(c=>c.id));
  if(e.some(c=>c.t==='rebound'))break;
 }
 assert.deepEqual(attacks,['s1','s2','s3']);
 assert.equal(t.duel.mode,'crack');
 assert.equal(t.duel.len,54);
 assert.equal(t.guard.hp,48);
 console.log('PASS 3rd ground slash breaks the rush');
}
{
 // Leave the second-phase salvo unanswered, then repeat with the counter.
 const t=gate();
 let first=0,second=0;
 for(const i of path){
   const e=step(t,first?{}:i);
   if(t.duel.phase===2&&e.some(c=>c.t==='pulse')){
    if(!first)first=t.frame;
    else {second=t.frame;break;}
   }
 }
 assert(first&&second&&second-first===19);
 const a=gate();
 let reflected=0;
 for(const i of path){
   const e=step(a,i);
   if(!e.some(c=>c.t==='parry'))continue;
   reflected++;assert(a.duel.echo);
   assert(!a.bullets.some(b=>b.gate==='orb'));
 }
 assert.equal(reflected,2);
 console.log('PASS phase II double shot and orb cancellation on deflect');
}
