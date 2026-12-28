// Sinema scroll setelah About: video yang posisinya digerakkan gulir (GSAP ScrollTrigger), teks ikut garis waktu yang sama.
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
  const video = sek.querySelector("video"), muatan = sek.querySelector(".smuat");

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

  // ---------- video ----------
  let tujuan = 0, kini = 0, raf = 0, last = 0, durasi = 0, dimuat = false;
  const jalankan = () => { if (!raf) raf = requestAnimationFrame(langkah); };
  function langkah(now) { // posisi mengejar gulir secara lembut, jadi tidak patah walau gulirnya melompat
    raf = 0; const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now;
    // redam + batasi laju (maks ±3,5 detik video per detik) agar tiap bingkai tersambung
    const geser = (tujuan - kini) * (1 - Math.exp(-dt * 6)), batas = dt * 0.35;
    kini = tenang ? tujuan : kini + Math.max(-batas, Math.min(batas, geser));
    if (Math.abs(tujuan - kini) < 0.0004) kini = tujuan;
    tl.progress(kini); // teks memakai posisi yang sama dengan gambar
    const detik = kini * Math.max(0, durasi - 0.04);
    if (durasi && !video.seeking && Math.abs(video.currentTime - detik) > 1 / 60) video.currentTime = detik;
    if (kini !== tujuan || (durasi && (video.seeking || Math.abs(video.currentTime - detik) > 1 / 60))) jalankan(); else last = 0;
  }
  async function muat() { // unduh utuh ke memori: lompat posisi mulus walau server tidak mendukung Range
    if (dimuat) return; dimuat = true;
    const berkas = `assets/sinema/sinema.${video.canPlayType('video/mp4; codecs="avc1.64001f"') ? "mp4" : "webm"}`;
    try {
      const r = await fetch(berkas); if (!r.ok) throw Error(r.status);
      const total = +r.headers.get("content-length") || 0, baca = r.body.getReader(), potongan = [];
      for (let n = 0; ;) {
        const { done, value } = await baca.read(); if (done) break;
        potongan.push(value); n += value.length; if (total) muatan.textContent = `Memuat ${Math.round((n / total) * 100)}%`;
      }
      video.src = URL.createObjectURL(new Blob(potongan, { type: berkas.endsWith("mp4") ? "video/mp4" : "video/webm" }));
      video.addEventListener("loadeddata", () => {
        video.play().then(() => video.pause()).catch(() => {}).finally(() => { durasi = video.duration; muatan.textContent = ""; jalankan(); });
      }, { once: true });
    } catch (e) { console.warn(e); muatan.textContent = ""; dimuat = false; }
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
    // perpindahan halus: tepi frame melebur ke latar halaman saat masuk dan keluar, tanpa garis
    const F = Math.max(0, Math.min(h * 0.65, r.top * 1.6)), G = Math.max(0, Math.min(h * 0.65, (h - r.bottom) * 1.6));
    const lebur = F || G ? `linear-gradient(transparent 0, rgba(0,0,0,.1) ${F * 0.3}px, rgba(0,0,0,.45) ${F * 0.6}px, rgba(0,0,0,.85) ${F * 0.85}px, #000 ${F}px, #000 calc(100% - ${G}px), rgba(0,0,0,.45) calc(100% - ${G * 0.5}px), transparent 100%)` : "";
    layar.style.maskImage = layar.style.webkitMaskImage = lebur;
    document.body.classList.toggle("sinema", hadir > 0.45);
  }
  addEventListener("scroll", singkir, { passive: true });
  addEventListener("hashchange", () => requestAnimationFrame(singkir));
  ScrollTrigger.create({ trigger: sek, start: "top top", end: "bottom bottom", scrub: true,
    onUpdate: (s) => { tujuan = s.progress; muat(); jalankan(); } });
  new IntersectionObserver(([e]) => { if (e.isIntersecting) muat(); }, { rootMargin: "150% 0px" }).observe(sek);
  new ResizeObserver(singkir).observe(layar);
  new ResizeObserver(() => ScrollTrigger.refresh()).observe(document.body); // tinggi halaman berubah setelah data dimuat
})();
