// v0.7.1: paint only the actor in a 64 x 64 world-unit window, at 3 samples per unit.
// Screen, mirror and the old pixel-art VFX share one mesh. No changes to pose time.
(function(G){
'use strict';
const W=192,H=192,N=W*H,ox=96,oy=168;
const clamp=(x,a,b)=>x<a?a:x>b?b:x, mix=(a,b,t)=>a+(b-a)*t;
const glsl=`
uniform sampler2D tSuit,tForm; uniform vec3 uCam;
uniform float uSuit,uFlash,uEdge,uAlign;
uniform vec2 uPortrait,uRes;
uniform vec4 uSegment;
vec3 energy(vec2 position){
  vec2 delta=uSegment.zw-uSegment.xy;
  float r=max(dot(delta,delta),.001);
  float t=dot(position-uSegment.xy,delta)/r;
  if(t<=0.||t>=1.)return vec3(0.);
  float d=length(position-uSegment.xy-t*delta);
  float w=(1.32-.41*t)*(.59+.41*smoothstep(0.,.15,t))*(1.-smoothstep(.86,1.,t)*.96);
  if(d>w+.08)return vec3(0.);
  float core=1.-smoothstep(.16,.66,d/w);
  vec3 tint=uEdge>1.5?vec3(.48,.17,1.03):vec3(.06,.66,1.12);
  vec3 inner=uEdge>1.5?vec3(1.29,1.05,1.81):vec3(1.32,1.58,1.74);
  return mix(tint,inner,core);
}
// s.rgb = palette colour. s.a = coverage class / exposed edge.
// m.rg = normal XY, m.b = gloss, m.a = emission.
vec3 dress(vec4 s,vec4 m){
  vec2 n=(m.rg*2.-1.);
  vec3 N=normalize(vec3(n,sqrt(max(.04,1.-dot(n,n)))));
  vec3 V=normalize(vec3((uCam.x-vW.x)*.0007,.08,1.));
  float e=smoothstep(.35,.98,s.a), g=m.b;
  float up=clamp(N.y*.5+.5,0.,1.);
  vec3 moon=vec3(.49,.72,1.);
  vec3 key=normalize(vec3(-.58,.78,.34));
  float k=max(0.,dot(N,key));
  vec3 diff=uAmb*(1.14+.48*up) + moon*(.058+.22*k);
  vec3 spec=moon*(.54*pow(k,8.)*g+.084*up*up*g);
  vec3 edge=moon*(.09+.32*k)*(.45+uSee*.65);
  vec3 L;
  for(int i=0;i<NL;i++){
    vec3 li=lightAt(vW,i,L);
    float power=max(li.r,max(li.g,li.b));
    if(power<.003)continue;
    li*= (i==0?.86:i==1?.74:1.)/(1.+power*.49);
    float side=max(dot(N.xy,L.xy),0.);
    float lam=max(0.,dot(N,L));
    float reflected=max(0.,dot(N,normalize(V+L+vec3(.0001))));
    float broad=reflected*reflected;broad*=broad;
    float sharp=broad*broad;sharp*=sharp;
    spec+=li*g*(.12*broad+(.29+.57*g)*sharp*sharp);
    diff+=li*(.085+.55*lam+.16*side*side);
    edge+=li*(.055+side*side*(.85+max(-L.z,0.)*.55));
  }
  vec3 rail=trainLight(vW);
  float fromLeft=max(dot(N.xy,vec2(-.8,.6)),0.);
  diff+=rail*(.17+.55*fromLeft);
  edge+=rail*(.58+fromLeft*1.8);
  spec+=rail*g*(.18+.65*fromLeft)*fromLeft;
  // Wet pavement is a cool fill on the underside of the boots.
  diff+=vec3(.075,.115,.145)*(1.-up)*exp(-max(0.,vW.y)*.056);
  diff*=min(1.,1.04/max(.01,max(diff.x,max(diff.y,diff.z))));
  vec3 base=s.rgb*diff + vec3(.012,.03,.055)*uSee*(1.-s.b);
  vec3 shine=spec+uRim*e*edge*mix(.53,.96,g);
  vec3 c=base+shine/(1.+1.48*shine) + m.a*s.rgb;
  if(m.b<.001){
    vec3 portraitLight=vec3(.78,.76,.79)+diff*.242;
    c=s.rgb*portraitLight+.09*shine*min(1.,s.r*1.6);
  }
  return mix(c,vec3(.65,.91,1.24)*(.73+.4*s.b),uFlash);
}`;
function ramp(gloss,emission,...colors){
  const swatch=colors.map(h=>[h>>16,(h>>8)&255,h&255,gloss,emission]);
  return swatch;
}
const ink=ramp(18,0,0x101328,0x11142b,0x222a43,0x343854),
  navy=ramp(100,0,0x131730,0x222949,0x354069,0x586e98),
  under=ramp(46,0,0x11152c,0x171c36,0x242b49,0x333d58),
  metal=ramp(218,0,0x283350,0x4b5a75,0x8999b0,0xc4dfef),
  pearl=ramp(157,0,0x515677,0x8893ac,0xdadada,0xfffaf0),
  silk=ramp(47,0,0x57516b,0x8b8598,0xe1d4bd,0xfff4de),
  cuff=ramp(68,0,0x302e45,0x53516a,0x73718a,0xa4a4b0),
  brown=ramp(90,0,0x21192d,0x432737,0x76453c,0xac6850),
  skin=ramp(30,0,0x622e3e,0xb45b55,0xed9971,0xffd3a1),
  scarf=ramp(51,19,0x601b32,0x9f1730,0xe82f2a,0xff783d),
  hair=ramp(154,0,0x51507a,0x8689ac,0xbdc7e4,0xf3f7ff),
  frost=ramp(170,0,0x8e9dc4,0xb8ccea,0xe1f0ff,0xffffff),
  led=ramp(58,171,0x166680,0x2ca5bc,0x4fe7ff,0xd1fcff),
  pin=ramp(132,60,0x692a2a,0xbe5e29,0xffad42,0xffe091);
// Profiles are drawn on a stable pixel grid. Reserve gloss 0 for the face:
// reduce coloured spill on the cheek and keep the pupil and lash dark.
const skinPaint=ramp(0,0,0xbf6568,0xf59c89,0xffc7ab,0xffe1c3);
const detail=ramp(0,0,0x271735,0x573553,0x985680,0xc07071,0x244988,0x50b5e1,0x94fbff,0xfffcf7);
const silver=ramp(102,0,0x323058,0x68688f,0x9fa8c9,0xd2d9f0,0xfdfbff);
const girl=[
'..........nnnnnn..........',
'.......nnnllllllnnn.......',
'.....nnllwwwwwwlllhn......',
'....nllwwwwwwwwwwllln.....',
'...nllwwllllllwwwllhln....',
'..nhllllllhlwllhwllhlhn...',
'..nhllhlllhllwllhllhlln...',
'.nhlllhlhlhllwwllhlhhlln..',
'.nhllhhlllhhlhllhhllnhln..',
'.nhhlhlllhhlhnlhhshlhnhln.',
'.nhhhhllhhnlhnhhspnshlnhn.',
'.nhhhhhlhnhlhshspppaanhn..',
'..nhhnhlhnlhhsspuuuuuph...',
'..nhnnhhhhlhspukkiiikup...',
'..nhjmnhhhlhspuuWdWikup...',
'...ndJjnhlhsspuuWbdduup...',
'...nnhhnnhhspuuuWcbdWuuu..',
'....nnhhnnhspuuuspppuup...',
'.....nnhhnhpspppuuuuupp...',
'......nnnnhsspuuuuurrp....',
'........nhnssspuuuuuup....',
'........nhnpsssppuup......',
'.........nnassssppp.......',
'..........saass...........',
'..........ssss............'];
const cowl=[
'.........nnnnnn........',
'.......nhhhllllnn......',
'.....nhhllllwwllln.....',
'....nhlllwwwllwwlln....',
'...nhhlllllhhlllllln...',
'..nnhhllllhhhlhllllln..',
'..nhhhlwlhhhnhhhlwwlln.',
'.nhhhllhhhnnhhllllwwlln',
'.nhhhlhhhnhhllwwwllllln',
'.nhnhhhhnnhhllhhhnnnnn.',
'.nhnhhhhnhhhhnniiiiii..',
'nhnnnhhhnnhnniiiiiii...',
'nhnhnnhhnnhniiiiiiii...',
'nhhnnnhhnhniiiiiissss..',
'nnhhnhhhhnniiiiissSSs..',
'.nhhhhhhhnniiissssSs...',
'..nnhhhhnnniissssss....',
'...nnnhhnnniissssss....',
'.....nnnnnniiissss.....',
'.......nnnniiiiss......'];
const faces=[{
 n:silver[0],h:silver[1],l:silver[3],w:silver[4],j:metal[0],m:metal[2],J:led[2],
 a:skinPaint[0],s:skinPaint[1],p:skinPaint[2],u:skinPaint[3],
 i:detail[0],k:detail[0],r:detail[3],d:detail[4],b:detail[5],c:detail[6],W:detail[7]},
 {n:silk[0],h:silk[1],l:silk[2],w:silk[3],i:ink[0],s:skin[1],S:skin[2]}];

function build(T,u){
  const base=new Uint8Array(4*N),form=new Uint8Array(4*N);
  function tex(data){
    const t=new T.DataTexture(data,W,H,T.RGBAFormat);
    t.magFilter=t.minFilter=T.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;
    return {value:t};
  }
  u.uPortrait={value:new T.Vector2()};u.uAlign={value:0};u.tSuit=tex(base);u.tForm=tex(form);u.uSuit={value:0};u.uFlash={value:0};
  let f=1,fine=false;
  u.uEdge={value:0};u.uSegment={value:new T.Vector4()};
  function begin(active,stroke){fine=stroke;u.uEdge.value=0;u.uSuit.value=0;u.uFlash.value=0;if(active)base.fill(0);}
  function put(x,y,c,nx,ny){
    const j=(y*W+x)*4;
    base[j]=c[0];base[j+1]=c[1];base[j+2]=c[2];base[j+3]=77;
    form[j]=128+clamp(nx*f*124,-126,126);form[j+1]=128-clamp(ny*124,-126,126);
    form[j+2]=c[3];form[j+3]=c[4];
  }
  // A tapered capsule with analytic surface normals, quantised palette bands,
  // and rounded joints. Coordinates are always local to the facing character.
  function band(x0,y0,x1,y1,r0,r1,p,flat=-1){
    let ax=x0*3,ay=y0*3,bx=x1*3,by=y1*3;
    const dx=bx-ax,dy=by-ay,inv=1/(dx*dx+dy*dy||1);
    const big=Math.max(r0,r1)*3;
    const left=Math.max(1-ox,Math.ceil(Math.min(ax,bx)-big)),right=Math.min(ox-1,Math.floor(Math.max(ax,bx)+big));
    const top=Math.max(-oy,Math.ceil(Math.min(ay,by)-big)),bottom=Math.min(H-oy-1,Math.floor(Math.max(ay,by)+big));
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
      const t=clamp(((x-ax)*dx+(y-ay)*dy)*inv,0,1);
      const rx=x-ax-t*dx,ry=y-ay-t*dy,r=3*mix(r0,r1,t),d=rx*rx+ry*ry;
      if(d>r*r)continue;
      const nx=rx/r,ny=ry/r;
      const tone=flat>=0?flat:d>r*r*.78?0:ny>.48||nx<-.46?1:nx>.32||ny<-.5?3:2;
      if(p===hair&&flat>=0){
        // Project out the tangent at each rounded join of a strand.
        const lateral=(dx*ny-dy*nx)*inv;
        put(ox+f*x,oy+y,p[tone],-dy*lateral*.58,dx*lateral*.58);
      }else put(ox+f*x,oy+y,p[tone],nx*.91,ny*.91);
    }
  }
  function spot(x,y,r,p,c=-1){band(x,y,x,y,r,r,p,c)}
  function seam(x,y,X,Y,r,p,c){band(x,y,X,Y,r,r,p,c)}
  function portrait(x,y,male){
    const pic=male?cowl:girl,pal=faces[+male],mx=male?11:12,my=male?10:14;
    const sx=Math.round(3*x),sy=Math.round(3*y);
    u.uPortrait.value.set(f*sx/3,sy/3);
    for(let j=0;j<pic.length;j++){
      const row=pic[j];
      for(let i=0;i<row.length;i++){
        const color=pal[row[i]];if(!color)continue;
        put(ox+f*(sx+i-mx),oy+sy+j-my,color,(i-mx)*(male?.079:.052),(j-(male?10:12))*(male?.082:.051));
      }
    }
  }
  // One continuous fitted jacket, parameterised in shoulder-to-hip space.
  // A spline defines the outline. Continuous normals are independent of the
  // quantised cel ramp so there are no intersecting lobes on the front.
  const edgeCurve=[1.38,2.14,2.62,3.10,3.67,4.32,4.87,5.2,5.36,5.34,5.18,4.84,4.23,3.22,2.54,2.34,2.29,2.25];
  function profile(q){
    const u=clamp((q+1)*2,0,16.99),i=Math.floor(u),t=u-i;
    const a=edgeCurve[Math.max(0,i-1)],b=edgeCurve[i],c=edgeCurve[i+1],d=edgeCurve[Math.min(i+2,17)];
    return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
  }
  const jacket=ramp(60,0,0x3c405e,0x676885,0x989abd,0xd3d5e5,0xf6f2ea,0xfff9ef);
  function coat(A,sk){
    const [sx,sy]=sk.sh,tx=(sk.hipX-sx)/10,ty=(sk.hipY-sy)/10;
    const lag=A.chest,ax=A.pose.x+f*(mix(sk.hipX,sx,.7)+4),ay=A.pose.y-1+mix(sk.hipY-1,sy+1,.7);
    const dx=lag.init?clamp(f*(lag.x-ax)*.10,-.24,.24):0;
    const dy=lag.init?clamp((lag.y-ay)*.16,-.44,.44):0;
    const X=Math.round(sx*3),Y=Math.round(sy*3);
    for(let y=Y-25;y<=Y+28;y++)for(let x=X-27;x<=X+27;x++){
      const rx=x/3-sx,ry=y/3-sy;
      const u=rx*ty-ry*tx,v=rx*tx+ry*ty;
      if(v<-.96||v>6.96)continue;
      const back=-2.57+.31*Math.max(v,0)/7+.55*Math.max(-v,0);
      if(u<back)continue;
      const t=clamp((u-.35)/3.4,0,1)*clamp(1-((v-3.3)/4.25)**2,0,1);
      const q=v-dy*t;
      const front=profile(q)+dx*t;
      if(u>front)continue;
      const l=u-back,r=front-u,hem=6.86-v-.14*u;
      if(hem<0)continue;
      const wrap=clamp((u-.74)/3.7,0,1);
      const nx=clamp((u-.6)*.20-.19,-.88,.86);
      const ny=clamp((q-3.36)*(.14+.19*wrap),-.83,.9);
      const shade=q-.24*Math.max(u,0)+.24*Math.max(-u,0);
      let c=jacket[3];
      if(shade<2.8)c=jacket[4];
      if(shade<1.97&&u>2.5&&q>1.1)c=jacket[5];
      if(q>4.44+.47*wrap-.12*Math.max(0,r-1))c=jacket[2];
      if(q>5.33-.25*Math.max(0,r-1)&&u>.7)c=jacket[1];
      if(l<1.05||u<-.85&&v>2.45)c=jacket[2];
      if(l<.45||v<-.68||r<.29)c=jacket[1];
      if(v<.34-.24*u)c=navy[1];
      if(hem<.81)c=navy[1];
      if(hem<.34)c=ink[1];
      if(l<.47&&hem<2.15)c=navy[1];
      if(u>1.08&&Math.abs(u-1.8+.14*v)<.17&&v<1.8)c=metal[2];
      put(ox+f*x,oy+y,c,nx*ty+ny*tx,-nx*tx+ny*ty);
    }
    // The stand collar belongs to the jacket, so it tips with the torso.
    const Xc=sx-tx*.89,Yc=sy-ty*.89;
    seam(Xc-ty*2.06,Yc+tx*2.06,Xc+ty*1.72,Yc-tx*1.72,.72,navy,1);
    spot(Xc+ty*1.45,Yc-tx*1.45,.34,led,2);
  }
  function paint(A,sk,flash){
    const h=A.pose,male=!!A.look;
    f=h.face;
    const hx=sk.hipX,hy=sk.hipY,[sx,sy]=sk.sh,kx=sk.hd[0],ky=sk.hd[1]+1;
    // Simulation keeps hair and coat tails in world coordinates.
    function stream(ch,back){
      const list=ch.p;
      for(let i=list.length-1;i>0;i--){
        const a=list[i-1],b=list[i],t=i/(list.length-1);
        const x=(a.x-h.x)*f,y=a.y-h.y+1,X=(b.x-h.x)*f,Y=b.y-h.y+1;
        const r=back?.91:1.56;
        band(x,y,X,Y,r,r*(1-t*.34),back?cuff:silk,back?1:2);
        if(!back)seam(x-.6,y+.25,X-.6,Y+.25,.32,cuff,2);
      }
    }
    function leg([x,y,X,Y],near){
      const a=hx+(near?.78:-.78),p=near?navy:under;
      const boot=near?(male?brown:pearl):(male?under:cuff);
      const far=near?1:.92;
      band(a,hy,x,y,2.01*far,1.17*far,p);
      if(near&&!male){
        seam(a+.08,hy+.22,x+.12,y-.18,.29,led,1);
        const tx=mix(a,x,.44),ty=mix(hy,y,.44);
        band(tx,ty,mix(a,x,.56),mix(hy,y,.56),1.75,1.62,ink,1);
        spot(tx+.33,ty,.43,metal,2);
      }
      band(x,y,X,Y-1,1.21,.96,p);
      spot(x,y,1.26,near?metal:under);
      const m=mix(x,X,.34),n=mix(y,Y-1,.34);
      band(m,n,X,Y-.96,1.57,1.06,boot);
      if(near){
        seam(m-.35,n+.15,X-.34,Y-1.27,.35,male?brown:metal,1);
        seam(m+.32,n+.05,m+.33,n+.81,.25,male?pin:led,2);
      }
      // The sole is tangent to the deck. Keep the lead toe pointed forward.
      band(X-.35,Y-.83,X+2.62,Y-.33,1.13,.69,boot);
      seam(X-1.06,Y+.26,X+3.06,Y+.26,.34,ink,0);
      if(near)seam(X+.68,Y-1.13,X+2.4,Y-.81,.27,male?brown:pearl,3);
    }
    function arm([x,y,X,Y],near){
      const p=near?(male?silk:pearl):cuff;
      const glove=near?(male?brown:navy):under;
      band(sx,sy,x,y,near?1.53:1.19,1.01,p);
      band(x,y,X,Y,1.18,.74,glove);
      if(male){
        band(x,y,mix(x,X,.47),mix(y,Y,.47),1.27,1.84,p);
        if(near)seam(x-.26,y+.6,mix(x,X,.44)-.35,mix(y,Y,.44)+.66,.39,silk,1);
      }else if(near){
        spot(sx,sy,1.54,pearl);
        band(mix(sx,x,.46),mix(sy,y,.46),mix(sx,x,.71),mix(sy,y,.71),1.45,1.29,scarf);
        spot(mix(sx,x,.57),mix(sy,y,.57),.36,scarf,3);
        seam(mix(x,X,.16),mix(y,Y,.16),mix(x,X,.63),mix(y,Y,.63),.33,metal,2);
      }
      spot(X,Y,1.04,glove);
      if(near){
        spot(X+.23,Y-.18,.58,male?brown:metal,2);
        spot(mix(x,X,.74),mix(y,Y,.74),.38,male?pin:led,2);
      }
    }
    // Fill the silhouette first, then lay down uninterrupted hair strands.
    // The brightest streak follows the chain continuously across its joints.
    function ponytail(){
      const list=A.pony.p,last=list.length-1;
      for(let layer=0;layer<4;layer++){
        let px,py;
        for(let i=0;i<=last*3;i++){
          const t=i/3,j=Math.min(last-1,Math.floor(t)),k=t-j,z=t/last;
          const a=list[Math.max(0,j-1)],b=list[j],c=list[j+1],d=list[Math.min(last,j+2)];
          const cubic=(a,b,c,d)=>b+.5*k*((c-a)+k*((2*a-5*b+4*c-d)+k*(3*(b-c)+d-a)));
          const xx=cubic(a.x,b.x,c.x,d.x),yy=cubic(a.y,b.y,c.y,d.y);
          const dx=(c.x-b.x)*f,dy=c.y-b.y,inv=1/Math.max(.2,Math.hypot(dx,dy));
          const rad=.32+1.34*Math.sin(Math.PI*(.16+z*.81));
          const off=layer===0?0:layer===1?.22:layer===2?-.33:.95+Math.sin(z*10+h.t*.063)*.4;
          const x=f*(xx-h.x)-dy*inv*rad*off,y=yy-h.y+1+dx*inv*rad*off;
          if(i>0){
            const r=layer===0?rad:layer===1?rad*.62:layer===2?.32:.23;
            const col=layer===0?1:layer===1?2:layer===2?3:1;
            seam(px,py,x,y,r,hair,col);
          }
          px=x;py=y;
        }
      }
    }
    if(male)stream(A.tailB,true);
    arm(sk.armB,false);leg(sk.legB,false);
    if(!male)ponytail();
    band(hx,hy,sx,sy,2.18,2.76,navy);
    band(sx,sy,kx,ky,1.53,1.25,skin);
    leg(sk.legF,true);

    if(male){
      band(hx-.7,hy+2.9,sx,sy,2.75,3.02,silk);
      stream(A.tailA,false);
      seam(hx+1.61,hy+2.6,sx+2.05,sy+.3,.92,navy,1);
      seam(hx-2.43,hy-1.6,hx+2.49,hy-1.84,.99,scarf,2);
      const lift=h.kind==='rise'?-2.4:h.kind==='dash'||h.kind==='airdash'?-1.64:.32;
      band(hx+2.5,hy-1.8,hx+2.45+lift,hy+4.98,.81,.41,scarf);
      spot(hx+2,hy-1.64,.76,pin);
      seam(sx-1.46,sy-.92,hx+1.39,hy-2.48,.55,brown,1);
      seam(sx-1.39,sy-.9,hx+1.44,hy-2.4,.22,brown,3);
      spot(mix(sx,hx,.45),mix(sy,hy,.45)-1.05,.45,pin,2);
      seam(hx-2.38,hy-.31,hx-2.42,hy+2.7,.25,silk,1);
      band(sx-2.2,sy-1.13,sx+.84,sy+.3,1.94,1.03,silk);
    }else{
      seam(hx-1.9,hy-.7,hx+1.82,hy-1.23,.71,ink,1);
      spot(hx-.9,hy-1.05,.58,metal);
      spot(hx+.19,hy-1.07,.28,pin,2);
      coat(A,sk);
    }
    portrait(kx,ky,male);
    arm(sk.armF,true);
    if(!male){
      spot(kx-3.6,ky-1.83,.85,scarf);
      spot(kx-3.7,ky-2.1,.4,scarf,3);
    }
    if(sk.blade&&fine){
      const b=sk.blade,dx=Math.cos(b.ang),dy=Math.sin(b.ang);
      const ax=sk.armF[2],ay=sk.armF[3],tx=ax+dx*1.76,ty=ay+dy*1.76;
      seam(ax-dx*1.61,ay-dy*1.61,ax,ay,.52,metal,1);
      seam(ax+dx*.4,ay+dy*.4,tx,ty,.67,metal,2);
      seam(tx+dy*1.56,ty-dx*1.56,tx-dy*1.56,ty+dx*1.56,.48,ink,2);
      spot(tx,ty,.69,led,2);
      u.uSegment.value.set(f*tx,ty,f*(sx+dx*b.reach),sy+dy*b.reach);
      u.uEdge.value=b.held||h.atk?.id==='charge'?2:1;
    }
    // One fine pixel of grazing light. Internal material seams do not glow.
    for(let y=1;y<H-1;y++){
      for(let j=(y*W+1)*4+3,end=(y*W+W-1)*4+3;j<end;j+=4){
        if(!base[j])continue;
        const dx=+!base[j+4]-!base[j-4],dy=+!base[j-4*W]-!base[j+4*W];
        if(dx||dy){
          base[j]=255;
          form[j-3]=128+clamp((form[j-3]-128)*.54+dx*70,-121,121);
          form[j-2]=128+clamp((form[j-2]-128)*.54+dy*70,-121,121);
        }
      }
    }
    u.uAlign.value=male?0:.25/192;u.uSuit.value=1;u.uFlash.value=flash?1:0;
    u.tSuit.value.needsUpdate=u.tForm.value.needsUpdate=true;
    return fine;
  }
  return {begin,paint};
}
G.Costume={build,glsl};
})(globalThis);
