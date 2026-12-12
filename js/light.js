// LAST TRAIN | A separate orthographic visibility map is shared by surface lighting and the fog integral.
(function(G){
'use strict';
function build(T,S,F,renderer){
 // A tile of runoff, chipped edges and small-scale relief. All channels repeat.
 const N=512,grain=new Uint8Array(N*N*4),hash=G.Stage.hash2,noise=G.Stage.pnoise;
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   const u=i/N,v=j/N,p=4*(j*N+i),a=hash(i+751,j),b=hash(i,j+35);
   const drip=noise(u*96,v*6,6,27)*.58+noise(u*208,v*13,13,47)*.42;
   const patch=noise(u*9,v*9,9,22)*.57+noise(u*28,v*28,28,38)*.43;
   grain[p]=255*(drip*.71+a*.06+patch*.23);
   grain[p+1]=255*(patch*.7+a*.3);
   grain[p+2]=255*a;grain[p+3]=255*b;
 }
 const wear=new T.DataTexture(grain,N,N,T.RGBAFormat);
 wear.wrapS=wear.wrapT=T.RepeatWrapping;wear.minFilter=T.LinearFilter;wear.magFilter=T.LinearFilter;
 wear.generateMipmaps=false;wear.needsUpdate=true;
 const u=Object.assign({},F.U,{
  uWear:{value:wear},uTrain:{value:0},uShadow:{value:null},uSun:{value:new T.Matrix4()},uShade:{value:1},uFlip:{value:1},uAtlas:{value:S.atlas},
  uReflect:{value:null},uWet:{value:1},uView:{value:new T.Vector3()},uVent:{value:null},uSmoke:{value:1},uFog:{value:1},
  uHaze:{value:new T.Vector3()},uBeacon:{value:[new T.Vector4(),new T.Vector4(),new T.Vector4()]},uColor:{value:[new T.Vector3(),new T.Vector3(),new T.Vector3()]}
 });
 const pvs=`attribute vec3 aPlace,aSize,aPaint;attribute vec2 aInfo;
 varying vec3 col,pos,norm; varying vec2 tex; varying float tag;
 uniform float uFlip;
 void main(){
  float s=sin(aInfo.y),c=cos(aInfo.y);mat2 rot=mat2(c,s,-s,c);
  vec3 p=position*aSize;p.xy=rot*p.xy;p+=aPlace;
  vec3 n=normal;n.xy=rot*n.xy;
  vec4 q=modelMatrix*vec4(p,1.);
  pos=q.xyz;pos.y*=uFlip;
  norm=normalize(mat3(modelMatrix)*n);norm.y*=uFlip;
  tex=uv;col=aPaint;tag=aInfo.x;
  gl_Position=projectionMatrix*viewMatrix*q;
 }`;
 const common=G.Fx.LIGHTS+`
 uniform sampler2D tNoise,uShadow,uWear;
 uniform float uTime,uShade,uFog;
 uniform vec3 uCam,uHaze;
 uniform mat4 uSun;
 float sat(float t){return clamp(t,0.,1.);}
 float visibility(vec3 p){
  vec3 q=(uSun*vec4(p,1.)).xyz*.5+.5;
  if(any(greaterThan(abs(q-.5),vec3(.495))))return 1.;
  return mix(1.,step(q.z-.0015,texture2D(uShadow,q.xy).r),uShade);
 }
 vec3 mist(vec3 c,vec3 p){
  float D=max(0.,-p.z-28.);
  float a=1.-exp(-D*.00204);
  float altitude=smoothstep(-30.,420.,p.y);
  float drift=texture2D(tNoise,vec2(p.x*.00115+uTime*.006,p.y*.0021)).r;
  vec3 haze=uHaze*(.32+.89*smoothstep(45.,990.,D))*(1.31-.7*altitude)*(.64+.68*drift);
  return mix(c,haze,a*(.28+.72*uFog));
 }
 vec3 ambient(vec3 n){return vec3(.14,.178,.257)*(.83+n.y*.36-n.x*.2+n.z*.15);}
 vec3 direct(vec3 p,vec3 n,vec3 view,float gloss,out vec3 gleam){
  float sh=visibility(p+n*.65);
  vec3 sun=normalize(vec3(-.56,1.,-.56));
  vec3 c=vec3(.28,.47,.64)*max(dot(sun,n),0.)*sh;
  gleam=vec3(0.);
  for(int i=0;i<NL;i++){
   
   vec3 L;vec3 rad=lightAt(p,i,L);if(i<2)rad*=.66;
   float k=max(dot(n,L),0.);
   float spec=exp2((min(1.,dot(n,normalize(view+L)))-1.)*mix(23.,132.,gloss));
   c+=rad*(.14+k*1.12);
   gleam+=rad*(spec*gloss*.82+.09*gloss*k);
  }return c;
 }`;
 const vox=new T.ShaderMaterial({uniforms:u,vertexShader:pvs,fragmentShader:common+`
 varying vec3 col,pos,norm;varying vec2 tex;varying float tag;
 uniform sampler2D uAtlas;uniform float uFlip;
 void main(){
  vec3 n=norm,v=normalize(uCam-pos),c=col;

  vec2 b=abs(n.y)>.6?pos.xz:vec2(abs(n.z)>.6?pos.x:pos.z,pos.y);
  vec4 gr=texture2D(tNoise,b/105.);
  float chips=texture2D(tNoise,floor(b*vec2(1.,.28))/128.).g;
  #ifdef CUTOUT
  {
   if(n.z<.65)discard;
   float id=floor(tag+.002)-10.;
   vec4 decal=texture2D(uAtlas,(vec2(mod(id,8.),7.-floor(id/8.))+tex)*.125);
   if(decal.a<.06)discard;
   c*=max(.13,fract(tag)*10.)*smoothstep(.0,.64,decal.a);
   c+=vec3(.65,.64,.59)*decal.r*max(0.,fract(tag)*10.-1.)*smoothstep(.26,.94,decal.a);
  }
  #else
  if(tag>1.1&&tag<2.99){
   c*=max(tag-1.,.18)*1.47*(.85+.15*gr.r);
  }else if(tag>4.5&&tag<5.5){
   vec2 uv=b*vec2(.116,.112);
   vec2 cell=floor(uv);vec2 w=abs(fract(uv)-.5);
   float a=texture2D(tNoise,(cell+.5)/128.).g;
   float row=texture2D(tNoise,vec2(cell.y,pos.z)*.013).g;
   vec3 light=mix(vec3(.15,.4,.57),vec3(.99,.57,.25),step(.91,a));
   c*=vec3(.22,.29,.4)*(.32+.65*gr.r+.19*chips);
   c+=light*(step(.77,a)*.68+.08)*step(w.x,.29)*step(w.y,.19)*(.22+row);
  // Stacked terraces catch a little neighbouring light below each floor.
   float h=texture2D(tNoise,(cell+vec2(.5,1.5))/128.).g;
   c+=mix(vec3(.026,.087,.133),vec3(.18,.086,.041),step(.93,h))*
     smoothstep(.69,.87,h)*(1.-w.x)*(.19+.81*fract(uv.y));
   c+=vec3(.029,.061,.105)*pow(1.-tex.x,6.)*(.27+gr.r);
  }else if(tag>8.3){
   // Train metal: fixed weathering in car space, street reflections in world space.
   vec2 local=vec2(pos.x-uRail.x,pos.y);
   vec4 g=texture2D(uWear,local/147.);
   float catchLight=pow(max(0.,1.-abs(mod(pos.x-1540.+144.,288.)-144.)/118.),3.);
   float spec=pow(max(0.,1.-abs(pos.y-68.)*.062),3.);
   float gain=.18+.30*smoothstep(51.,120.,pos.y)+.24*max(n.y,0.);
   c*=vec3(.74,.87,1.)*gain*(.48+.52*g.r+.39*g.g);
   c+=vec3(.18,.54,.65)*catchLight*(.05+spec*.53+.11*gr.r)*smoothstep(54.,71.,pos.y);
   c+=vec3(.158,.067,.019)*exp(-abs(78.-pos.y)*.27)*(.27+.7*g.g);
  }else if(tag>3.5&&tag<4.5){
   float r=length(tex-.5);
   float l=1.-smoothstep(.372,.48,r);
   c*=l*(.61+gr.r+.17*gr.g+1.6*pow(r*2.,4.))+.009;
  }else{
   vec4 g=texture2D(uWear,b/201.);
   float pat=.30+.37*gr.r+.57*g.r+.43*g.g;
   float stain=smoothstep(.22,.53,g.r+.09*g.a);
   float gloss=tag==1.?.69:.27;
   vec2 tilt=(g.ba-.5)*(.13+.14*gloss);
   if(tag>5.5&&tag<6.5){
    vec2 cell=(b+(g.ba-.5)*.41)*vec2(.0625,.166667);cell.x+=.5*mod(floor(cell.y),2.);
    vec2 q=fract(cell),gap=min(q,1.-q)*vec2(16.,6.);
    float edge=min(gap.x,gap.y);
    float id=texture2D(tNoise,(floor(cell)+.5)/128.).g;
    pat*=(.52+id*.76)*(.23+.77*smoothstep(.11,.59,edge));
    c=mix(c,vec3(.28,.32,.36),smoothstep(.6,.92,id)*.62);
    tilt.y+=(q.y-.5)*(1.-smoothstep(.25,1.4,gap.y))*.85;
    tilt.x+=(q.x-.5)*(1.-smoothstep(.25,1.2,gap.x))*.85;
    gloss+=.22*id;
   }
   if(tag>2.92&&tag<3.5){
    c+=vec3(.05,.12,.18)*(.4+.65*sin(b.x*.13+b.y*.05))*(.25+gr.r);gloss=.82;
   }
   float edge=1.-smoothstep(.0,.04,min(min(tex.x,1.-tex.x),min(tex.y,1.-tex.y)));
   float near=1.-smoothstep(160.,360.,-pos.z);
   vec3 shade=ambient(n)+vec3(.06,.11,.15)*max(0.,n.y);
   vec3 sheen=vec3(0.);
   vec3 normalB=normalize(n+vec3(tilt.x,tilt.y,tilt.x)*(.95-abs(n)));
   if(near>0.)shade+=direct(pos,normalB,v,gloss,sheen)*near;
   vec3 passing=trainLight(pos);
   float incidence=.12+.38*max(0.,dot(normalB,vec3(-.55,.58,-.54)))+.21*abs(n.x)+.10*n.z;
   shade+=passing*incidence;
   sheen+=passing*(.17+.84*gloss)*(.11+.61*max(n.y,0.)+.29*abs(n.x)+.46*edge);
   // Vertical streaks follow the drainage map. Diffuse brick and enamel separate at glancing angles.
   float wall=.73*gloss*max(n.z,0.)*smoothstep(.36,.69,g.r)*(.5+.5*chips);
   sheen+=max(shade-ambient(n),vec3(0.))*wall*.28;
   float base=.66+.34*smoothstep(0.,14.,pos.y);
   vec3 rust=mix(vec3(.73,.53,.41),vec3(1.),stain);
   c=(c*rust*shade*pat+sheen*near*(.33+.87*g.g))*base;
   c+=edge*(vec3(.042,.066,.079)+shade*.053)*max(n.y+.33*n.z+.12,0.)*(.21+g.b);
   // Per-face flash keeps the sides of the torso legible during repeated slashes.
   if(tag>6.5){
    float hit=min(1.,tag-7.);
    c=mix(c+vec3(.065,.069,.075),vec3(1.35,.87,.52)*(.51+.33*n.z+.21*n.y+.23*edge),hit*.91);
   }
  }
  #endif
  gl_FragColor=vec4(mist(c,pos),1.);
 }`});
 const cutout=new T.ShaderMaterial({defines:{CUTOUT:1},uniforms:u,vertexShader:pvs,fragmentShader:vox.fragmentShader});
 const depth=new T.ShaderMaterial({uniforms:{uFlip:u.uFlip},vertexShader:pvs,fragmentShader:'void main(){gl_FragColor=vec4(1.);}',side:T.DoubleSide});
 const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:u,
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,.9999,1.);}',
 fragmentShader:common+`
 varying vec2 v;uniform vec3 uView;uniform float uFlip;
 void main(){
  vec2 ray=v*uView.xy-vec2(uView.x*.5,uView.z);ray.y*=uFlip;
  vec2 uv=ray+vec2(uCam.x*.035,0.);
  vec2 q=uv/vec2(360.,160.)+vec2(uTime*.005,0.);
  float n=texture2D(tNoise,q).r+texture2D(tNoise,q*vec2(2.,4.)).r*.43;
  vec3 c=uHaze*mix(1.5,.27,smoothstep(-15.,95.,ray.y))*(.49+.84*n);
  vec2 moon=vec2(mod(uv.x-146.+275.,550.)-275.,ray.y-38.);
  float l=length(moon);
  c+=mix(vec3(.87,.94,.9),vec3(.49,.21,.07),smoothstep(.15,.41,uHaze.r))*(.64*exp(-l*.026)+1.18*(1.-smoothstep(20.,20.5,l)))*smoothstep(.12,.85,n);
  gl_FragColor=vec4(c,1.);
 }`}));
 sky.renderOrder=1000;sky.material.depthTest=true;sky.frustumCulled=false;S.scene.add(sky);
 const floor=new T.Mesh(new T.PlaneGeometry(S.level.W*16+1600,220),new T.ShaderMaterial({uniforms:u,
 vertexShader:'varying vec3 pos;void main(){vec4 q=modelMatrix*vec4(position,1.);pos=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
 fragmentShader:common+`
 varying vec3 pos;uniform sampler2D uReflect;uniform vec2 uRes;uniform float uWet;
 void main(){
  vec2 uv=pos.xz;
  vec4 f=texture2D(tNoise,uv/190.);
  vec4 gr=texture2D(uWear,uv/176.);
  float gravel=gr.b;
  float wet=smoothstep(.36,.51,f.r+.14*(gr.g-.5)+.09*(gr.a-.5));
  float scuff=texture2D(tNoise,uv/vec2(156.,23.)).g;
  vec2 drops=uv*vec2(.114,.093);
  vec2 tile=floor(drops);
  vec3 seed=texture2D(tNoise,(tile+.5)/128.).rgb;
  float age=fract(uTime*1.56+seed.y*9.);
  float ring=length(fract(drops)-.5-(seed.rb-.5)*.42)-age*.37;
  float ripple=(1.-smoothstep(.017,.073,abs(ring)))*(1.-age)*step(.51,seed.x);
  vec2 off=(vec2(gravel,scuff)-.5)*mix(vec2(.032,.114),vec2(.004,.021),wet);
  off.y+=(f.b-.5)*.024+ripple*.039;
  vec2 screen=gl_FragCoord.xy/uRes;
  vec3 rf=texture2D(uReflect,screen+off).rgb;
  vec2 w=vec2(.0007,.003+(.027*(1.-wet)));
  rf+=texture2D(uReflect,screen+off*.59+w).rgb*.43;
  rf+=texture2D(uReflect,screen+off*.45-w).rgb*.45;
  rf/=1.88;
  vec3 view=normalize(uCam-pos),sheen;
  vec3 n=normalize(vec3((gr.a-.5)*.19,1.,(gravel-.5)*.35));
  vec3 c=(ambient(n)+direct(pos,n,view,.74,sheen))*(.084+.18*gravel+.12*gr.r);
  c+=sheen*(.36+.52*wet);
  for(int i=0;i<NL;i++){
    vec3 q=uLP[i].xyz-pos;
    float reach=1.-smoothstep(0.,uLP[i].w*.56,length(q.xz));
    vec3 gl=uLC[i].rgb;
    c+=gl*reach*reach*(.049+.13*scuff)*(i<2?.38:1.)*mix(1.,.43,smoothstep(20.,110.,q.y));
    if(uLC[i].w>0.)c+=gl*.041*exp(-dot(q.xz,q.xz)*.0014)*(.4+.7*gr.g);
    if(uLC[i].w>0.)rf+=gl*exp(-abs(q.x)*.12-abs(pos.z-39.)*.028)*(.093+.34*scuff);
  }
  // A roughness mask keeps the road broken up beneath the moving sources.
  float grain=clamp(.49*gr.r+.44*gr.g+.19*gr.b,.0,1.);
  float puddle=wet*smoothstep(.19,.61,grain);
  vec3 rr=trainLight(pos+vec3((gravel-.5)*5.+(f.r-.5)*19.,0.,(scuff-.5)*12.));
  float rake=abs(mod(uv.y+f.b*.35,31.)-15.5);
  float streak=pow(max(0.,scuff),3.)*.78+.18+.24*puddle;
  c+=rr*(.082+.13*grain+uWet*streak*(.16+.66*wet))*(1.-.57*smoothstep(12.,100.,pos.z));
  c+=rf*(.26+wet*.58+puddle*.33)*(.56+.72*scuff)*uWet;
  c*=.94+.095*grain+.095*(1.-smoothstep(.1,1.2,rake))*wet;
  c+=ripple*(rf+.06)*uWet;
  vec2 tileUV=fract((uv+.4*gr.bg)/vec2(33.,16.));
  float seam=1.-step(.023,tileUV.x)*step(.048,tileUV.y);
  c*=1.-.47*seam*smoothstep(9.,24.,-uv.y);
  c*=1.-.57*smoothstep(32.,104.,pos.z);
  c/=1.+max(.0,max(c.r,max(c.g,c.b))-.51)*.59;
  gl_FragColor=vec4(c,1.);
 }`}));
 floor.renderOrder=-2;
 floor.position.set(S.level.W*8,0,38);floor.rotation.x=-Math.PI/2;S.floors.push(floor);S.scene.add(floor);
 // Cached depth only contains static blockers, reused for all passes until the camera leaves the inner interval.
 const size=1024,shadow=new T.WebGLRenderTarget(size,size,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
 shadow.depthTexture=new T.DepthTexture(size,size,T.UnsignedIntType);
 const sun=new T.OrthographicCamera(-537,537,313,-313,2,1420);let anchor=-1e4;
 u.uShadow.value=shadow.depthTexture;
 for(const m of S.zones.concat(S.dynamic)){m.material=m.userData.decal?cutout:vox;
    m.renderOrder=m.userData.decal?5:Math.max(0,Math.round(m.userData.dep/35));
    if(m.userData.casts&&S.zones.includes(m))m.layers.enable(4);}
 function map(x){
  if(Math.abs(x-anchor)<135)return;anchor=Math.round(x);
  sun.position.set(anchor-313,605,-380);sun.lookAt(anchor,46,-67);sun.updateMatrixWorld();sun.layers.set(4);
  u.uSun.value.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse);
  S.scene.overrideMaterial=depth;
  for(const m of S.zones)m.visible=m.userData.hi>anchor-780&&m.userData.lo<anchor+780;
  renderer.setRenderTarget(shadow);renderer.clear();renderer.render(S.scene,sun);S.scene.overrideMaterial=null;
 }
 // March a fixed length of air *only* in front of the nearest opaque pixel.
 const fog=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:common+`
 varying vec2 v;uniform vec3 uView;uniform vec4 uBeacon[3];uniform vec3 uColor[3];
 uniform sampler2D tDepth,uVent;uniform float uSmoke,uTrain;
 void main(){
  float z=texture2D(tDepth,v).r,dist=50000./(5000.-z*4990.);
  vec2 pix=v*uView.xy-vec2(uView.x*.5,uView.z);
  vec3 ray=vec3(pix/250.,-1.);
  float end=min(dist,546.);
  vec3 c=vec3(0.);
  float dt=max(end-145.,0.)/15.;
  float st=texture2D(tNoise,pix/128.).g;
  for(int i=0;i<15;i++){
    vec3 p=uCam+ray*(145.+(float(i)+st)*dt);
    float n=texture2D(tNoise,p.xy/219.+vec2(p.z*.002+uTime*.022,-uTime*.009)).r;
    float a=max(.07,n*n*2.2)*dt*.00124;
    float sh=visibility(p);
    c+=a*uHaze*(.15+sh*1.12);
    if(uRail.y>.5&&p.z> -134.&&p.z<86.){
      vec3 spill=trainLight(p);
      float dust=.24+.76*texture2D(tNoise,p.xy*.009+vec2(p.z*.003-uTime*.042,-uTime*.018)).r;
      c+=spill*dt*.00122*dust*(.31+2.42*n*n);
    }
  }
  // Integrate across the local slice around each fixture. A light at the screen edge
  // will not switch off just because another light enters the centre of the shot.
  for(int i=0;i<3;i++){
   vec3 bulb=uBeacon[i].xyz;
   if(uBeacon[i].w<.1)continue;
   float center=250.-bulb.z;
   vec3 q=uCam+ray*center-bulb;
   float h=-q.y;
   vec2 uv=pix-(bulb.xy-uCam.xy)*(250./center);
   float halo=length(uv*vec2(.81,1.));
   float occ=smoothstep(center-21.,center-6.,dist);
   c+=uColor[i]*(.24*exp(-halo*.043)+.44*exp(-halo*.15)+.15*exp(-abs(uv.y)*1.4-abs(uv.x)*.028))*occ;
   if(h< -35.||abs(q.x)>132.)continue;
   float len=0.;
   for(int j=0;j<8;j++){
    float z=(float(j)-3.5)*11.;
    vec3 a=q+ray*z;
    float r=6.+max(0.,-a.y)*.64;
    float spread=length(a.xz-.11*a.y)/r;
    float local=(1.-smoothstep(.77,1.05,spread))*(1.-smoothstep(-3.,1.,a.y));
    float n=texture2D(tNoise,(a.xy+a.z*.39)*vec2(.008,.009)+vec2(uTime*.029,-uTime*.014)).r;
    float strands=texture2D(tNoise,vec2((a.x-.11*a.y)/max(8.,r)*.99+uTime*.018,bulb.x*.001)).r;
    len+=local*(.27+1.39*n*n)*(.63+.77*strands)*smoothstep(-7.,5.,dist-center-z);
   }
   c+=uColor[i]*len*4.31/(12.+max(0.,h))*(1.-smoothstep(105.,173.,h));
  }
  // Project the two driving lamps through scene depth. A narrow corona is hidden
  // by the wheelhouse, bridge bents and the runner as they cross the light.
  if(uRail.y>.5){
   for(int j=0;j<2;j++){
    vec2 xy=vec2(j==0?uRail.x-7.:uRail.w+7.,78.);
    vec2 d=pix-(xy-uCam.xy)*(250./380.);
    float vis=smoothstep(365.,378.,dist);
    vec3 rgb=j==0?vec3(1.,.802,.57):vec3(1.,.037,.012);
    float r=length(d*vec2(.87,1.12));
    float hot=.87*exp(-r*.15)+.259*exp(-r*.046)+.43*exp(-abs(d.y)*1.56-abs(d.x)*.027);
    c+=rgb*hot*vis;
    if(j==0&&d.x>0.){
      float fan=abs(d.y+d.x*.295)/(.27*d.x+2.);
      c+=rgb*vis*.31*(1.-smoothstep(.51,1.18,fan))*exp(-d.x*.012);
    }
   }
  }
  // Far train lamp. Sample only in front of the railway and beyond the lane.
  vec2 head=pix-(vec2(uTrain+70.,115.)-uCam.xy)*.534;
  float ellipse=length(head*vec2(.46,1.));
  c+=vec3(1.,.68,.38)*(.49*exp(-ellipse*.088)+.28*exp(-abs(head.y)*1.7-abs(head.x)*.028))*smoothstep(393.,453.,dist);
  // Backlight scatters through the fan louvers. Same pitch and phase as their meshes.
  vec2 fp=uCam.xy+pix*1.29;
  if(fp.x>2917.&&fp.x<4520.&&dist>273.){
   vec2 delta=vec2(mod(fp.x-3012.+176.,352.)-176.,fp.y-84.);
   float r=length(delta);
   float phi=atan(delta.y,delta.x)-uTime*.85;
   float blades=.5+.5*cos(9.*phi-1.28);
   float dust=texture2D(tNoise,fp*vec2(.006,.016)+uTime*vec2(.034,-.047)).r;
   c+=vec3(1.,.29,.08)*dust*(.08+.37*blades)*smoothstep(8.,50.,r)*(1.-smoothstep(44.,100.,r))*smoothstep(273.,324.,dist);
  }
  // Interactive fog in the plane of the lane, advected on a world-space grid.
  vec2 wp=uCam.xy+pix*1.044;
  wp+=vec2(texture2D(tNoise,wp*.007+vec2(uTime*.021,-uTime*.19)).r-.5,0.)*14.;
  float dens=texture2D(uVent,vec2((wp.x-floor(uCam.x/4.)*4.)/768.+.5,wp.y/128.)).r;
  float wav=texture2D(tNoise,wp*.013+vec2(uTime*.035,-uTime*.04)).r;
  vec3 lit=vec3(.17,.269,.35);
  if(dens>.007&&dist>251.){
    for(int i=0;i<NL;i++){vec3 l;lit+=lightAt(vec3(wp,-11.),i,l)*(i<2?.116:.19);}
    lit+=trainLight(vec3(wp,-11.))*.5;
    c+=min(lit,vec3(.89))*dens*(.21+wav*.61)*uSmoke*smoothstep(1.,10.,wp.y)*(1.-smoothstep(103.,124.,wp.y));
  }
  gl_FragColor=vec4(c,1.);
 }`}));
 fog.frustumCulled=false;fog.layers.set(1);S.scene.add(fog);
 const ranks=[];
 function update(x,t,flags,w,h,hor){
  u.uView.value.set(w,h,hor);
  u.uShade.value=flags('shadow')?1:0;u.uSmoke.value=flags('smoke')?1:0;u.uWet.value=flags('refl')?1:0;u.uFog.value=flags('atmo')?1:0;
  u.uHaze.value.set(.119,.252,.321);const f=Math.min(1,Math.max(0,Math.min(x-2820,4610-x)/275));
  u.uHaze.value.lerp(new T.Vector3(.454,.169,.09),f);
  for(const m of S.fans)m.rotation.z=t*.85;
  G.Freight.update(S,t);
  ranks.length=0;
  for(const a of S.lamps)if(Math.abs(a.x-x)<w*.64+245)ranks.push(a);
  S.train.position.x=((t*370+760)%3400)-1000+Math.round((x-((t*370+760)%3400-1000)+365)/3400)*3400;
  const local=G.Express.update(S,u,x,t,flags);
  const tx=S.train.position.x-x;u.uTrain.value=local?-10000:S.train.position.x;
  // A broad wash of passing window light
  const tl=S.lights[2].l;tl.position.set(x+Math.sin(t*6)*64,81,-58);tl.intensity=!local&&tx>0&&tx<870?.52+.27*Math.sin(t*12):0;
  ranks.sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x));
  let count=0;
  for(const a of ranks){
   if(a.shaft!==1)continue;
   u.uBeacon.value[count].set(a.x,a.y,-a.d,1);
   u.uColor.value[count++].set(a.c.r,a.c.g,a.c.b);
   if(count===3)break;
  }
  for(;count<3;count++)u.uBeacon.value[count].w=0;
  for(let i=3;i<S.lights.length;i++){
    const a=ranks[i-3],l=S.lights[i].l;
    if(!a){l.intensity=0;continue;}
    const isSpot=a.shaft===1;
    S.lights[i].kind=isSpot?'spot':'point';
    if(isSpot){
      if(!l.target)l.target=new T.Object3D();
      l.target.position.set(a.x-11,a.y-100,-a.d-11);l.angle=.63;
    }
    l.color.copy(a.c);l.intensity=(isSpot?1.82:1)*a.power*(a.shaft?1:.98+.02*Math.sin(t*23+a.x));l.distance=isSpot?Math.max(223,a.r):a.r;l.position.set(a.x,a.y,-a.d);
  }
  for(let i=0;i<S.flare.length;i++){
    const a=ranks[i],m=S.flare[i];m.visible=!!a;
    if(!a)continue;
    m.position.set(a.x,a.y,-a.d+7);m.material.uniforms.uC.value.set(a.c.r,a.c.g,a.c.b);m.material.uniforms.uK.value=a.shaft?.14:.24;
  }

  if(flags('shadow'))map(x);
  for(const m of S.zones.concat(S.dynamic)){
    const {lo,hi,dep}=m.userData;const pad=(w*.5+17)*(1+(Math.max(0,dep-m.position.z))/250);
    m.visible=!m.userData.hide&&lo+m.position.x<x+pad&&hi+m.position.x>x-pad;
  }
 }
 return {u,update,vox};
}
G.Lumen={build};
})(globalThis);
