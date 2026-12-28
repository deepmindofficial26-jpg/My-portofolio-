// THE CONTINUUM / 001: empat bentuk padat (volume SDF 3D) yang melebur satu sama lain seperti cairan.
// WebGL2 murni, tanpa pustaka. Tiap piksel menembakkan sinar ke dalam volume, jadi bentuknya 3D sungguhan.
"use strict";
(() => {
const stage = document.getElementById("stage"), canvas = document.getElementById("gl");
const resetBtn = document.getElementById("reset"), dots = [...document.querySelectorAll("#seq button")];
const still = matchMedia("(prefers-reduced-motion: reduce)");
const api = (window.artefak = { touches: () => false });
const fail = (e) => {
  console.warn(e); canvas.hidden = true; document.getElementById("fallback").hidden = false; document.getElementById("seq").hidden = true;
  api.touches = (x, y, r) => { const b = stage.getBoundingClientRect(); return x + r > b.left && x - r < b.right && y + r > b.top && y - r < b.bottom; };
};
const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "high-performance" });
if (!gl) return fail("WebGL2 tidak tersedia");

// Setelan: lama tiap bentuk diam, lama melebur (detik), dan rasa cairannya.
const ATUR = { diam: 4.5, lebur: 3.6, alir: 0.018, pusar: 0.2, riak: 0.035, kental: 4.5, pegas: 55 };
const DIM = [200, 164, 110], VOX = 0.016, HALF = DIM.map((n) => (n * VOX) / 2), CAM = 7;

const VS = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position=vec4(p*2.-1.,0,1); }`;
const FS = `#version 300 es
precision highp float; precision highp sampler3D;
uniform sampler3D uA,uB;
uniform mat3 uRot; uniform vec3 uLag; uniform vec4 uHit[4]; uniform vec2 uRes;
uniform float uTime,uMorph,uSquash,uFit,uFlow,uSwirl,uRipple,uDetail,uHQ;
bool gCubic=false;   // saringan halus, dipakai saat objek diam
out vec4 o;
const vec3 B=vec3(${HALF.map((v) => v.toFixed(4))});
float gK;  // seberapa jauh titik terakhir sudah menjadi bentuk berikutnya

// saringan B-spline kubik dengan 8 kali baca: permukaan cermin jadi mulus tanpa petak voksel
vec2 cubic(sampler3D s, vec3 uvw){
  vec3 n=vec3(textureSize(s,0)), c=uvw*n-.5, i=floor(c), f=c-i, f2=f*f, f3=f2*f;
  vec3 w0=(1.-f)*(1.-f)*(1.-f)/6., w1=(3.*f3-6.*f2+4.)/6., w3=f3/6., w2=1.-w0-w1-w3;
  vec3 g0=w0+w1, g1=w2+w3, a=(i-.5+w1/g0)/n, b=(i+1.5+w3/g1)/n;
  return g0.z*(g0.y*(g0.x*texture(s,vec3(a.x,a.y,a.z)).rg+g1.x*texture(s,vec3(b.x,a.y,a.z)).rg)
              +g1.y*(g0.x*texture(s,vec3(a.x,b.y,a.z)).rg+g1.x*texture(s,vec3(b.x,b.y,a.z)).rg))
        +g1.z*(g0.y*(g0.x*texture(s,vec3(a.x,a.y,b.z)).rg+g1.x*texture(s,vec3(b.x,a.y,b.z)).rg)
              +g1.y*(g0.x*texture(s,vec3(a.x,b.y,b.z)).rg+g1.x*texture(s,vec3(b.x,b.y,b.z)).rg));
}
vec2 vol(sampler3D s, vec3 p){
  vec3 q=clamp(p,-B+.012,B-.012), uvw=q/(2.*B)+.5;
  vec2 d=((gCubic ? cubic(s,uvw) : texture(s,uvw).rg)-.5)*.32;
  return d+length(p-q);
}
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }

// badan cairan: putaran menyeret, pegas memampatkan, aliran halus
vec3 body(vec3 p){
  p-=cross(uLag,p)*dot(p.xy,p.xy)*.45;
  p.x/=1.+uSquash; p.y/=1.-uSquash; p.z/=1.+uSquash*.5;
  float t=uTime;
  p+=uFlow*vec3(sin(2.3*p.y+1.4*p.z+t*.9), sin(2.0*p.x-1.1*p.z+t*1.05), sin(2.6*p.x+1.9*p.y+t*.75));
  return p;
}
float map(vec3 p){
  p=body(p);
  float d;
  if(uMorph<=0.){ d=vol(uA,p).x; gK=0.; }
  else{
    float m=sin(3.14159*uMorph);          // puncak keadaan cair ada di tengah perpindahan
    float t=uTime*1.3;
    vec3 w=vec3(sin(3.1*p.y+t)+sin(2.3*p.z-t*.8), sin(2.7*p.z+t*1.1)+sin(3.4*p.x-t*.7), sin(2.9*p.x-t)+sin(2.2*p.y+t*.9));
    vec3 q=p+w*uSwirl*m*.5;
    // pusaran memelintir massa
    float a=m*.55*sin(q.y*1.7+t*.4); float c=cos(a), s=sin(a); q.xz=mat2(c,-s,s,c)*q.xz;
    // gelombang lelehan menyapu bentuk: tidak semua bagian berubah bersamaan
    float n=.5+.25*sin(2.2*p.x+1.3*p.y)+.25*sin(2.8*p.y-1.9*p.z+1.7*p.x);
    float k=smoothstep(0.,1.,clamp(uMorph*1.6-.6*n,0.,1.));
    gK=k;
    float melt=smoothstep(0.,.85,m);
    vec2 A=vol(uA,q), C=vol(uB,q);
    d=mix(mix(A.x,A.y,melt), mix(C.x,C.y,melt), k) - .05*m;
    // inti cairan: menjaga massa tetap menyatu selagi bentuknya lebur
    float core=(length(p/vec3(1.75,1.05,.7))-.5*m)*.7;
    d=smin(d, core, .02+.34*m);
    // tetesan yang terlepas lalu menyatu kembali
    for(int i=0;i<5;i++){
      float f=float(i), an=f*1.2566+uMorph*3.4+f*f;
      vec3 c3=vec3(cos(an)*(.45+.5*m), sin(an*1.3+f)*(.3+.34*m), sin(an+f*2.)*.34);
      d=smin(d, length(p-c3)-(.05+.022*f)*m*1.35, .02+.2*m);
    }
  }
  for(int i=0;i<4;i++){
    float age=uTime-uHit[i].w; if(age<0.||age>2.8) continue;
    float x=distance(p,uHit[i].xyz)-age*.9;
    d-=uRipple*sin(x*20.)*exp(-x*x*16.)*exp(-age*1.4);
  }
  return d;
}
vec3 normalAt(vec3 p){
  const vec2 k=vec2(1,-1); float e=uHQ>.5?.009:.018;
  gCubic=uHQ>.5;
  vec3 n=normalize(k.xyy*map(p+k.xyy*e)+k.yyx*map(p+k.yyx*e)+k.yxy*map(p+k.yxy*e)+k.xxx*map(p+k.xxx*e));
  gCubic=false;
  return n;
}
vec2 slab(vec3 ro, vec3 rd){
  vec3 i=1./rd, a=(-B-ro)*i, b=(B-ro)*i, lo=min(a,b), hi=max(a,b);
  return vec2(max(max(lo.x,lo.y),lo.z), min(min(hi.x,hi.y),hi.z));
}
float box(vec3 r, vec3 dir, vec2 size, float soft){
  vec3 f=normalize(dir), s=normalize(cross(f, abs(f.y)>.95?vec3(1,0,0):vec3(0,1,0))), u=cross(s,f);
  float z=dot(r,f); if(z<=0.) return 0.;
  vec2 q=abs(vec2(dot(r,s),dot(r,u))/z);
  return (1.-smoothstep(size.x-soft,size.x+soft,q.x))*(1.-smoothstep(size.y-soft,size.y+soft,q.y));
}
float studio(vec3 r){
  float c=.03+.17*smoothstep(-.5,1.,r.y)+.11*smoothstep(.05,1.,abs(r.x));
  c+=box(r,vec3(.05,1,.35),vec2(1.0,.3),.09)*1.3;
  c+=box(r,vec3(-1,.2,.3),vec2(.13,1.3),.035)*1.25;
  c+=box(r,vec3(1,.1,.15),vec2(.36,.9),.2)*.8;
  c+=box(r,vec3(-.4,.45,.8),vec2(.55,.07),.025)*1.15;
  c+=box(r,vec3(.6,-.2,.75),vec2(.05,.8),.02)*.95;
  c+=box(r,vec3(-.1,.05,1),vec2(.4,.3),.4)*.34;
  c+=box(r,vec3(0,-1,.2),vec2(1.0,.35),.3)*.42;
  c+=box(r,vec3(.3,.3,-1),vec2(1.4,.07),.03)*1.15;
  c+=box(r,vec3(-.6,-.4,-.8),vec2(.8,.3),.2)*.45;
  return c;
}
void main(){
  vec2 ndc=gl_FragCoord.xy/uRes*2.-1.;
  vec3 dirW=normalize(vec3(ndc.x*(uRes.x/uRes.y)/uFit, ndc.y/uFit, -${CAM.toFixed(1)}));
  mat3 inv=transpose(uRot);
  vec3 ro=inv*vec3(0,0,${CAM.toFixed(1)}), rd=inv*dirW;
  vec2 h=slab(ro,rd); if(h.x>h.y){ o=vec4(0); return; }
  float px=2./(uRes.y*uFit);                    // lebar satu piksel di dunia
  float t=h.x, step_=uMorph>0.?.62:.86, best=1e9, bt=t; bool hit=false;
  int N=uMorph>0.?110:150;
  for(int i=0;i<N;i++){
    float d=map(ro+rd*t);
    if(d<best){best=d;bt=t;}
    if(d<.0009){hit=true;bt=t;break;}
    t+=max(d*step_,.003); if(t>h.y) break;
  }
  float alpha=hit?1.:1.-clamp(best/(px*1.3),0.,1.);   // tepi halus
  if(alpha<=0.){ o=vec4(0); return; }
  vec3 p=ro+rd*bt, n=normalAt(p);
  vec3 v=-rd; if(dot(n,v)<0.) n=normalize(n-v*dot(n,v)*1.9);
  vec3 r=reflect(rd,n), rw=uRot*r;
  float env=studio(rw);
  // pantulan diri: logam memantulkan bagian tubuhnya sendiri
  if(uDetail>.5){
    // jejak terdekat sinar pantul; transisinya lunak supaya tidak muncul bercak
    float s=.06, near=1.; vec3 qn=p;
    int M=uHQ>.5?56:22;
    for(int i=0;i<M;i++){
      vec3 q=p+r*s; if(any(greaterThan(abs(q),B))) break;
      float d=map(q), ratio=d/(s*.09+.004);
      if(ratio<near){near=ratio;qn=q;}
      if(d<.002) break;
      s+=max(d*.8,.012);
    }
    if(near<1.){
      vec3 n2=normalAt(qn);
      env=mix(env, studio(uRot*reflect(r,n2))*.75, .72*(1.-smoothstep(0.,1.,near))*smoothstep(.06,.22,s));
    }
  }
  float ao=clamp(.45+.55*(map(p+n*.09)/.09),0.,1.);
  float fres=pow(1.-max(dot(n,v),0.),5.);
  float c=env*mix(.82,1.,fres)+fres*.07;
  c=c*1.3/(1.+c*.5);
  // Liquid Chrome Blue #8BA9C9: hanya mewarnai pantulan dari lampu samping, belakang, dan bawah.
  // Lampu utama di atas tetap putih, jadi logamnya tidak berubah menjadi biru.
  float biru = .85*box(rw,vec3(1,.1,.15),vec2(.55,1.1),.45)
             + box(rw,vec3(-.6,-.4,-.8),vec2(1.0,.5),.4)
             + .8*box(rw,vec3(0,-1,.2),vec2(1.2,.6),.5)
             + .7*box(rw,vec3(.6,-.2,.75),vec2(.2,.9),.2)
             + .5*fres;
  const vec3 CHROME=vec3(.545,.663,.788);
  vec3 col=vec3(c)*mix(vec3(.99,1.,1.01), CHROME*1.42, clamp(biru,0.,1.)*.78)*mix(.6,1.,ao);
  o=vec4(clamp(col,0.,1.)*alpha,alpha);
}`;

const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
const bytes = async (src) => {
  let buf;
  if (src.startsWith("data:")) buf = Uint8Array.from(atob(src.slice(src.indexOf(",") + 1)), (c) => c.charCodeAt(0)).buffer;
  else { const r = await fetch(src); if (!r.ok) throw Error(src + " " + r.status); buf = await r.arrayBuffer(); }
  const u = new Uint8Array(buf);
  if (u[0] !== 0x1f || u[1] !== 0x8b) return u; // server sudah membukakan gzip
  return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
};

// pilihan "kualitas" di config.json: nama atau angka 1 sampai 5
// tajam = pengali kerapatan layar saat diam, piksel = batas jumlah piksel, gerak = batas saat bergerak
const MUTU = {
  low:     { tajam: 0.75, piksel: 0.6e6, gerak: 0.7,  halus: false },
  medium:  { tajam: 1.0,  piksel: 1.8e6, gerak: 1.0,  halus: true },
  high:    { tajam: 1.4,  piksel: 4e6,   gerak: 1.25, halus: true },
  ultra:   { tajam: 1.8,  piksel: 6e6,   gerak: 1.4,  halus: true },
  extreme: { tajam: 2.3,  piksel: 9e6,   gerak: 1.6,  halus: true },
};
async function start() {
  const cfg = window.__DATA ? window.__DATA[0] : await fetch("config.json", { cache: "no-cache" }).then((r) => r.json()).catch(() => ({}));
  const nama = Object.keys(MUTU), q = String(cfg.kualitas ?? "high").trim().toLowerCase();
  const mutu = MUTU[q] || MUTU[nama[Number(q) - 1]] || MUTU.high;
  const terkunci = cfg.lockobject === true || cfg.lockobject === "true";
  // "detikPerPutaran": lama satu putaran 360 derajat; 0 = objek diam (gambar paling tajam)
  const detik = Number(cfg.detikPerPutaran ?? 36);
  const putar = detik > 0 ? (2 * Math.PI) / detik : 0;
  // bentuk pertama: pilihan dari ruang preset, kalau belum ada pakai "bentukAwal". Urutan tetap 1-2-3-4.
  let simpanan = null; try { simpanan = localStorage.getItem("bentuk-pilihan"); } catch {}
  const pilih = Math.round(Number(simpanan || cfg.bentukAwal) || 1) - 1;
  const awal = pilih >= 0 && pilih < 4 ? pilih : 0;
  const assets = window.__ASET || { shapes: [1, 2, 3, 4].map((n) => `assets/shape${n}.sdf`) };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog); gl.bindVertexArray(gl.createVertexArray());
  const U = Object.fromEntries("uA uB uRot uLag uHit uRes uTime uMorph uSquash uFit uFlow uSwirl uRipple uDetail uHQ".split(" ").map((n) => [n, gl.getUniformLocation(prog, n)]));
  const volumes = [], data = [];
  async function load(i) {
    const d = await bytes(assets.shapes[i]);
    if (d.length !== DIM[0] * DIM[1] * DIM[2] * 2) throw Error("ukuran volume salah");
    const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_3D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, ...DIM, 0, gl.RG, gl.UNSIGNED_BYTE, d);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((p) => gl.texParameteri(gl.TEXTURE_3D, p, gl.LINEAR));
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R].forEach((p) => gl.texParameteri(gl.TEXTURE_3D, p, gl.CLAMP_TO_EDGE));
    volumes[i] = tex; data[i] = d; dots[i]?.removeAttribute("disabled"); wake();
  }
  gl.uniform1i(U.uA, 0); gl.uniform1i(U.uB, 1);

  const coarse = matchMedia("(pointer: coarse)").matches;
  // dua mutu: "gerak" (ringan, dipakai saat diseret atau melebur) dan "tajam" (dirender sekali saat diam)
  const maxScale = Math.min(devicePixelRatio || 1, mutu.gerak), minScale = Math.min(0.65, maxScale);
  let scale = maxScale, slow = 0, fast = 0;
  let sharp = false, strip = 0, sharpKey = "", flow = 0;
  let STRIPS = 28;
  const sharpTex = gl.createTexture(), sharpFbo = gl.createFramebuffer();
  let sharpW = 0, sharpH = 0, drawn = false;
  let yaw = 0, pitch = 0, vy = 0, vx = 0, drag = null, touched = -1e9, time = 0, last = 0, visible = true, raf = 0, fit = 1;
  let from = awal, to = awal, morph = 0, rest = 0, queued = null, dipilih = false;
  const lag = [0, 0, 0], lagV = [0, 0, 0]; let squash = 0, squashV = 0;
  const hits = new Float32Array(16).fill(-100); let hit = 0;

  const rotation = () => { const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
    return [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy]; }; // kolom demi kolom: Rx * Ry
  const mark = (i) => {
    dots.forEach((b, j) => b.setAttribute("aria-current", j === i ? "step" : "false"));
    // nama dari config.json > labelBentuk mengikuti bentuknya, walau posisinya ditukar bentukAwal
    dispatchEvent(new CustomEvent("artefak:bentuk", { detail: { posisi: i, nama: String(cfg.labelBentuk?.[i] ?? "").trim() } }));
  };
  function go(i) {
    if (!volumes[i]) return;
    if (to !== from) { queued = i === to ? null : i; mark(i); return; }
    if (i === from) return;
    to = i; morph = 0; rest = 0; mark(i); wake();
  }
  dots.forEach((b, i) => b.addEventListener("click", () => { touched = performance.now(); go(i); }));
  api.geser = (d) => { dipilih = true; go(((queued ?? to) + d + 4) % 4); };
  // dipanggil saat keluar dari ruang preset: bentuk yang dipilih jadi bentuk awal
  api.simpan = () => {
    if (!dipilih) return;
    dipilih = false; rest = 0;
    try { localStorage.setItem("bentuk-pilihan", String((queued ?? to) + 1)); } catch {}
  };
  api.segarkan = () => { drawn = false; sharp = false; strip = 0; sharpKey = ""; wake(); };

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    fit = Math.min(w / h / 1.52, 1 / 1.16);
    // ukuran gambar tajam: di atas kerapatan layar supaya tepi halus, dibatasi 4 juta piksel
    let s = Math.min(Math.max(devicePixelRatio || 1, 1) * mutu.tajam, 4);
    s = Math.min(s, Math.sqrt(mutu.piksel / (w * h)), gl.getParameter(gl.MAX_TEXTURE_SIZE) / Math.max(w, h));
    sharpW = Math.round(w * s); sharpH = Math.round(h * s);
    STRIPS = Math.min(200, Math.max(8, Math.ceil((sharpW * sharpH) / 40000)));
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, sharpTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, sharpW, sharpH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sharpFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sharpTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    sharp = false; strip = 0; sharpKey = ""; wake();
  }
  const spinning = () => putar > 0 && !still.matches;
  let spinScale = Math.min(devicePixelRatio || 1, mutu.gerak), spinFrames = 0, spinTime = 0;
  function moving() {
    return !!drag || to !== from || Math.abs(vy) + Math.abs(vx) > 0.02 || Math.abs(squash) > 0.004 || Math.abs(squashV) > 0.03 ||
      Math.abs(lag[0]) + Math.abs(lag[1]) > 0.002 || (!spinning() && flow > 0) || (!still.matches && hits.some((t, i) => i % 4 === 3 && t > -50 && time - t < 2.8)) ||
      (!spinning() && performance.now() - touched > 3500 && (Math.abs(Math.sin(yaw / 2)) > 0.001 || Math.abs(pitch) > 0.003));
  }
  function draw(target, w, h, hq) {
    if (!target && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, w, h);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, volumes[from]);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, volumes[to]);
    gl.uniformMatrix3fv(U.uRot, false, rotation()); gl.uniform3fv(U.uLag, hq ? [0, 0, 0] : lag); gl.uniform4fv(U.uHit, hits);
    gl.uniform2f(U.uRes, w, h);
    gl.uniform1f(U.uTime, time); gl.uniform1f(U.uMorph, morph); gl.uniform1f(U.uSquash, hq ? 0 : squash); gl.uniform1f(U.uFit, fit);
    gl.uniform1f(U.uFlow, flow); gl.uniform1f(U.uSwirl, ATUR.pusar); gl.uniform1f(U.uRipple, still.matches ? 0 : ATUR.riak);
    gl.uniform1f(U.uDetail, mutu.halus && (hq || (!coarse && scale > 0.9)) ? 1 : 0); gl.uniform1f(U.uHQ, hq && mutu.halus ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    drawn = true;
    if (!target) window.pantul?.(canvas, fit, !moving() && !spinning());
  }
  // gambar tajam dicicil per jalur supaya halaman tetap lancar, lalu ditukar sekaligus
  function refine() {
    gl.enable(gl.SCISSOR_TEST);
    const y = Math.floor((sharpH * strip) / STRIPS), y2 = Math.floor((sharpH * (strip + 1)) / STRIPS);
    gl.scissor(0, y, sharpW, y2 - y); draw(sharpFbo, sharpW, sharpH, true);
    gl.disable(gl.SCISSOR_TEST);
    if (++strip < STRIPS) return;
    canvas.width = sharpW; canvas.height = sharpH;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, sharpFbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.blitFramebuffer(0, 0, sharpW, sharpH, 0, 0, sharpW, sharpH, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    sharp = true; canvas.dataset.sharp = from + 1;
    window.pantul?.(canvas, fit, true);
  }
  function frame(now) {
    raf = 0;
    if (!sharp) delete canvas.dataset.sharp;
    const raw = last ? (now - last) / 1000 : 0.016, dt = Math.min(0.05, raw); last = now;
    const calm = still.matches;
    if (!calm) time += dt;
    // turunkan resolusi kalau perangkat kewalahan, naikkan lagi kalau longgar
    if (moving()) { // hanya gambar bermutu gerak yang dipakai untuk mengukur kemampuan perangkat
      if (raw > 0.033 && raw < 0.5) { slow++; fast = 0; } else if (raw < 0.019) { fast++; slow = 0; }
      if (slow > 20 && scale > minScale) { scale = Math.max(minScale, scale * 0.84); slow = 0; }
      if (fast > 180 && scale < maxScale) { scale = Math.min(maxScale, scale * 1.12); fast = 0; }
    }

    // urutan: 01 -> 02 -> 03 -> 04 -> 01 -> ...
    if (to !== from) {
      morph += calm ? 1 : dt / ATUR.lebur;
      if (morph >= 1) { from = to; morph = 0; squashV += calm ? 0 : 0.42; if (queued !== null) { const q = queued; queued = null; go(q); } }
    } else if (!calm && !drag && !terkunci && !api.tahan) {
      rest += dt;
      if (rest > ATUR.diam) go((from + 1) % 4);
    }
    dots.forEach((b, i) => b.style.setProperty("--p", to !== from ? (i === to ? morph : 0) : i === from ? 1 : 0));

    const idle = now - touched;
    if (!drag) {
      yaw += vy * dt; pitch += vx * dt; vy *= Math.exp(-1.6 * dt); vx *= Math.exp(-2.2 * dt);
      if (spinning()) { // berputar pelan terus, baik dikunci maupun tidak
        if (idle > 1500 && Math.abs(vy) < 0.4) { yaw = (yaw + putar * dt) % (2 * Math.PI); pitch -= pitch * (1 - Math.exp(-1.5 * dt)); }
      } else if (idle > 3500) {
        const home = Math.round(yaw / (2 * Math.PI)) * 2 * Math.PI, k = 1 - Math.exp(-2 * dt);
        yaw += (home - yaw) * k; pitch -= pitch * k;
        if (Math.abs(home - yaw) < 0.004 && Math.abs(pitch) < 0.004) { yaw = home; pitch = 0; } // benar-benar berhenti
      }
    }
    const target = [-vx * 0.014, -vy * 0.014, 0];
    for (let i = 0; i < 3; i++) { lagV[i] += ((target[i] - lag[i]) * ATUR.pegas - lagV[i] * ATUR.kental) * dt; lag[i] += lagV[i] * dt; lag[i] = Math.max(-0.12, Math.min(0.12, lag[i])); }
    squashV += (-squash * ATUR.pegas - squashV * ATUR.kental) * dt; squash += squashV * dt;

    // aliran cairan hanya hidup saat ada gerak, lalu mereda halus sampai nol
    const flowing = !calm && (drag || to !== from || Math.abs(vy) + Math.abs(vx) > 0.02);
    const flowTarget = flowing ? ATUR.alir : spinning() ? ATUR.alir * 0.5 : 0;
    flow += (flowTarget - flow) * (1 - Math.exp(-5 * dt)); if (!flowTarget && flow < 0.0006) flow = 0;
    if (volumes[from] && volumes[to]) {
      if (moving()) { sharp = false; strip = 0; draw(null, Math.round(stage.clientWidth * scale), Math.round(stage.clientHeight * scale), false); }
      else if (spinning()) {
        // saat berputar: mutu setinggi yang sanggup dipertahankan perangkat
        sharp = false; strip = 0; sharpKey = "";
        const atas = sharpW / Math.max(1, stage.clientWidth), bawah = Math.min(0.75, atas);
        spinFrames++; spinTime += raw < 0.5 ? raw : 0;
        if (spinFrames >= 24) {
          const rata = spinTime / spinFrames; spinFrames = spinTime = 0;
          if (rata > 0.038) spinScale = Math.max(bawah, spinScale * 0.85);
          else if (rata < 0.021) spinScale = Math.min(atas, spinScale * 1.12);
        }
        draw(null, Math.round(stage.clientWidth * spinScale), Math.round(stage.clientHeight * spinScale), true);
      }
      else {
        const key = [from, yaw.toFixed(3), pitch.toFixed(3), sharpW, sharpH].join();
        if (key !== sharpKey) { sharpKey = key; sharp = false; strip = 0; }
        if (!drawn) draw(null, Math.round(stage.clientWidth * scale), Math.round(stage.clientHeight * scale), false); // tampil dulu, pertajam kemudian
        else if (!sharp) refine();
      }
    }
    resetBtn.hidden = spinning() || Math.abs(Math.sin(yaw / 2)) < 0.2 && Math.abs(pitch) < 0.3;
    // dengan urutan otomatis, putaran berikutnya tetap berjalan untuk menghitung waktu diam
    const miring = Math.abs(Math.sin(yaw / 2)) > 0.001 || Math.abs(pitch) > 0.003; // masih akan kembali ke depan
    if (moving() || spinning() || !sharp || (!calm && (!terkunci || miring))) wake(); else last = 0;
  }
  function wake() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); }
  const sleep = () => { cancelAnimationFrame(raf); raf = 0; last = 0; };

  // jarak ke permukaan dari salinan volume di memori (untuk ketukan dan lensa kursor)
  function dist(i, x, y, z) {
    const ix = Math.round(x / VOX + (DIM[0] - 1) / 2), iy = Math.round(y / VOX + (DIM[1] - 1) / 2), iz = Math.round(z / VOX + (DIM[2] - 1) / 2);
    if (ix < 0 || iy < 0 || iz < 0 || ix >= DIM[0] || iy >= DIM[1] || iz >= DIM[2]) return 0.16;
    return (data[i][((iz * DIM[1] + iy) * DIM[0] + ix) * 2] / 255 - 0.5) * 0.32;
  }
  // sinar dari satu titik layar; mengembalikan titik kena (ruang objek) atau null
  function cast(cx, cy, b, m) {
    const X = (((cx - b.left) / b.width) * 2 - 1) * (b.width / b.height) / fit, Y = (1 - ((cy - b.top) / b.height) * 2) / fit;
    const len = Math.hypot(X, Y, CAM), w = [X / len, Y / len, -CAM / len];
    const inv = (v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
    const ro = inv([0, 0, CAM]), rd = inv(w);
    for (let t = CAM - 2; t < CAM + 2; ) {
      const x = ro[0] + rd[0] * t, y = ro[1] + rd[1] * t, z = ro[2] + rd[2] * t;
      const d = Math.min(dist(from, x, y, z), to !== from ? dist(to, x, y, z) : 1);
      if (d < 0.012) return [x, y, z];
      t += Math.max(0.02, d * 0.9);
    }
    return null;
  }
  // apakah lingkaran di (x, y) menyentuh objek 3D? Selama melebur, seluruh panggung dianggap objek.
  api.touches = (x, y, r) => {
    const b = stage.getBoundingClientRect();
    if (!b.width || x + r < b.left || x - r > b.right || y + r < b.top || y - r > b.bottom || !data[from]) return false;
    const m = rotation(), pad = 14;
    if (to !== from) { const s = fit * b.height / 2, dx = (x - (b.left + b.width / 2)) / (1.6 * s + r), dy = (y - (b.top + b.height / 2)) / (1.2 * s + r); return dx * dx + dy * dy < 1; }
    for (const ring of [0, 0.55, 1]) {
      const n = ring ? (ring === 1 ? 16 : 8) : 1;
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, rr = ring * (r + pad); if (cast(x + Math.cos(a) * rr, y + Math.sin(a) * rr, b, m)) return true; }
    }
    return false;
  };
  const ripple = (p) => { hits.set([p[0], p[1], p[2], time], hit * 4); hit = (hit + 1) % 4; squashV += 0.22; wake(); };

  stage.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() }; vx = vy = 0; touched = drag.t; stage.setPointerCapture(e.pointerId); wake(); });
  stage.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const now = performance.now(), dt = Math.max(8, now - drag.t) / 1000, ay = (e.clientX - drag.x) * 0.008, ax = (e.clientY - drag.y) * 0.006;
    yaw += ay; pitch = Math.max(-1.4, Math.min(1.4, pitch + ax)); vy = Math.max(-9, Math.min(9, ay / dt)); vx = Math.max(-5, Math.min(5, ax / dt));
    Object.assign(drag, { x: e.clientX, y: e.clientY, t: now }); touched = now; wake();
  });
  const release = (e, cancelled) => {
    if (!drag) return;
    if (!cancelled && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) { const p = data[from] && cast(e.clientX, e.clientY, stage.getBoundingClientRect(), rotation()); if (p) ripple(p); }
    else if (performance.now() - drag.t > 90) vx = vy = 0;
    drag = null; touched = performance.now(); wake();
  };
  stage.addEventListener("pointerup", (e) => release(e, false)); stage.addEventListener("pointercancel", (e) => release(e, true));
  stage.addEventListener("keydown", (e) => {
    const k = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -1.4], ArrowDown: [0, 1.4] }[e.key];
    if (k) { e.preventDefault(); vy += k[0]; vx += k[1]; touched = performance.now(); wake(); }
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (api.tahan) api.geser(1); else go((to + 1) % 4); }
  });
  resetBtn.addEventListener("click", () => { yaw = pitch = vx = vy = 0; touched = -1e9; squashV += 0.3; wake(); });

  new ResizeObserver(() => { drawn = false; resize(); }).observe(stage);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? wake() : sleep(); }).observe(stage);
  document.addEventListener("visibilitychange", () => (document.hidden ? sleep() : wake()));
  still.addEventListener("change", wake);
  canvas.addEventListener("webglcontextlost", () => { sleep(); visible = false; fail("konteks WebGL hilang"); });
  resize(); mark(awal);
  await load(awal);
  window.aset?.lapor("objek", 0.25);
  for (let i = 1; i < 4; i++) { await load((awal + i) % 4); window.aset?.lapor("objek", (i + 1) / 4); }
}
start().catch(fail).finally(() => window.aset?.lapor("objek", 1));
})();
