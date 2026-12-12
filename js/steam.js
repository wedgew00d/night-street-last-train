// Moving 4-unit grid. Scroll integer cells in world space, backtrace velocities & density,
// then a few Jacobi sweeps for the rotational wake. No GPU readback.
(function(G){
G.Steam=function(T,S){
 const w=192,h=32,n=w*h,buf=()=>new Float32Array(n);
 let x=buf(),y=buf(),a=buf(),vx=buf(),vy=buf(),b=buf(),pr=buf(),tmp=buf(),div=buf(),left=0,step=0;
 const bytes=new Uint8Array(n*4),tex=new T.DataTexture(bytes,w,h,T.RGBAFormat);
 tex.minFilter=tex.magFilter=T.LinearFilter;
 function sample(arr,k,ax,ay){
  return (arr[k]+(arr[k+1]-arr[k])*ax)*(1-ay)+(arr[k+w]+(arr[k+w+1]-arr[k+w])*ax)*ay;
 }
 function tick(cx,p,Y,pre=false){
  const edge=Math.floor(cx/4)-96,shift=edge-left;left=edge;step++;
  for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
   const k=j*w+i,u=i+shift,l=k+shift;
   if(u<1||u>=w-1){vx[k]=vy[k]=b[k]=0;continue;}
   const xx=Math.min(w-1.1,Math.max(0,u-x[l])),yy=Math.min(h-1.1,Math.max(0,j-y[l]));
   const r=(xx|0)+w*(yy|0),ax=xx%1,ay=yy%1;
   b[k]=sample(a,r,ax,ay)*.965;
   vx[k]=sample(x,r,ax,ay)*.946+.012;
   vy[k]=sample(y,r,ax,ay)*.958+b[k]*.115+.037;
  }
  for(const q of S.vents){
    const i=Math.round(q/4)-edge;if(i<4||i>=w-4)continue;
    const val=.68+.29*Math.sin(step*.064+q);
    for(let j=-2;j<=2;j++){
     const k=i+j+w*2;b[k]=val*(1-.153*Math.abs(j));vy[k]=.65*val+.44;vx[k]=Math.sin(q+step*.119)*.21;
    }
  }
  // Counter-rotating pressure jets outside the play lane.
  for(const f of S.level.sky.fans){
    const age=f.elapsed-17;
    if(age<0||age>46)continue;
    const amount=(1-age/46)**1.6;
    for(const side of [-1,1]){
      const i=Math.round((f.x+side*47)/4)-edge;
      if(i<4||i>=w-4)continue;
      for(let j=-2;j<=2;j++){
        const k=i+j+w*18,str=amount*(1-.29*Math.abs(j));
        b[k]=Math.max(b[k],str*.9);vy[k]+=str*1.88;vx[k]+=(side*.66+.2*Math.sin(age*.6))*str;
      }
    }
  }
  if(!pre&&(p.dashT||p.airDashT||p.atk)){
    const cx=p.x*.25-left,cy=(Y-p.y+11)*.25;
    for(let j=1;j<h-1;j++)for(let i=Math.max(1,(cx|0)-9);i<=Math.min(w-2,(cx|0)+9);i++){
     const k=j*w+i,dx=i-cx,dy=j-cy;
     let g=Math.max(0,1-(dx*dx+dy*dy)/43);
     vx[k]+=g*p.face*.66;vy[k]+=g*dy*.22;
     if(dy<0&&j<4)b[k]=Math.max(b[k],g*.33);
    }
  }
  pr.fill(0);
  for(let k=w+1;k<n-w-1;k++)div[k]=-.5*(vx[k+1]-vx[k-1]+vy[k+w]-vy[k-w]);
  for(let t=0;t<5;t++){
   for(let k=w+1;k<n-w-1;k++)tmp[k]=.25*(pr[k+1]+pr[k-1]+pr[k+w]+pr[k-w]+div[k]);
   [tmp,pr]=[pr,tmp];
  }
  for(let k=w+1;k<n-w-1;k++){
    x[k]=vx[k]-.5*(pr[k+1]-pr[k-1]);y[k]=vy[k]-.5*(pr[k+w]-pr[k-w]);
    a[k]=b[k];bytes[4*k]=Math.min(255,a[k]*345);
  }
  tex.needsUpdate=true;
 }
 return {tex,tick};
};
})(globalThis);
