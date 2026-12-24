// THE CONTINUUM / 001: patung logam cair. WebGL2 murni, tanpa pustaka.
"use strict";
(() => {
const stage = document.getElementById("stage"), canvas = document.getElementById("gl");
const resetBtn = document.getElementById("reset");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const fail = (e) => { console.warn(e); canvas.hidden = true; document.getElementById("fallback").hidden = false; document.getElementById("hint").textContent = ""; };
const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, powerPreference: "high-performance" });
if (!gl) return fail("WebGL2 tidak tersedia");

// Setelan rasa cairan: naikkan "gelombang" agar bentuk lebih bergejolak.
const LIQUID = { gelombang: 0.034, riakHalus: 0.009, riakKetuk: 0.05, kental: 5.5, pegas: 60 };

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv;
uniform mat3 uRot; uniform vec3 uLag; uniform float uTime,uSquash,uAspect,uFit; uniform vec4 uHit[6]; uniform vec4 uAmp;
out vec2 vUv; out vec3 vN, vNr, vPos, vRestN;
vec3 flow(vec3 p, vec3 n){
  float t=uTime;
  // gerak massa: seluruh bentuk mengalir pelan
  vec3 w=vec3(sin(2.1*p.y+1.3*p.z+t*.83)+.5*sin(3.7*p.x-t*1.21),
              sin(1.8*p.x-t*.97)+.5*sin(3.1*p.y+2.*p.z+t*1.13),
              sin(2.4*p.x+1.7*p.y+t*.71))*uAmp.x;
  // tegangan permukaan: riak halus yang merambat
  float h=(sin(7.*p.x+3.*p.y+t*1.9)*sin(5.*p.y-4.*p.z-t*1.4))*uAmp.y;
  // ketukan: gelombang merambat lalu teredam
  for(int i=0;i<6;i++){
    float age=t-uHit[i].w; if(age<0.||age>3.) continue;
    float x=distance(p,uHit[i].xyz)-age*.95;
    h+=uAmp.z*sin(x*19.)*exp(-x*x*14.)*exp(-age*1.5);
  }
  vec3 q=p+w+n*h;
  q.x*=1.+uSquash; q.y*=1.-uSquash; q.z*=1.+uSquash*.5;
  return q + cross(uLag,q)*dot(q.xy,q.xy)*.55; // bagian luar tertinggal saat diputar (inersia)
}
void main(){
  vec3 n=normalize(aNor);
  vec3 t1=normalize(cross(n, abs(n.y)<.9?vec3(0,1,0):vec3(1,0,0))), t2=cross(n,t1);
  float e=.012;
  vec3 p=flow(aPos,n);
  vec3 nd=normalize(cross(flow(aPos+t1*e,n)-p, flow(aPos+t2*e,n)-p));
  vec3 v=uRot*p;
  vPos=v; vN=uRot*nd; vNr=uRot*n; vRestN=nd-n; vUv=aUv;
  float D=7.;
  gl_Position=vec4(v.x*uFit/uAspect*D, v.y*uFit*D, -v.z*.9, D-v.z);
}`;
const FS = `#version 300 es
precision highp float;
in vec2 vUv; in vec3 vN, vNr, vPos, vRestN;
uniform sampler2D uTex; uniform float uFront, uTime;
out vec4 o;
float box(vec3 r, vec3 dir, vec2 size, float soft){
  vec3 f=normalize(dir), s=normalize(cross(f, abs(f.y)>.95?vec3(1,0,0):vec3(0,1,0))), u=cross(s,f);
  float z=dot(r,f); if(z<=0.) return 0.;
  vec2 q=abs(vec2(dot(r,s),dot(r,u))/z);
  return (1.-smoothstep(size.x-soft,size.x+soft,q.x))*(1.-smoothstep(size.y-soft,size.y+soft,q.y));
}
// studio foto gelap: beberapa softbox dan garis lampu
float studio(vec3 r){
  float c=.035+.16*smoothstep(-.3,1.,r.y)+.09*smoothstep(.2,1.,abs(r.x));
  c+=box(r,vec3(.1,1,.25),vec2(1.1,.34),.14)*1.5;
  c+=box(r,vec3(-1,.15,.25),vec2(.1,1.3),.05)*1.3;
  c+=box(r,vec3(1,.05,.1),vec2(.42,.9),.3)*.85;
  c+=box(r,vec3(-.45,.55,.75),vec2(.5,.09),.05)*1.1;
  c+=box(r,vec3(.55,-.25,.8),vec2(.07,.7),.04)*.8;
  c+=box(r,vec3(0,-1,.1),vec2(.9,.5),.45)*.28;
  c+=box(r,vec3(.3,.25,-1),vec2(1.4,.08),.05)*1.2;
  c+=box(r,vec3(-.1,-.35,-1),vec2(.9,.45),.3)*.45;
  return c;
}
void main(){
  vec3 V=normalize(vec3(0,0,7)-vPos), N=normalize(vN), Nr=normalize(vNr);
  if(dot(N,V)<0.) N=normalize(N-2.*dot(N,V)*V*.9);
  vec3 R=reflect(-V,N), R0=reflect(-V,Nr);
  float fres=pow(1.-max(dot(N,V),0.),5.);
  float env=studio(R);
  float chrome=env*mix(.72,1.,fres)+fres*.12;
  chrome=chrome*1.25/(1.+chrome*.4);
  // foto asli sebagai dasar tampak depan, digeser oleh perubahan permukaan
  vec3 photo=texture(uTex, vUv+clamp(vec2(vRestN.x,-vRestN.y)*.022,-.004,.004)).rgb;
  float live=clamp((env-studio(R0))*.22,-.07,.22);                      // pantulan yang benar-benar bergerak
  float side=smoothstep(.02,.45,abs(Nr.z));
  float w=uFront*mix(.25,.97,side);
  vec3 col=mix(vec3(chrome)*vec3(.97,.99,1.02), photo+live, w);
  o=vec4(clamp(col,0.,1.),1.);
}`;

const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

async function start() {
  const assets = window.__ASET || { mesh: "assets/continuum.bin", tex: "assets/continuum.webp" };
  const [buf, img] = await Promise.all([fetch(assets.mesh).then((r) => { if (!r.ok) throw Error("mesh " + r.status); return r.arrayBuffer(); }), image(assets.tex)]);
  const [nv, ni] = new Uint32Array(buf, 0, 2);
  let off = 8;
  const q = new Int16Array(buf, off, nv * 3); off += Math.ceil(nv * 6 / 4) * 4;
  const nor = new Int8Array(buf, off, nv * 4); off += nv * 4;
  const idx = new Uint32Array(buf, off, ni);
  const pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
  for (let i = 0; i < nv; i++) {
    const x = q[i * 3] / 10000, y = q[i * 3 + 1] / 10000, z = q[i * 3 + 2] / 10000;
    uv[i * 2] = (x * 400 + 711) / 1402; uv[i * 2 + 1] = (566 - y * 400) / 1122;
    const k = (7 - z) / 7; // kompensasi perspektif: tampak depan persis seperti gambar
    pos.set([x * k, y * k, z], i * 3);
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindVertexArray(gl.createVertexArray());
  [[pos, 3, gl.FLOAT, false, 0], [nor, 3, gl.BYTE, true, 4], [uv, 2, gl.FLOAT, false, 0]].forEach(([data, size, type, norm, stride], i) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, type, norm, stride, 0);
  });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.enable(gl.DEPTH_TEST);
  const U = Object.fromEntries(["uRot", "uLag", "uTime", "uSquash", "uAspect", "uFit", "uHit", "uAmp", "uFront"].map((n) => [n, gl.getUniformLocation(prog, n)]));

  let yaw = 0, pitch = 0, vy = 0, vx = 0, drag = null, touched = -1e9, time = 0, last = 0, visible = true, raf = 0, fit = 1, aspect = 1;
  const lag = [0, 0, 0], lagV = [0, 0, 0]; let squash = 0, squashV = 0;
  const hits = new Float32Array(24).fill(-100); let hit = 0;

  const rotation = () => { const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
    return [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy]; }; // kolom demi kolom: Rx * Ry
  function resize() {
    const d = Math.min(devicePixelRatio || 1, matchMedia("(pointer: coarse)").matches ? 1.5 : 2);
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    canvas.width = w * d; canvas.height = h * d; aspect = w / h;
    fit = Math.min(aspect / 1.52, 1 / 1.14) ; wake();
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.033, (now - (last || now)) / 1000 || 0.016); last = now;
    const calm = still.matches;
    if (!calm) time += dt;
    const idle = now - touched;
    if (!drag) {
      yaw += vy * dt; pitch += vx * dt; vy *= Math.exp(-1.6 * dt); vx *= Math.exp(-2.2 * dt);
      if (idle > 4000) { // kembali perlahan ke tampak seperti gambar
        const home = Math.round(yaw / (2 * Math.PI)) * 2 * Math.PI + (calm ? 0 : Math.sin(time * 0.35) * 0.16);
        const k = 1 - Math.exp(-1.1 * dt);
        yaw += (home - yaw) * k; pitch += ((calm ? 0 : Math.sin(time * 0.27) * 0.06) - pitch) * k;
      }
    }
    // pegas teredam: badan cairan mengejar putaran lalu bergoyang
    const target = [-vx * 0.012, -vy * 0.012, 0];
    for (let i = 0; i < 3; i++) { lagV[i] += ((target[i] - lag[i]) * LIQUID.pegas - lagV[i] * LIQUID.kental) * dt; lag[i] += lagV[i] * dt; lag[i] = Math.max(-0.12, Math.min(0.12, lag[i])); }
    squashV += (-squash * LIQUID.pegas - squashV * LIQUID.kental * 0.7) * dt; squash += squashV * dt;

    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const facing = Math.cos(yaw) * Math.cos(pitch);
    const t = Math.min(1, Math.max(0, (facing - 0.45) / 0.54));
    gl.uniformMatrix3fv(U.uRot, false, rotation());
    gl.uniform3fv(U.uLag, lag); gl.uniform1f(U.uSquash, squash); gl.uniform1f(U.uTime, time);
    gl.uniform1f(U.uAspect, aspect); gl.uniform1f(U.uFit, fit); gl.uniform4fv(U.uHit, hits);
    gl.uniform4f(U.uAmp, calm ? 0 : LIQUID.gelombang, calm ? 0 : LIQUID.riakHalus, calm ? 0 : LIQUID.riakKetuk, 0);
    gl.uniform1f(U.uFront, 0.1 + 0.9 * t * t * (3 - 2 * t));
    gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_INT, 0);
    resetBtn.hidden = Math.abs(Math.sin(yaw / 2)) < 0.2 && Math.abs(pitch) < 0.3;
    // gerak dikurangi: berhenti menggambar kalau sudah diam
    if (!calm || drag || Math.abs(vy) + Math.abs(vx) > 0.02 || Math.abs(squashV) > 0.01 || (idle > 4000 && idle < 9000)) wake(); else last = 0;
  }
  function wake() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); }
  const sleep = () => { cancelAnimationFrame(raf); raf = 0; last = 0; };

  // ketukan: cari titik permukaan paling depan di bawah jari
  function poke(cx, cy) {
    const b = stage.getBoundingClientRect(), tx = ((cx - b.left) / b.width) * 2 - 1, ty = 1 - ((cy - b.top) / b.height) * 2;
    const m = rotation(); let best = -1, bz = -1e9;
    for (let i = 0; i < nv; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      const vz = m[2] * x + m[5] * y + m[8] * z; if (vz <= bz) continue;
      const s = (fit * 7) / (7 - vz);
      const dx = ((m[0] * x + m[3] * y + m[6] * z) * s / aspect - tx) * b.width / 2, dy = ((m[1] * x + m[4] * y + m[7] * z) * s - ty) * b.height / 2;
      if (dx * dx + dy * dy < 196) { best = i; bz = vz; }
    }
    if (best < 0) return;
    hits.set([pos[best * 3], pos[best * 3 + 1], pos[best * 3 + 2], time], hit * 4); hit = (hit + 1) % 6;
    squashV += 0.25; wake();
  }
  stage.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() }; vx = vy = 0; touched = drag.t; stage.setPointerCapture(e.pointerId); wake(); });
  stage.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const now = performance.now(), dt = Math.max(8, now - drag.t) / 1000, ay = (e.clientX - drag.x) * 0.008, ax = (e.clientY - drag.y) * 0.006;
    yaw += ay; pitch = Math.max(-1.3, Math.min(1.3, pitch + ax)); vy = Math.max(-9, Math.min(9, ay / dt)); vx = Math.max(-5, Math.min(5, ax / dt));
    Object.assign(drag, { x: e.clientX, y: e.clientY, t: now }); touched = now; wake();
  });
  const release = (e, cancelled) => {
    if (!drag) return;
    if (!cancelled && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) poke(e.clientX, e.clientY);
    else if (performance.now() - drag.t > 90) vx = vy = 0;
    drag = null; touched = performance.now(); wake();
  };
  stage.addEventListener("pointerup", (e) => release(e, false)); stage.addEventListener("pointercancel", (e) => release(e, true));
  stage.addEventListener("keydown", (e) => {
    const k = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -1.4], ArrowDown: [0, 1.4] }[e.key];
    if (k) { e.preventDefault(); vy += k[0]; vx += k[1]; touched = performance.now(); wake(); }
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); hits.set([0, 0, 0.2, time], hit * 4); hit = (hit + 1) % 6; squashV += 0.4; wake(); }
  });
  resetBtn.addEventListener("click", () => { yaw -= Math.round(yaw / (2 * Math.PI)) * 2 * Math.PI; vx = vy = 0; touched = -1e9; yaw = pitch = 0; squashV += 0.3; wake(); });

  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? wake() : sleep(); }).observe(stage);
  document.addEventListener("visibilitychange", () => (document.hidden ? sleep() : wake()));
  still.addEventListener("change", wake);
  canvas.addEventListener("webglcontextlost", () => { sleep(); visible = false; fail("konteks WebGL hilang"); });
  resize();
}
start().catch(fail);
})();
