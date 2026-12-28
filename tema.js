// Dijalankan paling awal (di <head>): baca config.json lalu pasang tema SEBELUM halaman dan intro tampil.
"use strict";
(() => {
  let cfg = window.__DATA?.[0];
  if (!cfg) try { // sengaja sinkron: berkasnya kecil, dan intro tidak boleh sempat salah warna
    const x = new XMLHttpRequest(); x.open("GET", "config.json", false); x.setRequestHeader("Cache-Control", "no-cache"); x.send();
    cfg = JSON.parse(x.responseText);
  } catch {}
  window.__CFG = cfg || {};
  const dasar = String(window.__CFG.temaawal ?? "default").trim().toLowerCase(); // "gelap", "terang", "default"
  const terang = matchMedia("(prefers-color-scheme: light)");
  const otomatis = () => (dasar === "gelap" ? "dark" : dasar === "terang" ? "light" : terang.matches ? "light" : "dark");
  // pilihan tombol pengunjung berlaku selama "temaawal" tidak diubah
  let pilihan = null;
  try { const p = JSON.parse(localStorage.getItem("tema-pilihan")); if (p?.dasar === dasar) pilihan = p.tema; } catch {}
  document.documentElement.dataset.theme = pilihan || otomatis();
  window.tema = {
    simpan(t) { pilihan = t; try { localStorage.setItem("tema-pilihan", JSON.stringify({ dasar, tema: t })); } catch {} },
    ikuti(pasang) { terang.addEventListener("change", () => { if (!pilihan) pasang(otomatis()); }); },
  };
})();
// pencatat kemajuan aset; dibaca intro.js (nilai 0..1 per kelompok)
window.aset = { nilai: {}, lapor(nama, v) { this.nilai[nama] = Math.max(this.nilai[nama] || 0, v); dispatchEvent(new Event("aset")); } };
