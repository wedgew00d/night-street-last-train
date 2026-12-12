// Verify the actual fixed-step replay, texture packing and repeated paint in pause.
const assert=require('node:assert/strict'),T=require('../lib/three.min.js');
for(const m of ['level','sim','run','hero','costume','echo','current'])require('../js/'+m+'.js');
const yes=()=>true,light=k=>k!=='echo';
for(const look of [undefined,'white']){
  const sim=TrainRun.create(),p=sim.p,a=Hero.mkActor(1,0);
  a.look=look;a.lastX=p.x;
  const r=Current.build(T,{scene:new T.Scene(),level:sim.L},sim.L.GY*16);
  const trail=r.echo,poses=[];
  function step(input){
    TrainRun.step(sim,input);
    for(const e of sim.events)r.dispatch(e,p,a);
    sim.events.length=0;Hero.actorStep(a,sim);Hero.fxStep();r.step(p,a);
    poses.push(a.pose);
  }
  for(let i=0;i<24;i++)step({right:true,dash:true,autoDash:true,attack:i===13});
  for(const fine of [false,true,false])for(const profile of DashEcho.profiles){
    trail.select(profile.id);
    const nSlots=profile.ages.length;
    const banks=nSlots/4;
    const rowHeight=fine?144:48;
    r.draw(a,p,yes,fine);
    const wp=trail.samples,tex=trail.planes.value,{width,height,data}=tex.image;
    assert.equal(width,fine?192:64);
    assert.equal(height,rowHeight*banks);
    assert.equal(trail.banks.value,banks);
    assert.deepEqual(wp.map(s=>s.age),[...profile.ages].reverse());
    for(const [k,q] of wp.entries()){
      const past=poses.at(-q.age-1);
      assert.deepEqual([q.x,q.y,q.kind],[Math.round(past.x),Math.round(past.y),past.kind]);
      assert((p.x-q.x)*p.face>=(profile.id==='wide'?10:3));
      if(k)assert(q.gain>wp[k-1].gain);
      let n=0;
      const slot=nSlots-1-k,area=width*rowHeight;
      const start=area*4*(slot>>2)+(slot&3);
      for(let j=0;j<area;j++)if(data[start+j*4]){
        assert(j%width>0&&j%width<width-1&&j>=width&&j<width*(rowHeight-1));
        n++;
      }
      assert(n>(fine?700:90)&&n<(fine?3300:470),n);
    }
    assert.equal(wp.at(-1).age,profile.id==='wide'?4:1);
    const before=data.slice(),revision=tex.version,batch=JSON.stringify(wp);
    r.draw(a,p,yes,fine);assert.equal(tex.version,revision);
    r.draw(a,p,light,fine);assert(!trail.samples.length);
    r.draw(a,p,yes,fine);
    assert.equal(JSON.stringify(trail.samples),batch);
    assert.deepEqual(trail.planes.value.image.data,before);
    assert.equal(tex.version,revision);
  }
  trail.select('dense');
  for(let i=0;i<13;i++)step({right:true,dash:true,autoDash:true,jump:true});
  r.draw(a,p,yes,true);
  assert(trail.samples.some(q=>q.kind==='dash')&&trail.samples.some(q=>q.kind==='rise'));
  for(let i=0;i<4;i++)trail.step(p,a);
  assert.equal(trail.length,20);
  p.face=-1;trail.step(p,a);r.draw(a,p,yes);
  assert.equal(trail.samples.length,0);
  r.dispatch({t:'respawn',x:p.x,y:p.y},p,a);assert.equal(trail.length,0);
  console.log('PASS',look||'hero','snapshots, channels, repeated render, jump and reset');
}
// Synthetic leftward motion with a reversal, then a complete fade on release.
const ghost=DashEcho.build(T),a=Hero.mkActor(1,0),game=TrainRun.create();
const p=game.p;
p.dashT=22;p.face=-1;p.vx=-3.5;p.ground=true;
for(let i=0;i<24;i++){p.x-=3.5;Hero.actorStep(a,game);ghost.step(p,a);}
ghost.draw(p,a,false,()=>{});
assert(ghost.samples.length===8&&ghost.samples.every(q=>q.x>p.x));
p.dashT=0;p.vx=0;
for(let i=0;i<9;i++)ghost.step(p,a);
ghost.draw(p,a,false,()=>{});
assert.equal(ghost.samples.length,0);
console.log('PASS mirrored replay and fade');

// Measure mask intersection at game resolution against the live actor.
// Include the second dash of an auto-dash and both sides of the takeoff.
for (const look of [undefined,'white']){
  const sim=TrainRun.create(),p=sim.p,a=Hero.mkActor(1,0);
  a.look=look;a.lastX=p.x;
  const body=new Uint8Array(64*48),trail=DashEcho.build(T);
  let min=1,peakDistance=0;
  for(let frame=1;frame<=58;frame++){
    TrainRun.step(sim,{right:true,dash:true,autoDash:true,jump:frame>37&&frame<=50});
    sim.events.length=0;Hero.actorStep(a,sim);Hero.fxStep();trail.step(p,a);
    trail.draw(p,a,false,()=>{});
    if(frame===1){assert(!trail.samples.length);continue;}
    const lead=trail.samples.at(-1);
    assert.equal(lead.age,1);
    const dx=Math.round(p.x)-lead.x,dy=Math.round(p.y)-lead.y;
    peakDistance=Math.max(peakDistance,dx);
    // A single walk step bridges two ground dashes.
    assert(dx>=3&&dx<=5);
    const data=trail.planes.value.image.data;
    Hero.imprint(a,body);
    let overlap=0,total=0;
    for(let j=0;j<body.length;j++)if(body[j]){
      total++;
      const x=j%64+dx,y=(j>>6)+dy;
      if(x>=0&&x<64&&y>=0&&y<48&&data[(64*y+x)*4])overlap++;
    }
    min=Math.min(min,overlap/total);
    if(frame===24){
      console.log('ground',look||'hero',dx,overlap,total,(overlap/total).toFixed(3));
      assert(overlap/total>.38);
    }
  }
  console.log('min overlap',look||'hero',min,'max dx',peakDistance);
  assert(min>.1);
}
