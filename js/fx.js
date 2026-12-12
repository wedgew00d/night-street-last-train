// 空気と主人公：霧の板、光の筋、光の輪、雨、しぶき、主人公の板。
// どれも「舞台の光の一覧」を自前のシェーダーで読むので、光の色と位置に合わせて色づく。
(function (G) {
'use strict';
const NL = 16;
const LIGHTS = `
#define NL ${NL}
uniform vec4 uLP[NL]; uniform vec4 uLC[NL]; uniform vec3 uLD[NL];
vec3 lightAt(vec3 p, int i, out vec3 L){
  vec3 d = uLP[i].xyz - p; float dist = length(d); L = d / max(dist, 0.001);
  float a = clamp(1.0 - dist / uLP[i].w, 0.0, 1.0); a *= a;
  if (uLC[i].w > -1.5) { float c = dot(-L, uLD[i]); a *= smoothstep(uLC[i].w, mix(uLC[i].w, 1.0, 0.55), c); }
  return uLC[i].rgb * a;
}`+G.Express.glsl;
const DEPTHCUT = `uniform sampler2D tDepth; uniform vec2 uMistRes;
bool hidden(){ return gl_FragCoord.z > texture2D(tDepth, gl_FragCoord.xy / uMistRes).x; }`;

G.Fx = { build, NL, LIGHTS };
function build(THREE, S, Hero) {
  const U = {
    uRail:{value:new THREE.Vector4()},
    uLP: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, 0, 0, 1)) }, uLC: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, 0, 0, -2)) },
    uLD: { value: Array.from({ length: NL }, () => new THREE.Vector3(0, -1, 0)) }, uTime: { value: 0 }, uMistRes:{ value:new THREE.Vector2() }, tDepth: { value: null }, uRes: { value: new THREE.Vector2(480, 216) },
    tNoise: { value: null }, uCam: { value: new THREE.Vector3() }
  };
  const F = { U, atmo: [], rain: [] };
  const tmp = new THREE.Color(), v3 = new THREE.Vector3();
  F.updateLights = function () {
    let n = 0;
    for (const e of S.lights) { if (n >= NL) break; const l = e.l; tmp.copy(l.color).multiplyScalar(l.intensity);
      U.uLP.value[n].set(l.position.x, l.position.y, l.position.z, l.distance || 300);
      if (e.kind === 'spot') { v3.copy(l.target.position).sub(l.position).normalize(); U.uLD.value[n].copy(v3); U.uLC.value[n].set(tmp.r, tmp.g, tmp.b, Math.cos(l.angle)); }
      else U.uLC.value[n].set(tmp.r, tmp.g, tmp.b, -2);
      n++; }
    for (; n < NL; n++) U.uLC.value[n].set(0, 0, 0, -2);
  };
  // なめらかなノイズ（霧、粒、しぶきの種）。シェーダーの中の乱数はスマホで崩れることがあるので、画像で持つ
  { const N = 128, d = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; d[i] = G.Stage.fbm(x / 32, y / 32, 4, 70) * 255; d[i + 1] = G.Stage.hash2(x + 900, y + 77) * 255; d[i + 2] = G.Stage.pnoise(x / 4, y / 16, 32, 80) * 255; d[i + 3] = 255; }
    const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; U.tNoise.value = t; }
  const addMat = (o) => new THREE.ShaderMaterial(Object.assign({ blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true }, o));
  const onAtmo = m => { m.layers.set(1); m.frustumCulled = false; S.scene.add(m); F.atmo.push(m); return m; };
  const VS = `varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

  // Volumetric air is integrated in light.js. Only the small additive glows stay here.
  // ---- 光の輪（灯りやネオンのまわり） ----
  const haloFS = `varying vec2 vUv; ${DEPTHCUT} uniform vec3 uC; uniform float uK;
    void main(){ if (hidden()) discard; float r = length(vUv - 0.5) * 2.0; float a = pow(max(1.0 - r, 0.0), 2.8); gl_FragColor = vec4(uC * uK * a, 1.0); }`;
  for (const h of S.halos) { const m = new THREE.Mesh(new THREE.PlaneGeometry(h.r * 2, h.r * 2), addMat({ vertexShader: VS, fragmentShader: haloFS,
      uniforms: { uC: { value: new THREE.Vector3(h.c[0], h.c[1], h.c[2]) }, uK: { value: h.k }, tDepth: U.tDepth, uMistRes: U.uMistRes } }));
    m.position.set(h.x, h.y, -h.D + 0.5); onAtmo(m); h.mesh = m; }

  // ---- 雨（落ちる短い線。光の近くだけ明るい）と、地面のしぶき ----
  { const N = 2600, pos = new Float32Array(N * 6), seed = new Float32Array(N * 2), end = new Float32Array(N * 2), r = mulberry(11);
    for (let i = 0; i < N; i++) { const x = r() * 1000, D = -140 + r() * r() * 620, s = r();
      for (let k = 0; k < 2; k++) { pos[i * 6 + k * 3] = x; pos[i * 6 + k * 3 + 1] = 0; pos[i * 6 + k * 3 + 2] = -D; seed[i * 2 + k] = s; end[i * 2 + k] = k; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1)); g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, uniforms: U,
      vertexShader: `attribute float aSeed, aEnd; uniform float uTime; uniform vec3 uCam; varying vec3 vC; ${LIGHTS}
        void main(){ float H = 250.0, sp = 300.0 + aSeed * 90.0; float y = H - mod(aSeed * 917.0 + uTime * sp, H);
          float len = 5.0 + aSeed * 8.0; vec3 p = vec3(uCam.x + mod(position.x - uCam.x + 500.0, 1000.0) - 500.0, y - aEnd * len, position.z);
          p.x += (y - aEnd * len) * (.092+.063*aSeed);
          vec3 lit = vec3(0.079, 0.113, 0.17); vec3 L; for (int i = 0; i < NL; i++) lit += lightAt(p, i, L) * .81;
          lit+=trainLight(p)*.69;lit*=mix(.71,1.16,smoothstep(-120.,100.,p.z));
          vC = lit * (aEnd > 0.5 ? 0.25 : 1.0) * (.57+aSeed*.76);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }` }));
    m.layers.set(2); m.frustumCulled = false; S.scene.add(m); F.rain.push(m); }
  { const N = 835, pos = new Float32Array(N * 3), seed = new Float32Array(N), r = mulberry(23);
    for (let i = 0; i < N; i++) { const far = r() < 0.25; pos[i * 3] = far ? 400 + r() * 220 : r() * 1000; pos[i * 3 + 1] = 0.6; pos[i * 3 + 2] = far ? -(46 + r() * 300) : -(-150 + r() * 196); seed[i] = r() + (far ? 2 : 0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, uniforms: U,
      vertexShader: `attribute float aSeed; uniform float uTime; uniform vec3 uCam; varying vec3 vC; ${LIGHTS}
        void main(){ float s = fract(aSeed); float ph = fract(s * 7.0 + uTime * (1.3 + s)); float cyc = floor(s * 7.0 + uTime * (1.3 + s));
          vec3 p = position; if (aSeed < 2.0) p.x = uCam.x + mod(position.x + cyc * 37.0 - uCam.x + 500.0, 1000.0) - 500.0; else p.z += mod(cyc * 53.0, 60.0);
          p.y += ph * 2.5;
          vec3 lit = vec3(0.03, 0.04, 0.06); vec3 L; for (int i = 0; i < NL; i++) lit += lightAt(p, i, L) * 0.6;
          lit+=trainLight(p)*.74;
          vC = lit * step(ph, 0.22); gl_PointSize = ph < 0.1 ? 2.4 : 1.4;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }` }));
    m.layers.set(2); m.frustumCulled = false; S.scene.add(m); F.rain.push(m); }

  // ---- 主人公の板 ----
  const mkTex = () => { const t = new THREE.DataTexture(new Uint8Array(Hero.SW * Hero.SH * 4), Hero.SW, Hero.SH, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.NearestFilter; return t; };
  const tA = mkTex(), tB = mkTex();
  const heroU = Object.assign({ tA: { value: tA }, tB: { value: tB }, uModel: { value: new THREE.Matrix4() }, uAmb: { value: S.ambient }, uRim: { value: 1 }, uEmit: { value: 1.3 }, uSee: { value: 0 } }, U);
  F.costume=G.Costume.build(THREE,heroU);
  const hero = new THREE.Mesh(new THREE.PlaneGeometry(Hero.SW, Hero.SH), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: heroU,
    vertexShader: `uniform mat4 uModel; varying vec3 vW; varying vec2 vUv; void main(){ vUv = vec2(uv.x, 1.0 - uv.y); vW = (uModel * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vW; varying vec2 vUv; uniform sampler2D tA, tB; uniform vec3 uAmb; uniform float uRim, uEmit, uSee; ${LIGHTS}
      ${G.Costume.glsl}
      void main(){
        if(vW.y<0.)discard;
        vec4 a=texture2D(tA,vUv);
        if(uSuit>.5){
          vec2 actor=vUv*vec2(256.,144.)-vec2(128.5,103.5);
          if(uEdge>.5){
            vec3 blade=energy(actor);
            if(blade.b>0.){gl_FragColor=vec4(blade,1.);return;}
          }
          // Shift samples off exact nearest-filter boundaries at 3x (locks and lip are 1 texel).
          vec2 coord=(actor+vec2(32.,56.))/vec2(64.,64.)+vec2(uAlign);
          // At lower resolutions a one-texel strand can otherwise vanish when
          // the head moves a third of a unit. Lock the sampling phase locally.
          if(uAlign>0. && uRes.y<500.){
            vec2 rel=actor-uPortrait;
            float weight=1.-smoothstep(4.6,6.2,max(abs(rel.x),abs(rel.y)));
            float rate=uRes.y>300.?2.:1.;
            vec2 phase=uRes.y>300.?vec2(.28,.79):vec2(1.28,2.23);
            vec2 snapped=floor(rel*rate+.015)*(3./rate)+phase;
            coord+=weight*((snapped-3.*rel)/192.-vec2(uAlign));
          }
          if(min(coord.x,coord.y)>=0. && max(coord.x,coord.y)<1.){
            vec4 paint=texture2D(tSuit,coord);
            if(paint.a>.0 && (a.a==0.||a.a>.6)){
              gl_FragColor=vec4(dress(paint,texture2D(tForm,coord)),1.);return;
            }
          }
        }
        if(a.a < .2)discard; vec4 b = texture2D(tB, vUv);
        if (b.b > 0.5) { gl_FragColor = vec4(a.rgb * uEmit, 1.0); return; }
        vec2 nxy = b.rg * 2.0 - 1.0; float e = b.a;
        vec3 N = normalize(vec3(nxy * 1.5, 1.0 - e * 0.7));
        // 「主人公の見え方」その1：暗い服の色だけ、少し明るい青へ寄せる
        float al = dot(a.rgb, vec3(0.3, 0.59, 0.11)); a.rgb += uSee * vec3(0.03, 0.055, 0.11) * (1.0 - smoothstep(0.1, 0.35, al));
        vec3 sum = uAmb * 1.63, sheen = vec3(0.0), tot = uAmb; vec3 L;
        for (int i = 0; i < NL; i++) { vec3 c = lightAt(vW, i, L);
          float lam = max(dot(N, L), 0.0) * 0.8 + max(L.z, 0.0) * 0.18 + 0.2;     // 0.2 は、濡れた床や壁からの照り返しのぶん
          float rim = e * pow(max(dot(normalize(nxy + vec2(0.0001)), normalize(L.xy + vec2(0.0001))), 0.0), 2.0) * (0.35 + 0.65 * length(L.xy));
          // Shoulder for overlapping street / blade / impact lights. Keep the original sprite palette in the core.
          c *= (i<2?.64:1.)/(1.+.31*max(c.r,max(c.g,c.b)));
          sum += c * (lam * .63 + rim * .69 * uRim); sheen += c * rim * uRim; tot += c; }
        vec3 bounce=trainLight(vW);
        float side=.44+.56*max(0.,dot(N.xy,vec2(-.67,.74)));
        sum+=bounce*(.37+.42*side);sheen+=bounce*e*(1.1+side*1.93)*uRim;tot+=bounce;
        // その2：縁の光が足りない所だけ、その場の光の色で細い輪郭を足す（下限）
        float have = dot(sheen, vec3(0.3, 0.59, 0.11)), tl = max(dot(tot, vec3(0.3, 0.59, 0.11)), 0.001);
        sheen += tot / tl * max(uSee * 0.42 - have, 0.0) * e;
        float peak=max(sum.r,max(sum.g,sum.b));sum*=min(1.,(1.12+.105*peak)/max(.01,peak));
        gl_FragColor = vec4(a.rgb * sum + (a.rgb * 0.35 + 0.16) * sheen * 0.55, 1.0); }` }));   // 縁の光の一部は、地の色に関係なく乗せる（暗い服が背景に沈まないように）
  hero.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tA, alphaTest: 0.5, side: THREE.DoubleSide });
  hero.customDepthMaterial.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', 'vUv = vec2(uv.x, 1.0 - uv.y);'); };
  hero.castShadow = true; hero.frustumCulled = false; S.scene.add(hero);
  const backU = Object.assign({ uSee: { value: 0 }, uFogAmb: { value: new THREE.Vector3(0.05, 0.085, 0.12) } }, U);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(110, 96), addMat({ vertexShader: VS, uniforms: backU,
    fragmentShader: `varying vec3 vW; varying vec2 vUv; ${LIGHTS} ${DEPTHCUT} uniform float uSee; uniform vec3 uFogAmb;
      void main(){ if (hidden()) discard; vec2 q = (vUv - 0.5) * 2.0; float a = pow(max(1.0 - dot(q, q), 0.0), 1.6);
        vec3 lit = uFogAmb * 1.6; vec3 L; for (int i = 0; i < NL; i++) lit += lightAt(vW, i, L) * 0.3;
        gl_FragColor = vec4(min(lit,vec3(.63)) * a * uSee * .44, 1.0); }` }));
  onAtmo(back); F.back = back; F.backU = backU;
  F.hero = hero; F.heroU = heroU;
  F.setHero = function (o, groundY) { tA.image.data.set(o.a); tB.image.data.set(o.b); tA.needsUpdate = tB.needsUpdate = true;
    hero.position.set(o.x, groundY - o.y + (o.OY - o.SH / 2), 0); hero.updateMatrix(); heroU.uModel.value.copy(hero.matrix); back.position.set(o.x, groundY - o.y + 18, -3); };
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  return F;
}
})(typeof globalThis !== 'undefined' ? globalThis : this);
