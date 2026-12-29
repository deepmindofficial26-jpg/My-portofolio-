// Infinite Spatial Canvas: Ascending Spiral Gallery. Panel projek melengkung pada jalur spiral (WebGL2).
// Gulir halaman menaikkan spiral; bisa juga diseret, diputar otomatis, atau dijeda.
"use strict";
window.galeri = (projek) => {
  const section = document.getElementById("works"), pin = section.querySelector(".pin"), canvas = document.getElementById("spiral");
  const gl = canvas.getContext("webgl2", { antialias: true, premultipliedAlpha: true });
  if (!gl || !projek.length) return; // tanpa WebGL2 daftar kartu biasa tetap dipakai
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  const VS = `#version 300 es
  uniform mat4 uM; uniform vec4 uP; uniform vec2 uSize; uniform float uR, uShift; out vec2 vUv; out float vZ;
  void main(){
    int i=gl_VertexID, c=i/6, k=i-c*6;
    vec2 q=vec2((k==1||k==2||k==4)?1.:0., (k==2||k==4||k==5)?1.:0.);
    vec2 uv=(vec2(c%24, c/24)+q)/vec2(24.,4.);
    float a=(uv.x-.5)*uSize.x/uR;   // lembaran ditekuk mengikuti tabung spiral
    vec3 p=(uM*vec4(uR*sin(a), (uv.y-.5)*uSize.y, uR*(cos(a)-1.), 1)).xyz;
    float w=uP.z-p.z;
    gl_Position=vec4(p.x*uP.x, p.y*uP.y+uShift*w, 0, w);
    vUv=uv; vZ=p.z;
  }`;
  const FS = `#version 300 es
  precision highp float; in vec2 vUv; in float vZ; uniform sampler2D uT; uniform vec2 uSize; uniform float uA, uFocus; out vec4 o;
  void main(){
    vec2 p=(vUv-.5)*uSize, b=uSize*.5-.11;
    float d=length(max(abs(p)-b,0.))-.11, a=clamp(.5-d/max(fwidth(d),1e-4),0.,1.)*uA;
    vec2 t=vec2(gl_FrontFacing?vUv.x:1.-vUv.x, 1.-vUv.y);
    vec3 c=texture(uT,t).rgb;
    if(!gl_FrontFacing){ // punggung kartu: diburamkan lewat mipmap lalu digelapkan
      t.x=vUv.x; c=vec3(0);
      for(int k=0;k<4;k++) c+=textureLod(uT,t+vec2(k%2==0?-.018:.018, k<2?-.024:.024),4.5).rgb;
      c=c*.055+vec3(.022,.027,.036);
    }
    c*=mix(1.,.3,clamp(-vZ/7.,0.,1.));
    c+=pow(vUv.y,6.)*.07+uFocus*(1.-smoothstep(0.,.025,-d))*.3*vec3(.6,.75,.9);
    o=vec4(c*a,a);
  }`;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return console.warn(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog); gl.useProgram(prog); gl.bindVertexArray(gl.createVertexArray());
  const U = Object.fromEntries(["uM", "uP", "uSize", "uR", "uShift", "uA", "uFocus"].map((n) => [n, gl.getUniformLocation(prog, n)]));
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  // ---------- muka panel: gambar dari README, atau komposisi warna buatan sendiri ----------
  const RASIO = [1.6, 1.4, 1.52, 1.7, 1.36];
  const WARNA = [["#1d3a5f", "#8ba9c9", "#e8eef5"], ["#e9e4da", "#c8794f", "#23262b"], ["#0f5e63", "#63d0c4", "#eafff9"], ["#2b2250", "#8f7ee0", "#f1d27a"], ["#c99a3d", "#3b2a17", "#fbefc9"]];
  function lukis(t, img) {
    const c = t.canvas, g = c.getContext("2d"), W = c.width, H = c.height, p = t.p, [a, b, d] = WARNA[t.n % WARNA.length];
    let seed = [...p.name].reduce((s, x) => (s * 31 + x.charCodeAt(0)) % 99991, 7) + 1;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.fillStyle = a; g.fillRect(0, 0, W, H);
    if (img) {
      const r = img.naturalWidth / img.naturalHeight, penuh = r > 1.1 && r < 2.4;
      const s = (penuh ? Math.max : Math.min)(W / img.naturalWidth, H / img.naturalHeight);
      if (!penuh) { g.fillStyle = "#0c0e11"; g.fillRect(0, 0, W, H); }
      g.drawImage(img, (W - img.naturalWidth * s) / 2, (H - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
    } else {
      const x = W * (0.55 + rnd() * 0.2), y = H * (0.34 + rnd() * 0.14), R = H * (0.3 + rnd() * 0.08);
      g.fillStyle = b; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
      g.strokeStyle = d; g.lineWidth = 10; g.globalAlpha = 0.75;
      g.beginPath(); g.ellipse(x, y, R * 1.55, R * 0.42, -0.35 - rnd() * 0.3, 0, 7); g.stroke(); g.globalAlpha = 1;
      g.fillStyle = d; g.font = `400 ${H * 0.62}px Cardo, serif`; g.textBaseline = "alphabetic"; g.fillText(p.title[0].toUpperCase(), W * 0.07, H * 0.68);
    }
    const v = g.createLinearGradient(0, H * 0.55, 0, H); v.addColorStop(0, "rgba(6,8,10,0)"); v.addColorStop(1, "rgba(6,8,10,.9)");
    g.fillStyle = v; g.fillRect(0, H * 0.55, W, H * 0.45);
    g.fillStyle = "#F2F2F0"; g.textBaseline = "alphabetic";
    let ukuran = 68; do g.font = `400 ${ukuran}px Cardo, serif`; while (g.measureText(p.title).width > W - 96 && (ukuran -= 4) > 34);
    g.fillText(p.title, 48, H - 84);
    g.font = '400 30px "DM Sans", sans-serif'; g.fillStyle = "#b9c4cf"; g.fillText(`${p.lang}, ${p.year}`, 48, H - 40);
    gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    wake();
  }
  const muka = projek.map((p, n) => {
    const c = document.createElement("canvas"); c.width = 1024; c.height = Math.round(1024 / RASIO[n % RASIO.length]);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { canvas: c, tex, p, n, r: RASIO[n % RASIO.length] };
  });

  // ---------- keadaan ----------
  const n = projek.length, N = n * Math.ceil(10 / n); // spiral tak berujung: projek berulang bila sedikit
  let free = 0, scrollT = 0, shown = 0, target = null, playing = !still.matches, jedaSampai = 0;
  // "kecepatanDaftarProyek" di config.json: 1 = normal, 2 = dua kali lebih cepat, 0 = tidak berjalan sendiri
  const laju = Number(window.__CFG?.kecepatanDaftarProyek ?? 1), kecepatan = Number.isFinite(laju) ? Math.max(0, Math.min(5, laju)) : 1;
  let gulirAt = 0, tunggu = 0, masuk = still.matches ? 1e9 : -1, last = 0, raf = 0, visible = false, drag = null, fokus = -1, panel = [];
  const $f = (s) => pin.querySelector(s);
  const mod = (a, m) => ((a % m) + m) % m;
  const ease = (t) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);

  function caption(i) {
    const p = projek[i];
    $f(".fokus h3").textContent = p.title; $f(".fokus .ringkas").textContent = p.desc;
    $f(".fokus .info").textContent = `${p.lang}, ${p.year}, ${p.status.toLowerCase()}`;
    $f(".fokus a").href = p.href; $f(".fokus a").setAttribute("aria-label", `Buka projek ${p.title}`);
    const box = $f(".fokus"); box.classList.remove("ganti"); void box.offsetWidth; box.classList.add("ganti");
  }
  function susun() {
    const W = canvas.clientWidth, H = canvas.clientHeight, D = 11, tan = Math.tan(0.36);
    const hw = D * tan * (W / H), sempit = W < 760;
    const lebar = Math.min(3.5, hw * (sempit ? 1.45 : 0.78)), R = Math.min(4.6, Math.max(2.1, hw * 0.72));
    const dt = (2 * Math.PI) / 7, dy = sempit ? 1.3 : 1.05;
    panel = [];
    for (let i = 0; i < N; i++) {
      const s = mod(i - shown + N / 2, N) - N / 2;
      const p = ease((masuk - (s + N / 2) * 0.1) / 1.15); if (p <= 0.001) continue;
      const th = s * dt - (1 - p) * 1.7, dekat = Math.max(0, 1 - Math.abs(s));
      const x = R * Math.sin(th), y = -s * dy - (1 - p) * 7;
      const z = R * (Math.cos(th) - 1) - Math.max(0, -s) * 0.45 - Math.max(0, s) * 0.12 + dekat * 0.5;
      const m = muka[i % n], w = lebar * (0.8 + 0.34 * dekat) * (0.45 + 0.55 * p), h = w / m.r;
      const yaw = Math.sin(th) * 0.8, pitch = y * 0.045 * (1 - dekat), roll = Math.sin((i % n) * 2.3 + 1) * 0.09 * (1 - dekat);
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch), cz = Math.cos(roll), sz = Math.sin(roll);
      const M = [cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz, 0, -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz, 0, sy * cx, -sx, cy * cx, 0, x, y, z, 1];
      const alpha = p * Math.max(0, Math.min(1, N / 2 - Math.abs(s)));
      panel.push({ i, s, z, w, h, M, R: Math.max(R, w * 0.9), alpha, m, dekat });
    }
    panel.sort((a, b) => a.z - b.z); // dari belakang ke depan
    return { W, H, D, fx: 1 / (tan * (W / H)), fy: 1 / tan, shift: sempit ? 0.16 : 0.04 };
  }
  let kamera = null;
  function draw() {
    const dpr = Math.min(devicePixelRatio || 1, 2), k = (kamera = susun());
    const w = Math.round(k.W * dpr), h = Math.round(k.H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(U.uP, k.fx, k.fy, k.D, 0); gl.uniform1f(U.uShift, k.shift);
    for (const q of panel) {
      gl.bindTexture(gl.TEXTURE_2D, q.m.tex);
      gl.uniformMatrix4fv(U.uM, false, q.M); gl.uniform2f(U.uSize, q.w, q.h);
      gl.uniform1f(U.uR, q.R); gl.uniform1f(U.uA, q.alpha); gl.uniform1f(U.uFocus, q.dekat);
      gl.drawArrays(gl.TRIANGLES, 0, 576);
    }
  }
  // panel terdepan di bawah titik layar (koordinat CSS terhadap kanvas)
  function kena(px, py) {
    const k = kamera; if (!k) return null;
    for (let j = panel.length - 1; j >= 0; j--) {
      const q = panel[j], tepi = [];
      const titik = (u, v) => {
        const a = (u * q.w) / q.R, l = [q.R * Math.sin(a), v * q.h, q.R * (Math.cos(a) - 1)], M = q.M;
        const P = [0, 1, 2].map((r) => M[r] * l[0] + M[4 + r] * l[1] + M[8 + r] * l[2] + M[12 + r]), ww = k.D - P[2];
        tepi.push([(((P[0] * k.fx) / ww + 1) / 2) * k.W, ((1 - ((P[1] * k.fy) / ww + k.shift)) / 2) * k.H]);
      };
      for (let u = 0; u <= 6; u++) titik(u / 6 - 0.5, -0.5);
      for (let u = 6; u >= 0; u--) titik(u / 6 - 0.5, 0.5);
      let dalam = false;
      for (let a = 0, b = tepi.length - 1; a < tepi.length; b = a++) {
        const [xa, ya] = tepi[a], [xb, yb] = tepi[b];
        if (ya > py !== yb > py && px < ((xb - xa) * (py - ya)) / (yb - ya) + xa) dalam = !dalam;
      }
      if (dalam && q.alpha > 0.4) return q;
    }
    return null;
  }

  function frame(now) {
    raf = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now;
    if (masuk >= 0) masuk += dt;
    if (target !== null) { free += (target - free) * (1 - Math.exp(-7 * dt)); if (Math.abs(target - free) < 0.002) { free = target; target = null; } }
    // putar otomatis: maju satu panel, lalu diam sejenak supaya bisa dilihat
    else if (playing && !drag && now > jedaSampai && masuk > 2 && (tunggu += dt * kecepatan) > 2.8) { tunggu = 0; target = Math.round(free + scrollT + 1) - scrollT; }
    // selesai digulir atau diseret, panel terdekat dipasang tepat di depan
    const bebas = drag || target !== null || now - gulirAt < 220;
    const tujuan = bebas ? free + scrollT : Math.round(free + scrollT);
    shown += (tujuan - shown) * (still.matches ? 1 : 1 - Math.exp(-9 * dt));
    const i = mod(Math.round(shown), N) % n; if (i !== fokus) { fokus = i; caption(i); }
    draw();
    if (visible && !document.hidden && (playing || drag || target !== null || now - gulirAt < 400 || Math.abs(tujuan - shown) > 0.001 || (masuk >= 0 && masuk < 3.5) || now < jedaSampai)) wake();
    else last = 0;
  }
  function wake() { if (!raf && visible) raf = requestAnimationFrame(frame); }
  const geser = (langkah) => { target = Math.round((target ?? free) + scrollT + langkah) - scrollT; jedaSampai = performance.now() + 4000; wake(); };

  // ---------- kendali ----------
  const play = $f(".play");
  const tandai = () => { play.setAttribute("aria-pressed", playing); play.setAttribute("aria-label", playing ? "Jeda putaran otomatis" : "Lanjutkan putaran otomatis"); play.querySelector("span").textContent = playing ? "Jeda" : "Putar"; };
  play.onclick = () => { playing = !playing; jedaSampai = 0; tandai(); wake(); };
  $f(".prev").onclick = () => geser(-1); $f(".next").onclick = () => geser(1);
  tandai();
  const titikKanvas = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; target = null; canvas.setPointerCapture(e.pointerId); wake(); });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) { if (e.pointerType === "mouse") canvas.style.cursor = kena(...titikKanvas(e)) ? "pointer" : "grab"; return; }
    free -= (e.clientX - drag.x) / Math.max(160, canvas.clientWidth * 0.2); drag.x = e.clientX; wake();
  });
  const lepas = (e) => {
    if (!drag) return;
    const klik = e.type === "pointerup" && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 7; drag = null;
    jedaSampai = performance.now() + 3500; // beri jeda dulu sebelum berputar lagi
    const q = klik && kena(...titikKanvas(e));
    if (q) { if (Math.abs(q.s) < 0.5) location.hash = projek[q.i % n].href; else geser(q.s); }
    wake();
  };
  canvas.addEventListener("pointerup", lepas); canvas.addEventListener("pointercancel", lepas);
  pin.addEventListener("keydown", (e) => { if (e.target.matches("input")) return; if (e.key === "ArrowRight") geser(1); else if (e.key === "ArrowLeft") geser(-1); else return; e.preventDefault(); });

  // ---------- gulir: spiral naik, bagian lain menjauh ----------
  const lain = () => [["top", "50% 100%"], ["tautan", "50% 0"], ["about", "50% 0"]].map(([id, o]) => [document.getElementById(id), o]);
  function gulir() {
    if (section.offsetParent === null) return document.documentElement.style.setProperty("--galeri", 0);
    const r = section.getBoundingClientRect(), h = innerHeight;
    const t = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - h))) * n;
    if (Math.abs(t - scrollT) > 0.001) { gulirAt = performance.now(); scrollT = t; }
    const hadir = Math.max(0, Math.min(1, Math.min((h - r.top) / h, r.bottom / h)));
    const jauh = Math.max(0, Math.min(1, (hadir - 0.1) / 0.8));
    // hanya elemen latar yang memakai --galeri, supaya seluruh halaman tidak dihitung ulang tiap gulir
    const galeri = (Math.round(jauh * 50) / 50).toFixed(2);
    for (const id of ["titik", "ruang", "ikut"]) document.getElementById(id)?.style.setProperty("--galeri", galeri);
    for (const [el, origin] of lain()) window.gerak.atur("galeri", el, { s: still.matches ? 1 : 1 - jauh * 0.14, o: 1 - jauh, origin });
    if (masuk < 0 && r.top < h * 0.45 && r.bottom > h * 0.5) masuk = 0;
    wake();
  }
  section.classList.add("spiral");
  section.style.setProperty("--n", n);
  addEventListener("scroll", gulir, { passive: true }); addEventListener("resize", gulir);
  addEventListener("hashchange", () => requestAnimationFrame(gulir));
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { last = 0; gulir(); wake(); } }).observe(section);
  document.addEventListener("visibilitychange", wake);
  document.fonts.ready.then(() => muka.forEach((t) => lukis(t)));
  document.fonts.load("400 60px Cardo").finally(() => muka.forEach((t) => {
    lukis(t);
    if (!t.p.img) return;
    const img = new Image(); img.crossOrigin = "anonymous"; img.onload = () => { try { lukis(t, img); } catch { lukis(t); } }; img.src = t.p.img;
  }));
};
