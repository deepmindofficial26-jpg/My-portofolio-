// Ruang di belakang halaman: galeri lengkung 3D yang dihitung per piksel dengan WebGL2.
// Sinar ditembakkan ke ambang lengkung beton (punya tebal), dinding ceruk, dan lantai poles yang memantul.
// Saat halaman digulir, kamera berjalan masuk. Hanya di layar lebar (tablet, laptop); ponsel tidak.
// Berkas ini juga memantulkan objek 3D di lantai, dan itu berlaku di semua perangkat.
"use strict";
(() => {
  // ---------- pantulan samar objek 3D (semua perangkat); dipanggil artefak.js setelah objek digambar ----------
  const stage = document.getElementById("stage"), mirror = document.getElementById("pantul"), m = mirror.getContext("2d");
  let hitung = 0;
  window.pantul = (source, fit, paksa) => {
    if (!paksa && ++hitung % 2) return;
    const w = 240, h = Math.max(1, Math.round((w * stage.clientHeight) / stage.clientWidth));
    if (mirror.width !== w || mirror.height !== h) { mirror.width = w; mirror.height = h; }
    m.clearRect(0, 0, w, h); m.drawImage(source, 0, 0, w, h);
    const lantai = stage.offsetTop + (stage.clientHeight / 2) * (1 + fit * 0.93);
    mirror.style.cssText = `left:${stage.offsetLeft}px;width:${stage.clientWidth}px;height:${stage.clientHeight}px;top:${2 * lantai - stage.offsetTop - stage.clientHeight}px`;
  };

  // ---------- ruang 3D ----------
  const room = document.getElementById("ruang"), canvas = room.querySelector("canvas");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const FS = `#version 300 es
precision highp float;
uniform vec2 uRes, uVP; uniform float uF, uLight; uniform vec3 uCam;
out vec4 o;
// ukuran ruang (meter): jarak antar ambang, tebal, setengah lebar bukaan, tinggi pangkal lengkung, dinding, plafon
const float P=4.8, T=.9, Z0=4.6, A=3.0, H=2.7, W=4.7, C=6.4;
float hash(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+1.),f.x), f.y); }
float beton(vec2 p){ return noise(p*1.3)*.5+noise(p*4.1)*.3+noise(p*13.)*.2; }
float buka(vec2 p){ return p.y<H ? A-abs(p.x) : A-length(vec2(p.x,p.y-H)); }   // >0 di dalam lengkung
// jenis: 0 lantai, 1 muka ambang, 2 sisi dalam ambang, 3 dinding ceruk, 4 plafon, 5 jauh
float trace(vec3 ro, vec3 rd, out int jenis){
  float tr=1e5; int jr=5;
  if(rd.y<0.){ tr=-ro.y/rd.y; jr=0; } else if(rd.y>0.){ tr=(C-ro.y)/rd.y; jr=4; }
  if(rd.x!=0.){ float tw=(sign(rd.x)*W-ro.x)/rd.x; if(tw<tr){ tr=tw; jr=3; } }
  float k0=floor((ro.z-Z0)/P);
  for(int i=0;i<11;i++){
    float z0=Z0+(k0+float(i))*P, t1=(z0+T-ro.z)/rd.z; if(t1<=0.) continue;
    float t0=max((z0-ro.z)/rd.z, 0.);
    if(tr<t0){ jenis=jr; return tr; }
    if(t0>0. && buka((ro+rd*t0).xy)<=0.){ jenis=1; return t0; }
    if(tr<t1){ jenis=jr; return tr; }
    if(buka((ro+rd*t1).xy)<=0.){
      float a=t0, b=t1; for(int j=0;j<9;j++){ float c=.5*(a+b); if(buka((ro+rd*c).xy)>0.) a=c; else b=c; }
      jenis=2; return a;
    }
  }
  jenis=5; return 90.;
}
vec3 udara(vec3 rd){
  float ujung=pow(max(dot(rd, normalize(vec3(0,.04,1))),0.), 55.);
  return uLight>.5 ? vec3(.89,.895,.89)+ujung*.11 : vec3(.028,.035,.045)+ujung*vec3(.2,.27,.35);
}
// lampu tersembunyi di balik tiap ambang: kanan terang kebiruan, kiri redup
vec3 lampu(vec3 p, vec3 n){
  vec3 sum=vec3(0); float b=floor((p.z-Z0-T)/P);
  for(int i=0;i<2;i++){
    float z=Z0+T+(b+float(i))*P+.55;
    for(float s=-1.; s<2.; s+=2.){
      vec3 l=vec3(s*4.35, clamp(p.y,.3,4.6), z)-p; float d2=dot(l,l);
      float kena=max(dot(n,l*inversesqrt(d2)),0.)*.85+.15;
      vec3 warna=s>0. ? vec3(.62,.78,.98)*1.25 : vec3(.82,.86,.92)*.45;
      sum+=warna*kena/(1.+d2*.55);
    }
  }
  return sum;
}
vec3 shade(vec3 ro, vec3 rd, float t, int jenis){
  if(jenis==5) return udara(rd);
  vec3 p=ro+rd*t, n; vec2 uv; float px=t/uF;     // px: lebar satu piksel di jarak itu
  float k=floor((p.z-Z0+.001)/P), lz=p.z-(Z0+k*P);
  if(jenis==0){ n=vec3(0,1,0); uv=p.xz; }
  else if(jenis==1){ n=vec3(0,0,-1); uv=p.xy; }
  else if(jenis==2){ n=p.y<H ? vec3(-sign(p.x),0,0) : -normalize(vec3(p.x,p.y-H,0)); uv=vec2(p.z, p.y<H ? p.y : atan(p.y-H,p.x)*A+H); }
  else if(jenis==3){ n=vec3(-sign(p.x),0,0); uv=p.zy; }
  else { n=vec3(0,-1,0); uv=p.xz; }
  float tekstur=beton(uv);
  float alb=uLight>.5 ? .78+.14*tekstur : .085+.075*tekstur;
  vec3 c=alb*((uLight>.5 ? .8 : .22) + lampu(p,n)*(uLight>.5 ? .55 : 3.4));
  if(jenis==1 || jenis==3){
    // bekisting beton: sambungan papan cetak dan lubang pengikat
    vec2 q=uv/vec2(1.5,1.2), f=fract(q);
    float sambung=1.-smoothstep(0., px*1.4+.006, min(f.y,1.-f.y)*1.2);
    float lubang=1.-smoothstep(.028, .028+px*1.5, length((f-.5)*vec2(1.5,1.2)));
    c*=1.-.22*sambung-.45*lubang;
  }
  if(jenis==1){
    float d=-buka(p.xy);
    c+=(1.-smoothstep(0., px*1.6+.012, d))*(p.x>0.?.3:.12)*vec3(.7,.82,.96)*(uLight>.5?.6:1.);   // tepi lengkung menangkap cahaya
    c*=mix(.62,1.,smoothstep(0.,1.3,p.y));
  }
  if(jenis==2){
    float g=clamp(lz/T,0.,1.), sisi=p.x>0.?1.:.45;
    c+=vec3(.5,.66,.86)*pow(g,2.6)*.62*sisi*(uLight>.5?.35:1.)*(.8+.35*tekstur);
  }
  if(jenis==0){
    vec2 q=uv/vec2(1.6,2.4), f=fract(q);
    float nat=max(1.-smoothstep(0.,px*1.2+.004,min(f.x,1.-f.x)*1.6), 1.-smoothstep(0.,px*1.2+.004,min(f.y,1.-f.y)*2.4));
    c*=(uLight>.5?1.:.7)*(1.-.35*nat*(1.-smoothstep(8.,26.,t)));
  }
  if(jenis==3) c*=mix(.55,1.,smoothstep(0.,1.6,p.y));
  return mix(udara(rd), c, exp(-max(t-4.5,0.)*.055));
}
void main(){
  vec2 d=(gl_FragCoord.xy-uVP)/uF;
  vec3 rd=normalize(vec3(d,1.)), ro=uCam;
  int j; float t=trace(ro,rd,j);
  vec3 c=shade(ro,rd,t,j);
  if(j==0){   // lantai poles: pantulannya sedikit tidak rata, seperti beton yang digosok
    vec3 p=ro+rd*t;
    vec3 n=normalize(vec3((noise(p.xz*2.3)-.5)*.035, 1., (noise(p.xz*5.7+7.)-.5)*.02));
    vec3 r=reflect(rd,n); r.y=max(r.y,.002);
    int j2; float t2=trace(p+vec3(0,.002,0), r, j2);
    float fres=.14+.6*pow(1.-max(-rd.y,0.),5.);
    c=mix(c, shade(p,r,t2,j2), fres*(.7+.45*noise(p.xz*.9))*exp(-max(t-6.,0.)*.04));
  }
  if(uLight<.5){ c=c/(1.+c*.35); }
  c+=(hash(gl_FragCoord.xy)-.5)/170.;   // butiran halus, gradasi gelap tidak bergaris
  o=vec4(c,1);
}`;

  let gl = null, U = null, mode = "otomatis", dead = false, raf = 0, last = 0;
  let camZ = 0, camX = 0, camY = 0, mx = 0, my = 0, scale = 0.8, quick = 0;
  // ditentukan oleh LEBAR layar saja: tablet dan laptop memakai ruang, layar sempit memakai partikel
  const lebar = () => mode === "selalu" || (mode !== "mati" && innerWidth >= 740);

  function setup() {
    gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
    if (!gl) { dead = true; return false; }
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}"], [gl.FRAGMENT_SHADER, FS]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); dead = true; return false; }
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); dead = true; return false; }
    gl.useProgram(prog); gl.bindVertexArray(gl.createVertexArray());
    U = Object.fromEntries(["uRes", "uVP", "uF", "uLight", "uCam"].map((n) => [n, gl.getUniformLocation(prog, n)]));
    canvas.addEventListener("webglcontextlost", () => { dead = true; room.hidden = true; });
    return true;
  }
  function render(s) {
    const W = canvas.clientWidth, H = canvas.clientHeight, w = Math.round(W * s), h = Math.round(H * s);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(U.uRes, w, h);
    gl.uniform2f(U.uVP, w * (W <= 820 ? 0.5 : 0.65), h * 0.5); // titik hilang di belakang objek
    gl.uniform1f(U.uF, h * 0.86);
    gl.uniform1f(U.uLight, document.documentElement.dataset.theme === "light" ? 1 : 0);
    gl.uniform3f(U.uCam, camX, 1.7 + camY, camZ);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    room.dataset.z = camZ.toFixed(2);
  }
  function frame(now) {
    raf = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016, raw = last ? (now - last) / 1000 : 0; last = now;
    // kira-kira 0,55 meter tiap 100 piksel gulir, dikejar pelan supaya terasa seperti berjalan
    const tz = still.matches ? 0 : scrollY * 0.0055, tx = still.matches ? 0 : mx * 0.28, ty = still.matches ? 0 : my * 0.14;
    const k = 1 - Math.exp(-3.2 * dt);
    camZ += (tz - camZ) * k; camX += (tx - camX) * k; camY += (ty - camY) * k;
    const moving = Math.abs(tz - camZ) + Math.abs(tx - camX) + Math.abs(ty - camY) > 0.004;
    if (!moving) { camZ = tz; camX = tx; camY = ty; last = 0; render(Math.min(devicePixelRatio || 1, 1.6)); return; } // diam: sekali, tajam
    // selagi berjalan, resolusi mengikuti kesanggupan perangkat
    if (raw > 0.034) { scale = Math.max(0.45, scale * 0.9); quick = 0; }
    else if (raw > 0 && raw < 0.02 && ++quick > 20) { scale = Math.min(1, scale * 1.1); quick = 0; }
    render(scale);
    wake();
  }
  function wake() { if (!raf && !dead && gl && !room.hidden && !document.hidden) raf = requestAnimationFrame(frame); }
  function apply() {
    room.hidden = dead || !lebar();
    if (!room.hidden && !gl && !setup()) room.hidden = true;
    // gelapkan sedikit begitu meninggalkan hero supaya tulisan tetap enak dibaca
    room.style.setProperty("--redup", Math.min(1, scrollY / Math.max(1, innerHeight)).toFixed(3));
    wake();
  }

  addEventListener("scroll", apply, { passive: true });
  addEventListener("resize", apply);
  addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; mx = (e.clientX / innerWidth) * 2 - 1; my = 1 - (e.clientY / innerHeight) * 2; wake(); }, { passive: true });
  document.addEventListener("visibilitychange", wake);
  still.addEventListener("change", wake);
  new MutationObserver(wake).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  // "ruang" di config.json: "otomatis" (bawaan), "selalu", atau "mati"
  Promise.resolve(window.__DATA ? window.__DATA[0] : fetch("config.json", { cache: "no-cache" }).then((r) => r.json()))
    .catch(() => ({})).then((cfg) => { mode = String(cfg.ruang || "otomatis").toLowerCase(); apply(); });
})();
