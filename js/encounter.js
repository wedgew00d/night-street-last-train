// Night platform and terminal. All clocks are 60 Hz game steps, not render frames.
(function(G){
'use strict';
const clamp=(x,l,r)=>Math.min(r,Math.max(l,x));
const ease=t=>t*t*(3-2*t);
const emit=(s,t,x,y=332)=>s.events.push({t,x,y});
const attacks={
 wind:['低空突進','ジャンプ',0xff5035],rush:['低空突進','ジャンプ',0xff5035],
 aim:['急降下','マーカーの外へ',0xffb349],dive:['急降下','着地波を斬る',0xffb349],
 focus:['光弾','斬って反射',0xff74cd],fire:['光弾','斬って反射',0xff74cd],
 crack:['コア露出','追撃',0x64fff1],rest:['着地硬直','追撃',0x64fff1],
 molt:['翼を展開','連続突進に注意',0xff5738],idle:['終着ゲート','',0xff5738]
};
function enter(q,mode,len){
 q.mode=mode;q.age=0;q.len=len;
}
function reset(s){
 const b=s.guard;
 Object.assign(s.duel,{mode:'idle',age:0,len:1,turn:0,phase:1,repeat:false,
   from:b.sx,to:b.sx,face:-1,mark:b.sx,splash:0,echo:null,ring:0,blast:0,
   line:[],shards:[],broken:0,deflect:0,flash:0,opening:0});
 Object.assign(b,{type:'dummy',respawn:0,x:b.sx,y:352,h:40,hw:14,dir:-1,flash:0,stun:0});
 s.bullets=s.bullets.filter(v=>!v.gate);
}
function setup(s,gate){
 const b=s.guard;
 s.duel={};s.pack=[];
 b.hp=b.maxHp=56;
 reset(s);
 // Refit existing enemies instead of adding traffic or blocking jumps.
 for(const e of s.enemies){
   if(e.sky)continue;
   if([4960,5280,5544,5904].includes(e.sx))e.role='kite';
   if([5064,5776].includes(e.sx))e.role='ram';
   if(e.role){
     s.pack.push(e);
     e.base=e.y;e.wait=0;e.mode='watch';e.t=0;
     if(e.role==='kite'){e.y-=38;e.hw=10;e.h=12;}
   }
 }
 if(gate){
   const c=s.checks[3];s.p.x=c.x;s.p.y=c.y;s.spawn={x:c.x,y:c.y};
   for(const a of s.checks)a.on=true;
   s.sector=4;s.best=null;
   for(const e of s.enemies)if(!e.boss)e.dead=true;
 }
}
function platform(s){
 for(const e of s.pack){
   if(e.dead)continue;
   const kite=e.role==='kite',diff=s.p.x-e.x,sg=diff>0?1:-1;
   if(e.stun>0){e.mode='rest';e.t=0;continue;}
   e.stun=1;
   const t=++e.t;
   if(e.mode==='watch'){
     e.dir=sg;
     if(kite)e.y=e.base-37-3*Math.sin(.095*s.frame+e.sx);
     if(Math.abs(diff)<(kite?144:130)){
       e.mode='warn';e.t=0;e.startY=e.y;
       emit(s,kite?'chirp':'coil',e.x,e.y-12);
     }
   }else if(e.mode==='warn'){
     if(t>=(kite?(s.hard?13:17):(s.hard?24:29))){
       e.t=0;e.mode='go';
       if(!kite)emit(s,'skid',e.x,e.y);
     }
   }else if(e.mode==='go'){
     if(kite){
       e.y=e.startY+(e.base-5-e.startY)*ease(Math.min(1,t/16));
       e.x=clamp(e.x+e.dir*2.05,e.sx-78,e.sx+75);
     }else{
       const x=e.x+e.dir*2.7;
       if(352-s.L.floor(x,e.base===352?0:352-e.base)===e.base&&Math.abs(x-e.sx)<62)e.x=x;
     }
     if(t>=(kite?39:22)){e.mode='rest';e.t=0;}
   }else if(t>=54){e.mode='watch';e.t=0;}
 }
}
function rush(s,again=false){
 const q=s.duel,b=s.guard;
 q.face=s.p.x<b.x?-1:1;
 q.from=b.x;q.to=clamp(b.x+q.face*(q.phase===2?178:163),6154,6494);
 q.repeat=again;
 enter(q,'wind',s.hard?(again?24:q.phase===2?31:36):again?28:q.phase===2?36:43);emit(s,'coil',b.x);
}
function choose(s){
 const q=s.duel,b=s.guard;
 q.repeat=false;
 const pattern=q.phase===1?[0,2,1]:[0,1,1,2];
 const kind=s.hard?pattern[q.turn++%pattern.length]:q.turn++%3;
 if(kind===0)rush(s);
 if(kind===1){
   q.from=b.x;q.mark=clamp(s.p.x,6150,6492);
   enter(q,'aim',s.hard?41:q.phase===2?45:53);emit(s,'lift',b.x);
 }
 if(kind===2){
   q.from=b.x;
   const sign=s.p.x<b.x?1:-1;
   q.to=clamp(s.p.x+sign*133,6150,6492);
   if(Math.abs(q.to-s.p.x)<95)q.to=clamp(s.p.x-sign*125,6150,6492);
   enter(q,'focus',s.hard?42:q.phase===2?47:56);emit(s,'tune',b.x);
 }
}
function wave(s,x,dir,high=false){
 const q=s.duel,spd=high?(q.phase===2?3.35:2.85):2.6;
 s.bullets.push({gate:high?'orb':'wave',x:x+dir*(high?14:19),y:high?335:343,vx:spd*dir,life:120});
 emit(s,high?'pulse':'shot',x,high?335:343);
}
function detach(s){
 const b=s.guard,q=s.duel;
 if(q.broken>=2)return;
 const side=q.broken===0?-1:1;
 q.broken++;
 q.shards.push({x:b.x+side*20,h:352-b.y+26,side,age:0});
 emit(s,'fracture',b.x+side*20,b.y-26);
}
function before(s){
 const b=s.guard,p=s.p,q=s.duel;
 if(s.hitstop||p.dead)return;
 for(let n=q.shards.length-1;n>=0;n--)if(++q.shards[n].age>35)q.shards.splice(n,1);
 platform(s);
 if(b.dead){
   if(q.blast>0)--q.blast;
   return;
 }
 if(p.x<6088&&q.mode!=='idle'){reset(s);return;}
 if(q.mode==='idle'){
   if(p.x<6162)return;
   choose(s);
 }
 if(!q.opening&&b.hp<=b.maxHp/2&&q.phase===1){
   q.opening=1;
 }
 if(q.opening&&['rest','crack','wind','focus'].includes(q.mode)&&q.age>=Math.min(q.len-1,19)&&!q.echo){
   q.phase=2;q.opening=0;q.turn=0;
   enter(q,'molt',34);
   q.from=b.x;q.to=clamp(b.x+(b.x<p.x?-1:1)*90,6162,6490);
   q.ring=22;emit(s,'molt',b.x);
 }
 if(q.splash>0)--q.splash;
 if(q.ring>0)--q.ring;
 if(q.flash>0)--q.flash;
 const t=++q.age,u=clamp(t/q.len,0,1);
 // Only the actual low rush or descending body has contact damage.
 b.type='dummy';b.h=40;b.y=352;b.hw=14;b.stun=0;
 switch(q.mode){
 case 'wind':
   b.h=33;
   if(t===q.len-9)emit(s,'lock',b.x);
   if(t>=q.len){
     enter(q,'rush',q.phase===2?26:29);
     emit(s,'skid',b.x,350);
   }
   break;
 case 'rush':
   b.type='heavy';b.stun=1;b.h=26;b.hw=15;
   b.x=q.from+(q.to-q.from)*(.25*u+.75*ease(u));
   if(t===q.len){
     b.type='dummy';q.splash=10;
     if(q.phase===2&&!q.repeat&&Math.abs(p.x-b.x)>18)rush(s,true);
     else enter(q,'rest',s.hard?30:42);
   }
   break;
 case 'aim':
   b.y-=Math.round(56*(1-(1-Math.min(t/23,1))**2)+2*Math.sin(t*.16));
   if(t<=q.len-30)q.mark=clamp(p.x,6150,6492);
   if(t===q.len-30)emit(s,'lock',q.mark);
   if(t===q.len){q.from=b.x;q.to=q.mark;enter(q,'dive',18);}
   break;
 case 'dive':
   b.x=q.from+(q.to-q.from)*u;b.y=296+56*u*u;
   b.type='heavy';b.stun=1;b.h=33;
   if(t===q.len){
     enter(q,'rest',s.hard?33:55);b.type='dummy';q.splash=20;
     emit(s,'slam',b.x,348);
     wave(s,b.x,-1);wave(s,b.x,1);
   }
   break;
 case 'focus':{
   const a=Math.min(1,t/26);b.x=q.from+(q.to-q.from)*ease(a);
   b.y-=32*Math.sin(Math.PI*a);
   if(t===q.len-12)emit(s,'lock',b.x);
   if(t===q.len){q.face=p.x<b.x?-1:1;enter(q,'fire',73);wave(s,b.x,q.face,true);}
   break;
 }
 case 'fire':
   if((s.hard||q.phase===2)&&t===19&&!q.echo)wave(s,b.x,q.face,true);
   if(t>=q.len&&!q.echo)choose(s);
   break;
 case 'molt':
   b.x=q.from+(q.to-q.from)*ease(u);
   b.y-=Math.sin(Math.PI*u)*22;
   if(t>=q.len)choose(s);
   break;
 case 'crack':case 'rest':
   b.h=32;
   if(t>=q.len)choose(s);
   break;
 }
 if(q.mode!=='wind'&&q.mode!=='rush'&&q.mode!=='fire')q.face=p.x<b.x?-1:1;
 b.dir=q.face;
 if(q.echo){
   const v=q.echo;
   v.x+=v.vx;
   if((v.x-b.x)*v.vx>=-6*Math.abs(v.vx)){
     q.echo=null;q.deflect++;q.ring=21;
     detach(s);b.hp-=6;b.flash=8;s.hitstop=5;
     emit(s,'rebound',b.x,b.y-22);
     s.events.push({t:'hit',x:b.x,y:b.y-20,face:-q.face,heavy:true});
     if(b.hp<=0){b.dead=true;s.events.push({t:'kill',x:b.x,y:b.y-20,type:'heavy'});}
     else enter(q,'crack',65);
   }
 }
 q.line.push([b.x,b.y]);if(q.line.length>8)q.line.shift();
}
function after(s,oldFrame){
 const b=s.guard,q=s.duel;
 if(s.events.some(e=>e.t==='respawn')&&!b.dead){
   reset(s);
   for(const e of s.pack)if(!e.dead){e.x=e.sx;e.y=e.base;e.mode='watch';e.t=0;}
   return;
 }
 if(b.dead){
   b.respawn=0;
   if(q.mode!=='down'){
     enter(q,'down',42);q.echo=null;q.blast=42;q.collapseY=b.y;
     s.bullets=s.bullets.filter(v=>!v.gate);
     emit(s,'collapse',b.x,b.y-20);
     s.hitstop=Math.max(7,s.hitstop);
   }
   return;
 }
 if(s.frame===oldFrame||s.p.dead)return;
 // A dash cut through the front of a committed ram destroys its exposed motor.
 if(s.p.atk?.id==='dash')for(const e of s.pack){
   if(e.role!=='ram'||e.dead||e.flash!==7||!s.p.atk.hit.has(e)||s.p.face===e.dir)continue;
   if(e.mode==='go'||e.mode==='warn'&&e.t>=15){
     e.hp=0;e.dead=true;
     emit(s,'rebound',e.x,e.y-14);
     s.events.push({t:'kill',x:e.x,y:e.y-14,type:'heavy'});
   }
 }
 if(q.mode==='idle')return;
 if(q.mode==='fire'&&!q.echo){
   for(const e of s.events){
     if(e.t==='cut'&&Math.abs(e.y-335)<1){
       q.parryX=e.x;q.echo={x:e.x,vx:b.x>=e.x?7:-7};q.flash=13;
       s.bullets=s.bullets.filter(v=>v.gate!=='orb');
       s.hitstop=Math.max(s.hitstop,4);emit(s,'parry',e.x,e.y);break;
     }
   }
 }
 if(b.flash===7&&s.p.atk?.hit.has(b)){
   // A third slash or charged cut made during a red tell breaks the rush.
   if(q.mode==='wind'&&s.ATK[s.p.atk.id].heavy){
     detach(s);enter(q,'crack',54);q.ring=19;emit(s,'rebound',b.x,b.y-20);
   }
 }
}
G.Encounter={setup,before,after,attacks};
})(globalThis);
