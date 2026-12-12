// The overhead freight line uses one-way surfaces. The original street,
// tiles, jump speeds, saber timing and input queue stay in sim.js.
(function(G){
'use strict';
const docks=[[3320,256,62],[3608,248,72],[4000,240,72],[4296,184,64]];
const gates=[3364,3716,4068,4420];
const top=352;
function setup(s,practice){
  const path=s.sky=s.L.sky={decks:docks.map(([x,w,h])=>({x,w,h})),on:-1,age:0,
    travel:0,drive:false,entered:false,clear:false,visited:0,streak:0,practice,
    fans:gates.map(x=>({x,elapsed:-1})),start:-1,split:0,crew:[],flashes:0};
  // The extra patrols are delivered only once the player boards the upper line.
  for(const [x,h] of [[3442,62],[3476,62],[4130,72],[4164,72],[4412,64],[4446,64]]){
    const e={type:'patrol',x,sx:x,y:top-h,x0:x-14,x1:x+14,hw:9,h:16,hp:2,maxHp:2,
      dead:true,sky:true,dir:-1,stun:0,flash:0,cool:60,respawn:0};
    s.enemies.push(e);path.crew.push(e);
  }
  // A VFX query at a given height must not see the catwalk overhead.
  const floor=s.L.floor;
  s.L.floor=(x,y=top-s.p.y)=>{
    for(const d of path.decks)if(y>=d.h-.5&&x>=d.x&&x<=d.x+d.w)return d.h;
    return floor(x);
  };
  if(practice){
    const c=s.checks[1];
    s.p.x=c.x;s.p.y=c.y;s.spawn={x:c.x,y:c.y};s.sector=2;
    s.checks[0].on=c.on=true;s.best=null;
  }
}
function reset(q){
  q.on=-1;q.age=q.travel=q.visited=q.streak=q.flashes=0;q.start=-1;
  q.drive=q.entered=q.clear=false;
  for(const e of q.crew)e.dead=true;
  q.decks[1].x=docks[1][0];
  for(const f of q.fans)f.elapsed=-1;
}
function signal(s,t,x,h){s.events.push({t,x,y:top-h});}
function before(s){
  if(s.gate)return;
  const q=s.sky,p=s.p;
  if(s.hitstop||p.dead)return;
  if(p.x>=2856&&q.start<0&&s.started)q.start=s.clock;
  if(q.flashes>0)q.flashes--;
  for(const f of q.fans){
    if(f.elapsed<0){
      if(p.x<f.x-149)continue;
      f.elapsed=0;
    }else if(f.elapsed<175){
      if(++f.elapsed===19)signal(s,'purge',f.x,66);
    }
  }
  if(!q.entered&&p.x>3170&&p.x<3390&&top-p.y>=58){
    // Warm up before the camera reaches the first patrol.
    q.entered=true;
    for(const e of q.crew)if(e.hp>0)e.dead=false;
  }
  if(q.drive&&p.x<3510&&q.on!==1){
    q.drive=false;q.age=q.travel=0;q.decks[1].x=docks[1][0];
  }
  if(q.drive&&q.travel<144){
    // Smooth acceleration followed by an eased stop exactly at the receiving rail.
    const a=Math.min(1,++q.age/68),d=144*(a-Math.sin(2*Math.PI*a)/(2*Math.PI)*.55);
    if(q.on===1&&p.ground)p.x+=d-q.travel;
    q.travel=d;q.decks[1].x=docks[1][0]+d;
    if(q.age===68)signal(s,'dock',4000,72);
  }
}
function after(s,oldY,oldFrame){
  if(s.gate)return;
  const q=s.sky,p=s.p;
  if(oldFrame===s.frame)return;
  if(s.events.some(e=>e.t==='respawn')){
    if(s.spawn.x<=2856)reset(q);
    return;
  }
  if(p.dead){q.on=-1;return;}
  // A walker on a catwalk would otherwise turn every tick at the empty
  // tile below it. Follow the same 0.5 unit gait along its own rail.
  for(const e of q.crew)if(!e.dead&&!e.stun){
    const dx=e.x-e.sx;
    if(!e.walk||Math.abs(dx)>=14)e.walk=dx>0?-1:1;
    e.x+=e.walk*.5;e.dir=e.walk;
  }
  const last=q.on;
  q.on=-1;
  if(p.vy>=0&&!p.ground&&!p.sliding)for(const [i,d] of q.decks.entries()){
    const y=top-d.h;
    if(oldY>y+.001||p.y<y||p.x+4<d.x||p.x-4>d.x+d.w)continue;
    p.y=y;p.ground=true;p.vy=0;p.airFast=false;p.airDashT=0;p.airDashOK=true;
    p.coy=s.C.COYOTE;p.kickT=0;p.wall=0;q.on=i;
    if(last===-1){
      signal(s,'land',p.x,d.h);
      if(p.atk?.id==='air')p.atk=null;
    }
    if(!q.entered){
      q.entered=true;
      for(const e of q.crew)if(e.hp>0)e.dead=false;
    }
    if(i===1&&!q.drive){q.drive=true;signal(s,'haul',p.x,d.h);}
    q.visited|=1<<i;
    if(i===q.streak)q.streak++;
    if(q.streak===4&&!q.clear){q.clear=true;signal(s,'chime',p.x,d.h);}
    break;
  }
  if(p.ground&&q.on<0&&!q.clear)q.streak=0;
  if(!q.split&&q.start>=0&&p.x>=4672){
    q.split=Math.max(1,s.clock-q.start);q.flashes=155;
  }
}
G.Skyway={setup,before,after};
})(globalThis);
