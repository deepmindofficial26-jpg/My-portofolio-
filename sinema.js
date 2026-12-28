// Sinema scroll setelah About: 55 frame di canvas, digerakkan gulir (GSAP ScrollTrigger), teks ikut garis waktu yang sama.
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
  const cfg = window.__CFG || {}, N = 55, tenang = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const kanvas = sek.querySelector("canvas"), g = kanvas.getContext("2d"), muatan = sek.querySelector(".smuat");
  const folder = Math.max(screen.width, innerWidth) * Math.min(devicePixelRatio || 1, 2) > 1100 ? "l" : "s";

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
    const sembunyi = tenang ? { opacity: 0 } : { opacity: 0, y: 26, filter: "blur(10px)" }, tampil = tenang ? { opacity: 1 } : { opacity: 1, y: 0, filter: "blur(0px)" };
    tl.fromTo(kata, sembunyi, { ...tampil, duration: dur, stagger: { amount: dur * 0.6 } }, a);
    if (i < babak.length - 1) tl.to(el, { opacity: 0, ...(tenang ? {} : { y: -30, filter: "blur(8px)" }), duration: dur * 0.7 }, z - dur * 0.7);
  });
  tl.set({}, {}, 1); // panjang garis waktu tepat 1

  // ---------- frame ----------
  const gambar = new Array(N), siap = new Array(N).fill(false);
  let progres = 0, aktif = false, jalan = 0, raf = 0;
  const gambarUlang = () => { if (!raf) raf = requestAnimationFrame(lukis); };
  function muat() { // selalu ambil frame yang paling dekat dengan posisi gulir
    while (aktif && jalan < 4) {
      const kini = progres * (N - 1);
      let i = -1;
      for (let k = 0; k < N; k++) if (!gambar[k] && (i < 0 || Math.abs(k - kini) < Math.abs(i - kini))) i = k;
      if (i < 0) return;
      const img = (gambar[i] = new Image()); jalan++; img.decoding = "async";
      img.src = `assets/sinema/${folder}/${String(i + 1).padStart(3, "0")}.webp`;
      img.decode().then(() => { siap[i] = true; gambarUlang(); }, () => {}).finally(() => {
        jalan--; const n = siap.filter(Boolean).length; muatan.textContent = n < N ? `Memuat ${Math.round((n / N) * 100)}%` : ""; muat();
      });
    }
  }
  function terdekat(i) { for (let d = 0; d < N; d++) { if (siap[i - d]) return gambar[i - d]; if (siap[i + d]) return gambar[i + d]; } }
  const lapis = document.createElement("canvas"), buram = document.createElement("canvas"); buram.width = 24; buram.height = 14; // diperbesar = buram halus
  function taruh(img, alfa) {
    const W = kanvas.width, H = kanvas.height, penuh = Math.max(W / img.width, H / img.height);
    const k = Math.min(penuh, (W * 1.6) / img.width); // layar tegak: jangan potong objek utama terlalu banyak
    const x = (W - img.width * k) / 2, y = (H - img.height * k) / 2, w = img.width * k, h = img.height * k;
    g.globalAlpha = alfa;
    if (k >= penuh) return g.drawImage(img, x, y, w, h);
    buram.getContext("2d").drawImage(img, 0, 0, 24, 14);
    g.imageSmoothingQuality = "high"; g.drawImage(buram, (W - img.width * penuh) / 2, 0, img.width * penuh, H);
    g.fillStyle = "rgba(11,9,7,.45)"; g.fillRect(0, 0, W, H);
    // frame utama dengan tepi atas dan bawah yang memudar
    lapis.width = Math.round(w); lapis.height = Math.round(h);
    const c = lapis.getContext("2d"); c.drawImage(img, 0, 0, lapis.width, lapis.height);
    const m = c.createLinearGradient(0, 0, 0, lapis.height);
    m.addColorStop(0, "transparent"); m.addColorStop(0.14, "#000"); m.addColorStop(0.86, "#000"); m.addColorStop(1, "transparent");
    c.globalCompositeOperation = "destination-in"; c.fillStyle = m; c.fillRect(0, 0, lapis.width, lapis.height);
    g.drawImage(lapis, x, y);
  }
  function lukis() {
    raf = 0;
    const f = progres * (N - 1), i = Math.floor(f), a = terdekat(i); if (!a) return;
    taruh(a, 1);
    if (f - i > 0.02 && siap[i + 1]) taruh(gambar[i + 1], f - i); // lebur halus antar frame
    kanvas.dataset.frame = Math.round(f) + 1;
  }
  function ukur() { const r = Math.min(devicePixelRatio || 1, 2); kanvas.width = kanvas.clientWidth * r; kanvas.height = kanvas.clientHeight * r; gambarUlang(); }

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
    // perpindahan halus: tepi frame melebur ke latar halaman saat masuk dan keluar, tanpa garis
    const F = Math.max(0, Math.min(h * 0.65, r.top * 1.6)), G = Math.max(0, Math.min(h * 0.65, (h - r.bottom) * 1.6));
    const lebur = F || G ? `linear-gradient(transparent 0, rgba(0,0,0,.1) ${F * 0.3}px, rgba(0,0,0,.45) ${F * 0.6}px, rgba(0,0,0,.85) ${F * 0.85}px, #000 ${F}px, #000 calc(100% - ${G}px), rgba(0,0,0,.45) calc(100% - ${G * 0.5}px), transparent 100%)` : "";
    layar.style.maskImage = layar.style.webkitMaskImage = lebur;
    document.body.classList.toggle("sinema", hadir > 0.45);
  }
  addEventListener("scroll", singkir, { passive: true });
  addEventListener("hashchange", () => requestAnimationFrame(singkir));
  ScrollTrigger.create({ trigger: sek, start: "top top", end: "bottom bottom", scrub: true,
    onUpdate: (s) => { progres = s.progress; tl.progress(progres); gambarUlang(); muat(); } });
  new IntersectionObserver(([e]) => { aktif = e.isIntersecting; muat(); }, { rootMargin: "150% 0px" }).observe(sek);
  new ResizeObserver(() => { ukur(); singkir(); }).observe(kanvas);
  new ResizeObserver(() => ScrollTrigger.refresh()).observe(document.body); // tinggi halaman berubah setelah data dimuat
})();
