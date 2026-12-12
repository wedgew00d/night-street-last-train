// LAST TRAIN | A separate orthographic visibility map is shared by surface lighting and the fog integral.
(function(G){
'use strict';
function build(T,S,F,renderer){
 const u=Object.assign({},F.U,{
  uShadow:{value:null},uSun:{value:new T.Matrix4()},uShade:{value:1},uFlip:{value:1},uAtlas:{value:S.atlas},
  uReflect:{value:null},uWet:{value:1},uView:{value:new T.Vector3()},uVent:{value:null},uSmoke:{value:1},uFog:{value:1},
  uHaze:{value:new T.Vector3()},uBeacon:{value:new T.Vector4()},uColor:{value:new T.Vector3()}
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
 uniform sampler2D tNoise,uShadow;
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
  float a=1.-exp(-D*.00151);
  vec3 haze=uHaze*(.48+.67*smoothstep(35.,720.,D))*(1.-.38*smoothstep(115.,460.,p.y));
  return mix(c,haze,a*(.3+.7*uFog));
 }
 vec3 ambient(vec3 n){return vec3(.15,.19,.26)*(.85+n.y*.36-n.x*.2+n.z*.15);}
 vec3 direct(vec3 p,vec3 n,vec3 view,float gloss){
  float sh=visibility(p+n*.65);
  vec3 sun=normalize(vec3(-.56,1.,-.56));
  vec3 c=vec3(.37,.63,.76)*max(dot(sun,n),0.)*sh;
  for(int i=0;i<NL;i++){
   vec3 L;vec3 rad=lightAt(p,i,L);
   float k=max(dot(n,L),0.);
   float spec=pow(max(dot(n,normalize(view+L)),0.),mix(10.,49.,gloss));
   c+=rad*(.15+k*1.04+spec*gloss*1.56);
  }return c;
 }`;
 const vox=new T.ShaderMaterial({uniforms:u,vertexShader:pvs,fragmentShader:common+`
 varying vec3 col,pos,norm;varying vec2 tex;varying float tag;
 uniform sampler2D uAtlas;uniform float uFlip;
 void main(){
  vec3 n=norm,v=normalize(uCam-pos),c=col;
  if(uFlip<0.&&pos.y<0.)discard;
  vec2 b=abs(n.y)>.6?pos.xz:vec2(abs(n.z)>.6?pos.x:pos.z,pos.y);
  vec4 gr=texture2D(tNoise,b/105.);
  float chips=texture2D(tNoise,floor(b*vec2(1.,.28))/128.).g;
  if(tag>9.){
   if(n.z<.65)discard;
   float id=floor(tag+.002)-10.;
   float val=texture2D(uAtlas,(vec2(mod(id,8.),7.-floor(id/8.))+tex)*.125).a;
   if(val<.15)discard;
   c*=max(.13,fract(tag)*10.)*smoothstep(.04,.61,val);
  }else if(tag>1.1&&tag<2.99){
   c*=max(tag-1.,.18)*1.47*(.85+.15*gr.r);
  }else if(tag>4.5&&tag<5.5){
   vec2 uv=b*vec2(.09,.074);
   vec2 cell=floor(uv);vec2 w=abs(fract(uv)-.5);
   float a=texture2D(tNoise,(cell+.5)/128.).g;float on=step(.64,a);
   vec3 light=mix(vec3(.21,.52,.67),vec3(.99,.53,.26),step(.88,a));
   c*=vec3(.29,.37,.48)*(.5+.56*gr.r+.24*chips);
   c+=light*(on*.85+.14)*step(w.x,.3)*step(w.y,.22)*(.41+gr.r);
  }else if(tag>3.5&&tag<4.5){
   float r=length(tex-.5);
   c*=max(0.,1.-smoothstep(.36,.48,r))*1.53+.06;
  }else{
   float pat=.61+.4*gr.r+.18*chips+.14*gr.g;
   if(tag>5.5){
    vec2 cell=b*vec2(.0625,.16);cell.x+=.5*mod(floor(cell.y),2.);
    vec2 q=fract(cell);
    pat*=(.68+texture2D(tNoise,(floor(cell)+.5)/128.).g*.42);
    pat*=.46+.54*step(.055,q.x)*step(.118,q.y);
    pat+=.14*(1.-step(.13,q.y));
   }
   if(tag>2.92&&tag<3.5){
    c+=vec3(.06,.19,.23)*(.4+.65*sin(b.x*.13+b.y*.05))*(.25+gr.r);
   }
   float edge=1.-smoothstep(.0,.036,min(min(tex.x,1.-tex.x),min(tex.y,1.-tex.y)));
   float near=1.-smoothstep(165.,390.,-pos.z);
   vec3 shade=ambient(n)+vec3(.08,.14,.19)*max(0.,n.y);
   if(near>0.)shade+=direct(pos,n,v,tag==1.?.79:.25)*near;
   c=c*shade*pat*(.74+.26*smoothstep(0.,11.,pos.y));
   c+=edge*vec3(.031,.046,.058)*max(n.y+.22*n.z+.15,0.);
   if(tag>6.5)c=mix(c+vec3(.065,.069,.075),vec3(2.,1.3,.83),min(1.,tag-7.));
  }
  gl_FragColor=vec4(mist(c,pos),1.);
 }`});
 const depth=new T.ShaderMaterial({uniforms:{uFlip:u.uFlip},vertexShader:pvs,fragmentShader:'void main(){gl_FragColor=vec4(1.);}',side:T.DoubleSide});
 const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:u,
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,.9999,1.);}',
 fragmentShader:common+`
 varying vec2 v;uniform vec3 uView;uniform float uFlip;
 void main(){
  vec2 ray=v*uView.xy-vec2(uView.x*.5,uView.z);ray.y*=uFlip;
  vec2 uv=ray+vec2(uCam.x*.035,0.);
  vec2 q=uv/vec2(380.,176.)+vec2(uTime*.012,0.);
  float n=texture2D(tNoise,q).r+texture2D(tNoise,q*vec2(2.,4.)).r*.43;
  vec3 c=uHaze*(1.71-.009*max(0.,ray.y))*(.47+.86*n);
  float l=length(vec2(mod(uv.x+200.,400.)-200.-143.,ray.y-42.));
  c+=vec3(.59,.8,.83)*(.34*exp(-l*.026)+.94*(1.-smoothstep(18.,18.6,l)))*smoothstep(.26,.94,n);
  gl_FragColor=vec4(c,1.);
 }`}));
 sky.renderOrder=-100;sky.frustumCulled=false;S.scene.add(sky);
 const floor=new T.Mesh(new T.PlaneGeometry(S.level.W*16+1600,220),new T.ShaderMaterial({uniforms:u,
 vertexShader:'varying vec3 pos;void main(){vec4 q=modelMatrix*vec4(position,1.);pos=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
 fragmentShader:common+`
 varying vec3 pos;uniform sampler2D uReflect;uniform vec2 uRes;uniform float uWet;
 void main(){
  vec2 uv=pos.xz;
  vec4 f=texture2D(tNoise,uv/190.);
  float ripple=texture2D(tNoise,uv*vec2(.031,.077)+vec2(.01,-.18)*uTime).r;
  float gravel=texture2D(tNoise,floor(uv*1.35)/128.).g;
  float wet=smoothstep(.34,.58,f.r+gravel*.12-.018);
  float scuff=texture2D(tNoise,uv/vec2(99.,19.)).g;
  vec2 off=(vec2(ripple,scuff)-.5)*mix(.062,.009,wet);
  off+=vec2((gravel-.5)*.006,(f.b-.5)*.018);
  vec2 screen=gl_FragCoord.xy/uRes;
  vec3 rf=texture2D(uReflect,screen+off).rgb;
  rf+=texture2D(uReflect,screen+off*.55+vec2(.001,.009)).rgb*.54;
  rf+=texture2D(uReflect,screen+off*.33-vec2(.002,.014)).rgb*.35;
  rf/=1.89;
  vec3 view=normalize(uCam-pos);
  vec3 n=normalize(vec3((f.b-.5)*.18,1.,(gravel-.5)*.26));
  vec3 c=(ambient(n)+direct(pos,n,view,.67))*(.15+.16*gravel+.12*f.r);
  for(int i=0;i<NL;i++){
    vec3 q=uLP[i].xyz-pos;
    float reach=1.-smoothstep(0.,uLP[i].w*.63,length(q.xz));
    c+=uLC[i].rgb*reach*reach*(.065+.17*scuff)*(i<2?.38:1.)*mix(1.,.33,smoothstep(20.,110.,q.y));
  }
  c+=rf*(.24+wet*.74)*(.7+.49*scuff)*uWet;
  float seam=step(.875,fract(uv.y/11.))*step(uv.y,-17.);
  c*=1.-.23*seam;
  c*=1.-.48*smoothstep(27.,103.,pos.z);
  gl_FragColor=vec4(c,1.);
 }`}));
 floor.position.set(S.level.W*8,0,38);floor.rotation.x=-Math.PI/2;S.floors.push(floor);S.scene.add(floor);
 // Cached depth only contains static blockers, reused for all passes until the camera leaves the inner interval.
 const size=1024,shadow=new T.WebGLRenderTarget(size,size,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
 shadow.depthTexture=new T.DepthTexture(size,size,T.UnsignedIntType);
 const sun=new T.OrthographicCamera(-537,537,313,-313,2,1420);let anchor=-1e4;
 u.uShadow.value=shadow.depthTexture;
 for(const m of S.zones.concat(S.dynamic)){m.material=vox;if(m.userData.casts&&S.zones.includes(m))m.layers.enable(4);}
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
 varying vec2 v;uniform vec3 uView;uniform vec4 uBeacon;uniform vec3 uColor;
 uniform sampler2D tDepth,uVent;uniform float uSmoke;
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
    vec3 q=p-uBeacon.xyz;
    float cone=1.-smoothstep(.5,1.,length(q.xz+q.y*vec2(.09,.04))/(7.+max(-q.y,0.)*.41));
    float den=cone*step(q.y,0.)*smoothstep(-187.,-11.,q.y);
    c+=a*(uHaze*(.17+sh*.83)+uColor*den*7.15*(.51+.49*sh));
  }
  // Interactive fog in the plane of the lane, advected on a world-space grid.
  vec2 wp=uCam.xy+pix*1.044;
  wp+=vec2(texture2D(tNoise,wp*.007+vec2(uTime*.021,-uTime*.19)).r-.5,0.)*14.;
  float dens=texture2D(uVent,vec2((wp.x-floor(uCam.x/4.)*4.)/768.+.5,wp.y/128.)).r;
  float wav=texture2D(tNoise,wp*.013+vec2(uTime*.035,-uTime*.04)).r;
  vec3 lit=vec3(.14,.24,.31);
  if(dens>.007&&dist>251.){
    for(int i=0;i<NL;i++){vec3 l;lit+=lightAt(vec3(wp,-11.),i,l)*.36;}
    c+=lit*dens*(.28+wav*1.42)*uSmoke*smoothstep(1.,10.,wp.y)*(1.-smoothstep(103.,124.,wp.y));
  }
  vec2 uv=pix-(uBeacon.xy-uCam.xy)*(250./(250.-uBeacon.z));
  float halo=length(uv*vec2(.74,1.));
  c+=uColor*(.23*exp(-halo*.052)+.23*exp(-halo*.13)+.13*exp(-abs(uv.y)*1.45-abs(uv.x)*.019))*smoothstep(208.,248.,dist);
  gl_FragColor=vec4(c,1.);
 }`}));
 fog.frustumCulled=false;fog.layers.set(1);S.scene.add(fog);
 const ranks=[];
 function update(x,t,flags,w,h,hor){
  u.uView.value.set(w,h,hor);
  u.uShade.value=flags('shadow')?1:0;u.uSmoke.value=flags('smoke')?1:0;u.uWet.value=flags('refl')?1:0;u.uFog.value=flags('atmo')?1:0;
  u.uHaze.value.set(.129,.287,.392);const f=Math.min(1,Math.max(0,Math.min(x-2820,4610-x)/275));
  u.uHaze.value.lerp(new T.Vector3(.51,.211,.129),f);
  ranks.length=0;
  for(const a of S.lamps)if(Math.abs(a.x-x)<w*.64+245)ranks.push(a);
  S.train.position.x=((t*370+760)%3400)-1000+Math.round((x-((t*370+760)%3400-1000)+365)/3400)*3400;
  const tx=S.train.position.x-x;
  // A broad wash of passing window light
  const tl=S.lights[2].l;tl.position.set(x+Math.sin(t*6)*64,81,-58);tl.intensity=tx>0&&tx<870?.52+.27*Math.sin(t*12):0;
  ranks.sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x));
  let lead=ranks.find(a=>a.shaft===1);
  if(lead){
   u.uBeacon.value.set(lead.x,lead.y,-lead.d,1);u.uColor.value.set(lead.c.r,lead.c.g,lead.c.b);
   // Ease out when another principal light is about to take over the shaft.
   const second=ranks.find(a=>a!==lead&&a.shaft===1);
   if(second)u.uColor.value.multiplyScalar(Math.min(1,Math.max(0,(Math.abs(second.x-x)-Math.abs(lead.x-x))/64)));
  }else u.uColor.value.setScalar(0);
  for(let i=3;i<S.lights.length;i++){
    const a=ranks[i-3],l=S.lights[i].l;
    if(!a){l.intensity=0;continue;}
    l.color.copy(a.c);l.intensity=a.power*(a.shaft?1:.98+.02*Math.sin(t*23+a.x));l.distance=a.r;l.position.set(a.x,a.y,-a.d);
  }
  for(let i=0;i<S.flare.length;i++){
    const a=ranks[i],m=S.flare[i];m.visible=!!a;
    if(!a)continue;
    m.position.set(a.x,a.y,-a.d+7);m.material.uniforms.uC.value.set(a.c.r,a.c.g,a.c.b);m.material.uniforms.uK.value=a.shaft?.17:.32;
  }
  for(const m of S.fans)m.rotation.z=t*.85;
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
