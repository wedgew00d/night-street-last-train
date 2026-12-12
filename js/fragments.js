// Render-only, in the same 3D space as rain and actors. No contact or input changes.
function Fragments(T,S,Y){
 const particles=[],cap=420;
 const pos=new Float32Array(cap*6),colors=new Float32Array(cap*6),geom=new T.BufferGeometry();
 geom.setAttribute('position',new T.BufferAttribute(pos,3));geom.setAttribute('color',new T.BufferAttribute(colors,3));
 const material=new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 const lines=new T.LineSegments(geom,material);lines.frustumCulled=false;S.scene.add(lines);
 function add(x,y,z,vx,vy,vz,life,col,len,grav){
   if(particles.length<cap)particles.push({x,y,z,vx,vy,vz,life,max:life,col,len,grav});
 }
 const blue=[.22,.81,1.4],aqua=[.58,.91,1.07],orange=[2.1,.55,.12];
 function event(e){
  const big=e.t==='kill',impact=e.t==='hit'||e.t==='cut';
  if(big||impact){
   for(let i=0;i<(big?25:9);i++){
    const a=(Math.random()-.5)*3.8,side=e.face||((Math.random()<.5)?-1:1);
    const v=1+5*Math.random();
    add(e.x,Y-e.y,3,side*v*Math.cos(a),1+v*Math.sin(a)*.68,Math.random()*2-1,10+Math.floor(13*Math.random()),big?orange:blue,1.26,.23);
   }
  }
  if(e.t==='land'||e.t==='dash'){
   for(let i=0;i<12;i++){
    const side=e.face?-e.face:i%2?1:-1;
    add(e.x,Y-e.y+1,0,side*(.64+Math.random()*2.6),Math.random()*1.9,Math.random()*2,11,aqua,.8,.22);
   }
  }
 }
 function step(p){
   if((p.dashT||p.airDashT)&&!p.dead){
    for(let i=0;i<2;i++){
     const h=1+Math.random()*14;
     add(p.x-p.face*(8+Math.random()*16),Y-p.y+h,2,(-.9-Math.random()*1.7)*p.face,.18*Math.random(),1,6,blue,2.7,0);
    }
   }
   for(let i=particles.length-1;i>=0;i--){
     const e=particles[i];
     e.x+=e.vx;e.y+=e.vy;e.z+=e.vz;e.vy-=e.grav;e.vx*=.955;
     const ground=S.level.floor(e.x,e.y)+.35;
     if(e.y<ground&&e.vy<0&&e.y>ground-6){e.y=ground;e.vy*=-.39;e.life-=2;}
     if(--e.life<=0||e.y<0)particles.splice(i,1);
   }
 }
 function draw(on){
   let i=0;
   for(const e of particles){
     if(on(e.col===aqua||e.len===2.7?'rush':'impact'))continue;
     const l=e.life/e.max,c=e.col;
     pos[i]=e.x;pos[i+1]=e.y;pos[i+2]=e.z;
     pos[i+3]=e.x-e.vx*e.len*l;pos[i+4]=e.y-e.vy*e.len*l;pos[i+5]=e.z-e.vz*e.len*l;
     for(let j=0;j<3;j++){colors[i+j]=c[j]*l;colors[i+3+j]=c[j]*l*.09;}i+=6;
   }
   lines.visible=i>0;geom.setDrawRange(0,i/3);geom.attributes.position.needsUpdate=geom.attributes.color.needsUpdate=true;
 }
 return {step,draw,event};
}
