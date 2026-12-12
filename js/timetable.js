// Keep every score in simulation steps. The reference for a split is the
// matching sector of a single complete run, including deaths and hitstop.
(function(G){
'use strict';
function read(k){try{return JSON.parse(localStorage.getItem(k))}catch(_){return null}}
function prepare(s,hard){
 const practice=s.gate||s.sky.practice;
 s.hard=Boolean(hard&&!s.classic);
 s.key=s.hard?'night-street.last-train.rush.1':s.classic?'night-street.last-train.1':'night-street.last-train.2';
 const best=read(s.key);
 s.best=practice||!Number.isSafeInteger(best)||best<=0?null:best;
 const b=read(s.key+'.splits');
 const valid=!!s.best&&Array.isArray(b)&&b.length===5&&b.every(t=>Number.isSafeInteger(t)&&t>0)&&b.reduce((a,b)=>a+b,0)===s.best;
 s.trip={practice,prev:s.best,baseline:valid?b:null,first:s.sector,last:0,legs:[],notice:0,hits:0,parries:0,air:0,fast:0,rank:null};
}
function record(s){
 const h=s.trip;
 if(h.notice)h.notice--;
 for(const e of s.events){
  if(e.t==='hurt')h.hits++;
  if(e.t==='parry')h.parries++;
  if(e.t==='airdash')h.air++;
  if(e.t==='slash'&&e.id==='dash')h.fast++;
  if(e.t!=='check'&&e.t!=='clear')continue;
  const id=h.first+h.legs.length;
  if(e.t==='check'&&s.checks[id]?.x!==e.x)continue;
  const time=s.clock-h.last;
  h.legs.push({id,time,diff:h.baseline?time-h.baseline[id]:null});
  h.last=s.clock;h.notice=94;
  if(e.t!=='clear')continue;
  if(h.practice)return;
  if(s.record&&h.legs.length===5){
    try{localStorage.setItem(s.key+'.splits',JSON.stringify(h.legs.map(l=>l.time)))}catch(_){}
  }
  const star=s.clock<=3600&&s.deaths===0&&s.peak>=12;
  h.rank=star?(h.hits===0?'S+':'S'):s.deaths===0&&s.clock<=4800?'A':s.deaths<=1?'B':'C';
 }
}
// Reduce only the supersampled scene and reflection. Once lowered, leave
// the choice stable during the run. High-refresh frames with no tick are skipped.
function budget(){
 let time=0,frames=0,slow=0;
 function reset(){time=frames=slow=0}
 return {reset,sample(dt,q){
   if(dt>350||dt<=0||q<=1){reset();return q}
   time+=dt;frames++;
   if(time<950)return q;
   const fps=frames*1000/time;
   time=frames=0;
   slow=fps<39?slow+1:0;
   if(slow>=3){reset();return q-1}
   return q;
 }}
}
G.Timetable={prepare,record,budget};
})(globalThis);
