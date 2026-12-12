// 夜の街ルック試作：描画の段取り、後処理、入力、進行。
// 1コマの流れ：影 → 床に映す絵（舞台を上下に返して撮る）→ 舞台（低解像度＋奥行き）→ 霧と光（別の絵）→ にじみ・ぼかし → 画面の解像度で合成。
(function () {
'use strict';
const VERSION = 'v1.0.0';
const Z = ZankoSim, C = Z.C, T = Z.T, AU = window.ZankoAudio;
const $ = id => document.getElementById(id), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const frame = $('frame'), canvas = $('c'), R = Hero.R;
const params=new URLSearchParams(location.search),classic=params.get('combat')==='classic';
const gate=params.get('practice')==='gate',plant=params.get('practice')==='plant',practice=plant||gate;
const sim = TrainRun.create(gate?'gate':plant,classic,params.get('level')==='rush');
const GROUNDY = sim.L.GY * T, WORLD = sim.L.W * T;
const A = Hero.mkActor(1, 0); A.lastX = sim.p.x; Hero.actorStep(A, sim);

// 演出の入切（アクション演出と内訳を保存）。被写界深度は遠景と手前の外縁だけに掛ける
const FX = { echo:true,extra:true,stroke:true,rush:true,impact:true,lens:true,rail:true,on:true, smoke:true, ao:true, refl: true, shadow: true, rim: true, atmo: true, rain: true, bloom: true, dof: true, dofFront: true, grade: true, hud: false, ok: true };
const FXKEYS = [['on', '演出ぜんぶ'], ['stroke','セイバーの軌跡・溜め'], ['rush','ダッシュ演出・水しぶき'], ['impact','命中・撃破の火花'], ['lens','衝撃波の屈折'], ['rail','列車の投光・窓明かり'], ['refl', '濡れた床の映りこみ'], ['shadow','建物の影・光の遮蔽'], ['ao','接触陰影'], ['smoke','蒸気・ダッシュの後流'], ['rim', 'キャラの縁の光'], ['atmo', '霧・光の筋・光の輪'], ['rain', '雨'],
  ['bloom', 'ブルーム'], ['dof', '被写界深度（遠景をぼかす）'], ['dofFront', '　└ 手前もぼかす'], ['grade', '色調整・ビネット・粒'], ['hud', 'HUD のにじみ']];
const actionKeys=['stroke','rush','impact','lens','extra','echo'];
let actionOn=true,spacing=DashEcho.profiles[0].id;
// Keep the v0.6 choices when playing with the complete v0.5 effects.
const actionStore='night-street-last-train.action.1';
try {
  const prefs=JSON.parse(localStorage.getItem(actionStore));
  if(prefs && typeof prefs.modern==='boolean'){
    actionOn=prefs.modern;
    if(DashEcho.profiles.some(q=>q.id===prefs.spacing))spacing=prefs.spacing;
    for(const k of actionKeys)if(typeof prefs[k]==='boolean')FX[k]=prefs[k];
  }
} catch(_) { /* Storage may be unavailable for local files. */ }
function saveAction(){
  const prefs={modern:actionOn,spacing};
  for(const k of actionKeys)prefs[k]=FX[k];
  try{localStorage.setItem(actionStore,JSON.stringify(prefs));}catch(_){}
}
const costumeStore='night-street-last-train.costume.1';
// The v0.7.0 shared choice is still honoured on the first load for each actor.
const suits={hero:false,white:true};
let detailed=true;
try{
  for(const name of Object.keys(suits)){
    const pref=localStorage.getItem(costumeStore+'.'+name)??localStorage.getItem(costumeStore);
    if(pref==='detail'||pref==='classic')suits[name]=pref==='detail';
  }
}catch(_){}
function toggleCostume(){
  const key=A.look||'hero';
  suits[key]=detailed=!detailed;
  try{localStorage.setItem(costumeStore+'.'+key,detailed?'detail':'classic');}catch(_){}
  fxUI();
}
function toggleSpacing(){
  if(!on('rush')||!FX.echo)return;
  const list=DashEcho.profiles,index=list.findIndex(q=>q.id===spacing);
  spacing=list[(index+1)%list.length].id;
  current.echo.select(spacing); saveAction(); fxUI();
}
function toggleEcho(){
  if(!FX.on||!actionOn||!FX.rush)return;
  FX.echo=!FX.echo; saveAction(); fxUI();
}
function toggleAccent(){
  if(!FX.on||!actionOn)return;
  FX.extra=!FX.extra; saveAction(); fxUI();
}
const on=k=>FX.on && FX[k] && (actionOn||!actionKeys.includes(k));
let SEE = 3;                       // 主人公の見え方（0=素のまま 〜 4）。演出の入切とは別に効く
const SEENAME = ['0（素のまま）', '1', '2', '3', '4（強め）'];

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' }); } catch (e) { FX.ok = false; }
if (!FX.ok) { $('note').textContent = 'この環境では WebGL が使えないため、表示できません。'; $('note').style.display = 'block'; return; }
renderer.setPixelRatio(1); renderer.autoClear = false;
renderer.shadowMap.enabled=false;  // Static depth is generated in light.js.
const gl = renderer.getContext();
const HALF = renderer.capabilities.isWebGL2 && !!gl.getExtension('EXT_color_buffer_float');

const S=Stage.build(THREE,sim.L),scene=S.scene;
const ACT=Actors.build(THREE,S,sim);
const splinters=Fragments(THREE,S,GROUNDY),current=Current.build(THREE,S,GROUNDY);
current.echo.select(spacing);
for(let i=0;i<16;i++)S.lights.push({l:new THREE.PointLight(i===0?0x5cdcff:i===2?0xffad67:0x9fe8ff,0,i===2?192:108)});
const hitL=S.lights[1].l; S.blade=S.lights[0];
for(let i=0;i<9;i++)S.halos.push({x:0,y:0,D:0,r:45,c:[0,0,0],k:0});
const F=Fx.build(THREE,S,Hero),U=F.U;S.flare=S.halos.map(h=>h.mesh);
const art=Lumen.build(THREE,S,F,renderer), steam=Steam(THREE,S);
art.u.uVent.value=steam.tex;
for(let i=0;i<66;i++)steam.tick(204,sim.p,GROUNDY,true);
let quality=matchMedia('(pointer:coarse)').matches?2:3;
let paused=false,unlocked=false,hiddenUI=false;
const camera = new THREE.PerspectiveCamera(46, 2, 10, 5000);
const CAMD = 250, CAMY = 88, NEAR = 10, FAR = 5000;      // 遊ぶ面までの距離、目の高さ
camera.matrixAutoUpdate = true;

// ---- 描画先と、後処理のシェーダー ----
let W = 0, H = 0, FS = 1, RT = null, HOR = 0;
const TYPE = HALF ? THREE.HalfFloatType : THREE.UnsignedByteType;
function mkRT(w, h, depth) { const o = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: TYPE, format: THREE.RGBAFormat, depthBuffer: !!depth, stencilBuffer: false };
  const t = new THREE.WebGLRenderTarget(w, h, o); if (depth === 2) { t.depthTexture = new THREE.DepthTexture(w, h); t.depthTexture.type = THREE.UnsignedIntType; t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.NearestFilter; } return t; }
const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); quad.frustumCulled = false; quadScene.add(quad);
const PVS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pmat = (fs, u) => new THREE.ShaderMaterial({ vertexShader: PVS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
const mBlur = pmat('varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, v).rgb * 0.227; c += (texture2D(t, v + d * 1.385).rgb + texture2D(t, v - d * 1.385).rgb) * 0.316; c += (texture2D(t, v + d * 3.231).rgb + texture2D(t, v - d * 3.231).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }',
  { t: { value: null }, d: { value: new THREE.Vector2() } });
const mBright = pmat('varying vec2 v; uniform sampler2D t, ta; uniform float uA; void main(){ vec2 q=vec2(.00118,.0021);vec3 c=.25*(texture2D(t,v+q).rgb+texture2D(t,v-q).rgb+texture2D(t,v+vec2(q.x,-q.y)).rgb+texture2D(t,v-vec2(q.x,-q.y)).rgb)+texture2D(ta,v).rgb*uA*.64; float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.56, 1.23, l); gl_FragColor = vec4(min(c, vec3(6.0)), 1.0); }',
  { t: { value: null }, ta: { value: null }, uA: { value: 1 } });
const mFinal = pmat(`varying vec2 v;
  uniform sampler2D tScene, tBlur, tAtmo, tB1, tB2, tDepth, tNoise; uniform vec2 uLow, uSeed; uniform vec4 uOn,uLens;uniform vec2 uGrid; uniform float uFront, uNear, uFar, uPlay;
  void main(){
    // Smooth subpixel reconstruction if the presentation and geometry grids differ.
    vec2 sampleAt=v;
    if(uLens.w>.01){
      vec2 delta=v*uGrid-uLens.xy;
      float r=length(delta);
      float x=(r-uLens.z)/5.75;
      float bend=x*exp(-x*x*1.71)*uLens.w*2.25;
      sampleAt+=delta/max(r,1.)*bend/uGrid;
    }
    vec2 p = sampleAt * uLow - 0.5;
    vec2 uvs = (floor(p) + 0.5 + smoothstep(vec2(.025),vec2(.975),fract(p))) / uLow;
    vec3 c = texture2D(tScene, uvs).rgb;
    float z = texture2D(tDepth, uvs).x * 2.0 - 1.0, lin = 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)), D = lin - uPlay;
    float coc = uOn.z * clamp((D - 115.0) / 1020.0, 0.0, 0.74);
    coc = max(coc, uOn.z * uFront * clamp((-D - 52.0) / 62.0, 0.0, 0.92));
    c = mix(c, texture2D(tBlur, v).rgb, coc);
    // Keep the playable plane legible where blade, headlight and street lamp overlap.
    float focus=smoothstep(1.,11.,abs(D));
    vec3 air=texture2D(tAtmo,v).rgb;
    c+=air*uOn.y*(.51+.49*focus)/(1.+.44*max(air.r,max(air.g,air.b)));                         // 霧と光は、なめらかなまま重ねる
    c += (texture2D(tB1, v).rgb * 0.47 + texture2D(tB2, v).rgb * 0.71) * uOn.x*(.53+.47*focus);
    c = max(c, vec3(0.0)); vec3 hi = .69+.31*(1.-exp(-max(c-.69,vec3(0.))*3.22));
    c = mix(c,hi,step(.69,c));
    if (uOn.w > 0.5) {
      float l = dot(c, vec3(0.3, 0.59, 0.11));
      c = mix(vec3(l), c, 1.06); c = mix(c, c*c*(3.0-2.0*c),.22);
      c *= mix(vec3(.9,.99,1.075),vec3(1.06,1.016,.966),smoothstep(.05,.65,l)); c+=vec3(.009,.009,.02)*(1.-smoothstep(.0,.3,l));
      vec2 q = (v - 0.5) * vec2(1.15, 1.0); c *= 1.0 - 0.38 * smoothstep(0.3, 1.0, length(q) * 1.28);
      c += (texture2D(tNoise, uvs * uLow / 128.0 + uSeed).g - 0.5) * 0.012;
    }
    gl_FragColor = vec4(c, 1.0);
  }`, { tScene: { value: null }, tBlur: { value: null }, tAtmo: { value: null }, tB1: { value: null }, tB2: { value: null }, tDepth: { value: null }, tNoise: U.tNoise,
  uLens:{value:new THREE.Vector4()}, uGrid:{value:new THREE.Vector2()},uLow: { value: new THREE.Vector2() }, uSeed: { value: new THREE.Vector2() }, uOn: { value: new THREE.Vector4(1, 1, 1, 1) }, uFront: { value: 0 }, uNear: { value: NEAR }, uFar: { value: FAR }, uPlay: { value: CAMD } });
function pass(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); }
function blur(src, tmp, dst, r) { mBlur.uniforms.t.value = src.texture; mBlur.uniforms.d.value.set(r / src.width, 0); pass(mBlur, tmp); mBlur.uniforms.t.value = tmp.texture; mBlur.uniforms.d.value.set(0, r / tmp.height); pass(mBlur, dst); }

// Depth discontinuities in a 3D neighbourhood. Ignore sky, very distant edges and emissive highlights.
const mAO=pmat(`varying vec2 v;uniform sampler2D colorTex,zTex;uniform vec2 delta;
 float zAt(vec2 uv){return 50000./(5000.-texture2D(zTex,uv).r*4990.);}
 void main(){
 vec3 c=texture2D(colorTex,v).rgb;float z=zAt(v);float occ=0.;
 for(int i=0;i<10;i++){
   float a=float(i)*2.39996;
   vec2 dv=vec2(cos(a),sin(a))*delta*(1.15+.58*float(i));
   float dz=z-zAt(v+dv);
   occ+=smoothstep(.5,4.,dz)*(1.-smoothstep(8.,31.,dz));
 }
 c*=1.-.074*occ*(1.-smoothstep(.48,.93,max(c.r,max(c.g,c.b))));
 gl_FragColor=vec4(c,1.);}`,{colorTex:{value:null},zTex:{value:null},delta:{value:new THREE.Vector2()}});
function alloc() {
  if (RT) for (const k in RT) { if (RT[k].depthTexture) RT[k].depthTexture.dispose(); RT[k].dispose(); }
  const h2 = [Math.max(2, W >> 1), Math.max(2, H >> 1)], h4 = [Math.max(2, W >> 2), Math.max(2, H >> 2)];
  const mirror=quality===3?2:1;
  RT = { refl: mkRT(W*mirror, H*mirror, 1), scene: mkRT(W*quality, H*quality, 2), ao:mkRT(W*quality,H*quality,0), atmo: mkRT(W, H, 0), a: mkRT(W, H, 0), b: mkRT(W, H, 0), b1a: mkRT(h2[0], h2[1], 0), b1b: mkRT(h2[0], h2[1], 0), b2a: mkRT(h4[0], h4[1], 0), b2b: mkRT(h4[0], h4[1], 0) };
  U.uMistRes.value.set(W,H); U.tDepth.value = RT.scene.depthTexture; art.u.uReflect.value=RT.refl.texture; U.uRes.value.set(W*quality,H*quality);
  // 水平なカメラのまま、地平線を画面の下寄りに置く（上下にずらした投影）。遊ぶ面では 1 単位 = 1 画素
  const hor = HOR = Math.round(H*.255+88), k = NEAR / CAMD;
  camera.projectionMatrix.makePerspective(-W / 2 * k, W / 2 * k, (H - hor) * k, -hor * k, NEAR, FAR); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  mFinal.uniforms.uLow.value.set(W*quality,H*quality);
}
let isTouch = matchMedia('(pointer:coarse)').matches;
function layout() {
  const fw = frame.clientWidth, fh = frame.clientHeight; if (!fw || !fh) return;
  const band = fh / fw > 1.25, bh = band ? Math.round(Math.min(fw * 0.8, fh * 0.56)) : fh, dpr = window.devicePixelRatio || 1;
  const f=bh*dpr/216, nw=clamp(Math.ceil(fw*dpr/f),160,720), nh=216;
  $('view').style.height = bh + 'px'; frame.classList.toggle('band', band);
  let fs = Math.min(5,Math.max(1,Math.round(f))); while (fs > 1 && nw * nh * fs * fs > (isTouch ? 1.18e6 : 2.6e6)) fs--;          // 画面に出す絵の画素数の上限
  const cssW = (nw * f / dpr) + 'px';
  if (RT && nw === W && nh === H && fs === FS && canvas.style.width === cssW) { measureButtons(); hud.resize(); return; }
  W = nw; H = nh; FS = fs; renderer.setSize(W * FS, H * FS, false); canvas.style.width = cssW; canvas.style.height = (H * f / dpr) + 'px';
  alloc(); measureButtons(); info(); hud.resize();
}

// 足もとの置き影（跳ぶと薄くなる）
const foot = new THREE.Mesh(new THREE.CircleGeometry(1, 14), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false, fog: false }));
foot.rotation.x = -Math.PI / 2; foot.scale.set(8, 2.6, 1); foot.position.y = 0.3; scene.add(foot); S.floors.push(foot);

// ---- HUD（通信、引き出し線、調べる案内、記録のパネル） ----
const sfx = name => { if (AU) try { AU.event({ t: name }); } catch (_) { } };
function project(x, y, D) { const r = canvas.getBoundingClientRect(), fr = frame.getBoundingClientRect(), z = CAMD / (CAMD + D);
  return [r.left - fr.left + ((x - Math.round(cam.x)) * z + W / 2) * r.width / W, r.top - fr.top + (H - (HOR + (y - CAMY - Math.round(cam.lift)) * z)) * r.height / H]; }
const hud = Hud.build({ canvas: $('hud'), frame, project, sfx, compact: () => isTouch && frame.clientWidth > frame.clientHeight && frame.clientHeight < 520, unit: () => W ? canvas.getBoundingClientRect().width / W : 3,
  cast: { op: { name: '運行管制', tag: 'OPERATOR', img: 'op', faceBox: [0.528, 0.175, 0.706], fullH: 1100 } } });
// 調べる物の、舞台での位置と案内の文（ルール側は x しか持たないので、x で引く）
const THINGS = { 374: { y: 35, D: 45, text: '読む' }, 248: { y: 24, D: 30, text: '補給する' }, 218: { y: 30, D: 43, text: '操作する' }, 997: { y: 44, D: 40, text: '調べる' } };
for(const x of [3416,4776,6080])THINGS[x]=THINGS[248];
const say=(id,text,face=null)=>{if(!hiddenUI)hud.say(id,'op',face,[text]);};
function story(){
 if(!practice&&sim.p.x>768)say('jump','黄色い矢印で跳んで！');
 if(sim.p.x>2890&&sim.p.x<3150)say('factory','青緑の矢印でダッシュジャンプ。上層の搬送台に乗れるよ。','serious');
 if(!classic&&sim.p.x>=4710&&sim.p.x<5030)say('ram','赤い矢印が点いたら、正面からダッシュ斬り！','serious');
 if(sim.p.x>5860&&sim.p.x<6155)say('last',classic?'終着ゲートの番人よ。警告が出たら跳んで。':'赤い矢印は跳んで。桃色の光弾は斬って返せるよ。','worry');
 if(!classic&&sim.p.x>=6155&&hud.line?.text?.includes('赤い矢印'))hud.line=null;
 if(sim.guard.dead)say('clear','ゲート解放。右のホームへ急いで！','smile');
}
function onEvent(e) {
  if (e.t === 'talk') { const th = e.thing, q = THINGS[th.x] || { y: 30, D: 40 }; hud.open(th, { x: th.x, y: q.y, D: q.D }); }
  else if (e.t === 'hit') { hitL.color.set(0x9fe8ff); hitL.position.set(e.x, GROUNDY - e.y, 8); hitI = e.heavy ? 2.3 : 1.5; }
  else if (e.t === 'kill') { hitL.color.set(0xffa040); hitL.position.set(e.x, GROUNDY - e.y, 8); hitI = 1.85; }
  else if(e.t==='hurt')hud.hurt();
  else if(e.t==='slam'||e.t==='collapse'||e.t==='rebound'){
    hitL.color.set(e.t==='rebound'?0x43eaff:0xff581b);
    hitL.position.set(e.x,GROUNDY-e.y,9);hitI=e.t==='collapse'?3.6:2.22;
    R.shake=Math.max(R.shake||0,e.t==='collapse'?3.2:1.7);
  }
  else if(e.t==='heal'||e.t==='check'){hitL.color.set(0x87ffdb);hitL.position.set(e.x,24,8);hitI=1.6;}
  else if(e.t==='switch'){unlocked=true;say('open','あの店、まだ灯りがつくんだね。','smile');}
  else if(e.t==='clear'){finish();}
  else if(e.t==='respawn'){cam.x=e.x;cam.lift=0;A.lastX=e.x;if(e.x<2800)Express.reset(S.rail);}
}
let hitI = 0, nearWas = false;

// ---- 進行 ----
const cam = { x: sim.p.x, lift:0 };
let ext = null, tSec = 0, bladeI = 0;
function tick() {
  if(atTitle||paused||sim.cleared)return; tSec += 1 / 60; hud.tick(1 / 60);
  if (hud.panel) { readInput();                       // 記録を読んでいる間は、舞台の時間を止める（雨と光は動きつづける）
    if (padEdge.close) { hud.close(); padBlock = true; } else if (padEdge.next) { hud.next(); padBlock = true; }      // パッド：×・□・△・十字キー上で送る、○・OPTIONS で閉じる
    return; }
  const inp = readInput();
  TrainRun.step(sim,inp); Express.tick(S.rail,sim.p.x); story();adjustScene();
  for (const e of sim.events) { splinters.event(e); current.dispatch(e,sim.p,A); onEvent(e); if (AU && e.t !== 'talk') try { AU.event(e); } catch (_) { } }
  sim.events.length = 0; Hero.actorStep(A, sim); Hero.fxStep();
  splinters.step(sim.p);current.step(sim.p,A);
  const p=sim.p,b=sim.guard;
  const duel=!classic&&!b.dead&&p.x>6110;
  const tx=duel?p.x+clamp((b.x-p.x)*.46,-W*.31,W*.31):p.x+p.face*W*.07; cam.x += (tx - cam.x) * 0.12;
  cam.x=clamp(cam.x,W/2+6,WORLD-W/2-6);
  // Leave room above the saber at the top of a jump. Settle into one
  // height per lane rather than following the arc of every jump.
  const upper=p.x>3190&&p.x<4550&&GROUNDY-p.y>54;
  cam.lift+=(Number(upper)*17-cam.lift)*.103;
  if(hud.line?.text?.includes('上層の搬送台')&&p.x>=3190)hud.line=null;
  if(on('smoke')&&on('atmo')&&R.t%2===0)steam.tick(cam.x,p,GROUNDY);
}
function update() {
  const skin=F.costume;
  skin.begin(detailed,on('stroke'));
  const o = current.sprite(A,sim,on,detailed?skin.paint:null);
  F.setHero(o, GROUNDY);
  foot.position.x = sim.p.x;foot.position.y=sim.L.floor(sim.p.x)+.33; foot.material.opacity = 0.5 * clamp(1 - (GROUNDY - sim.p.y-foot.position.y) / 70, 0, 1); foot.visible = !sim.p.dead;
  ACT.update(GROUNDY,tSec,on);splinters.draw(on);current.draw(A,sim.p,on,detailed);
  hitI *= 0.76; hitL.intensity = hitI < 0.02 ? 0 : hitI*(on("impact")?.61:1);
  S.shutter.position.y+=(Number(unlocked)*65-S.shutter.position.y)*.07;
  S.louvre.position.y=S.shutter.position.y;
  S.gate.position.y+=(Number(sim.guard.dead)*100-S.gate.position.y)*.09;
  // 調べる案内（近くに物があるとき）
  { const th = !sim.p.act && !sim.p.dead ? sim.near : null, q = th ? THINGS[th.x] : null; hud.prompt = q ? { x: th.x, y: q.y, D: q.D, key: isTouch ? '調' : 'E', text: q.text } : null;
    if (!!q !== nearWas) { nearWas = !!q; document.body.classList.toggle('near', nearWas); measureButtons(); } }
  hud.bars = sim.enemies.filter(e => (classic||!e.boss)&&!e.dead&&e.maxHp>3&&Math.abs(e.x-cam.x)<W*.6).map(e => ({ x: e.x, y: GROUNDY-e.y+e.h+8, D: 0, w:e.boss?45:14, v: e.hp / e.maxHp, flash: e.flash > 0 ? e.flash / 8 : 0 }));     // 敵や障害物の体力（足すときは、ここに並べる）
  hud.hp = Math.max(0, sim.p.hp); hud.hpMax = C.HP; hud.glow = on('hud');
  // 刃の光
  const L = o.light, bl = S.blade.l; const want = L ? L.pow * .79 : 0; bladeI += (want - bladeI) * (want > bladeI ? 0.7 : 0.35);
  if (L) bl.position.set(L.x, GROUNDY - L.y, 4); bl.intensity = bladeI;
  art.update(cam.x,tSec,on,W,H,HOR);
  if(AU)AU.rail(S.rail,cam.x,paused);
  display();
  F.updateLights(); U.uTime.value = tSec; F.heroU.uRim.value = on('rim') ? 1 : 0; F.heroU.uSee.value = F.backU.uSee.value = SEE / 4;
  const sk = R.shake > 0.3 ? R.shake : 0, cx = Math.round(cam.x + (Math.random() - 0.5) * sk * 1.4); camera.position.set(cx, CAMY + Math.round(cam.lift) + Math.round((Math.random() - 0.5) * sk), CAMD); camera.rotation.set(0, 0, 0); camera.updateMatrixWorld(); U.uCam.value.copy(camera.position);
}

function draw() {
  if (!RT) return;

  for (const m of F.rain) m.visible = on('rain');
  renderer.setClearColor(0x05080c, 1);
  // 1. 床に映す絵：舞台を上下に返して、同じカメラで撮る
  
  if (on('refl')) { for (const m of S.floors) m.visible = false; art.u.uFlip.value=-1;scene.scale.y = -1; scene.updateMatrixWorld(true); camera.layers.set(0);
    RT.refl.scissorTest=true;
    RT.refl.scissor.set(0,0,RT.refl.width,Math.ceil(RT.refl.height*.49));
    renderer.setRenderTarget(RT.refl); renderer.clear(); renderer.render(scene, camera);
    art.u.uFlip.value=1;scene.scale.y = 1; scene.updateMatrixWorld(true); for (const m of S.floors) m.visible = true; foot.visible=!sim.p.dead; }
  // 2. 舞台（＋雨）
  camera.layers.set(0); camera.layers.enable(2); renderer.setRenderTarget(RT.scene); renderer.clear(); renderer.render(scene, camera);
  // 3. 霧と光（舞台の奥行きを見て、物の後ろは描かない）
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0x000000, 1); renderer.setRenderTarget(RT.atmo); renderer.clear();
  if (on('atmo')) { camera.layers.set(1); renderer.render(scene, camera); }
  // 4. にじみ（明るい所だけ）と、ぼかし
  const u=mFinal.uniforms;
  let base=RT.scene;
  if(on('ao')){
    mAO.uniforms.colorTex.value=RT.scene.texture;mAO.uniforms.zTex.value=RT.scene.depthTexture;
    mAO.uniforms.delta.value.set(.72/W,.72/H);pass(mAO,RT.ao);base=RT.ao;
  }
  if (on('bloom')) { mBright.uniforms.t.value = base.texture; mBright.uniforms.ta.value = RT.atmo.texture; pass(mBright, RT.b1a); blur(RT.b1a, RT.b1b, RT.b1a, 1.2); blur(RT.b1a, RT.b2b, RT.b2a, 1.0); blur(RT.b2a, RT.b2b, RT.b2a, 1.6); }
  if (on('dof')) { blur(base, RT.a, RT.b, 1.3); blur(RT.b, RT.a, RT.b, .74); }
  // 5. 画面の解像度で合成
  u.tScene.value = base.texture; u.tBlur.value = RT.b.texture; u.tAtmo.value = RT.atmo.texture; u.tB1.value = RT.b1a.texture; u.tB2.value = RT.b2a.texture; u.tDepth.value = RT.scene.depthTexture;
  u.uOn.value.set(on('bloom') ? 1 : 0, on('atmo') ? 1 : 0, on('dof') ? 1 : 0, on('grade') ? 1 : 0); u.uFront.value = FX.dofFront ? 1 : 0; u.uSeed.value.set(Math.random(), Math.random());
  const pulse=current.lens;
  u.uGrid.value.set(W,H);
  u.uLens.value.set(W*.5+pulse.x-camera.position.x,HOR+pulse.y-camera.position.y,pulse.z,pulse.w);
  pass(mFinal, null);
  
}

// ---- 入力（pixel-field / ZANKO と同じ：2度押しダッシュ、左クリックで斬る、右クリックでジャンプ・空中でエアダッシュ、タッチ、パッド） ----
const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'jump', KeyK: 'jump', KeyX: 'jump', KeyJ: 'attack', KeyZ: 'attack', ShiftLeft: 'dash', ShiftRight: 'dash', KeyL: 'dash', KeyC: 'dash', KeyE: 'interact', KeyW: 'interact', ArrowUp: 'interact', KeyF: 'interact' };
const held = { left: false, right: false, jump: false, dash: false, attack: false, interact: false }, latch = { jump: 0, dash: 0, attack: 0, interact: 0 };
let tapDash = null, lastTap = { dir: 0, at: 0 }, dashLatch = 0, rmbRecent = 0, padSeen = false;
let fakePad = null;
let padPrev = { next: false, close: false }, padEdge = { next: false, close: false }, padBlock = false;   // パッドの「押した瞬間」（記録のパネルの文字送り用）
const mouse = { attack: false, jump: false };
function wake() { if (AU && !AU.ready) try { AU.start(); AU.setPlay(true); } catch (_) { } rainSound(); }
addEventListener('keydown', e => { const act = KEYMAP[e.code]; if (act) e.preventDefault(); if (e.repeat) return; wake();
  if (hud.panel) { if (act === 'interact' || act === 'attack' || act === 'jump' || e.code === 'Enter') hud.next(); else if (e.code === 'Escape') hud.close(); return; }
  if (e.code === 'KeyH') { setHero(); return; }
  if (e.code === 'KeyP') { FX.on = !FX.on; fxUI(); return; }
  if (e.code === 'KeyM' && AU) { AU.setVol('bgm', AU.vol.bgm > 0 ? 0 : 50); return; }
  if (e.code === 'F3') { e.preventDefault(); $('ver').classList.toggle('more'); return; }
  if (!act) return; held[act] = true; if (act in latch) latch[act] = 2;
  if (act === 'left' || act === 'right') { const dir = act === 'left' ? -1 : 1, now = performance.now(); if (lastTap.dir === dir && now - lastTap.at < 240) tapDash = { dir }; lastTap = { dir, at: now }; } });
addEventListener('keyup', e => { const act = KEYMAP[e.code]; if (act) held[act] = false; });
const stickEl = $('stick'), knob = $('stickKnob'), stick = { id: null, ox: 0, oy: 0, axis: 0 }, pointers = new Map();
let buttons = [];
function measureButtons() { buttons = [...document.querySelectorAll('.tbtn')].map(el => { const r = el.getBoundingClientRect(); return { el, act: el.dataset.act, x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; }); }
function buttonAt(x, y) { let best = null, bd = 1e9; for (const b of buttons) { if (!b.r) continue; const d = Math.hypot(x - b.x, y - b.y) / b.r; if (d < 1.75 && d < bd) { best = b; bd = d; } } return best; }
function showButtons(o) { for (const b of buttons) b.el.classList.toggle('on', !!o[b.act]); }
function stickStart(e) { const half = (stickEl.offsetWidth || 116) / 2 + 6; stick.id = e.pointerId; stick.ox = clamp(e.clientX, half, frame.clientWidth * 0.5); stick.oy = clamp(e.clientY, half, frame.clientHeight - half); stickEl.style.left = stick.ox + 'px'; stickEl.style.top = stick.oy + 'px'; stickEl.classList.add('active'); stickMove(e); }
function stickMove(e) { const reach = (stickEl.offsetWidth || 116) * 0.31; let dx = e.clientX - stick.ox;
  if (Math.abs(dx) > reach) { stick.ox = e.clientX - Math.sign(dx) * reach; stickEl.style.left = stick.ox + 'px'; dx = Math.sign(dx) * reach; }
  stick.axis = Math.abs(dx) < reach * 0.3 ? 0 : Math.sign(dx); knob.style.transform = 'translate(' + dx + 'px,' + clamp(e.clientY - stick.oy, -reach * 0.4, reach * 0.4) + 'px)'; }
function stickEnd() { stick.id = null; stick.axis = 0; stickEl.classList.remove('active'); stickEl.style.left = stickEl.style.top = ''; knob.style.transform = ''; }
function setTouch(v) { if (isTouch === v) return; isTouch = v; document.body.classList.toggle('touch', v); layout(); }
function press(act) { latch[act] = 2; if (act === 'dash') dashLatch = C.DASH_T; }
frame.addEventListener('pointerdown', e => { wake();
  if (e.pointerType === 'touch') setTouch(true);
  if (e.target.closest('button,#fxPanel')) return;
  if (hud.panel) { e.preventDefault(); hud.next(); return; }
  { const q = hud.promptRect, fr = frame.getBoundingClientRect(), px = e.clientX - fr.left, py = e.clientY - fr.top;      // 案内の札を直接押す
    if (q && px >= q[0] && px <= q[0] + q[2] && py >= q[1] && py <= q[1] + q[3]) { e.preventDefault(); latch.interact = 2; hud.closedAt = performance.now(); return; } }
  if (e.pointerType !== 'touch') return;
  e.preventDefault();
  if (stick.id === null && e.clientX < frame.clientWidth * 0.45 && !buttonAt(e.clientX, e.clientY)) { stickStart(e); return; }
  const b = buttonAt(e.clientX, e.clientY); pointers.set(e.pointerId, b ? b.act : null); if (b) press(b.act); });
addEventListener('pointermove', e => { if (e.pointerId === stick.id) stickMove(e);
  else if (pointers.has(e.pointerId)) { const b = buttonAt(e.clientX, e.clientY), was = pointers.get(e.pointerId), now = b ? b.act : null; if (now !== was) { pointers.set(e.pointerId, now); if (now) press(now); } } });
function pointerEnd(e) { if (e.pointerId === stick.id) stickEnd(); pointers.delete(e.pointerId); }
addEventListener('pointerup', pointerEnd); addEventListener('pointercancel', pointerEnd);
for (const type of ['touchend', 'touchcancel']) addEventListener(type, e => { if (e.touches.length === 0 && (stick.id !== null || pointers.size)) { stickEnd(); pointers.clear(); showButtons({}); } }, { passive: true });
const mouseAct = e => e.button === 0 ? 'attack' : e.button === 2 ? 'jump' : null;
frame.addEventListener('mousedown', e => { const act = mouseAct(e); if (!act || e.target.closest('button,#fxPanel') || hud.panel || performance.now() - (hud.closedAt || 0) < 250) return; e.preventDefault(); mouse[act] = true; latch[act] = 2; if (act === 'jump') rmbRecent = 3; });
addEventListener('mouseup', e => { const act = mouseAct(e); if (act) mouse[act] = false; });
frame.addEventListener('contextmenu', e => e.preventDefault());
function releaseAll() { for (const k in held) held[k] = false; mouse.attack = mouse.jump = false; dashLatch = 0; tapDash = null; stickEnd(); pointers.clear(); showButtons({}); }
addEventListener('blur', releaseAll);
function readInput() {
  if (ext) return Object.assign({}, ext);
  const inp = { left: held.left, right: held.right, jump: held.jump || mouse.jump, dash: held.dash, attack: held.attack || mouse.attack, interact: held.interact };
  if (dashLatch > 0) { dashLatch--; inp.dash = true; }
  if (rmbRecent > 0) { rmbRecent--; inp.jumpAirDash = true; }
  if (stick.axis < 0) inp.left = true; if (stick.axis > 0) inp.right = true;
  const tt = {}; for (const act of pointers.values()) if (act) { inp[act] = true; tt[act] = true; }
  if (tt.dash) inp.autoDash = true;
  if (isTouch) showButtons(tt);
  const pads = fakePad ? [fakePad] : navigator.getGamepads ? navigator.getGamepads() : []; let pNext = false, pClose = false;
  for (const g of pads) { if (!g) continue; const b = i => g.buttons[i] && g.buttons[i].pressed;
    if (b(0) || b(2) || b(3) || b(12)) pNext = true; if (b(1) || b(9)) pClose = true;
    if (b(14) || g.axes[0] < -0.5) inp.left = true; if (b(15) || g.axes[0] > 0.5) inp.right = true;
    if (padBlock) continue;                    // パネルを送った・閉じたボタンは、離すまでプレイの入力にしない（閉じた瞬間に跳ねたり斬ったりしない）
    if (b(0)) inp.jump = true; if (b(2)) inp.attack = true; if (b(1) || b(5) || b(7)) inp.dash = true; if (b(3) || b(12)) inp.interact = true;
    if (!padSeen && (b(0) || b(1) || b(2))) { padSeen = true; wake(); } }
  padEdge = { next: pNext && !padPrev.next, close: pClose && !padPrev.close }; padPrev = { next: pNext, close: pClose }; if (padBlock && !pNext && !pClose) padBlock = false;
  for (const k in latch) if (latch[k] > 0) { inp[k] = true; latch[k]--; }
  if (tapDash) { const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0); if (dir !== tapDash.dir) tapDash = null; else inp.dash = inp.autoDash = true; }
  if (inp.left && inp.right) { inp.left = lastTap.dir < 0; inp.right = lastTap.dir > 0; }
  return inp;
}
// 雨の音（ざーっという帯のノイズ。最初の操作で鳴りはじめる）
let rainCtx = null;
function rainSound() { if (rainCtx) { if (rainCtx.state === 'suspended') rainCtx.resume(); return; }
  try { const c = rainCtx = new (window.AudioContext || window.webkitAudioContext)(), n = c.sampleRate * 2, buf = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); let b = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b = b * 0.6 + w * 0.4; d[i] = b; } }
    const s = c.createBufferSource(); s.buffer = buf; s.loop = true; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
    const g = c.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(AU.vol.rain/880, c.currentTime + 1.5); s.connect(hp); hp.connect(lp); lp.connect(g); g.connect(c.destination); s.start(); rainSound.gain = g; } catch (_) { } }

// ---- UI（ドットにしない） ----
function toggleAction(){
  actionOn=!actionOn; saveAction(); fxUI();
}
function fxUI() { const box = $('fxList'); box.innerHTML = '';
  for (const [k, name] of FXKEYS) { const b = document.createElement('button'); b.className = 'pbtn' + (FX[k] ? ' on' : '') + (k === 'on' ? ' master' : ''); b.textContent = name + '：' + (actionKeys.includes(k)&&!actionOn ? '旧版' : (FX[k] ? 'ON' : 'OFF'));
    if ((!actionOn&&actionKeys.includes(k)) || k !== 'on' && !FX.on || k === 'dofFront' && !FX.dof) b.disabled = true; b.addEventListener('click', () => { FX[k] = !FX[k]; if(actionKeys.includes(k))saveAction(); fxUI(); }); box.appendChild(b); }
  const all=document.createElement('button');
  all.textContent='アクション演出　'+(actionOn?'精細 v0.6+':'ドット v0.5')+'　[ V ]';
  all.className='pbtn master'+(actionOn?' on':'');
  all.id='switchFX'; all.disabled=!FX.on;
  all.onclick=toggleAction;
  box.insertBefore(all,box.children[1]);
  const mode=document.createElement('button');
  mode.textContent='キャラ描画　'+(detailed?'精細 v0.7':'ドット v0.6')+'　[ B ]';
  mode.className='pbtn master'+(detailed?' on':'');
  mode.id='switchSkin'; mode.onclick=toggleCostume;
  box.insertBefore(mode,all);
  const accent=document.createElement('button');
  accent.id='switchAccent'; accent.disabled=!FX.on||!actionOn;
  accent.className='pbtn master'+(actionOn&&FX.extra?' on':'');
  accent.textContent='追加エフェクト　'+(!actionOn?'旧版':FX.extra?'ON':'OFF')+'　[ N ]';
  accent.onclick=toggleAccent;
  const echo=document.createElement('button');
  echo.id='switchEcho'; echo.disabled=!FX.on||!actionOn||!FX.rush;
  echo.className='pbtn master'+(!echo.disabled&&FX.echo?' on':'');
  echo.textContent='ダッシュ　'+(!actionOn||!FX.rush?'旧ドット':FX.echo?'残像':'光跡')+'　[ G ]';
  echo.onclick=toggleEcho;
  const interval=document.createElement('button');
  interval.id='switchSpacing'; interval.disabled=echo.disabled||!FX.echo;
  interval.className='pbtn master'+(interval.disabled?'':' on');
  interval.textContent='残像　'+current.echo.profile.label+'　[ T ]';
  interval.onclick=toggleSpacing;
  all.after(echo,interval,accent);
  const row = document.createElement('label'); row.className = 'srow'; row.innerHTML = '<span>主人公の見え方：<b id="seeVal"></b></span><input type="range" min="0" max="4" step="1">';
  const sl = row.querySelector('input'); sl.value = SEE; row.querySelector('b').textContent = SEENAME[SEE]; sl.addEventListener('input', () => { SEE = +sl.value; $('seeVal').textContent = SEENAME[SEE]; }); box.appendChild(row);
  const hint = document.createElement('div'); hint.className = 'shint'; hint.textContent = '後ろの霧・縁の光の下限・服の暗部の3つを一緒に動かす'; box.appendChild(hint);
  $('fxBtn').classList.toggle('show',paused); }
$('fxBtn').addEventListener('click',()=>pause(!paused));
// 操作キャラの切り替え（H キー／右上のボタン）。骨組みと当たり判定は同じなので、その場で見た目だけ替わる。選択は保存しない。?hero=white で最初からフードの男
function setHero(look) { if (arguments.length === 0) look = A.look ? undefined : 'white'; A.look = look; current.echo.reset(); detailed=suits[look||'hero']; fxUI(); A.tailA.init = A.tailB.init = A.pony.init = A.chest.init = false; $('heroBtn').textContent = '操作キャラ　' + (look ? 'フードの男' : '主人公'); }
$('heroBtn').addEventListener('click', () => setHero());

// 全画面（スマホ用。使えない環境ではボタンを出さない）
{ const fsBtn = $('fsBtn'), el = document.documentElement, can = !!(document.fullscreenEnabled && el.requestFullscreen), isFs = () => !!document.fullscreenElement;
  const show = () => { fsBtn.textContent = '全画面：' + (isFs() ? 'ON' : 'OFF'); };
  if (!can) fsBtn.style.display = 'none';
  fsBtn.addEventListener('click', () => { const p = isFs() ? document.exitFullscreen() : el.requestFullscreen({ navigationUI: 'hide' });
    Promise.resolve(p).then(() => { if (isFs() && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => { }); })
      .catch(() => { fsBtn.textContent = '全画面：使えません'; setTimeout(show, 1800); }); });
  document.addEventListener('fullscreenchange', () => { show(); layout(); }); show(); }
let fps = 0, fpsN = 0, fpsT = performance.now();
function info(){ $('ver').textContent=VERSION+'   /   '+fps+' fps   /   '+(W*quality)+' × '+(H*quality)+'   /   '+S.count.toLocaleString()+' blocks';}
// Keep focus on the game instead of activating a focused menu button with Space.
document.querySelectorAll('button').forEach(el=>el.addEventListener('click',()=>el.blur()));
addEventListener('visibilitychange',()=>{AU.hidden(document.hidden);if(document.hidden){if(rainCtx)rainCtx.suspend();if(sim.started)pause(true);}else if(rainCtx?.state==='suspended')rainCtx.resume();});
// Clear menu touch input before resuming. The stock input mapping stays byte-identical.
addEventListener('pointerdown',e=>{if(paused&&!e.target.closest('button,#fxPanel'))e.stopImmediatePropagation();},true);
const fmt=f=>String(Math.floor(f/3600)).padStart(2,'0')+':'+String(Math.floor(f/60)%60).padStart(2,'0')+'.'+String(Math.floor(f%60*100/60)).padStart(2,'0');
function display(){
 routeDisplay();
 $('fill').style.transform='scaleX('+clamp((sim.p.x-152)/(sim.target-152),0,1)+')';
 $('time').textContent=fmt(sim.clock);$('district').textContent='0'+(sim.sector+1)+'   /   '+sim.zones[sim.sector];
 const line=sim.sky;
 if(line.on>=0)$('district').textContent=line.on===1?'03   /   搬送台':'03   /   上層通路';
 if(practice)$('district').textContent+='  •  練習';
 else if(classic)$('district').textContent+='  •  旧版';
 if(sim.hard)$('district').textContent+='  /  RUSH';
 $('split').hidden=!line.flashes;
 if(line.flashes)$('split').textContent=(line.clear?'上層突破':line.split?'冷却プラント':'')+'    '+fmt(line.split);
 $('chain').textContent=sim.chain>1?'× '+String(sim.chain).padStart(2,'0')+'  CHAIN':'';
 $('chain').style.opacity=Math.min(1,sim.life/25);
 const q=sim.duel,b=sim.guard,panel=$('enemyPanel');
 panel.hidden=classic||b.dead||q.mode==='idle'||sim.p.dead;
 if(!panel.hidden){
   const [attack,help,color]=Encounter.attacks[q.mode];
   const second=q.phase===2;
   const warm=q.mode==='wind';
   const label=warm&&q.repeat?'折り返し':attack;
   const cue=label+'　<em>'+help+'</em>';
   if(panel.dataset.cue!==cue){
     panel.dataset.cue=cue;$('cue').innerHTML=cue;
     panel.style.setProperty('--tone','#'+color.toString(16).padStart(6,'0'));
     $('enemyPhase').textContent=second?'PHASE  II':'PHASE  I';
   }
   $('enemyHp').style.transform='scaleX('+Math.max(0,b.hp/b.maxHp)+')';
 }
 $('warning').hidden=!(classic&&sim.guard.cool<=30&&sim.guard.cool>=0&&!sim.guard.dead&&Math.abs(sim.p.x-sim.guard.x)<245);
 $('bar').classList.toggle('fade',sim.clock>115);
 $('vital').style.setProperty('--value',Math.max(0,sim.p.hp)*6.25+'%');
 $('vital').classList.toggle('low',sim.p.hp<5);
 $('charge').style.transform='scaleX('+Math.min(sim.p.charge/C.CHARGE_T,1)+')';
}
function finish(){
 $('report').hidden=false;
 $('results').replaceChildren(...[fmt(sim.clock),sim.count+' 撃破',sim.peak+' CHAIN',sim.deaths+' ミス'].map(text=>{
   const item=document.createElement('span');item.textContent=text;return item;
 }));
 $('best').textContent=gate?'終着ゲート練習   /   '+fmt(sim.clock):plant?'練習終了   /   '+(sim.sky.clear?'上層突破':'冷却プラント')+'   '+fmt(sim.sky.split):(sim.record?'NEW BEST   ':'BEST   ')+fmt(sim.best);
 ticket();document.body.classList.add('ended');releaseAll();
}
function pause(on){
 if(sim.cleared||atTitle)return;
 paused=on;releaseAll();budget.reset();
 if(AU)AU.rail(S.rail,cam.x,paused);
 $('replayRail').hidden=sim.p.x<1392||sim.p.x>2816;rmbRecent=0;for(const k in latch)latch[k]=0;
 $('fxPanel').classList.toggle('show',paused);$('fxBtn').classList.toggle('show',paused);
 document.body.classList.toggle('paused',paused);AU.setPlay(!paused);
}
function soundUI(){syncMix(); $('music').textContent='音楽　'+(AU.vol.bgm?'ON':'OFF');}
$('music').onclick=()=>{wake();AU.setPlay(false);toggleMusic();};
$('quality').onclick=()=>{setQuality(quality%3+1,false);};
function qualityUI(){ $('auto').textContent='負荷に応じて解像度を下げる　'+(automatic?'ON':'OFF'); $('quality').textContent='描画　'+['','軽量 1×','標準 2×','精細 3×'][quality];}
$('replayRail').onclick=()=>{Express.reset(S.rail);pause(false);};
$('resume').onclick=()=>pause(false);
function restart(training,switchEdition=false,title=false){
 const url=new URL(location.href);
 url.searchParams.delete('title');
 if(title){
   url.searchParams.delete('play');
   if(params.has('manual'))url.searchParams.set('title','1');
   url.searchParams.delete('combat');
 }else url.searchParams.set('play','1');
 if(sim.hard||(classic&&params.get('level')==='rush'))url.searchParams.set('level','rush');else url.searchParams.delete('level');
 if(training)url.searchParams.set('practice',training);
 else url.searchParams.delete('practice');
 if(switchEdition){
   if(classic)url.searchParams.delete('combat');else url.searchParams.set('combat','classic');
 }
 if(A.look==='white')url.searchParams.set('hero','white');else url.searchParams.delete('hero');
 if(url.href===location.href)location.reload();else location.assign(url.href);
}
$('gate').textContent=gate?'ゲート練習をやり直す':'終着ゲートから練習';
$('gate').onclick=()=>restart('gate');
$('edition').textContent=classic?'敵　旧版 v0.8.0　→ 鴉羽':'敵　鴉羽 v0.9　→ 旧版';
$('edition').onclick=()=>restart(gate?'gate':plant?'plant':false,true);
$('plant').textContent=plant?'プラント練習をやり直す':'冷却プラントから練習';
$('plant').onclick=()=>restart('plant');
$('restart').onclick=()=>restart(false);
$('again').onclick=()=>restart(gate?'gate':plant?'plant':false);
// Front-of-house input lives outside the original movement handlers.
let atTitle=!practice&&!params.has('play')&&(!params.has('manual')||params.has('title'));
let artTitle=null,titleEpoch=performance.now(),painted=-1e6;
const budget=Timetable.budget();
let automatic=true;
try{
 const opt=localStorage.getItem('night-street.last-train.quality.1');
 if(['1','2','3'].includes(opt)){quality=Number(opt);automatic=false;}
}catch(_){}
const modeName=()=>classic?'CLASSIC':sim.hard?'RUSH':'STANDARD';
function showMode(){
 $('rule').textContent=modeName();$('rulePanel').textContent='07  /  '+modeName();
 for(const k of ['rule','rulePanel'])$(k).classList.toggle('hard',sim.hard);
 $('pb').textContent='BEST　 '+(sim.best?fmt(sim.best):'--:--.--');
 $('trialGate').textContent=classic?'番人戦':sim.hard?'鴉羽戦・改':'鴉羽戦';
 $('difficulty').hidden=classic;
}
function drawTitle(now,force=false){
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(!force&&(still||now-painted<32))return;
 painted=now;artTitle.paint(still?.28:(now-titleEpoch)*.001+.23);
}
function startRun(){
 if(!atTitle)return;
 atTitle=false;$('departure').hidden=true;artTitle=null;
 releaseAll();padBlock=true;lastTap.at=0;
 last=performance.now();acc=0;budget.reset();measureButtons();
 wake();AU.setPlay(true);AU.scene(1);sfx('depart');
}
function difficulty(){
 if(classic)return;
 wake();AU.setPlay(false);Timetable.prepare(sim,!sim.hard);showMode();sfx('page');
}
$('difficulty').onclick=difficulty;
$('go').onclick=startRun;
$('trialPlant').onclick=()=>restart('plant');
$('trialGate').onclick=()=>restart('gate');
$('titleAudio').onclick=()=>{wake();AU.setPlay(false);toggleMusic();};
$('home').onclick=$('return').onclick=()=>restart(false,false,true);
addEventListener('keydown',e=>{
 if(!atTitle)return;
 if(e.code==='Tab')return;
 const activate=e.code==='Enter'||e.code==='Space';
 if(activate&&e.target.closest?.('#departure button')){e.stopImmediatePropagation();return}
 if(e.code==='KeyD'||e.code==='KeyA'||e.code==='ArrowRight'||e.code==='ArrowLeft'){
   startRun();return
 }
 if(activate||e.code==='KeyZ'||e.code==='KeyJ'){startRun();}
 else if(e.code==='KeyM'&&!e.repeat)$('titleAudio').click();
 else if(e.code==='KeyR'&&!e.repeat)difficulty();
 else if(e.code==='Escape'){startRun();pause(true)}
 else if(e.code==='KeyH'&&!e.repeat)setHero();
 else if(e.ctrlKey||e.metaKey||e.altKey)return;
 e.preventDefault();e.stopImmediatePropagation();
},true);
function syncMix(){
 for(const key of ['bgm','se','rain']){
   const el=$(key+'Level');
   el.value=AU.vol[key];el.nextElementSibling.textContent=el.value;
 }
 $('titleAudio').textContent='♫  BGM　'+(AU.vol.bgm?'ON':'OFF');
 if(rainSound.gain){
   const a=rainSound.gain.gain,t=rainCtx.currentTime;
   a.cancelScheduledValues(t);a.setTargetAtTime(AU.vol.rain/880,t,.06);
 }
}
let lastMusic=AU.vol.bgm||46;
function toggleMusic(){
 if(AU.vol.bgm)lastMusic=AU.vol.bgm;
 AU.setVol('bgm',AU.vol.bgm?0:lastMusic);soundUI();
}
for(const key of ['bgm','se','rain']){
 const el=$(key+'Level');
 el.oninput=()=>{wake();AU.setPlay(!paused);AU.setVol(key,Number(el.value));soundUI()};
 el.onchange=()=>{if(key==='se')sfx('check')};
}
function setQuality(q,auto,remember=true){
 automatic=auto;
 if(q!==quality){quality=q;alloc()}
 if(remember){
   try{localStorage.setItem('night-street.last-train.quality.1',auto?'auto':String(q))}catch(_){}
 }
 qualityUI();info();budget.reset();
}
$('auto').onclick=()=>setQuality(automatic?quality:isTouch?2:3,!automatic);
function adjustScene(){
 const m=sim.cleared||sim.guard.dead?5:sim.duel&&sim.duel.mode!=='idle'?(sim.duel.phase===2?4:3):
   sim.sector===1||sim.sector===3||sim.sky.on>=0?2:1;
 if(AU)AU.scene(m)
}
function delta(steps){
 return (steps<0?'−':steps>0?'+':'±')+(Math.abs(steps)/60).toFixed(2);
}
function routeDisplay(){
 const h=sim.trip,l=h.legs.at(-1);
 const active=l&&h.notice&&!practice&&!sim.sky.flashes&&sim.duel?.mode!=='wind'&&sim.sector!==4;
 $('pace').hidden=!active;
 if(active){
   $('pace').textContent='0'+(l.id+1)+'  '+fmt(l.time)+(l.diff!==null?'   '+delta(l.diff):'');
   $('pace').classList.toggle('behind',l.diff>0);
 }
}
function ticket(){
 const h=sim.trip;
 $('passMode').textContent=modeName()+(practice?'　/　TRAINING':'　/　中央駅');
 $('rank').textContent=h.rank||(h.hits===0?'✓':'07');
 $('stampTitle').textContent=practice?(h.hits===0?'NO HIT':'CLEAR'):'RANK';
 $('rank').closest('.stamp').classList.toggle('gold',h.rank?.startsWith('S')||h.hits===0);
 $('legs').replaceChildren();
 for(const leg of h.legs){
   const row=document.createElement('div'),name=document.createElement('b'),diff=document.createElement('small');
   name.textContent=sim.zones[leg.id];row.append(name,document.createTextNode(fmt(leg.time)));
   if(leg.diff!==null){
     diff.textContent=delta(leg.diff);
     diff.classList.toggle('behind',leg.diff>0);row.append(diff)
   }
   $('legs').append(row)
 }
 if(!practice&&h.prev)$('best').textContent+='　'+delta(sim.clock-h.prev);
 const badges=[h.hits===0?'ノーダメージ':'被弾 '+h.hits,'反射 '+h.parries,'空中ダッシュ '+h.air,'ダッシュ斬り '+h.fast];
 if(!gate&&sim.sky.clear)badges.push('上層突破');
 $('feats').textContent=badges.join('　 /　');
 $('passHint').textContent=practice?'練習記録は本編のベストに含まれません':h.rank==='S+'?'全条件達成　/　ノーダメージ':h.rank==='S'?'S+ まで　ノーダメージ':'S 条件　60秒以内・12連撃破以上・ミスなし';
}

function hide(v){hiddenUI=v;document.body.classList.toggle('clean',v);}
addEventListener('keydown',e=>{
 if(sim.cleared&&e.code==='Enter'&&!e.target.closest?.('button')){restart(gate?'gate':plant?'plant':false);return;}
 if(e.code==='Escape'&&(!hud.panel||paused)){pause(!paused);e.stopImmediatePropagation();return;}
 if(e.code==='KeyM'&&!e.repeat){wake();AU.setPlay(!paused);toggleMusic();e.stopImmediatePropagation();return}
 if(e.code==='KeyU')hide(!hiddenUI);
 if(e.code==='KeyB'&&!e.repeat&&!hud.panel)toggleCostume();
 if(e.code==='KeyT'&&!e.repeat&&!hud.panel)toggleSpacing();
 if(e.code==='KeyG'&&!e.repeat&&!hud.panel)toggleEcho();
 if(e.code==='KeyN'&&!e.repeat&&!hud.panel)toggleAccent();
 if(e.code==='KeyV'&&!e.repeat&&FX.on&&!hud.panel)toggleAction();
},true);
function paintHUD(){
 $('hud').style.visibility=hiddenUI&&!hud.panel?'hidden':'visible';
 if(!hiddenUI||hud.panel)hud.draw();
}
showMode();soundUI();qualityUI();setHero(/[?&]hero=white/.test(location.search)?'white':undefined);
window.__game = {get atTitle(){return atTitle},get opening(){return artTitle},renderer,current,hide, pause, art, get sim() { return sim; }, get hero() { return A; }, hud, ACT, project, FX, see(v) { SEE = v; }, seeNow() { return SEE; }, fxUI, S, F, cam, get view() { return [W, H, FS]; },
  ticks(n){for(let i=0;i<n;i++)tick();},
  advance(inputs){for(const i of inputs){ext=i;tick();}ext=null;},
  paint(){update();draw();paintHUD();},
  step(n) { for (let i = 0; i < (n || 1); i++) tick(); update(); draw(); paintHUD(); }, fast(n) { for (let i = 0; i < (n || 1); i++) { tick(); update(); } draw(); paintHUD(); }, pad(btns) { fakePad = btns ? { axes: [0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: btns.includes(i) })) } : null; }, input(k) { ext = k; }, place(x) { sim.p.x = x; cam.x = x; A.lastX = x; A.pony.init = false; A.chest.init = false; }, layout };
let last = performance.now(), acc = 0;
function loop(now) {
  requestAnimationFrame(loop);                          // 先に次のコマを予約する（途中で落ちても止まらない）
  if (!RT) { layout(); last = now; if (!RT) return; }   // 読みこみ時に枠の大きさが 0 だった場合は、ここで作り直す
  if(atTitle){
    last=now;drawTitle(now);
    if(navigator.getGamepads&&Array.from(navigator.getGamepads()).some(g=>g&&[0,2,9].some(k=>g.buttons[k]?.pressed)))startRun();
    return;
  }
  const dt=now-last;
  if(paused||sim.cleared){last=now;fpsT=now;fpsN=0;return;}
  acc += Math.min(0.1, (now - last) / 1000); last = now; let n = 0; while (acc >= 1 / 60 && n < 5) { tick(); acc -= 1 / 60; n++; }
  if(automatic&&sim.started&&!hud.panel&&!sim.cleared){
    const newQ=budget.sample(dt,quality);
    if(newQ!==quality)setQuality(newQ,true,false);
  }
  if(!n&&!sim.cleared)return;
  update(); draw(); paintHUD();
  fpsN++; if (now - fpsT >= 500) { fps = Math.round(fpsN * 1000 / (now - fpsT)); fpsN = 0; fpsT = now; info(); }
}
document.body.classList.toggle('touch', isTouch);
addEventListener('resize', layout); if (window.visualViewport) visualViewport.addEventListener('resize', layout);
if (window.ResizeObserver) new ResizeObserver(() => layout()).observe(frame);
layout(); fxUI(); cam.x = clamp(sim.p.x + 60, W / 2 + 6, WORLD - W / 2 - 6);
if(atTitle){
  $('departure').hidden=false;
  artTitle=Departure.build($('city'));drawTitle(titleEpoch,true);
}
if (!/[?&]manual/.test(location.search)) requestAnimationFrame(loop);
})();
