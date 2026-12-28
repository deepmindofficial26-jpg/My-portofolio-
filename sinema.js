// Sinema scroll setelah About: 304 frame video yang sudah disiapkan di memori, digambar ke canvas (GSAP ScrollTrigger), teks ikut garis waktu yang sama.
"use strict";
(() => {
  const sek = document.getElementById("sinema");
  if (!sek || !window.gsap || !window.ScrollTrigger) return sek?.remove();
  // hanya untuk layar lebar mendatar (laptop, tablet); selain itu section dibuang dan frame tidak diunduh
  const lebar = matchMedia("(min-width: 740px) and (min-height: 420px) and (orientation: landscape)");
  lebar.addEventListener("change", () => location.reload(), { once: true });
  if (!lebar.matches) return sek.remove();
  const layar = sek.querySelector(".slayar");
  gsap.registerPlugin(ScrollTrigger);
  const cfg = window.__CFG || {}, tenang = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const kanvas = sek.querySelector("canvas"), muatan = sek.querySelector(".smuat");

  // ---------- kualitas, diatur di config.json > videoSinema ----------
  const atur = cfg.videoSinema || {}, SET = { 960: 494, 1280: 658, 1890: 972 };
  const perlu = innerWidth * Math.min(devicePixelRatio || 1, 2); // lebar piksel layar
  let LEBAR = Number(atur.resolusi);
  if (!SET[LEBAR]) LEBAR = (navigator.deviceMemory || 8) < 4 ? 960 : perlu >= 1600 ? 1890 : perlu >= 1100 ? 1280 : 960; // "auto"
  const TINGGI = SET[LEBAR];
  const angka = (v, d, a, b) => (v !== "" && Number.isFinite(Number(v)) ? Math.max(a, Math.min(b, Number(v))) : d);
  const TAJAM = angka(atur.ketajaman, 0.35, 0, 1), MEMORI = angka(atur.memoriMB, 240, 80, 1024);
  kanvas.width = LEBAR; kanvas.height = TINGGI;

  // ---------- teks: hanya dari config.json ----------
  const [kalimat1 = "", ...sisa] = String(cfg.deskripsi || "").split(/(?<=[.!?])\s+|,\s+(?=saat )/);
  const meta = cfg.metadata || {};
  // [mulai, selesai] dalam progres 0..1, posisi, judul kecil, teks utama
  const babak = [
    [0.00, 0.09, "atas", "Tentang saya", cfg.nama, true],
    [0.12, 0.24, "kiri", cfg.jabatan, kalimat1],
    [0.27, 0.39, "atas", "Keahlian", (cfg.keahlian || []).join(" · ")],
    [0.50, 0.62, "kiri", "Sekarang", sisa.join(", ")],
    [0.66, 0.80, "kiri", "Fokus", meta.Fokus],
    [0.86, 1.00, "kiri", cfg.lokasi, meta.Status, true],
  ].filter((b) => b[4]);
  const tl = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
  const teks = sek.querySelector(".steks");
  babak.forEach(([a, z, posisi, kecil, utama, besar], i) => {
    const el = document.createElement("div"); el.className = `sbabak ${posisi}${besar ? " besar" : ""}`;
    const p = document.createElement("small"); p.textContent = kecil || "";
    const h = document.createElement("p");
    String(utama).split(/\s+/).forEach((kata) => { const s = document.createElement("span"); s.textContent = kata; h.append(s, " "); });
    el.append(p, h); teks.append(el);
    const kata = [p, ...h.children], dur = (z - a) * 0.3;
    const ringan = matchMedia("(pointer: coarse)").matches; // blur teks dilewati di HP/tablet agar gulir tidak tersendat
    const sembunyi = tenang ? { opacity: 0 } : { opacity: 0, y: 26, ...(ringan ? {} : { filter: "blur(10px)" }) }, tampil = tenang ? { opacity: 1 } : { opacity: 1, y: 0, ...(ringan ? {} : { filter: "blur(0px)" }) };
    tl.fromTo(kata, sembunyi, { ...tampil, duration: dur, stagger: { amount: dur * 0.6 } }, a);
    if (i < babak.length - 1) tl.to(el, { opacity: 0, ...(tenang ? {} : { y: -30, ...(ringan ? {} : { filter: "blur(8px)" }) }), duration: dur * 0.7 }, z - dur * 0.7);
  });
  tl.set({}, {}, 1); // panjang garis waktu tepat 1

  // ---------- penggambar ----------
  // WebGL: lebur dua frame dan pertajam di GPU, jadi tetap mulus. Tanpa WebGL: canvas 2D biasa.
  function pembuatGambar() {
    const gl = kanvas.getContext("webgl", { alpha: true, antialias: false });
    if (!gl) { const g = kanvas.getContext("2d"); return (a, b, t) => { g.globalAlpha = 1; g.drawImage(a, 0, 0, LEBAR, TINGGI); if (b) { g.globalAlpha = t; g.drawImage(b, 0, 0, LEBAR, TINGGI); } }; }
    let slot, U;
    function siapGL() {
      const p = gl.createProgram();
      for (const [jenis, kode] of [[gl.VERTEX_SHADER, "attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x+1.,1.-p.y)/2.;gl_Position=vec4(p,0.,1.);}"],
        [gl.FRAGMENT_SHADER, `precision mediump float;varying vec2 u;uniform sampler2D a,b;uniform float t,s;uniform vec2 px;
        vec3 ambil(vec2 q){return mix(texture2D(a,q).rgb,texture2D(b,q).rgb,t);}
        void main(){vec3 c=ambil(u);vec3 n=ambil(u+vec2(px.x,0.))+ambil(u-vec2(px.x,0.))+ambil(u+vec2(0.,px.y))+ambil(u-vec2(0.,px.y));
        gl_FragColor=vec4(clamp(c+(c*4.-n)*s,0.,1.),1.);}`]]) { const sh = gl.createShader(jenis); gl.shaderSource(sh, kode); gl.compileShader(sh); gl.attachShader(p, sh); }
      gl.linkProgram(p); gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      U = Object.fromEntries(["a", "b", "t", "s", "px"].map((n) => [n, gl.getUniformLocation(p, n)]));
      gl.uniform1f(U.s, TAJAM * 0.6); gl.uniform2f(U.px, 1 / LEBAR, 1 / TINGGI); gl.viewport(0, 0, LEBAR, TINGGI);
      slot = [0, 1].map(() => { const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        return { tx, isi: null }; });
    }
    siapGL();
    kanvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
    kanvas.addEventListener("webglcontextrestored", () => { siapGL(); tergambar = ""; jalankan(); });
    function pasang(img, jangan) { // unggah ke GPU hanya bila frame belum ada di sana
      let n = slot.findIndex((x) => x.isi === img);
      if (n < 0) { n = jangan && slot[0].isi === jangan ? 1 : 0; gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, slot[n].tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); slot[n].isi = img; }
      gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, slot[n].tx); return n;
    }
    return (a, b, t) => {
      const na = pasang(a, b), nb = b ? pasang(b, a) : na;
      gl.uniform1i(U.a, na); gl.uniform1i(U.b, nb); gl.uniform1f(U.t, b ? t : 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  // ---------- frame ----------
  // Video tidak dipakai langsung: di HP/tablet, melompat posisi video terlalu lambat (patah-patah).
  // Semua frame disimpan di memori dalam ukuran kecil (proksi), jadi gulir secepat apa pun tidak ada frame yang dilompati.
  // Frame tajam dibuka hanya di sekitar posisi sekarang, saat gulir sudah pelan.
  const N = 304, berkas = new Array(N), peta = new Map(), proses = new Set();
  // 45% jatah memori untuk proksi 304 frame, sisanya untuk frame tajam
  const PL = Math.round(Math.max(256, Math.min(640, Math.sqrt(((MEMORI * 0.45 * 1048576) / N / 4) * (LEBAR / TINGGI))))), PT = Math.round((PL * TINGGI) / LEBAR);
  const proksi = new Array(N);
  const muatFrame = Math.floor((MEMORI * 0.55 * 1048576) / (LEBAR * TINGGI * 4));
  const DEKAT = Math.max(3, Math.floor(muatFrame * 0.33)), JAUH = Math.max(DEKAT + 2, Math.floor(muatFrame * 0.45));
  async function kecilkan(blob) {
    let b = await createImageBitmap(blob, { resizeWidth: PL, resizeHeight: PT, resizeQuality: "medium" });
    if (b.width === PL) return b;
    const c = document.createElement("canvas"); c.width = PL; c.height = PT; c.getContext("2d").drawImage(b, 0, 0, PL, PT); // browser yang mengabaikan resize
    b.close(); return createImageBitmap(c);
  }
  let tujuan = 0, kini = 0, raf = 0, last = 0, unduh = 0, selesai = 0, dimuat = false, tergambar = "";
  const jalankan = () => { if (!raf) raf = requestAnimationFrame(langkah); };
  const lukis = pembuatGambar();

  function muat() { // kerangka kasar dulu (tiap frame ke-8), lalu sisanya
    if (dimuat) return; dimuat = true;
    const urutan = [...Array(N).keys()].sort((a, b) => !!(a % 8) - !!(b % 8) || a - b);
    const ambil = async () => {
      while (unduh < N) {
        const i = urutan[unduh++];
        try { const r = await fetch(`assets/sinema/${LEBAR}/${String(i + 1).padStart(3, "0")}.webp`); if (r.ok) { berkas[i] = await r.blob(); proksi[i] = await kecilkan(berkas[i]); } } catch {}
        selesai++; muatan.textContent = selesai < N ? `Memuat ${Math.round((selesai / N) * 100)}%` : ""; window.aset?.lapor("video", selesai / N); tergambar = ""; jalankan();
      }
    };
    for (let k = 0; k < 6; k++) ambil();
  }
  function siapkan(pusat) { // buka frame di sekitar posisi, yang terdekat lebih dulu
    for (const [i, b] of peta) if (Math.abs(i - pusat) > JAUH) { b.close(); peta.delete(i); }
    for (let d = 0; d <= DEKAT && proses.size < 4; d++) for (const i of [pusat + d, pusat - d]) {
      if (proses.size >= 4 || !berkas[i] || peta.has(i) || proses.has(i)) continue;
      proses.add(i);
      createImageBitmap(berkas[i]).then((b) => { peta.set(i, b); }, () => { berkas[i] = null; }).finally(() => { proses.delete(i); jalankan(); });
    }
  }
  function langkah(now) { // posisi mengejar gulir secara lembut, jadi tidak patah walau gulirnya melompat
    raf = 0; const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now;
    // maksimal 4 frame per gambar ulang: dari frame pertama sampai terjauh semuanya dilewati
    const geser = (tujuan - kini) * (1 - Math.exp(-dt * 7)), batas = Math.min(dt * 0.4, 4 / (N - 1));
    const gerak = tenang ? tujuan - kini : Math.max(-batas, Math.min(batas, geser));
    kini += gerak;
    if (Math.abs(tujuan - kini) < 0.0002) kini = tujuan;
    tl.progress(kini); // teks memakai posisi yang sama dengan gambar
    const f = kini * (N - 1), i = Math.floor(f), j = Math.min(N - 1, i + 1);
    const cepat = (Math.abs(gerak) * (N - 1)) / dt > 40; // frame per detik
    if (!cepat) siapkan(Math.round(f)); // saat melaju, jangan bebani perangkat dengan membuka frame besar
    const tajam = !cepat && peta.has(i) && peta.has(j), sumber = tajam ? (k) => peta.get(k) : (k) => proksi[k];
    const a = sumber(i), campur = f - i, b = campur > 0.01 ? sumber(j) : null, kunci = `${tajam}:${f.toFixed(2)}`;
    if (a && kunci !== tergambar) { // lebur dua frame bersebelahan = perpindahan bersambung
      lukis(a, b, campur); tergambar = kunci; kanvas.dataset.frame = f.toFixed(2); kanvas.dataset.tajam = tajam;
    }
    if (kini !== tujuan) jalankan(); else last = 0;
  }

  // ---------- elemen sekitar menyingkir, header disembunyikan ----------
  function singkir() {
    const h = innerHeight, r = sek.getBoundingClientRect();
    const hadir = Math.max(0, Math.min(1, Math.min((h - r.top) / h, r.bottom / h)));
    const jauh = Math.max(0, Math.min(1, (hadir - 0.3) / 0.6));
    for (const [id, arah] of [["about", -1], ["philosophy", 1]]) {
      const el = document.getElementById(id); if (!el) continue;
      el.style.transform = jauh && !tenang ? `translateY(${arah * jauh * 28}vh)` : "";
      el.style.opacity = jauh ? 1 - jauh : "";
    }
    document.body.classList.toggle("sinema", hadir > 0.45);
  }
  addEventListener("scroll", singkir, { passive: true });
  addEventListener("hashchange", () => requestAnimationFrame(singkir));
  ScrollTrigger.create({ trigger: sek, start: "top top", end: "bottom bottom", scrub: true,
    onUpdate: (s) => { tujuan = s.progress; muat(); jalankan(); } });
  new IntersectionObserver(([e]) => { if (e.isIntersecting) muat(); }, { rootMargin: "150% 0px" }).observe(sek);
  new ResizeObserver(singkir).observe(layar);
  muat(); // langsung disiapkan selama intro
  new ResizeObserver(() => ScrollTrigger.refresh()).observe(document.body); // tinggi halaman berubah setelah data dimuat
})();
