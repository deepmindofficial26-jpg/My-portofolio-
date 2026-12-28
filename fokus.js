// Khusus layar lebar (tablet, laptop):
//  1. objek 3D utama ikut saat halaman digulir (hanya bisa diputar di paling atas),
//  2. ketuk dua kali pada objek setelah menggulir membuka mode lihat: isi halaman menyingkir, objek ke tengah.
// Ponsel tidak terpengaruh.
"use strict";
(() => {
  const body = document.body, stage = document.getElementById("stage"), mirror = document.getElementById("pantul");
  const hero = document.getElementById("top"), seq = document.getElementById("seq"), box = document.getElementById("lihat");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const lebar = () => innerWidth >= 740 && innerHeight >= 420;
  let aktif = false, gerak = [], posisiY = 0, pulang = 0, cegah = false;
  // "modefocus" di config.json: true = objek ikut digulir, false = objek tetap di bagian paling atas
  const fokus = String(window.__CFG?.modefocus ?? true).toLowerCase() !== "false";
  body.classList.toggle("diam", !fokus);
  const bisa = () => lebar() && (fokus ? body.classList.contains("turun") : true);
  const meta = document.querySelector('meta[name="viewport"]'), viewport = meta.content;

  // ---------- objek mengikuti gulir ----------
  const ikut = document.createElement("div"); ikut.id = "ikut"; body.insertBefore(ikut, document.getElementById("main"));
  function susun() {
    if (aktif && !lebar()) tutup();
    const w = lebar() && (fokus || aktif); // modefocus false: objek hanya dipindah selama di ruang preset
    body.classList.toggle("lebar", w);
    if (w && stage.parentNode !== ikut) ikut.append(mirror, stage);
    else if (!w && stage.parentNode !== hero) hero.insertBefore(stage, seq), hero.insertBefore(mirror, stage);
    gulir();
  }
  function gulir() {
    const turun = fokus && lebar() && scrollY > 8; // bukan lagi paling atas: objek tidak bisa digerakkan
    body.classList.toggle("turun", turun);
    body.style.setProperty("--turun", !fokus ? 0 : Math.min(1, scrollY / (innerHeight * 0.7)).toFixed(3));
    stage.tabIndex = turun && !aktif ? -1 : 0;
    if (turun && !aktif && document.activeElement === stage) stage.blur();
  }

  // ---------- mode lihat ----------
  // bagian yang menyingkir satu per satu; arahnya ditentukan letak isinya terhadap tengah layar
  const UNIT = ".block h2, .lead, #bio, .stat, #facts > *, .row, .creed, .caps > *, #loglist li, #stamp, .ask, #links > *, footer > p, .fokus, .kendali, #spiral, .work, .note, .hero-title > *, .seq, .hero-foot > *, #detail > *";
  function letak(el) {
    // lebar isi yang sebenarnya (teks rata kiri di kotak selebar halaman tetap dihitung "kiri")
    if (!el.matches(".row, #spiral, .seq, .kendali, .stat") && el.textContent.trim()) {
      const r = document.createRange(); r.selectNodeContents(el);
      const b = r.getBoundingClientRect(); if (b.width) return b;
    }
    return el.getBoundingClientRect();
  }
  function singkirkan() {
    const W = innerWidth, H = innerHeight, durasi = still.matches ? 1 : 850;
    const anim = (el, ke, jeda = 0) => gerak.push(el.animate([ke], { duration: durasi, delay: still.matches ? 0 : jeda, easing: "cubic-bezier(.7,0,.2,1)", fill: "forwards" }));
    document.querySelectorAll(UNIT).forEach((el) => {
      const b = letak(el);
      if (!b.width || b.bottom < 0 || b.top > H) return;
      const x = b.left + b.width / 2, jeda = Math.max(0, b.top / H) * 140;
      if (b.width < W * 0.62 && x < W * 0.46) anim(el, { translate: `${-(b.right + 60)}px 0`, opacity: 0 }, jeda);
      else if (b.width < W * 0.62 && x > W * 0.54) anim(el, { translate: `${W - b.left + 60}px 0`, opacity: 0 }, jeda);
      else anim(el, { scale: "0.86", opacity: 0, filter: "blur(6px)" }, jeda); // tepat di tengah: meredup lalu hilang
    });
    const nav = document.querySelector(".nav");
    anim(nav, { translate: "0 -110%", opacity: 0 });
  }
  function pusatkan() {
    body.style.setProperty("--dx", `${document.documentElement.clientWidth / 2 - (stage.offsetLeft + stage.offsetWidth / 2)}px`);
    body.style.setProperty("--dy", `${document.documentElement.clientHeight / 2 - (stage.offsetTop + stage.offsetHeight / 2)}px`);
  }
  function buka() {
    if (aktif || !bisa() || !window.artefak?.geser) return;
    clearTimeout(pulang);
    aktif = true; posisiY = scrollY;
    meta.content = viewport + ",maximum-scale=1"; // batalkan zoom selama di ruang preset
    if (!fokus && stage.parentNode !== ikut) { // pindahkan tepat di posisinya sekarang, baru dianimasikan ke tengah
      const atas = stage.getBoundingClientRect().top;
      susun(); stage.style.top = `${atas}px`; void stage.offsetWidth; window.artefak.segarkan();
    }
    getSelection()?.removeAllRanges();
    singkirkan(); pusatkan();
    window.artefak.tahan = true; // urutan otomatis berhenti selagi dilihat
    body.classList.add("lihat"); box.hidden = false; box.querySelector(".kembali").focus({ preventScroll: true });
    stage.tabIndex = 0;
  }
  function tutup() {
    if (!aktif) return;
    aktif = false; window.artefak.tahan = false; window.artefak.simpan();
    meta.content = viewport;
    body.classList.remove("lihat"); box.hidden = true;
    scrollTo({ top: posisiY, behavior: "instant" });
    gerak.forEach((a) => { a.onfinish = () => a.cancel(); a.reverse(); });
    gerak = []; gulir();
    // modefocus false: setelah animasi selesai, objek kembali ke bagian atas
    if (!fokus) pulang = setTimeout(() => { susun(); stage.style.top = ""; window.artefak.segarkan(); }, still.matches ? 0 : 900);
  }

  box.querySelector(".kembali").addEventListener("click", tutup);
  box.querySelector(".kiri").addEventListener("click", () => window.artefak.geser(-1));
  box.querySelector(".kanan").addEventListener("click", () => window.artefak.geser(1));
  addEventListener("artefak:bentuk", (e) => {
    const { posisi, nama } = e.detail, h = box.querySelector(".nama");
    h.textContent = nama || `Shape 0${posisi + 1}`;
    box.querySelector(".nomor").textContent = `0${posisi + 1} dari 04`;
    h.getAnimations().forEach((a) => a.cancel());
    if (!still.matches) h.animate([{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], { duration: 600, easing: "cubic-bezier(.16,1,.3,1)" });
  });

  // dua ketukan (mouse atau jari) pada objek, walaupun objeknya berada di belakang tulisan
  let awal = null, ketuk = null;
  addEventListener("pointerdown", (e) => { awal = { x: e.clientX, y: e.clientY }; }, true);
  addEventListener("pointercancel", () => { awal = ketuk = null; }, true);
  addEventListener("pointerup", (e) => {
    cegah = false;
    if (aktif || !bisa() || !awal || Math.hypot(e.clientX - awal.x, e.clientY - awal.y) > 10) return;
    if (e.target.closest("a, button, input, label, .nav, #tautan, #spiral, #sinema")) return (ketuk = null);
    if (ketuk && e.timeStamp - ketuk.t < 500 && Math.hypot(e.clientX - ketuk.x, e.clientY - ketuk.y) < 36) {
      ketuk = null;
      if (window.artefak?.touches(e.clientX, e.clientY, 18)) { cegah = true; buka(); }
    } else ketuk = { x: e.clientX, y: e.clientY, t: e.timeStamp };
  }, true);
  // ketukan kedua pada objek tidak boleh dianggap "zoom" oleh browser
  addEventListener("touchend", (e) => { if (cegah && e.cancelable) e.preventDefault(); cegah = false; }, { passive: false });
  // klik ganda jangan sampai menyorot teks di atas objek
  addEventListener("mousedown", (e) => { if (e.detail > 1 && bisa() && !e.target.closest("input, #tautan, #spiral, #sinema") && window.artefak?.touches(e.clientX, e.clientY, 18)) e.preventDefault(); });

  // selama mode lihat, halaman tidak ikut tergulir
  const tahan = (e) => { if (aktif) e.preventDefault(); };
  addEventListener("wheel", tahan, { passive: false }); addEventListener("touchmove", tahan, { passive: false });
  addEventListener("keydown", (e) => {
    if (!aktif) return;
    if (e.key === "Escape") tutup();
    else if (e.target !== stage && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { e.preventDefault(); window.artefak.geser(e.key === "ArrowLeft" ? -1 : 1); }
    else if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(e.key)) e.preventDefault();
    else if (e.key === " " && !e.target.closest("button")) e.preventDefault();
  });

  addEventListener("scroll", gulir, { passive: true });
  addEventListener("resize", () => { susun(); if (aktif) requestAnimationFrame(pusatkan); });
  addEventListener("hashchange", () => { tutup(); requestAnimationFrame(gulir); });
  susun();
})();
