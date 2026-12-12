// The title skyline is built once at pixel resolution. The train, hair,
// raindrops, beacon lights and puddles share the same time in seconds.
(function(G){
'use strict';
function build(canvas){
 const W=640,H=360,Y=291;
 let seed=70514;
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const {sin,cos,PI,round,floor,abs,max,min}=Math;
 const sheet=(w=W,h=H)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a};
 const world=sheet(),rail=sheet(),roof=sheet(),cars=sheet(858,43),surface=sheet(),mirror=sheet(W,75);
 let c;
 function bind(a){c=a.getContext('2d');c.imageSmoothingEnabled=false}
 function r(x,y,w,h,col){c.fillStyle=col;c.fillRect(round(x),round(y),round(w),round(h))}
 function path(color,a){
  c.beginPath();c.moveTo(round(a[0]),round(a[1]));
  for(let i=2;i<a.length;i+=2)c.lineTo(round(a[i]),round(a[i+1]));
  c.fillStyle=color;c.closePath();c.fill()
 }
 function wire(x,y,X,Z,col,d=1){
  const n=max(1,round(max(abs(X-x),abs(Z-y))));
  c.fillStyle=col;
  for(let i=0;i<=n;i++)c.fillRect(round(x+(X-x)*i/n),round(y+(Z-y)*i/n),d,d)
 }
 function glow(x,y,w,h,col,a=1){
  c.save();c.translate(x,y);c.scale(1,h/w);c.globalCompositeOperation='lighter';c.globalAlpha=a;
  const g=c.createRadialGradient(0,0,0,0,0,w);
  g.addColorStop(0,col);g.addColorStop(.27,col+'80');g.addColorStop(.68,col+'20');g.addColorStop(1,col+'00');
  c.fillStyle=g;c.fillRect(-w,-w,2*w,2*w);c.restore();
 }
 function wash(x,y,w,h,colors,across=false){
  const g=c.createLinearGradient(x,y,across?x+w:x,across?y:y+h);
  colors.forEach((cl,i)=>g.addColorStop(i/(colors.length-1),cl));r(x,y,w,h,g)
 }
 function beam(x,y,X,Z,col,d){
   wire(x,y,X,Z,col,d);
   wire(x,y-1,X,Z-1,'#5483a087');
 }
 const black='#060c19',deep='#0c192c',steel='#192e44',icy='#a0f4ff',hot='#ffc38b';
 const flash=[];
 function cable(x0,y0,x1,y1,bend,color,n=32){
  let x=x0,y=y0;
  for(let i=1;i<=n;i++){
   const k=i/n,X=x0+(x1-x0)*k,Z=y0+(y1-y0)*k+4*k*(1-k)*bend;
   wire(x,y,X,Z,color);x=X;y=Z;
  }
 }
 bind(world);
 wash(0,0,W,Y,['#060e24','#163459','#355376','#164464','#0b1329']);
 glow(470,98,250,250,'#398694',.96);
 glow(328,169,180,90,'#843748',.41);
 // Halo with a slightly uneven lunar surface, cut by strips of low cloud.
 c.save();c.beginPath();c.arc(472,108,65,0,2*PI);c.clip();
 wash(400,41,144,135,['#fff7e2','#cefcf6','#75cde1','#65aec2']);
 for(let i=0;i<900;i++)r(405+rand()*133,44+rand()*116,rand()*5,rand()*3,rand()<.7?'#5395aa0f':'#fff9cb21');
 c.restore();glow(472,108,107,107,'#3f9cc4',.55);
 for(let i=0;i<80;i++){
  const x=300+rand()*340,y=14+rand()*150;
  r(x,y,rand()*110,rand()*4,'#0c29440b');
 }
 for(let i=0;i<35;i++){
   let x=327+rand()*281,y=72+rand()*96;
   for(let j=0;j<8;j++)r(x+j*4,y-2+rand()*5,10+rand()*70,1+rand()*3,'#1850770d');
 }
 for(let i=0;i<3;i++){
  for(let x=-9;x<645;){
   const w=6+rand()*(i?30:12), y=70+i*38+rand()*72+max(0,66-abs(x-465));
   const col=['#356281','#224660','#132c48'][i];
   r(x,y,w,215,col);
   r(x,y,1,158,'#80dfff60');r(x+2,y-4,w*.55,4,col);r(x+w-5,y-11,1,12,col);
   if(rand()<.32){r(x+5,y-21,1,22,col);if(rand()<.55)flash.push([x+5,y-21]);}
   for(let u=2;u<w-2;u+=3)for(let a=y+3;a<230;a+=4){
    if(rand()<.53)r(x+u,a,1+(i===2),1,rand()<.88?'#7ceafa70':'#ffb471ad');
   }
   if(w>16){r(x+3,y+3,2,34,'#478fa1');if(rand()<.55)r(x+3,y+3,1,33,'#8efcfa');}
   x+=w+rand()*2;
  }
  glow(461,179+i*17,200,68,'#40ccee',.41-i*.06);
 }
 function block(x,y,w,left){
  wash(x,y,w,300-y,['#10223a','#081226','#11182c']);
  r(x, y,w,2,'#41617b');r(x+4,y-4,w*.47,5,deep);
  r(x+(left?w-2:0),y,2,250,'#497e96');
  for(let k=0;k<7;k++){
   const p=x+floor(rand()*w);r(p,y-rand()*38,1,47,deep);r(p-2,y-6,4,6,deep);
  }
  for(let yy=y+5;yy<256;yy+=8){
   r(x,yy,w,6,'#061128');r(x,yy+5,w,1,'#24425b');
   for(let xx=x+3;xx<x+w-4;xx+=5){
    r(xx,yy+1,4,3,rand()<.35?(rand()<.4?'#da825e':'#56a7c5'):'#19304a');
    r(xx,yy+1,4,1,'#05172668')
   }
  }
  r(x+w*.35,y,4,237,deep);r(x+w*.35+3,y,1,230,'#31516a');
  for(let k=0;k<4;k++){
    const X=x+3+floor(rand()*(w-8));
    r(X,y+25,2,125,black);r(X,y+25,1,120,'#384e64');
  }
 }
 for(const a of [[0,6,61],[59,78,65],[161,75,61],[220,123,72],[266,35,25],[278,80,40],[306,107,35],[335,146,23],[590,22,52],[570,92,23],[547,123,36]])block(...a,a[0]<380);
 // Air-conditioning towers, horizontal rails, the red aviation mast.
 for(const [x,y] of [[372,34],[563,63],[258,20]]){
   for(let i=0;i<12;i++){
    const d=2+floor(i/2),h=y+i*13;
    for(const f of [-1,1]){
     wire(x+d*f,h,x+(d+1)*f,h+13,steel,2);
     wire(x-d*f,h,x+(d+1)*f,h+13,steel);
    }
    r(x-d-2,h,d*2+5,2,steel);if(i%3===1)r(x-d-1,h,2*d+2,1,'#cb544a')
   }
   r(x,y-16,1,18,deep);flash.push([x,y-16]);
 }
 function sign(x,y,txt,sz,col){
   r(x-4,y-6,sz+10,sz*txt.length+12,black);
   r(x-2,y-4,sz+6,sz*txt.length+8,'#193047');
   r(x-1,y-3,sz+4,sz*txt.length+6,'#0c1325');
   c.font='900 '+sz+'px sans-serif';c.fillStyle=col;c.textBaseline='top';
   for(let i=0;i<txt.length;i++)c.fillText(txt[i],x+1,y+i*sz,sz-1);
   glow(x+sz*.5,y+sz*txt.length*.5,sz*2,sz*txt.length,col,.29);
 }
 sign(557,127,'夜行線',12,'#42f4ff');sign(320,116,'夜光',11,'#ff5b83');
 sign(606,30,'中央駅',17,'#ff546b');
 for(const [x,y] of [[335,175],[591,89],[290,50],[503,181],[526,164]]){
   glow(x,y,43,30,'#ff4322',.37);r(x-4,y,11,2,'#ff9b63');r(x,y,5,1,'#fff6c3')
 }
 for(let x=0;x<W;x+=102){
  r(x,177,3,60,deep);r(x-1,181,5,2,deep);r(x-10,179,23,1,deep);
  cable(x,181,x+102,181,4,'#102b45');wire(x,186,x+102,186,'#1b3551');
 }
 // Train carriages. The lighting inside the cars is drawn once.
 bind(cars);
 for(let k=0;k<6;k++){
   const x=k*142;
   r(x-4,12,146,23,'#121724');r(x+9,33,123,8,black);
   r(x,7,140,28,'#353846');r(x+6,4,115,4,'#213445');r(x+13,3,65,2,'#496376');
   wash(x,7,140,28,['#9aa6b1','#384e65','#465363','#1c273a']);
   r(x,9,140,1,'#e29363');r(x,14,140,11,'#111d2e');r(x,27,140,3,'#e16735');
   r(x,28,140,1,'#ffcc84');r(x,32,140,2,steel);
   for(let j=0;j<10;j++){
    const q=x+4+13*j;
    if(j===2||j===7)r(q-2,11,14,23,'#131f2c');
    wash(q,14,10,9,['#fff6d2','#ffb86a','#d16b48']);
    if(rand()<.74){const d=q+floor(rand()*4);r(d,20,4,3,'#512e30');r(d+1,18,2,3,'#512e30')}
    if(j===2||j===7)r(q+4,12,2,21,'#273143');
    else r(q,17,10,1,'#b36f5077')
   }
   if(k===5){
     path('#1a273d',[x+129,7,x+138,7,x+147,26,x+146,34,x+129,35]);
     path('#091321',[x+123,10,x+137,10,x+142,22,x+123,22]);
     r(x+125,12,11,1,hot);r(x+137,25,9,3,'#fffce6');
   }
 }
 bind(rail);
 r(0,222,W,9,black);r(0,223,W,1,'#466477');r(0,220,W,1,'#68849b');
 for(let x=-20;x<W;x+=38){
   wire(x,231,x+18,244,deep,3);wire(x+18,244,x+38,231,deep,3);
   r(x,230,2,16,black);
   r(x+9,227,6,1,'#bc7c60');
 }
 r(0,244,W,4,black);r(0,247,W,1,'#52758a');
 for(let x=18;x<675;x+=133){
   r(x,244,14,44,deep);r(x,246,2,48,'#294764');r(x-8,246,32,6,black);
   r(x-7,253,29,3,steel);
 }
 for(let x=-9;x<W;x+=46){
   const y=258+rand()*14;r(x,y,46,42,deep);
   for(let j=0;j<12;j++)r(x+rand()*43,y+rand()*11,2,1,rand()<.5?icy:hot);
 }
 glow(437,262,206,37,'#28748b',.65);
 bind(roof);
 // Overhead catenary, side posts and the safety barrier.
 for(const a of [[255,-7,630,35,28],[292,-7,620,47,13],[518,-9,630,68,11],[594,32,653,75,10],[39,49,339,5,31],[152,42,447,-9,18]])cable(...a,black);
 for(const x of [301,604]){
   r(x,0,7,291,black);r(x,0,1,290,'#375367');r(x-3,34,13,10,deep);
   for(let y=18;y<280;y+=41){r(x-2,y,11,3,'#162339');r(x-2,y,11,1,'#47607a')}
   wire(x-24,0,x+1,48,black,3);
 }
 for(const [a,b] of [[0,398],[546,640]]){
  r(a,248,b-a,3,black);r(a,248,b-a,1,'#617791');r(a,262,b-a,2,deep);
  for(let i=a;i<b;i+=16)r(i,248,2,43,black);
  r(b-4,248,4,42,black);r(a,248,4,42,black)
 }
 for(const x of [401,545]){r(x,267,5,24,black);r(x,265,5,2,hot);glow(x+2,266,13,12,'#ff6235',.4)}
 r(0,288,W,4,'#0e1825');r(270,290,370,1,'#597384');
 // Foreground platform number with a cold fluorescent header.
 r(574,88,48,40,black);r(576,90,44,36,steel);r(577,91,42,34,'#111e2b');
 r(578,94,40,1,'#4dc8de');r(577,90,42,2,icy);
 c.fillStyle='#dce9e1';c.font='bold 27px monospace';c.fillText('07',581,118);
 glow(598,92,33,12,'#4de2ff',.4);
 const rain=Array.from({length:380},()=>[rand()*W,rand()*H,rand(),rand()]);
 const pits=Array.from({length:180},()=>[rand()*W,rand()*67,rand()*20+3,rand()]);
 const ripples=Array.from({length:48},()=>[rand()*W,rand()*65,rand(),.8+rand()]);
 const fog=sheet();
 bind(fog);wash(0,0,428,H,['#040817f7','#060917e5','#070d1cc9','#070e1c9e','#07112600'],true);
 wash(0,0,W,70,['#040b1c9a','#080f1800']);wash(0,312,W,48,['#0c122300','#060917c7']);
 // Hand-authored pixel silhouette. Hair roots stay at the tie; each lock
 // accumulates the phase of the wind travelling from the head to the tip.
 function runner(t){
  const X=469,J=round(.58*sin(2.6*t));c.save();c.translate(X,288);
  const ink='#060d1a',shade='#11223c',navy='#142c49',edge='#406889',hi='#93bccc',hair='#859db8',lit='#d5f5f7';
  const p=(cl,...a)=>path(cl,a);
  // Boots and knees. Weight on the right foot.
  p(ink,-12,-97,11,-89,5,-67,-6,-43,-12,-29,-22,-7,-18,-3,-19,1,-40,1,-38,-3,-32,-7,-28,-25,-25,-48,-24,-67);
  p(navy,-12,-95,0,-87,-23,-46,-31,-7,-29,-36,-25,-56,-23,-74);
  p(edge,-21,-78,-14,-88,-23,-60,-26,-49,-25,-61);
  p(icy,-23,-59,-16,-83,-14,-84,-22,-57);
  p('#324055',-24,-46,-12,-42,-18,-28,-23,-12,-32,-10,-28,-32);
  p(hi,-26,-45,-20,-45,-26,-27,-31,-14,-32,-18);
  p(ink,1,-87,15,-88,21,-66,22,-46,28,-9,40,-3,40,1,17,1,15,-9,11,-41,3,-56,-4,-73);
  p(shade,16,-88,20,-63,20,-47,15,-48,10,-74);
  p('#33465e',13,-44,22,-46,25,-17,23,-10,18,-14);
  p(hi,20,-45,22,-47,27,-13,25,-10);
  p(icy,18,-80,19,-76,22,-53,21,-49);
  wire(20,-44,14,-42,hi);wire(-28,-42,-18,-40,hi);wire(29,-8,38,-3,hi);
  r(-39,-1,20,2,ink);r(18,-1,22,2,ink);r(25,-4,10,1,edge);
  p(ink,-8,-123,7,-119,13,-105,17,-86,7,-74,-12,-77,-23,-72,-21,-91,-15,-105);
  p(navy,-11,-112,-5,-109,0,-90,-10,-82,-18,-82,-20,-85);
  p('#233e61',-9,-117,3,-106,10,-93,2,-87,-12,-96);
  wire(-19,-91,-15,-102,icy,1);
  // Offside arm, at rest.
  p(ink,-25,-137,-15,-126,-22,-111,-33,-86,-31,-80,-35,-74,-42,-77,-42,-85,-37,-106);
  p('#2c4464',-34,-106,-29,-104,-39,-86,-41,-87);
  p(hi,-36,-106,-32,-105,-40,-87,-42,-86);
  c.translate(0,J);
  // Wind-blown tails with a lit contour and a loose lower strand.
  for(let j=0;j<7;j++){
   let a=[],b=[];
   const L=101-j*4+12*sin(j*12),f=(u)=>sin(4.7*u+j*.45-3*t)*u*5+sin(9*u-t*4+j*.2)*u*3;
   for(let i=0;i<=40;i++){
    const u=i/40,xx=-10-L*u,yy=-165+(14+j*5)*u-14*sin(PI*u)+7*sin(u*5.5+j*.34)+f(u);
    const w=1+sin(PI*u)*(j===6?0:4);
    a.push(xx,yy-w);b.unshift(xx,yy+w);
   }
   path([lit,hair,'#6084a2','#324d6a','#2d425e','#10233e',hi][j],a.concat(b));
  }
  // Cropped ivory armour and flash of red on the near shoulder.
  p(ink,-8,-151,10,-150,23,-138,23,-119,12,-117,8,-111,-10,-108,-17,-116,-30,-118,-29,-133,-21,-141);
  p('#526583',-25,-138,-11,-146,4,-145,17,-139,4,-117,-9,-114,-15,-120,-22,-120);
  p('#adc4d2',-28,-135,-14,-145,-8,-143,-13,-134,-23,-128,-26,-120,-30,-119);
  p(lit,1,-145,8,-147,17,-142,23,-137,21,-126,17,-134,10,-134);
  p('#273954',-14,-139,-2,-143,9,-139,4,-126,-7,-119,-12,-127);
  p(ink,-11,-136,4,-139,4,-132,-4,-124);
  p('#698eac',-13,-121,-9,-114,6,-118,4,-113,-9,-110,-16,-119);
  wire(-7,-133,-1,-134,icy,2);wire(-6,-130,-1,-131,icy);
  p(ink,14,-138,22,-135,26,-114,32,-91,39,-82,33,-74,25,-78,20,-90,15,-108,10,-124);
  p('#24517a',22,-130,25,-117,32,-94,26,-92,21,-106);
  p('#7d1826',13,-131,22,-133,24,-123,14,-119);
  p('#f13535',16,-131,23,-133,25,-123,20,-122);
  wire(23,-132,25,-124,'#ff7851');wire(25,-120,32,-95,icy);
  p(hi,31,-94,34,-87,26,-84,25,-90);
  p('#1b3356',14,-109,19,-109,20,-99,14,-102);
  p(ink,-15,-107,12,-108,15,-102,-14,-100);
  r(-9,-106,7,5,edge);r(6,-107,8,4,'#53718e');r(-16,-108,6,12,'#233650');
  // Head in three-quarter rear view. Bangs pass over the eyes.
  p(ink,-9,-163,9,-166,12,-150,6,-144,-10,-144);
  p('#b98780',7,-169,17,-166,18,-156,20,-153,17,-152,16,-146,12,-146,6,-151);
  p('#ffddbf',17,-158,20,-153,17,-152,16,-147,15,-147);
  p('#405876',-15,-153,-16,-167,-10,-177,-3,-182,9,-181,16,-176,20,-167,21,-154,15,-157,10,-148,9,-155,5,-151,1,-145,-11,-150);
  p(hair,-16,-164,-12,-175,-4,-181,9,-181,17,-174,21,-159,16,-161,13,-155,8,-151,11,-167,5,-159,0,-157,3,-168,-7,-159,-5,-164,-16,-159);
  p('#c6dbea',-16,-168,-10,-177,0,-182,10,-181,17,-175,21,-166,14,-170,17,-163,9,-171,5,-167,5,-172,-11,-166,-7,-170);
  p('#fff9ed',-14,-173,-5,-181,7,-182,14,-179,20,-170,11,-176,0,-177);
  p('#6888a2',-7,-160,2,-166,-3,-154,-7,-150,-15,-151);
  wire(-13,-165,-17,-157,'#e73f38',3);r(-15,-164,3,4,'#ff8153');
  wire(0,-146,9,-148,ink,3);wire(-9,-146,-11,-141,ink,2);
  // Light blade held low.
  glow(68,-55,64,46,'#076dc7',.29);
  wire(23,-89,53,-68,black,4);wire(38,-79,48,-72,hi,2);wire(42,-69,51,-81,black,4);
  wire(49,-73,108,-27,'#153460',5);
  wire(49,-73,109,-27,'#048cff',4);wire(49,-73,109,-27,'#5ce5ff',3);wire(49,-73,108,-28,'#e5ffff',2);
  for(let j=0;j<9;j++)glow(51+j*7,-72+j*5.45,19,18,'#008bff',.32);
  glow(50,-72,29,14,'#19afff',.53);glow(50,-72,24,1.4,'#73fcff',.74);
  c.restore()
 }
 function paint(t){
  bind(surface);c.drawImage(world,0,0);
  for(let i=0;i<flash.length;i++){
   const [x,y]=flash[i];if(sin(t*3.1+i*4)>.09){r(x,y,2,1,'#ff5a42');glow(x+1,y,8,8,'#ec162e',.7)}
  }
  const head=555+((t*106+570)%1590)-570;
  c.drawImage(cars,round(head)-856,183);
  if(head<800){glow(head-3,208,57,31,'#ff9647',.7);glow(head-3,208,70,3,'#ffdf95',.88);glow(head+24,208,50,12,'#f9a565',.32)}
  glow(min(478,head-109),205,223,51,'#ff7624',.26);
  c.drawImage(rail,0,0);c.drawImage(roof,0,0);runner(t);
  bind(mirror);c.save();c.translate(0,Y);c.scale(1,-1);c.drawImage(surface,0,0);c.restore();
  bind(surface);
  r(0,Y,W,70,'#091328');
  c.globalAlpha=.46;
  for(let y=0;y<70;y++){
   const k=sin(y*66.2+t*2.2)*.39+sin(t*1.6+y*82.7)*.61;
   c.drawImage(mirror,0,min(74,max(0,round(y+k*2))),W,1,round(k*(2+y*.12)),Y+y,W,1);
  }
  c.globalAlpha=1;
  for(const [x,y,w,k] of pits)r(x,y+Y,w,1,k>.6?'#060f206e':'#88c8ff15');
  for(const [x,y,s,v] of ripples){
   const u=(s+t*v)%1;
   if(u>.65)continue;
   c.strokeStyle='rgba(132,204,255,'+(.46-u*.6)+')';c.beginPath();c.ellipse(round(x),round(Y+y),u*17+1,u*3+.1,0,0,PI*2);c.stroke();
  }
  for(const [x,y,a,b] of rain){
   const z=(y+t*(86+a*120))%H,l=2+round(7*a),u=x-z*.19;
   wire(u+50,z,u+50-l*.19,z+l,b>.85?'#b4e7ff53':'#76c8fc26')
  }
  c.drawImage(fog,0,0);
  const out=canvas.getContext('2d');out.imageSmoothingEnabled=false;out.drawImage(surface,0,0,canvas.width,canvas.height);
 }
 return {paint}
}
G.Departure={build}
})(globalThis);
