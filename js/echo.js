// LAST TRAIN v0.7.2. The replay contains motion, never a screen capture.
// Save one pose per displacement; 4 channels of one texture carry four ages.
(function(G){
'use strict';
const delays=[4,9,14,19],lives=[.84,.695,.535,.4];
const cols=[[.028,.78,1.08],[.063,.44,1.21],[.23,.22,1.15],[.5,.18,.99]];
const width=64,height=48,history=delays.at(-1)+1;
const clamp=x=>Math.min(1,Math.max(0,x));
function build(T){
  function texture(scale){
    const w=width*scale,h=height*scale;
    const t=new T.DataTexture(new Uint8Array(w*h*4),w,h,T.RGBAFormat);
    t.minFilter=t.magFilter=T.NearestFilter;t.generateMipmaps=false;
    return t;
  }
  const small=texture(1),large=texture(3),u={};
  const suit=G.Costume.build(T,u);
  const ring=Array.from({length:history},()=>({
    actor:G.Hero.mkActor(1,0),mask:new Uint8Array(width*height*9),mode:-1
  }));
  const planes={value:small},texel={value:new T.Vector2(1/width,1/height)};
  const samples=[];
  let head=0,length=0,release=0,serial=0,version=-1;
  function reset(){
    length=release=head=0;samples.length=0;version=-1;
  }
  function copyPoints(dest,src){
    for(let i=0;i<src.n;i++){
      const a=dest.p[i],b=src.p[i];
      a.x=b.x;a.y=b.y;
    }
  }
  function step(p,A){
    if(p.dead||p.stun||p.sliding||!A.pose){reset();return;}
    const prev=ring[head].actor;
    if(length&&(prev.look!==A.look||prev.pose.face!==p.face||
       Math.abs(prev.pose.x-p.x)>10||Math.abs(prev.pose.y-p.y)>12))reset();
    const active=p.dashT>0||p.airDashT>0||(!p.ground&&p.airFast);
    if(!active){if(length&&++release>=9)reset();return;}
    if(length){
      const travel=(p.x-prev.pose.x)*p.face;
      if(travel<-.1){reset();return;}
      // A frozen contact stays on its current frame. It must not build
      // brighter copies on the spot. A blocked dash loses its trail.
      if(travel<.25){
        if(Math.abs(p.vx)<.25&&++release>=9)reset();
        return;
      }
      if(release>=3)reset();
    }
    release=0;
    head=(head+1)%history;
    const entry=ring[head],out=entry.actor;
    out.pose=A.pose; // Hero.actorStep constructs a fresh immutable pose each tick.
    out.look=A.look;
    copyPoints(out.pony,A.pony);copyPoints(out.tailA,A.tailA);copyPoints(out.tailB,A.tailB);
    Object.assign(out.chest,A.chest);
    entry.mode=-1;
    length=Math.min(history,length+1);serial++;
  }
  function raster(slot,fine){
    const mask=slot.mask;
    if(slot.mode===fine)return mask;
    const a=slot.actor;
    if(fine){
      suit.begin(true,false);
      suit.paint(a,G.Hero.skeleton(a.pose),false);
      const src=u.tSuit.value.image.data;
      // Crop the same 64 x 48 world units as the pixel-art version.
      for(let i=0,j=42*192*4;i<mask.length;i++,j+=4){
        mask[i]=src[j+3]?32+((src[j]+2*src[j+1]+src[j+2])*7>>5):0;
      }
    }else G.Hero.imprint(a,mask);
    slot.mode=fine;
    return mask;
  }
  function draw(p,A,fine,emit){
    samples.length=0;
    if(length<2||ring[head].actor.look!==A.look)return;
    const tex=fine?large:small,px=tex.image.data;
    const dirty=version!==serial||planes.value!==tex;
    planes.value=tex;texel.value.set(1/tex.image.width,1/tex.image.height);
    for(let k=3;k>=0;k--){
      const age=k?delays[k]:Math.min(length-1,delays[k]);
      if(age>=length)continue;
      const slot=ring[(head+history-age)%history],pose=slot.actor.pose;
      if(dirty){
        const src=raster(slot,fine);
        for(let i=k,j=0;i<px.length;i+=4)px[i]=src[j++];
      }
      const behind=(p.x-pose.x)*p.face;
      const gain=lives[k]*(k?clamp((length-age)*.52):1)*clamp(behind/10)*
                 (1-clamp(release/(9-k)))**1.4;
      if(gain<.02||behind>85)continue;
      const x=Math.round(pose.x),y=Math.round(pose.y);
      samples.push({age,x,y,gain,kind:pose.kind});
      emit(x,y,k,cols[k],gain,p.face,release);
    }
    if(dirty){tex.needsUpdate=true;version=serial;}
  }
  return {reset,step,draw,samples,planes,texel,get length(){return length;}};
}
const glsl=`
uniform sampler2D tEcho;
uniform vec2 uEchoStep;
float sampleEcho(vec2 uv,vec4 channel){
  return dot(texture2D(tEcho,uv),channel);
}
vec4 echoInk(vec2 uv,float slot,float direction,vec3 hue,float gain){
  // Cold luminous rim, separate material bands inside. Leave some
  // coverage even on a bright train window so the figure reads there.
  vec4 channel=1.-step(vec4(.4),abs(vec4(0.,1.,2.,3.)-slot));
  float old=slot/3.;
  vec2 px=vec2(1./64.,1./48.);
  float f=sign(direction),off=abs(direction)-1.;
  vec2 cell=floor(uv/px);
  float grain=fract(52.982*fract(dot(cell,vec2(.06711056,.00583715))));
  float edgeFade=smoothstep(.05,.92,old*.56+off*.84+(.5-uv.x)*f*.77);
  float a=sampleEcho(uv,channel);
  // A few pixels flake away from the back edge of the oldest silhouettes.
  if(a<.03 && old>.53 && grain>.8){
    float prior=sampleEcho(uv+vec2(f*(1.+floor(grain*4.-2.))*px.x,0.),channel);
    if(prior>.05)return vec4(hue*.78,.42)*gain;
  }
  if(a<.03||grain<edgeFade*edgeFade*.66)return vec4(0.);
  vec2 d=max(uEchoStep,px*.58);
  float front=sampleEcho(uv+vec2(f*d.x,0.),channel);
  float upper=sampleEcho(uv-vec2(0.,d.y),channel);
  float rear=sampleEcho(uv-vec2(f*d.x,0.),channel);
  float rim=1.-step(.04,min(front,upper));
  float inner=1.-step(.04,rear);
  float band=smoothstep(.23,.86,a);
  vec3 shadow=mix(vec3(.008,.064,.24),vec3(.075,.032,.22),old);
  vec3 base=mix(shadow,hue,.215+.41*band);
  vec3 cold=mix(hue,vec3(.67,1.24,1.44),.56-.42*old);
  vec3 c=base+(.48+.22*band)*cold*rim+inner*.19*hue;
  // Pick out the upper outline even where the whole coat is light in value.
  c+=vec3(.16,.27,.32)*rim*(1.-step(.04,upper))*(1.-old);
  float alpha=.71+.19*rim+.08*band;
  return vec4(c,alpha)*gain;
}`;
G.DashEcho={build,glsl};
})(globalThis);
