// Exercise the actual high-resolution CPU paint and the unchanged combat trace.
const assert=require('node:assert/strict'),path=require('node:path');
const T=require('../lib/three.min.js');
for(const m of ['level','sim','run','hero','costume','echo','current']) require('../js/'+m+'.js');
const route=JSON.parse(require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'play.cjs'),'--trace'],{encoding:'utf8'}).trim().split('\n').at(-1));
function replay(look,inputs,clear){
  const game=TrainRun.create(),p=game.p,actor=Hero.mkActor(1,0),u={};
  const v=Current.build(T,{level:game.L,scene:new T.Scene()},game.L.GY*16);
  actor.look=look;actor.lastX=p.x;
  const skin=Costume.build(T,u),on=()=>true,off=()=>false;
  const states=new Set(),directions=new Set(),moves=new Set();
  let maxPixels=0,blade=0,flash=0;
  Hero.actorStep(actor,game);
  for(const [i,command] of inputs.entries()){
    TrainRun.step(game,command);
    for(const e of game.events)v.dispatch(e,p,actor);
    game.events.length=0; Hero.actorStep(actor,game);Hero.fxStep();v.step(p,actor);
    states.add(actor.pose.kind);directions.add(actor.pose.face);
    if(p.atk)moves.add(p.atk.id);
    const snapshot=JSON.stringify([p,game.clock,actor.pose,actor.pony,actor.tailA,actor.tailB]);
    skin.begin(true,true);
    const source=v.sprite(actor,game,on,skin.paint);
    if(u.uSuit.value){
      const canvas=u.tSuit.value.image,base=canvas.data;
      let area=0;
      for(let k=3;k<base.length;k+=4)if(base[k]){
        const x=(k>>2)%canvas.width,y=Math.floor(k/4/canvas.width);
        assert(x>0&&x<canvas.width-1&&y>0&&y<canvas.height-1,'clipped at '+i+' '+x+','+y);
        area++;
      }
      assert(area>770,'silhouette '+area+' at '+i);
      maxPixels=Math.max(maxPixels,area);
    }
    if(u.uEdge.value){
      const [x,y,a,b]=u.uSegment.value.toArray();
      assert(Math.hypot(a-x,b-y)>10);
      assert(source.light);
      blade++;
    }
    flash+=u.uFlash.value;
    if(i%23===0||!clear){
      const light=JSON.stringify(source.light);
      skin.begin(false,false);
      const before=v.sprite(actor,game,on);
      assert.equal(JSON.stringify(before.light),light);
      assert(!u.uEdge.value&&!u.uSuit.value);
      skin.begin(true,false);v.sprite(actor,game,off,skin.paint);
      assert.equal(u.uEdge.value,0);
    }
    assert.equal(snapshot,JSON.stringify([p,game.clock,actor.pose,actor.pony,actor.tailA,actor.tailB]));
  }
  if(clear){
    assert.deepEqual([game.cleared,game.clock,game.count,game.peak,game.deaths],[true,2437,42,15,0]);
  }else{
    assert(flash>0&&directions.size===2&&moves.has('charge'));
    for(const dead of [false,true]){
      p.dead=dead;p.stun=0;p.inv=16;Hero.R.t=8;
      skin.begin(true,true);v.sprite(actor,game,on,skin.paint);
      assert.equal(u.uSuit.value,0);
    }
  }
  console.log('PASS',look||'hero',inputs.length,Array.from(states).join('/'),Array.from(moves).join('/'),{maxPixels,blade,flash});
}
for(const look of [undefined,'white']){
  replay(look,route,true);
  replay(look,Array.from({length:172},(_,i)=>({left:i<30,right:i>=30&&i<62,jump:i>=40&&i<55,dash:i===52,attack:i>=60&&i<126})),false);
}
