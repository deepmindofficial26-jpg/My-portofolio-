// Intro bertahan sampai objek 3D, tag 3D, dan frame video selesai disiapkan.
"use strict";
(() => {
  const akar = document.documentElement, intro = document.getElementById("intro"), teks = intro?.querySelector(".intro-state");
  if (!intro || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const lebar = matchMedia("(min-width: 740px) and (min-height: 420px) and (orientation: landscape)").matches;
  // [nama, bobot]; tag dan video hanya dimuat di layar lebar
  const perlu = [["objek", 2]];
  if (lebar && document.getElementById("tautan")) perlu.push(["tag", 1]);
  if (document.getElementById("sinema")) perlu.push(["video", 7]);
  const mulai = performance.now(); let selesai = false, bisaLewati = false;
  akar.classList.add("memuat");
  function masuk() {
    if (selesai) return; selesai = true;
    setTimeout(() => { akar.classList.add("siap"); akar.classList.remove("memuat"); setTimeout(() => akar.classList.add("seen"), 600); }, Math.max(0, 1200 - (performance.now() - mulai)));
  }
  function cek() {
    const total = perlu.reduce((a, [, b]) => a + b, 0), kini = perlu.reduce((a, [n, b]) => a + (window.aset.nilai[n] || 0) * b, 0);
    if (!selesai) teks.textContent = `MEMUAT ${Math.floor((kini / total) * 100)}%${bisaLewati ? " — KETUK UNTUK MASUK" : ""}`;
    if (perlu.every(([n]) => window.aset.nilai[n] >= 1)) { teks.textContent = "SIAP"; masuk(); }
  }
  addEventListener("aset", cek); cek();
  setTimeout(() => { bisaLewati = true; cek(); }, 12000); // jaringan lambat: pengunjung boleh masuk dulu
  setTimeout(masuk, 90000); // jangan pernah macet
  intro.onclick = () => { if (bisaLewati) masuk(); };
})();
