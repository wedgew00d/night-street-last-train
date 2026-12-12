// Stage-side behaviour. sim.js, its 60 Hz input buffer and all saber data are immutable.
(function(G){
const zones=['雨の七番街','高架線','冷却プラント','夜行ホーム','終着ゲート'];

if(typeof module!=='undefined'&&module.exports){require('./timetable.js');require('./skyway.js');require('./encounter.js');}
function create(practice=false,classic=false,hard=false){
 const gate=practice==='gate';
 const s=ZankoSim.create(), guard=s.enemies.at(-1);
 for(const e of s.enemies){
   e.maxHp=e.hp=e===guard?24:e.type==='heavy'?8:e.type==='turret'?3:2;
 }
 guard.h=36;guard.hw=15;guard.boss=true;
 // Block the end until the last encounter is won. Keep the finish line accessible from the left.
 for(let j=0;j<s.L.GY;j++)s.L.t[j*s.L.W+408]=1;
 const target=s.goal.x; s.goal.x=Infinity;
 Object.assign(s,{guard,classic,gate,target,chain:0,peak:0,count:0,life:0,clock:0,started:false,sector:0,zones,best:null,record:false});
 Skyway.setup(s,!!practice&&!gate);
 if(!classic)Encounter.setup(s,gate);
 else if(gate){
   const c=s.checks[3];s.p.x=c.x;s.p.y=c.y;s.spawn={x:c.x,y:c.y};
   s.checks.forEach(a=>a.on=true);s.sector=4;s.best=null;
   s.enemies.forEach(e=>{if(!e.boss)e.dead=true;});
 }
 Timetable.prepare(s,hard);
 return s;
}
function step(s,i){
 if(s.cleared)return;
 if(i.left||i.right||i.jump||i.attack||i.dash||i.interact)s.started=true;
 if(s.started)s.clock++;
 if(s.life>0&&!--s.life)s.chain=0;
 const b=s.guard,p=s.p;
 // The warden commits to the marked direction after a wind-up. Jump, cut the pulse or hit first.
 if(!s.classic)Encounter.before(s);
 else if(!b.dead&&!s.hitstop&&!p.dead&&Math.abs(p.x-b.x)<245){
   b.cool--; if(b.cool===30){b.aim=p.x<b.x?-1:1;s.events.push({t:'comm'});}
   if(b.cool<=0){
     if(!b.stun){
       s.bullets.push({x:b.x+17*b.aim,y:b.y-14,vx:2.45*b.aim,life:114});
       s.events.push({t:'shot',x:b.x,y:b.y-14});
       b.rush=22;
     }
     b.cool=118;
   }
   if(b.rush>0&&!b.stun){b.rush--;b.dir=b.aim;b.x=Math.min(b.x1,Math.max(b.x0,b.x+2.1*b.dir));}
   if(b.stun)b.rush=0;
 }
 if(b.dead&&!Number.isFinite(s.goal.x)){
   for(let j=0;j<s.L.GY;j++)s.L.t[j*s.L.W+408]=0;
   s.goal.x=s.target;
 }
 const oldY=p.y,oldFrame=s.frame;
 Skyway.before(s);
 ZankoSim.step(s,i);
 Skyway.after(s,oldY,oldFrame);
 if(!s.classic)Encounter.after(s,oldFrame);
 if(s.hard&&s.frame!==oldFrame)for(const e of s.enemies){
   if(e.type==='turret'&&e.cool===105)e.cool=74;
 }
 // A high jump can pass above the old checkpoint's 40-unit sensor.
 for(const c of s.checks)if(!c.on&&!p.dead&&p.x>=c.x){
   c.on=true;s.spawn={x:c.x,y:c.y};p.hp=s.C.HP;s.events.push({t:'check',x:c.x,y:c.y});
 }
 for(const e of s.events){
   if(e.t==='hurt'||e.t==='die'){s.chain=s.life=0;}
   if(e.t==='kill'){s.count++;s.life=150;s.peak=Math.max(s.peak,++s.chain);}
   if(e.t==='hit'||e.t==='cut'){if(s.chain)s.life=150;}
   if(e.t==='check')s.sector=Math.max(s.sector,s.checks.findIndex(c=>c.x===e.x)+1);
   if(s.classic&&e.t==='respawn'&&s.spawn.x>6000&&!b.dead){b.x=b.sx;b.cool=80;b.rush=0;}
   if(e.t==='clear'&&!s.gate&&!s.sky.practice&&(!s.best||s.clock<s.best)){
     s.best=s.clock;s.record=true;try{localStorage.setItem(s.key,JSON.stringify(s.clock));}catch(_){}
   }
 }
 Timetable.record(s);
}
G.TrainRun={create,step};
})(globalThis);
