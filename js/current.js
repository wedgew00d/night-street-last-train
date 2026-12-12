// LAST TRAIN 0.6 • all of the following is render state. Clocked by simulation steps,
// independent of the number of renderer invocations and of the game's random stream.
(function(G){
'use strict';
const PI=Math.PI,TWO=PI*2,cos=Math.cos,sin=Math.sin,clamp=x=>Math.min(1,Math.max(0,x));
const cyan=[.13,.84,1.34],blue=[.07,.34,1.23],indigo=[.39,.16,1.03],ice=[.86,1.29,1.57],
      hot=[1.62,.41,.053],gold=[1.82,.94,.32],warm=[1.47,.176,.028],steel=[.078,.116,.177];
const blend=(a,b,k)=>[a[0]+k*(b[0]-a[0]),a[1]+k*(b[1]-a[1]),a[2]+k*(b[2]-a[2])];
function clock(Y,floor){
 let seed=785219,serial=0,age=0,dashTime=0;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const state={spray:[],waves:[],track:[],history:new WeakMap(),custom:new WeakMap(),step,event,reset,
   get age(){return age;},get dashTime(){return dashTime;}};
 const particles=state.spray,waves=state.waves,track=state.track;
 function reset(){waves.length=particles.length=track.length=0;state.history=new WeakMap();dashTime=0;}
 function wave(type,x,y,f,life,big=false){
  if(waves.length>=24)waves.shift();
  const o={type,x,y,f,t:0,life,big,id:serial++};waves.push(o);return o;
 }
 function add(k,x,y,z,vx,vy,vz,life,r,c){
  if(particles.length>=360)return;
  const d={k,x,y,z,vx,vy,vz,life,max:life,r,c,bounced:false,spin:rand()*TWO};
  particles.push(d);return d;
 }
 function droplets(x,y,f,n,speed){
   for(let i=0;i<n;i++){
     const a=f||((i&1)?1:-1),v=(.39+rand()*.84)*speed;
     add('water',x+rand()*3,y+.3,2+rand()*4,a*v,rand()*(1.1+speed*.5),rand()*1.8-.6,
          9+(rand()*12|0),.24+rand()*.38,rand()>.53?ice:cyan);
   }
 }
 function event(e,p){
   const x=e.x,h=Y-e.y,f=e.face||p.face;
   switch(e.t){
    case 'respawn':case 'die':reset();return false;
    case 'hit':case 'cut':case 'kill':{
      const dead=e.t==='kill',cut=e.t==='cut',big=e.heavy||false;
      // A kill and its contact can occur on the same tick. Keep just one flash.
      const last=waves[waves.length-1];
      if(dead&&last&&last.type==='hit'&&last.t===0&&Math.abs(last.x-x)<16){
        last.burst=true;last.life=last.big?20:16;
      }else wave(e.t,x,h,f,cut?10:big?16:12,big);
      const n=dead?14:cut?8:big?17:11;
      for(let i=0;i<n;i++){
       let a=(rand()-.44)*(dead?4.95:3.06);
       if(!dead&&i%4===0)a+=PI;
       const v=(1.33+rand()**1.37*6.5)*(big?1.22:1);
       const col=dead?(i%3?hot:gold):cut?cyan:i%3?gold:ice;
       add('spark',x,h,8+rand()*5,cos(a)*f*v,sin(a)*v*.84+.94,(rand()-.4)*2.55,8+(rand()*15|0),.31+rand()*.45,col);
      }
      if(dead)for(let i=0;i<6;i++){
        add('chip',x,h,8,(rand()-.41)*f*6,.7+rand()*3.65,rand()*2-1,21+(rand()*13|0),.75+rand()*1.1,i%2?hot:warm);
      }
      return true;
    }
    case 'dash':case 'airdash':
      wave(e.t,x-f*4,h+10,f,12);
      if(e.t==='dash')droplets(x-f*4,h,-f,14,3.1);
      return true;
    case 'land':case 'jump':case 'kick':
      if(e.t!=='kick'){droplets(x,h,0,e.t==='land'?16:7,2.4);wave('puddle',x,h,1,15);}
      return e.t!=='kick';
    case 'charged':wave('ready',x,h,f,15,true);return true;
    case 'slash':if(e.id==='charge')wave('release',x,h+16,f,17,true);return false;
    default:return false;
   }
 }
 function step(p,A){
   age++;
   for(let i=waves.length-1;i>=0;i--){const w=waves[i];if(++w.t>w.life)waves.splice(i,1);}
   for(let i=particles.length-1;i>=0;i--){
     const d=particles[i],gravity=d.k==='chip'?.265:d.k==='mist'?.003:d.k==='water'?.28:.158;
     const py=d.y;
     if(d.k==='charge'){d.x+=p.x-d.lastX;d.y+=d.lastY-p.y;d.lastX=p.x;d.lastY=p.y;}
     d.x+=d.vx;d.y+=d.vy;d.z+=d.vz;
     d.vx*=.947;d.vy=d.vy*.962-gravity;d.vz*=.925;
     const g=floor(d.x,py)+.32;
     if(d.y<g&&d.vy<0&&py>=g-.25){
       if(d.bounced||d.k==='water')d.life=0;
       else{d.bounced=true;d.y=g;d.vy*=-.4;d.vx*=.75;d.life=Math.min(d.life,10);}
     }
     if(--d.life<1||d.y<-.2)particles.splice(i,1);
   }
   const dash=!p.dead&&!p.stun&&(p.dashT>0||p.airDashT>0||(!p.ground&&p.airFast));
   for(const v of track)v.t++;
   if(track.length&&(track[0].t>14||Math.abs(track[0].x-p.x)>80))track.shift();
   if(dash){
     const active=track.at(-1);
     if(active&&(active.face!==p.face||Math.abs(active.x-p.x)>14||active.t>2))track.length=0;
     const y=Y-p.y;
     if(!active||active.x!==p.x||y!==active.y){
       const v=++dashTime;
       track.push({x:p.x,y,face:p.face,t:0,index:v,ground:p.ground});
       if(p.ground&&v%2===0)droplets(p.x-p.face*5,y,-p.face,3,2.25);
       if(v%2===1)add('mist',p.x-p.face*(6+rand()*6),y+4+rand()*13,-3,-p.face*(1+rand()),.1+rand()*.33,rand()*.4,10,.47,cyan);
     }
   }else dashTime=0;

   for(const a of A.arcs){
     if(!a.live||Math.abs(a.to-a.from)<.005)continue;

     const x=a.x+a.face*a.sx,y=Y-a.y-a.sy+1;
     let path=state.history.get(a);
     if(!path){path={x,y,last:a.from,age:0};state.history.set(a,path);}
     // A sample at the actual swing, never another burst on a frozen hit frame.
     if(path.last!==a.to){
       const count=Math.ceil(Math.abs(a.to-path.last)*(a.heavy?5.3:2.1));
       for(let i=0;i<count;i++){
          const u=(i+.25+rand()*.5)/count,theta=path.last+(a.to-path.last)*u;
          const radius=a.reach*(.83+.22*rand()),sign=Math.sign(a.to-a.from);
          const tx=x+a.face*cos(theta)*radius,ty=y-sin(theta)*radius;
          if(ty<floor(tx)+.22)continue;
          add('mist',tx,ty,3+rand()*3,(-sin(theta)*sign*.93+cos(theta)*.46)*a.face,-cos(theta)*sign*.85-sin(theta)*.3,rand()-.4,6+Math.floor(rand()*8),.26+rand()*.39,rand()<.5?cyan:ice);
       }
       // A grounded swing intersects the deck before reaching its nominal radius.
       // Spray begins at that intersection and moves in the direction of the stroke.
       const down=sin(a.to),reach=a.reach;
       if(!path.touch&&down>.1&&p.ground&&!a.thrust&&y-down*reach<floor(x)+1){
         const at=x+a.face*cos(a.to)*Math.min(reach,(y-floor(x)-.56)/down);
         if(floor(at)===floor(x)){
           path.touch=true;
           droplets(at,floor(at)+.25,a.face,a.heavy?18:9,a.heavy?4.9:3.8);
           wave('skim',at,floor(at)+.36,a.face,9);
         }
       }
       path.last=a.to;
     }
     path.age++;
   }

   if(p.charge>13&&!p.dead&&age%2===0){
     const q=rand()*TWO,r=18+rand()*14;
     const shot=add('charge',p.x+cos(q)*r,Y-p.y+15+sin(q)*r,-2,-cos(q)*r*.07,-sin(q)*r*.07,0,13,.44,cyan);
     if(shot){shot.lastX=p.x;shot.lastY=p.y;}
   }
 }
 return state;
}
// One premultiplied triangle batch for the actor's wake, contact flashes and saber.
// The same mesh participates in the planar reflection. No extra screen-space render target.
function build(T,S,Y){
 const vfx=clock(Y,S.level.floor),echo=G.DashEcho.build(T);
 const capacity=16384,xy=new Float32Array(capacity*3),tint=new Float32Array(capacity*4),
       shape=new Float32Array(capacity*4),idx=new Uint16Array(capacity*3);
 const geo=new T.BufferGeometry();
 for(const [name,data,n] of [['position',xy,3],['aTint',tint,4],['aProfile',shape,4]]){
   geo.setAttribute(name,new T.BufferAttribute(data,n).setUsage(T.DynamicDrawUsage));
 }
 geo.setIndex(new T.BufferAttribute(idx,1).setUsage(T.DynamicDrawUsage));
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,
  blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
  uniforms:{tEcho:echo.planes,uEchoStep:echo.texel,uBanks:echo.banks,uFoot:{value:new T.Vector2()}},
  vertexShader:`
   attribute vec4 aTint,aProfile;
   varying vec4 tone,pr;varying vec2 world;
   void main(){
     world=position.xy;tone=aTint;pr=aProfile;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec4 tone,pr;varying vec2 world;
   uniform vec2 uFoot;
   ${G.DashEcho.glsl}
   float sat(float v){return clamp(v,0.,1.);}
   void main(){
    float u=pr.x,v=pr.y,k=pr.z, s=pr.w;
    float a=tone.a;
    vec3 c=tone.rgb;
    if(k>4.5){
      vec4 ghost=echoInk(pr.xy,k-5.,s,c,a);
      if(ghost.a<.004)discard;
      gl_FragColor=ghost;return;
    }
    if(k>1.5){
      // Profile in blade coordinates. The bright cutting edge does not share the inner falloff.
      float t=abs(v);
      float w=max(fwidth(v)*.48,.015);
      float ink=.5+.5*sin(116.*u+s*23.+sin(u*42.)*2.);
      float edge=.57+.021*sin(u*33.+s);
      float r=v-edge;
      float core=1.-smoothstep(.008,.097+w,abs(r));
      float under=1.-smoothstep(.0,.35+w,abs(r+.15));
      float film=smoothstep(-.98,-.28,v)*(1.-smoothstep(.29,.65,v));
      float rib=1.-smoothstep(.0,.036+w,abs(v+.29+.099*sin(u*11.+s)));
      float cut=smoothstep(.13,.78,ink)*smoothstep(.13,.7,u);
      float wave=smoothstep(.6,1.,sin(v*18.+9.*u+sin(31.*u)*.4));
      float halo=1.-smoothstep(.01,.46,t-.53);
      float beam=core*1.12+under*.63;
      vec3 rim=mix(vec3(.043,.24,.92),vec3(.027,.91,1.31),smoothstep(-.64,.48,v));
      vec3 base=mix(rim,c,.28);
      if(k>2.5)base=mix(vec3(.49,.048,1.18),vec3(.125,.76,1.31),smoothstep(-.31,.68,v));
      c=base*(.09*halo+.34*film+.23*film*wave+.54*under+.21*rib*(.4+cut));
      c+=vec3(.85,1.1,1.18)*core+vec3(.07,.39,.57)*beam;
      c*=a;
      a*=min(.97,.72*film+.81*under+.04*halo+rib*.27+core);
    }else if(k>.5){
      float d=dot(pr.xy,pr.xy);
      float g=max(0.,1.-d);
      c*=a*g*g*g; a*=g*g*.19;
    }else{
      float f=(1.-smoothstep(.25,1.,abs(v)));
      c*=a*f;
      a*=f*s;
    }
    float protect=1.-.68*(1.-smoothstep(.57,1.,length((world-uFoot-vec2(0.,15.))/vec2(9.,17.))));
    gl_FragColor=vec4(c*protect,a*protect);
   }`});
 const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=21;S.scene.add(mesh);
 let v=0,i=0;
 function vertex(x,y,z,rgb,k,u,b,profile,w){
   const n=v++,j=n*3,o=n*4;
   xy[j]=x;xy[j+1]=y;xy[j+2]=z;
   tint[o]=rgb[0];tint[o+1]=rgb[1];tint[o+2]=rgb[2];tint[o+3]=k;
   shape[o]=u;shape[o+1]=b;shape[o+2]=profile;shape[o+3]=w;
 }
 function quad(){
   const a=v-4;
   idx[i++]=a;idx[i++]=a+1;idx[i++]=a+2;
   idx[i++]=a+2;idx[i++]=a+1;idx[i++]=a+3;
 }
 function pair(x,y,z,dx,dy,rgb,a,u,profile=0,w=.32){
   vertex(x-dx,y-dy,z,rgb,a,u,-1,profile,w);
   vertex(x+dx,y+dy,z,rgb,a,u,1,profile,w);
 }
 function safe(n){return v+n<=capacity&&i+n*3<=idx.length;}
 function flare(x,y,z,rx,ry,c,a){
   if(!safe(4)||a<=.003)return;
   pair(x-rx,y,z,0,ry,c,a,-1,1);pair(x+rx,y,z,0,ry,c,a,1,1);quad();
 }
 function stroke(x,y,z,dx,dy,width,c,power,alpha=.26){
   if(!safe(6)||power<=.002)return;
   const m=width/Math.max(.1,Math.hypot(dx,dy)),a=-dy*m,b=dx*m;
   pair(x,y,z,a*.16,b*.16,c,0,0,0,alpha);
   pair(x+.22*dx,y+.22*dy,z,a,b,c,power,.22,0,alpha);quad();
   pair(x+dx,y+dy,z,a*.025,b*.025,c,0,1,0,alpha);quad();
 }
 function loop(x,y,z,rx,ry,angle,span,tilt,width,c,gain,offset=0){
  const count=Math.ceil(Math.abs(span)*6)+4;
  if(!safe(count*2+2))return;
  for(let j=0;j<=count;j++){
    const f=j/count,h=angle+span*f,u=rx*cos(h),b=ry*sin(h);
    const w=width*(.27+.73*sin(f*PI)),g=gain*(.19+.81*sin(f*PI));
    pair(x+u*cos(tilt)-b*sin(tilt),y+b*cos(tilt)+u*sin(tilt),z+offset*sin(h),w*cos(h+tilt),w*sin(h+tilt),c,g,f);
    if(j)quad();
  }
 }
 function blade(a,angleSeed){
   const path=vfx.history.get(a);
   const span=a.to-a.from;
   if(!path||Math.abs(span)<.018||!safe(1060))return;
   const id=a.key.id,heavy=a.heavy,full=id==='charge',air=id==='air',dash=id==='dash';
   const ox=a.x+a.sx*a.face,oy=Y-a.y-a.sy+1;
   const fade=a.live?0:a.fade/10,gain=(1-fade)**1.6;
   if(a.thrust){
     const u=a.u||0,dist=a.reach*(1-(1-u)**3)+6;
     if(u<=0)return;
     for(let j=-1;j<=1;j++){
       stroke(ox+a.face*(dist+3),oy-2,4,-a.face*(dist-4),j*5,1.2+(j===0?1.4:0),j===0?ice:cyan,gain*.97);
       if(j)stroke(ox+a.face*dist,oy-2,5,-a.face*17,j*12,.91,cyan,gain);
     }
     flare(ox+a.face*dist,oy-2,5,12,3,ice,.7*gain);
     return;
   }
   const n=Math.max(24,Math.ceil(Math.abs(span)*21));
   const seed=angleSeed+(.25*path.age+fade*3);
   const lead=clamp(Math.abs(span)*1.9);
   const start=fade*.81;
   const dx=clampRange(path.x-ox,-22,22)*(dash?.82:.46);
   const dy=clampRange(path.y-oy,-18,18)*.46;
   // The outer rim passes through the moving point of the blade. Older sections
   // retain part of the shoulder displacement as the player moves through the swing.
   for(let l=0;l<(heavy?5:4);l++){
     const segments=l===0?n:Math.ceil(.69*n);
     for(let j=0;j<=segments;j++){
       const t=j/segments,h=t*(1-start)+start,theta=a.from+span*h;
       const q=1-t,bow=Math.pow(Math.max(.0001,sin(PI*t)),.52);
       const w=(.52+bow*(heavy?12.5:dash?10.8:8.1)*(.34+.75*t))*(1-.73*fade)*lead;
       const cs=a.face*cos(theta),sn=-sin(theta),originX=ox+dx*q,originY=oy+dy*q;
       let radius=a.reach-.57*w+.55+Math.sin(h*PI)*(dash?2.6:1.3);
       let r=w,opacity=gain*lead*(.46+.54*bow)*smooth(t*8)*(.54+.46*smooth(q*20));
       let color=full?indigo:id==='s2'?cyan:blue;
       if(l!==0){
         const d=l===1?2.9: l===2?-6.4:l===3?5.6:-12.4;
         radius+=w*.55+d*bow+sin(h*(13.+l)+seed)*(.34+l*.21)*bow;
         const streak=sin(h*(14.+l*7)+seed*.79+l*3);
         r=bow*(l===1?.58:.4)+.14;
         opacity*=l===1?.86:.69*smooth(1.7*streak+.4);
         color=l===2?ice:l===1?cyan:full?indigo:blue;
       }
       const z=4.3+sn*1.52+(l===0?0:1.4*l);
       const deck=S.level.floor(ox);
       let nx=cs*r,ny=sn*r,x=originX+cs*radius,y=originY+sn*radius;
       // Compress only the lower lobe. The original blade still points to the
       // intersection with the floor. Approach the contact with a curved tangent.
       const end=Math.max(a.from,a.to),clear=originY-deck-.46,drop=sin(end)*a.reach-clear;
       if(theta>0&&end>.1&&drop>0&&clear>1&&S.level.floor(x)===deck){
         const point=clamp(clear/Math.max(.01,sin(end)*a.reach))*a.reach*cos(end);
         const k=smooth(drop/(a.reach*.24)),thetaFloor=theta/end*PI*.5;
         const bx=point+(radius-point)*cos(thetaFloor),by=clear*sin(thetaFloor);
         const mx=originX+a.face*bx,my=originY-by;
         x=x*(1-k)+mx*k;y=y*(1-k)+my*k;
         nx=nx*(1-k)+a.face*r*cos(thetaFloor)*k;
         ny=ny*(1-k)-r*sin(thetaFloor)*(.48+.45*cos(thetaFloor))*k;
       }
       const floor=S.level.floor(x);
       const lx=x-nx,hx=x+nx;
       const ly=Math.max(floor+.16,y-ny),hy=Math.max(floor+.16,y+ny);
       const mask=smooth((y+1.7-floor+Math.abs(ny))/2);
       vertex(lx,ly,z,color,opacity*mask,t,-1,l===0?(full?3:2):0,l===0?seed:.27);
       vertex(hx,hy,z,color,opacity*mask,t, 1,l===0?(full?3:2):0,l===0?seed:.27);
       if(j)quad();
     }
   }
   const x=ox+a.face*cos(a.to)*a.reach,y=oy-sin(a.to)*a.reach;
   if(y>S.level.floor(x)+1.2){
     flare(x,y,5,full?12:7,4,icy,gain*lead*.53);
     if(heavy)stroke(x-12,y,5,27,1,.55,ice,gain*.8);
   }
 }
 function smooth(t){t=clamp(t);return t*t*(3-2*t);}
 function clampRange(x,a,b){return Math.min(b,Math.max(a,x));}
 const icy=[.34,.99,1.39];
 function wake(){
  const a=vfx.track;
  if(a.length<2||!safe(210))return;
  const end=a.at(-1),f=end.face;
  // Braided slipstream behind the torso, split into bright and dark strands.
  for(let j=0;j<6;j++){
    for(let k=0;k<a.length;k++){
      const p=a[k],u=k/(a.length-1),life=clamp(1-p.t/15);
      const z=j===5?1:-1-j*.52;
      const d=[4.6,10.3,15.5,12.9,17.,1.5][j];
      const b=sin(p.index*.29+j*3.92)*.94+(1-u)*1.31*sin(u*4.6+j*.77);
      const y=p.y+d+b*(j===5?.27:1);
      const w=[.79,2.58,.88,.51,.36,.57][j]*(.17+.88*sin(PI*u*.92));
      const c=j===1?blue:j<3?cyan:j===3?ice:icy;
      const k0=[.74,.64,.89,.77,.4,.62][j]*(j===5&&!p.ground?.2:1);
      const x=p.x-f*(j===1?4:7+j);
      pair(x,y,z,0,w,c,k0*life*life*smooth(4*u),u,0,.36);
      if(k)quad();
    }
  }
  flare(end.x-f*6,end.y+11,-3,23,8,blue,.33*clamp(1-end.t/8));
 }
 // Accent pass, v0.7.1. All samples come from the existing fixed-step clocks.
 // Nothing is spawned here, even if the same frame is painted again in pause.
 const violet=[.51,.23,1.39],frost=[.58,1.06,1.52];
 function pin(x,y,z,c,size,gain){
   flare(x,y,z,2.32*size,.32*size,c,.96*gain);
   flare(x,y,z,.24*size,1.17*size,ice,.86*gain);
 }
 // A curved sliver. Centre and edge have different widths and falloffs.
 function fin(x,y,z,dx,dy,bend,w,c,g){
   if(!safe(24)||g<.015)return;
   const inv=1/Math.max(.1,Math.hypot(dx,dy)),nx=-dy*inv,ny=dx*inv;
   for(let j=0;j<12;j++){
     const t=j/11,q=4*t*(1-t),r=w*q*(1.34-t);
     pair(x+dx*t+nx*bend*q,y+dy*t+ny*bend*q,z,nx*r,ny*r,c,q*g,t,0,.35);
     if(j)quad();
   }
 }
 function edgeAccents(a){
   const path=vfx.history.get(a),span=a.to-a.from;
   if(!path||Math.abs(span)<.045)return;
   const f=a.face,x=a.x+f*a.sx,y=Y-a.y-a.sy+1;
   const fade=a.live?0:a.fade/10,gain=clamp(Math.abs(span)*1.7)*(1-fade)**1.32;
   const phase=path.age+fade*10,full=a.key.id==='charge',count=full?5:3;
   if(a.thrust){
     const tip=a.reach*(1-(1-a.u)**3)+6;
     if(tip<12)return;
     for(let s of [-1,1]){
       const h=8.3+sin(phase*.4+s)*1.6;
       fin(x+f*tip,y-2+s*1.3,2,-f*(tip-9),s*h,f*s*4.3,1.01,cyan,gain);
       fin(x+f*(tip-1),y-2+s*2.6,-2,-f*(tip*.51),s*h*1.18,f*s*2.7,.78,violet,.76*gain);
       loop(x+f*(tip*.6),y-2,-2,4,h*1.44,s*1.6+phase*.28,2.28,-.36*f,.64,frost,gain*.96,6);
     }
     pin(x+f*tip,y-2,4,cyan,4.6,gain);
     return;
   }
   // Satellite arcs peel off behind the moving blade. Leave a dark gap
   // around its white rim, and dissolve the satellites before the deck.
   const sign=Math.sign(span),radius=a.reach;
   for(let k=0;k<count;k++){
     const outside=k!==1,side=outside?1:-1;
     const h0=[.04,.16,.45,.07,.59][k],h1=[.75,.89,.99,.41,.94][k];
     const base=[8,-12,10,15,18][k],clr=k===1?icy:k===2?frost:violet;
     if(!safe(46))break;
     for(let j=0;j<=22;j++){
       const t=j/22,u=h0+(h1-h0)*t,theta=a.from+span*(fade*.59+(1-fade*.59)*u);
       const nx=f*cos(theta),ny=-sin(theta),b=sin(PI*t);
       const r=radius+base+side*((1-t)*(k===2?8:6)+fade*8+sin(t*4+phase*.27+k)*1.4);
       const xx=x+r*nx-f*(1-u)*(a.key.id==='dash'?10:2),yy=y+r*ny;
       const m=gain*smooth((yy-S.level.floor(xx)-.3)/4)*(.69+.31*b);
       const w=(k===0?1.47:k===1?.72:.64)*b*(a.heavy?1.37:1);
       pair(xx,yy,-1-k*.45,nx*w,ny*w,clr,m*b*(k===1?.76:1.13),t,0,.32);
       if(j)quad();
     }
   }
   // Stagger the accents by angular distance swept. Detached facets move
   // tangentially, then drift away from the blade on the way out.
   const n=full?19:a.heavy?14:10;
   for(let k=0;k<n;k++){
     const h=(k+.44+.21*sin(k*37))/n,ph=k*2.399;
     const t=clamp((1-h)*Math.abs(span)*.61+.74*fade);
     const angle=a.from+span*h+sign*t*.25;
     const r=radius+5+(5+sin(ph)*4)+t*(7+4*cos(ph));
     const nx=f*cos(angle),ny=-sin(angle);
     const px=x+r*nx,py=y+r*ny;
     const g=gain*smooth((py-S.level.floor(px)-.35)/6)*(.86+.14*cos(ph));
     if(g<.026)continue;
     const len=(5+4*sin(ph))*(a.heavy?1.54:1.22);
     const dx=-sign*f*ny*len+nx*2.3,dy=sign*f*nx*len+ny*2.3;
     stroke(px,py,2,dx,Math.max(dy,S.level.floor(px)-py+.28),.4+.32*(k%3===0),k%2?cyan:ice,g);
     if(k%4===1)pin(px,py,2,frost,1.6,g);
   }
 }
 function streamAccents(){
   const a=vfx.track;
   if(a.length<2)return;
   const p=a.at(-1),f=p.face,air=!p.ground,launch=clamp((a.length-1)*.34);
   const gain=launch*(1-clamp(p.t/10))**2;
   if(gain<.01)return;
   const x=p.x-f*7,y=p.y;
   // Separate the high wake from the low one. The character and everything
   // ahead of the leading foot stay clear, even on a sustained auto-dash.
   const t=p.index*.38;
   for(let k=0;k<4;k++){
     const s=k%2?-1:1,top=s>0,swirl=sin(t+k*2.32);
     const dy=top?10.6+swirl*3:air?-12+swirl*4:-2+swirl;
     const z=-2-k*.63,yy=y+(top?15:air?7:4),xx=x-f*(3+2*k);
     const len=(k<2?51:34)+6*swirl;
     fin(xx,yy,z,-f*len,dy,f*s*(k<2?-3.4:2.8),k<2?1.2:.84,k<2?cyan:violet,gain*(k<2?.83:1.06));
   }
   for(const v of a){
     const u=v.t/15,h=v.index*2.399;
     const g=gain*(1-u)*(.45+.55*sin(u*PI));
     const x0=v.x-f*(8+u*(9+4*sin(h))),y0=v.y+10+sin(h)*(9+8*u);
     if(y0>S.level.floor(x0)+1.7){
       stroke(x0,y0,-1.6,-f*(8+6*cos(h)),sin(h)*3,.51,v.index%3?icy:violet,g*1.09);
       if(v.index%4===0)pin(x0,y0,-1,ice,1.38,g);
     }
     if(!v.ground||v.index%3||u>.7)continue;
     // Small, staggered sheets of water split off the trailing boot.
     const q=u/.7,rx=v.x-f*(6+13*q),ry=v.y+.45;
     const height=(8+3*cos(h))*sin(q*2.7+.14),r=gain*(1-q);
     fin(rx,ry,1,-f*(5+13*q),height,f*1.83,.92,frost,r);
     stroke(rx-f*(6+13*q),ry+height,2,-f*3.6,1.5,.56,ice,r);
   }
   if(!air){
     flare(x-11*f,y+.56,1,22,1.1,cyan,gain*.95);
     stroke(x,y+.97,1,-f*41,.38,.44,ice,gain*.93);
   }
 }
 function waveAccents(o,fx){
   const {x,y,f,type,id}=o,u=clamp((o.t-1)/o.life),d=1-u,e=1-d*d;
   if((type==='dash'||type==='airdash')&&fx('rush')){
     const r=(type==='dash'?15:20)*e+5;
     for(let k=0;k<2;k++){
       loop(x-f*(5+12*e),y,-4,r*.44,r,k*PI+.16+u*1.2,2.04,-f*.52,.88,k?frost:violet,d*.92,5);
     }
   }else if(type==='skim'&&fx('stroke')){
     for(let k=0;k<6;k++){
       const dx=f*(7+k*4.9)*(.39+e),dy=(5+(k%3)*5)*(.43+e*.86);
       fin(x+dx*e*.36,y+.3,2,dx,dy,f*2.5,.91,k%2?ice:cyan,d*d);
     }
   }else if((type==='hit'||type==='kill'||type==='cut')&&fx('impact')){
     const burst=o.burst||type==='kill',cool=type==='cut';
     for(let k=0;k<(burst?9:5);k++){
       const phi=(k*.618+id*.37)%1,theta=phi*3-.83,s=sin(theta),c=f*cos(theta);
       const radius=(11+e*(burst?32:21))*(1+.22*sin(k*5));
       const X=x+c*radius,Y0=y+s*radius-.059*o.t*o.t;
       if(Y0<S.level.floor(X)+.48)continue;
       const len=(5+12*d)*(.87+.32*cos(k*4)),g=d*d;
       stroke(X,Y0,3,-c*len,-s*len,.69,k%3===0?ice:cool?cyan:gold,1.2*g);
       if(k%3===1)pin(X,Y0,3,cool?cyan:gold,2.3,g);
     }
   }
 }
 function impact(o){
   const {type,x,y,f,t,life,big,id}=o;
   const u=(t-1)/life,d=1-u,e=1-d*d,glint=Math.max(0,1-u*2.63)**1.55;
   if(type==='hit'||type==='kill'||type==='cut'){
     const burst=o.burst||type==='kill',cut=type==='cut';
     const color=burst?warm:cut?cyan:gold,size=(big?1.33:1)*(cut?.67:1);
     if(burst){
       const r=(4+26*e)*size;
       flare(x,y,2,18*size,15*size,[.31,.038,.017],d*d);
       // Discontinuous shock front. The leading segments separate as they expand.
       for(let k=0;k<4;k++){
         const phi=k*1.571+.56*id+u*.28;
         loop(x,y,6,r*1.15,r*.73,phi,.73+d*.37,.29*f,.3+1.15*d,color,.68*d*d);
       }
     }
     if(glint>.008){
       const a=f*(.68+(id%3)*.27);
       const z=10;
       for(let k=0;k<6;k++){
         const angle=a+PI/3*k;
         const l=[27,14,11,24,15,12][k]*size*(.65+.45*d);
         stroke(x-2*cos(angle),y-2*sin(angle),z,l*cos(angle),l*sin(angle),k%3?1.08:1.68,k%3?color:gold,glint*1.23,.75);
       }
       flare(x,y,11,31*size,.77,cut?ice:gold,glint*.93);
       flare(x,y,11,8*size,6*size,color,.55*glint);
       flare(x,y,11,4.,3.6,[1.38,1.48,1.56],glint*.9);
     }
     const h=S.level.floor(x);
     if(y-h<29)flare(x,h+1.1,6,22*size,2.35,color,.52*d*d);
   }else if(type==='dash'||type==='airdash'){
     const air=type==='airdash';
     const r=5+(air?16:11)*e;
     loop(x-f*e*5,y,-3,r*.41,r,.69,4.8,f*-.38,1.25*d,cyan,.86*d,6);
     for(const sign of [-1,1]){
       stroke(x,y,1,-f*(8+e*21),sign*(air?14:9),1.31,icy,.91*d);
     }
     if(!air)flare(x,y-8,1,19,3.2,cyan,.74*d);
   }else if(type==='skim'){
     const r=3+15*e;
     flare(x+f*r*.45,y+.49,3,2*r,1.58,cyan,d*.78);
     stroke(x-f*6,y+.48,2,f*(12+e*21),.33,.89,ice,d*.93);
   }else if(type==='puddle'){
     loop(x,y+.59,1,5+e*16,.25,0,TWO,0,.65,cyan,.61*d,8*e);
   }else if(type==='ready'||type==='release'){
     const r=type==='release'?15+e*26:12+e*16;
     loop(x,y,1,r,r*.98,u*TWO,5.93,0,1.16*d,cyan,d**2,4);
     flare(x,y,1,31,1.3,ice,glint*.83);
   }
 }
 function charge(p){
   if(p.dead||p.charge<13)return;
   const t=vfx.age*.125,x=p.x,y=Y-p.y+15;
   const full=p.charge>=G.ZankoSim.C.CHARGE_T,m=clamp((p.charge-12)/33);
   for(let j=0;j<3;j++){
     const phase=t*(j%2?-1:1)+j*2.09;
     const r=30-13*m+1.2*sin(phase);
     loop(x,y,-1,r,6.4+j*1.35,phase,3.6,1.05*j+t*.09,.42+.47*m,j===2?indigo:cyan,.32+.58*m,12);
   }
   const by=y-5;
   if(full){
     const bx=x-p.face*13;
     flare(bx,by,3,18,2.2,ice,.8);
     flare(bx,by,3,5,5,cyan,.96);
     flare(x,y,-2,28,27,blue,.43+.085*sin(t*3));
   }
 }
 function debris(fx){
   for(const s of vfx.spray){
     if(!fx(s.k==='water'?'rush':s.k==='mist'||s.k==='charge'?'stroke':'impact'))continue;
     const t=s.life/s.max,x=s.x,y=s.y,z=s.z;
     if(s.k==='chip'){
       const a=s.spin+.36*s.life;
       const r=s.r*Math.min(1.1,t*2.6);
       if(!safe(4))return;
       const dx=r*cos(a),dy=r*sin(a),w=.53*cos(a*.81);
       pair(x-dx,y-dy,z,-w*dy,w*dx,steel,.95,0,0,1);pair(x+dx,y+dy,z,-w*dy,w*dx,steel,.95,1,0,1);quad();
       stroke(x+dx,y+dy,z+.6,-dx*2,-dy*2,.52,s.c,t*1.1);
       continue;
     }
     const spark=s.k==='spark',mist=s.k==='mist',water=s.k==='water';
     const length=(spark?2.75:water?1.32:1.53)*(.39+.69*t);
     const gain=t*(spark?1.55:water?.97:mist?.94:1);
     const dy=Math.min(y-.05,s.vy*length);
     stroke(x,y,z,-s.vx*length,-dy,s.r*(.82+.37*t),s.c,gain,.36);
     if(water&&t>.54)flare(x,y,z,1.23,.67,ice,t*.55);
     if(spark&&t>.43)flare(x,y,z,1.39,1.22,s.c,t*.57);
   }
 }
 // The original pose renderer owns the palette and tip positions. Only its old
 // embellishments are hidden for the new path. A/B switching does not reset time.
 const spare=Object.create(null),empty=[],visible=[];
 function sprite(A,s,fx,paint){
    if(!fx('stroke')&&!fx('rush')&&!fx('impact'))return G.Hero.render(A,s,paint);
    Object.assign(spare,A);
    if(fx('stroke'))spare.arcs=empty;
    if(fx('rush'))spare.ghosts=empty;
    const R=G.Hero.R,parts=R.parts;
    visible.length=0;
    for(const p of parts){
      const k=vfx.custom.get(p);
      if(k&&fx(k))continue;
      if((p.home&&fx('stroke'))||(p.k==='dust'&&fx('rush')))continue;
      visible.push(p);
    }
    R.parts=visible;
    try{
     const o=G.Hero.render(spare,s,paint);
     if(fx('stroke')){
      const a=A.arcs.find(q=>q.live&&vfx.history.has(q));
      if(a){
       const ang=a.thrust?.07:a.to;
       const pos=a.face*a.reach*.68;
       o.light={x:a.x+a.face*a.sx+pos*cos(ang),y:a.y+a.sy-1+a.reach*.68*sin(ang),pow:a.heavy?1.68:1.03};
      }
     }
     return o;
    }finally{R.parts=parts;}
 }
 function dispatch(e,p,A){
   if(e.t==='respawn'||e.t==='die'||e.t==='hurt')echo.reset();
   const own=vfx.event(e,p),start=G.Hero.R.parts.length;
   G.Hero.fxEvent(e,A);
   if(own)for(let n=start;n<G.Hero.R.parts.length;n++)vfx.custom.set(G.Hero.R.parts[n],e.t==='charged'?'stroke':['hit','cut','kill'].includes(e.t)?'impact':'rush');
 }
 const lens=new T.Vector4();
 function stamp(x,y,k,rgb,gain,face,release){
   if(!safe(4))return;
   const z=-.13-k*.035,u=face*(1+release/9);
   // World-anchored, behind the opaque actor, including in the wet reflection.
   // One half pixel shifts the texel centres to match the hero mesh.
   const L=x-31.5,R=x+32.5,top=Y-y+41.5,bottom=top-48;
   vertex(L,top,z,rgb,gain,0,0,5+k,u);
   vertex(L,bottom,z,rgb,gain,0,1,5+k,u);
   vertex(R,top,z,rgb,gain,1,0,5+k,u);
   vertex(R,bottom,z,rgb,gain,1,1,5+k,u);quad();
 }
 function draw(A,p,fx,fine=false){
   v=i=0;
   lens.set(0,0,0,0);
   mat.uniforms.uFoot.value.set(p.x,Y-p.y);

   const ghosts=fx('rush')&&fx('echo');
   echo.samples.length=0;
   if(ghosts)echo.draw(p,A,fine,stamp);
   else if(fx('rush'))wake();
   if(fx('stroke')){
     charge(p);
     for(const a of A.arcs)blade(a,a.reach*.27);
   }
   for(const o of vfx.waves){
     const contact=['hit','kill','cut'].includes(o.type),charged=o.type==='release'||o.type==='ready';
     if(!fx(contact?'impact':charged?'stroke':'rush'))continue;
     if(ghosts&&(o.type==='dash'||o.type==='airdash')){
       // A short pulse at push-off only, with no travelling streak.
       const a=clamp(1-(o.t-1)/6)**2;
       const ground=o.type==='dash';
       flare(o.x,o.y-(ground?8.9:0),-1,ground?10:6,ground?2.4:7,icy,a*.82);
       continue;
     }
     impact(o);
     if(fx('lens')&&(contact||o.type==='release')&&o.t<=11){
       const u=(o.t-1)/11;
       lens.set(o.x,o.y,6+(1-(1-u)**2)*(o.big?39:26),(o.big?2.25:1.42)*(1-u)**1.42);
     }
   }
   debris(fx);
   if(fx('extra')){
     if(fx('rush')&&!ghosts)streamAccents();
     if(fx('stroke'))for(const a of A.arcs)edgeAccents(a);
     for(const o of vfx.waves)if(!ghosts||(o.type!=='dash'&&o.type!=='airdash'))waveAccents(o,fx);
   }
   mesh.visible=v>0;
   geo.setDrawRange(0,i);
   for(const b of Object.values(geo.attributes)){
      b.updateRange.count=v*b.itemSize;b.needsUpdate=v>0;
   }
   geo.index.updateRange.count=i;geo.index.needsUpdate=i>0;
   vfx.triangles=i/3;vfx.vertices=v;
 }
 return {sprite,step(p,A){vfx.step(p,A);echo.step(p,A);},dispatch,draw,state:vfx,lens,mesh,echo};
}
G.Current={build,clock};
})(globalThis);
