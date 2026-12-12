// Articulated metalwork, markers and the terminal clock share a dynamic instance buffer.
// XY are in the play plane. Positive depth recedes towards the station.
(function(G){
'use strict';
function build(T,S,s){
 const {sin,cos,PI,abs,min,max,sqrt}=Math, tau=PI*2;
 const black=0x0b101e,navy=0x171e32,metal=0x435470,edge=0x9dabb8,ivory=0xf4ead1,
       red=0xff321b,amber=0xff8a19,white=0xffedbf,ox=0xa52420,ice=0x42f4ff,pink=0xff2977;
 const cap=1050;
 for(let i=0;i<cap;i++)S.box(0,0,0,1,1,1,0);
 const m=S.bake(true,false),ib=m.userData.ib,data=ib.array;
 m.userData.lo=-480;m.userData.hi=480;m.userData.hide=true;
 ib.setUsage(T.DynamicDrawUsage);
 let index=0,base=0,hurt=0;
 function box(x,y,d,w,h,z,c,k=7,angle=0){
   const a=index*11;
   data[a]=x-base;data[a+1]=y;data[a+2]=-d;data[a+3]=w;data[a+4]=h;data[a+5]=z;
   data[a+6]=(c>>16&255)/255;data[a+7]=(c>>8&255)/255;data[a+8]=(c&255)/255;
   data[a+9]=k===7?k+hurt:k;data[a+10]=angle;index++;
 }
 function line(x,y,x2,y2,d,r,c,k=7,z=1){
    const u=x2-x,v=y2-y;
    box((x+x2)/2,(y+y2)/2,d,sqrt(u*u+v*v)+.22,r,z,c,k,Math.atan2(v,u));
 }
 function arc(x,y,d,r,h,a,b,count,w,c,k){
    for(let i=0;i<count;i++){
      const f=a+(b-a)*i/count,g=a+(b-a)*(i+1)/count;
      line(x+r*cos(f),y+h*sin(f),x+r*cos(g),y+h*sin(g),d,w,c,k,.37);
    }
 }
 // Tapered edges are constructed in the local frame of the plate.
 function quill(x,y,d,angle,len,w,c,energy,glow){
   const u=cos(angle),v=sin(angle);
   function piece(start,end,offset,width,D,C,K=7){
     const dist=(start+end)*len*.5;
     box(x+u*dist-v*offset,y+v*dist+u*offset,D,len*(end-start),width,1.25,C,K,angle);
   }
   piece(0,.75,0,w,d,black);piece(.31,.89,0,w*.57,d+.1,c);
   piece(.62,1,0,w*.25,d+.12,edge);
   piece(.06,.71,.05*w,w*.77,d-.62,c);
   piece(.08,.66,w*.405,.69,d-1.18,edge);
   piece(.73,.98,.02*w,.7,d-1.12,energy,glow);
   piece(.15,.69,-w*.11,w*.33,d-1.34,navy);
   piece(.22,.64,-w*.13,1.07,d-1.86,energy,glow);
   piece(.08,.15,.04*w,w*.71,d-1.56,metal);
   piece(.55,.59,.08*w,w*.51,d-1.96,black);
 }
 function arrows(x,y,f,length,t,c){
   const n=Math.floor(length/16);
   line(x,y,x+f*length,y,1.8,.8,c,1.52);
   for(let i=1;i<=n;i++){
     const at=x+f*i*15,g=1.69+.92*max(0,cos(i*.8-t*.32));
     for(const a of [-1,1])line(at-f*4,y+a*3.6,at,y,1.2,1.2,c,g);
   }
 }
 function sparks(x,y,t,n,c,power){
   for(let j=1;j<=n;j++){
     const a=j*2.4,v=power*(.38+.62*sin(7*j)**2);
     const vx=cos(a)*v,vy=sin(a)*v*.68+1.1,age=t*(.78+.31*cos(j*6.42));
     const u=x+vx*age,h=y+vy*age-.11*age*age;
     if(h<0)continue;
     line(u,h,u-vx*1.7,h-(vy-.21*age)*1.7,-1-j%3,.43+.43*(j%2),j%3?c:white,2.47);
   }
 }
 function drone(e,t){
   const x=e.x,h=352-e.y,f=e.dir,tilt=e.mode==='go'?-.24*f:.09*sin(t*.12);
   hurt=e.flash/9;
   for(const a of [-1,1]){
     const y=h+8+tilt*9*a;
     line(x,h+7,x+a*10,y,1,2.8,metal);
     box(x+a*10,y,0,5,6,6,navy,7,tilt);
     box(x+a*10,y+2,-1,6,2.5,6,ivory,7,tilt);
     box(x+a*10,y-3,-2,3.3,1,3,amber,2.56);
     box(x+a*10,y-4.5,0,1.6,2+sin(t*.67),1,red,2.1);
     line(x+a*10,y+4,x+a*15,y+8,1,2,metal);
   }
   box(x,h+6,0,14,9,8,black,7,tilt);
   box(x,h+10,-1,12,4,8,edge,7,tilt);
   box(x+f*2,h+6,-4.4,9,2,1,e.mode==='warn'?white:red,2.84,tilt);
   box(x+f*4,h+6,-5.2,3,1,1,white,2.9);
   quill(x-f*2,h+9,4,(f<0?.53:PI-.53),17,4,ox,amber,2);
   if(e.mode==='warn'){
     for(let i=0;i<4;i++)line(x+f*(7+i*7),h-i*6,x+f*(10+i*7),h-i*6-3,2,1.2,amber,2.27);
   }
   hurt=0;
 }
 function ram(e,t){
   const f=e.dir,x=e.x,h=352-e.y,u=e.mode==='warn'?min(1,e.t/24):0;
   const y=h+16-4*u;
   hurt=e.flash/8;
   for(const a of [-1,1]){
     const X=x+a*8;
     box(X,h+4,1,9,8,8,black);box(X,h+2,-3,10,2,2,metal);
     line(X,h+5,x+a*5,y,-1,6,metal,7,5);
     box(X,h+8,-4,6,4,2,edge,7,-.3*a);
   }
   box(x,y,0,17,14,10,metal);box(x,y+8,0,14,9,9,black);
   box(x+f*2,y+8,-5,8,2,1,red,2.9);
   box(x,y+13,0,15,3,11,ivory,7,-.1*f);
   for(const a of [0,1,2]){
     box(x-f*(8+a*2),y+10-a*4,3,6,11,7,ox,7,.4*f);
     box(x-f*(8+a*2),y+13-a*4,-1,4,2,1,amber,2.25);
   }
   box(x-f*4,y,-6,9,10,4,navy,7,.18*f);
   box(x-f*4,y+2,-8,7,3,1,edge);
   const X=x+f*(10+u*3);
   box(X,y-1,-4,7,22,8,black,7,.12*f);
   for(let i=-1;i<2;i++){
     box(X-i*f,y-1+6*i,-8,6,5,1,edge,7,.12*f);
     box(X+f*2-i*f,y-1+6*i,-9,1.5,4,1,red,1.8+u);
   }
   hurt=0;
   if(u)arrows(x+f*15,h+3,f,43,t,red);
 }
 function dial(x,y,r,t,c,u){
   for(let a=0;a<12;a++){
     const f=a*PI/6+t*.013;
     const l=a%3===0?4.4:2.2;
     line(x+(r-l)*cos(f),y+(r-l)*sin(f),x+r*cos(f),y+r*sin(f),12,.92,c,1.69);
     arc(x,y,13,r+1,r+1,f+.025,f+.485,4,.54,c,a/12<u?2.17:1.35);
   }
   for(let a=0;a<4;a++){
     const f=a*PI*.5-t*.023;
     arc(x,y,12,r-4,r-4,f,f+.57,6,1.22,c,1.75);
   }
 }
 function boss(t,fx){
   const q=s.duel,b=s.guard,x=b.x,f=q.face,h=352-b.y;
   const mode=q.mode,warm=mode==='wind',rush=mode==='rush',down=mode==='rest'||mode==='crack',
       dive=mode==='dive',aim=mode==='aim',cast=mode==='focus'||mode==='fire',second=q.phase===2;
   const t1=q.age,u=min(1,t1/q.len),v=1-(1-u)**2;
   const hot=cast?pink:down?ice:aim||dive?amber:red;
   const lift=mode==='molt'?sin(u*PI):0;
   const active=warm||aim||cast||mode==='molt',glow=active?2.02+u*.73:second?2.64:2.14;
   const knee=rush?12:down?8:warm?7*v:dive?6:0;
   const lean=rush?10:down?5:warm?-4*v:cast?-1:0;
   const bob=sin(t*.125)*.67;
   const y=h+26-knee+bob;
   const cx=x+lean*f;
   if(q.blast>0){
     const a=43-q.blast,yy=h+23;
     if(a<28){
       arc(x,yy,2,10+sqrt(a)*12,7+sqrt(a)*6,0,tau,38,1.95-a*.056,amber,2.6-a*.04);
       arc(x,yy,2,4+sqrt(a)*9,4+sqrt(a)*9,0,tau,46,1.44-a*.043,white,2.4-a*.04);
     }
     if(a<13){
       line(x-81,yy-15,x+81,yy+15,0,4.3-a*.3,white,2.7);
       line(x-18,yy+29,x+18,yy-29,0,2,amber,2.35);
     }
     for(let i=0;i<19;i++){
       const alpha=i*6.08+1.3,nx=x+sin(i*2.4)*a*(2.3+sin(i*17)),ny=yy+sin(alpha)*a*4-.124*a*a;
       if(ny>1)box(nx,ny,2,(i%4+1)*1.8,3,2,i%2?metal:ox,7,i+a*.17);
     }
     if(fx)sparks(x,yy,a,55,amber,5);
     return;
   }
   if(b.dead)return;
   if(active&&!dive){
     const rad=warm?40-11*v:cast?32+v*8:36;
     dial(cx,y+3,rad,t,hot,u);
   }
   if(warm){
     arrows(x+f*12,4,f,max(0,abs(q.to-x)-12),t,red);
     line(q.to,1,q.to,11,1,1.6,red,2.65);
   }
   if(aim||dive){
     const U=aim?min(1,t1/(q.len-30)):1,rad=20+(1-U)*10;
     for(const a of [-1,1]){
       line(q.mark+rad*a,2,q.mark+rad*a,10,.4,1.7,amber,2.6);
       line(q.mark+rad*a,10,q.mark+(rad-4)*a,10,.4,1,white,2.34);
       line(q.mark+6*a,22+4*sin(t*.2),q.mark,16+4*sin(t*.2),1,1.7,amber,2.75);
     }
     arc(q.mark,2,1,rad,2.3,0,tau,24,1.18,amber,2.2);
     for(let a=0;a<6;a++)box(q.mark,7+a*8,5,.82,4,1,amber,U>=1?2:1.56);
   }
   if(rush||dive){
     const [x0,y0]=q.line[0]||[x,b.y];
     const dx=cx-x0,dy=h-(352-y0);
     for(let j=0;j<7;j++){
       const z=j*3.04+4;
       // Swept tapered ribbons, lengthened at the leading wing.
       let px=cx,py=h+z;
       for(let k=1;k<=6;k++){
         const a=k/6,v=a*(.76+.31*cos(j*4.5));
         const x1=cx-(dx+f*11)*v,y1=h+z-dy*v+sin(a*4+j)*a*3.75;
         line(px,py,x1,y1,7+j*.2,(j===3?2.3:1.06)*(1.03-a*.86),j%3?red:amber,2.3-a);
         px=x1;py=y1;
       }
     }
     if(fx&&rush)sparks(x-19*f,2,4+t1%7,12,amber,2.92);
   }
   if(q.splash){
     const k=21-q.splash;
     for(const a of [-1,1]){
       line(x+a*1.9*k,2,x+a*4*k,2,1,1.7*q.splash/20,amber,2.12);
     }
     if(fx)sparks(x,2,k,22,amber,4.4);
   }
   if(q.flash){
     const a=14-q.flash,r=sqrt(a)*5.8;
     for(let j=0;j<6;j++){
       const tilt=j*PI/3+.21,inner=r*a*.067;
       line(q.parryX+inner*cos(tilt),17+inner*sin(tilt),q.parryX+r*cos(tilt),17+r*sin(tilt),-3,1.48-.085*a,ice,2.78);
     }
   }
   if(q.ring){
     const a=23-q.ring,r=9+sqrt(a)*8;
     arc(cx,y,6,r,r,0,tau,38,q.ring*.086,down?ice:red,1.6+q.ring*.05);
   }
   // Two banks of independently hinged cooling vanes. Near and far pinions
   // fold together into a swept shape when the low rush is committed.
   hurt=b.flash/10;
   for(const side of [-1,1]){
     const rear=side*f<0;
     const nx=cx+side*8,ny=y+6;
     const amp=second?1:.77;
     const spread=rush?.11:down?.34:aim?.95:dive?.45:warm?.58-.34*v:cast?.91:mode==='molt'?1.12:.72;
     const tilt=rush?-.04:down?-.68:aim?.22:dive?.67:warm?.66:cast?.18:.37;
     const span=second?5:4;
     const sweep=(warm||rush)&&!rear;
     for(let a=span-1;a>=0;a--){
       if(a===span-1&&q.broken>=(side<0?1:2))continue;
       const u=a/(span-1);
       const da=tilt+spread*(.82-1.56*u)+.053*sin(t*.12+u*3+side);
       const angle=sweep?(f===1?PI-.55-u*.59:.55+u*.59):side>0?da:PI-da;
       const len=(31+12*(1-u)+lift*10+(rear?5:0))*amp*(down?.75:1);
       const dx=nx+side*(5-u*5),dy=ny+3-u*10;
       quill(dx,dy,10+a*1.63+(sweep?6:0),angle,len,6.1-u*1.3,
         a===0?edge:a===1?ox:navy,hot,glow);
     }
     line(cx,ny-7,nx+side*8,ny+7,7,6,metal,7,3);
     line(cx,ny-7,nx+side*8,ny+7,5,1.2,hot,2.3);
   }
   // Talons, knees, paired actuators, narrow waist and chest.
   for(const side of [-1,1]){
     const front=side===f;
     const x0=x+side*(10+knee*.72),y0=h+(aim||dive?front?5:0:0);
     const x1=x+side*(8+knee*.55)+f*(2+knee*.2),y1=h+11-knee*.37+(aim&&front?7:0);
     line(x+side*3,y-8,x1,y1,2,6.5,navy,7,6);
     line(x1,y1,x0,y0+3,0,6.3,metal,7,6);
     line(x1,y1,x0,y0+3,-3.25,2,edge);
     box(x1,y1,-3.5,6,6,2,black,7,.68);
     box(x1,y1,-5,3.8,3.8,1,ox,7,.68);
     box(x1,y1,-5.6,1.7,1.7,.5,hot,2.3,.68);
     box(x0+f*1.4,y0+2,-1,11,4,6,navy,7,-f*.09);
     box(x0+f*5.6,y0+1.4,-3,5,1.6,4,edge);
     box(x0,y0+.64,-4,8,.85,1,hot,2);
   }
   box(cx,y-6,1,13,14,9,black);
   for(let i=0;i<3;i++)box(cx,y-6-i*3,-4,10+i*2,1.6,1,metal,7,.06*f);
   box(cx,y+2,0,19,13,11,navy,7,.08*f);
   for(const a of [-1,1]){
     const X=cx+a*10;
     const swing=cast&&f===a?10:0,xy=cast&&f===a?0:down?-5:rush?4:-4;
     line(X,y+5,X+a*5,y-2,-1,7,metal,7,5);
     box(X,y+5,-1,11,7,10,a*f<0?metal:edge,7,-a*.29);
     box(X,y+8,-2,10,2,10,ivory,7,-a*.29);
     box(X,y+4,-6,6,2,1,red,1.85,-a*.29);
     const X2=X+a*(4+swing),H2=y+xy;
     line(X+a*5,y-2,X2,H2,-3,6,navy,7,5);
     box(X2,H2,-5,7,9,4,black,7,.2*a);
     box(X2,H2+1,-7.6,6,5,2,metal,7,.2*a);
     quill(X2,H2,-8.7,cast&&f===a?(f>0?0:PI):rush&&f===a?(f>0?.1:PI-.1):-PI*.5+a*.42,down?9:13,4,edge,hot,2.4);
   }
   // Beaked face with a single lit slit and split crest.
   const hx=cx+f*3,hy=y+12+(down?-1:0);
   box(hx,hy,0,13,10,10,black,7,-.1*f);
   box(hx-f*1.5,hy+4,-1.5,14,3,10,edge,7,-.13*f);
   box(hx+f*5,hy-1,-3,6,6,6,ivory,7,.68*f);
   box(hx+f*3,hy+1,-6,12,3,1.7,black,7,.08*f);
   box(hx+f*4,hy+1,-7,10,1.5,1,hot,2.82,.08*f);
   box(hx+f*6,hy+1,-7.6,3.1,1.2,.6,white,2.9,.08*f);
   quill(hx-f*2,hy+1,-5,f<0?.6:PI-.6,13,3.9,ox,hot,2.22);
   for(const a of [-1,1]){
     line(cx+a*9,y+6,cx,y-2,-6,4,edge);
     line(cx+a*9,y+4,cx,y-4,-7,1,ox);
   }
   const r=down?7:5;
   box(cx,y,-7.8,r+3,r+3,2,black,7,PI/4);
   box(cx,y,-9.1,r,r,1,hot,2.42,PI/4);
   box(cx,y,-9.8,r*.48,r*.48,.8,down?white:amber,2.9,PI/4);
   hurt=0;
   if(warm||cast){
     const r=1+(warm?u*4:u*6),x0=cast?cx+f*27:hx+f*6,y0=cast?y:hy+1;
     line(x0-r*3,y0,x0+r*3,y0,-11,.78,hot,2.22);
     if(mode==='focus')arc(x0,y0,-10,r,r,0,tau,17,1.3,pink,2.35);
   }
 }
 function orb(v,t){
   const back=!v.gate,f=v.vx>0?1:-1,x=v.x,y=352-(v.y||335);
   const c=back?ice:v.gate==='wave'?amber:pink;
   for(let a of [-1,1]){
     line(x,y,x-19*f,y+a*3,.4,.82,c,1.79);
     line(x-1*f,y,x-11*f,y+a*2,-.4,1.63,c,2.05);
   }
   box(x,y,-1,6,6,3,c,2.15,PI*.25);
   box(x,y,-3,3,3,2,white,2.73,PI*.25);
   if(v.gate==='wave'){
    for(let i=0;i<3;i++)line(x+f*5,y-6,x-f*(i*4),y+8-i*3,0,1.65,amber,2.4);
   }else{
     for(const a of [0,PI]){
       const tilt=a+t*.18;
       arc(x,y,2,7.7,7.7,tilt,tilt+2.5,10,.96,c,2.29);
     }
   }
 }
 const lamp={x:0,y:22,d:-5,c:new T.Color(red),power:0,r:114,shaft:0};
 S.lamps.push(lamp);
 return function update(on){
   index=0;hurt=0;base=Math.round(s.p.x);m.position.x=base;
   for(const e of s.pack)if(!e.dead&&abs(e.x-base)<420){
     if(e.role==='kite')drone(e,s.frame);else ram(e,s.frame);
   }
   const b=s.guard,q=s.duel;
   lamp.x=-2000;lamp.power=0;
   if(abs(b.x-base)<445&&(!b.dead||q.blast)){
     boss(s.frame,on('impact'));
     if(on('impact'))for(const part of q.shards){
       const a=part.age,d=part.side;
       for(let j=0;j<3;j++){
         const xx=part.x+d*a*(1.29+j*.57),yy=part.h+(1.6-j*.68)*a-.104*a*a;
         if(yy>2)quill(xx,yy,6-j,d*(.52+a*.21+j*.48),13-j*3,3,metal,ice,1.68);
         else if(yy>-16)sparks(xx,2,1-yy*.25,5,amber,1.91);
       }
     }
     lamp.x=b.x;lamp.y=352-b.y+18;
     lamp.c.setHex(q.mode==='crack'?ice:q.mode==='focus'?pink:red);
     lamp.power=b.dead?q.blast*.048:q.mode==='wind'?1+q.age/38:q.phase===2?1.42:.93;
   }
   for(const v of s.bullets)if(v.gate)orb(v,s.frame);
   if(q.echo)orb(q.echo,s.frame);
   if(index>cap)throw Error('KARASU geometry overflow');
   m.userData.hide=!index;
   m.geometry.instanceCount=index;
   if(index){ib.updateRange.offset=0;ib.updateRange.count=index*11;ib.needsUpdate=true;}
 };
}
G.Karasu={build};
})(globalThis);
