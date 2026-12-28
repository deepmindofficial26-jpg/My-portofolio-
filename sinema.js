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
  const kanvas = sek.querySelector("canvas"), g = kanvas.getContext("2d"), muatan = sek.querySelector(".smuat");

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
  // Video tidak dipakai langsung: di HP/tablet, melompat posisi video terlalu lambat (patah-patah).
  // Berkas diunduh semua, tetapi yang dibuka di memori hanya sekitar posisi sekarang, supaya hemat.
  const N = 304, berkas = new Array(N), peta = new Map(), proses = new Set();
  const DEKAT = 24, JAUH = 36; // jarak frame yang disiapkan / dibuang
  let tujuan = 0, kini = 0, raf = 0, last = 0, unduh = 0, selesai = 0, dimuat = false, tergambar = "";
  const jalankan = () => { if (!raf) raf = requestAnimationFrame(langkah); };

  function muat() { // kerangka kasar dulu (tiap frame ke-8), lalu sisanya
    if (dimuat) return; dimuat = true;
    const urutan = [...Array(N).keys()].sort((a, b) => !!(a % 8) - !!(b % 8) || a - b);
    const ambil = async () => {
      while (unduh < N) {
        const i = urutan[unduh++];
        try { const r = await fetch(`assets/sinema/f/${String(i + 1).padStart(3, "0")}.webp`); if (r.ok) berkas[i] = await r.blob(); } catch {}
        selesai++; muatan.textContent = selesai < N ? `Memuat ${Math.round((selesai / N) * 100)}%` : ""; jalankan();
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
  function terdekat(i) { let hasil = -1; for (const k of peta.keys()) if (hasil < 0 || Math.abs(k - i) < Math.abs(hasil - i)) hasil = k; return hasil; }

  function langkah(now) { // posisi mengejar gulir secara lembut, jadi tidak patah walau gulirnya melompat
    raf = 0; const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now;
    const geser = (tujuan - kini) * (1 - Math.exp(-dt * 6)), batas = dt * 0.35;
    kini = tenang ? tujuan : kini + Math.max(-batas, Math.min(batas, geser));
    if (Math.abs(tujuan - kini) < 0.0002) kini = tujuan;
    tl.progress(kini); // teks memakai posisi yang sama dengan gambar
    const f = kini * (N - 1), i = Math.floor(f);
    siapkan(Math.round(f));
    const a = peta.has(i) ? i : terdekat(i);
    if (a >= 0) {
      const campur = a === i && peta.has(i + 1) ? f - i : 0, kunci = `${a}:${campur.toFixed(2)}`;
      if (kunci !== tergambar) { // lebur dua frame bersebelahan = perpindahan bersambung
        g.globalAlpha = 1; g.drawImage(peta.get(a), 0, 0);
        if (campur > 0.01) { g.globalAlpha = campur; g.drawImage(peta.get(i + 1), 0, 0); }
        tergambar = kunci; kanvas.dataset.frame = f.toFixed(2);
      }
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
