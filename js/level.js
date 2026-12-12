// Night Street / LAST TRAIN. A single source of truth for footing and visible platforms.
(function(G){
'use strict';
G.PixelLevel = function(T){
  const W=420,H=30,GY=22,y=GY*T,t=new Uint8Array(W*H),ents=[],mat=new Uint8Array(W*H);
  const rect=(x,r,w,h)=>{for(let j=r;j<r+h;j++) t.fill(1,j*W+x,j*W+x+w);};
  rect(0,GY,W,H-GY);rect(0,0,2,GY);rect(W-2,0,2,GY);
  rect(0,0,W,GY-9); // prevent repeated jumps up the boundary walls from leaving the camera
  // x, width, height. No pits or damage on a missed landing.
  const decks=[[1024,224,16],[1664,272,32],[2128,176,16],[2368,288,32],
    [3072,224,32],[3504,160,16],[3728,176,32],[4144,304,32],
    [4912,192,16],[5168,288,32],[5664,144,16]];
  for(const [x,w,h] of decks) rect(x/T,GY-h/T,w/T,h/T);
  const floor=x=>decks.find(d=>x>=d[0]&&x<d[0]+d[1])?.[2]||0;
  function add(type,x,o={}){ents.push({type,x,y:y-floor(x),...o});}
  add('start',152);
  add('switch',218,{gate:'shutter'});add('heal',248);
  add('term',374,{title:'第７区　夜行便',pages:['中央駅ゆきの最終便は、貨物線を経由します。','高架下を抜け、冷却塔の先へ。青い標識が乗り場の目印です。']});
  for(const x of [1464,2856,4672,6016]) add('check',x);
  for(const x of [3416,4776,6080]) add('heal',x);
  const pairs=[460,728,1112,1344,1760,2016,2184,2472,2744,3168,3552,3784,4020,4240,4520,4960,5280,5544,5720,5904];
  for(const x of pairs){
    add('patrol',x,{x0:x-15,x1:x+16});
    if(![2016,2744,4020,4520,5544,5904].includes(x)) add('patrol',x+34,{x0:x+19,x1:x+50});
  }
  for(const x of [884,1876,2608,3264,4400,5408]) add('turret',x);
  for(const x of [2260,3856,5064,5776,6352]) add('heavy',x,{x0:x===6352?6192:x-20,x1:x===6352?6504:x+24});
  add('goal',6576);
  return {W,H,t,mat,ents,signs:[],gates:[],GY,decks,floor};
};
})(globalThis);
