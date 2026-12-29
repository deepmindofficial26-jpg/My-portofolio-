// Artifact Genesis Sequence: headline disusun dari pecahan huruf, lalu intro naik membuka halaman.
// Intro tetap bertahan sampai aset (objek 3D, tag, frame video) siap; "Skip Intro" boleh melewatinya.
"use strict";
(() => {
  const akar = document.documentElement, intro = document.getElementById("intro");
  if (!intro) return;
  const G = window.gsap, teks = intro.querySelector(".intro-state"), tombol = intro.querySelector(".intro-skip"), judul = intro.querySelector(".intro-line");
  const tenang = !G || matchMedia("(prefers-reduced-motion: reduce)").matches, sempit = innerWidth < 740;
  const cfg = window.__CFG || {}, batas = (v, d, a, b) => Math.max(a, Math.min(b, Number(v) || d));
  const D = batas(cfg.durasiIntro, 5.5, 4.5, 6.5), KELUAR = batas(cfg.durasiKeluar, 1.8, 0.7, 3), TAHAN = batas(cfg.jedaBaca, 1.1, 0.5, 3);
  intro.classList.toggle("ikut-tema", cfg.warnaIntro === "tema");
  // halaman utama selalu terbuka dari posisi paling atas
  if (!location.hash) { history.scrollRestoration = "manual"; scrollTo(0, 0); }
  const lebar = matchMedia("(min-width: 740px) and (min-height: 420px) and (orientation: landscape)").matches;
  const perlu = [["objek", 2]];
  if (lebar && document.getElementById("tautan")) perlu.push(["tag", 1]);
  if (document.getElementById("sinema")) perlu.push(["video", 7]);
  let siapAset = false, siapGerak = tenang, keluarMulai = false, genesis = null, waktu = 0;
  akar.classList.add("memuat");
  tombol.focus({ preventScroll: true });

  // ---------- genesis ----------
  function bangun() {
    const huruf = [], keping = [], POTONG = sempit
      ? ["polygon(0 0,100% 0,100% 56%,0 44%)", "polygon(0 44%,100% 56%,100% 100%,0 100%)"]
      : ["polygon(0 0,100% 0,100% 30%,0 42%)", "polygon(0 42%,100% 30%,100% 66%,0 72%)", "polygon(0 72%,100% 66%,100% 100%,0 100%)"];
    const warna = getComputedStyle(judul).color;
    judul.querySelectorAll(".baris").forEach((baris, nb) => {
      const kata = baris.textContent.split(" "); baris.textContent = "";
      kata.forEach((k, i) => {
        const w = document.createElement("span"); w.className = "kata";
        [...k].forEach((c) => {
          const h = document.createElement("span"); h.className = "huruf";
          const asli = document.createElement("span"); asli.textContent = c; asli.className = "asli"; h.append(asli);
          const bagian = POTONG.map((p) => { const s = document.createElement("span"); s.className = "keping"; s.textContent = c; s.style.clipPath = p; h.append(s); return s; });
          huruf.push({ h, asli, bagian, nb }); keping.push(...bagian); w.append(h);
        });
        baris.append(w, i < kata.length - 1 ? " " : "");
      });
    });

    // cetak biru: baseline, cap-height, garis rata, dan anchor diukur dari huruf asli
    const svg = intro.querySelector(".intro-biru"), NS = "http://www.w3.org/2000/svg", garis = [], jangkar = [];
    const buat = (tag, atribut, daftar) => { const e = document.createElementNS(NS, tag); for (const k in atribut) e.setAttribute(k, atribut[k]); svg.append(e); daftar?.push(e); return e; };
    const tarik = (x1, y1, x2, y2) => buat("line", { x1, y1, x2, y2, pathLength: 1 }, garis);
    const baris = [...judul.querySelectorAll(".baris")].map((b) => { const k = [...b.querySelectorAll(".kata")], a = k[0].getBoundingClientRect(), z = k.at(-1).getBoundingClientRect(); return { x: a.left, x2: z.right, y: a.top, t: a.height }; });
    baris.forEach((r) => {
      const cap = r.y + r.t * 0.2, dasar = r.y + r.t * 0.8;
      tarik(0, dasar, innerWidth, dasar); tarik(r.x - 24, cap, r.x2 + 24, cap);
      for (const [x, y] of [[r.x, cap], [r.x2, cap], [r.x, dasar], [r.x2, dasar]]) buat("rect", { x: x - 3, y: y - 3, width: 6, height: 6 }, jangkar);
    });
    tarik(baris[0].x, 0, baris[0].x, innerHeight); tarik(Math.max(...baris.map((r) => r.x2)), 0, Math.max(...baris.map((r) => r.x2)), innerHeight);

    // ---------- rakitan per baris ----------
    const t = (f) => f * D, volume = intro.querySelectorAll(".intro-volume .rangka"), muka = intro.querySelectorAll(".intro-volume .muka, .intro-volume .tepi"), bayang = intro.querySelector(".intro-volume .bayang");
    const tl = G.timeline({ paused: true, onComplete: () => { siapGerak = true; tombol.textContent = "Continue"; cek(); } });
    const tegak = garis.slice(-2), perBaris = baris.map((_, n) => ({ g: garis.slice(n * 2, n * 2 + 2), a: jangkar.slice(n * 4, n * 4 + 4) }));
    G.set(keping, { opacity: 0, color: "transparent" }); G.set(huruf.map((x) => x.asli), { opacity: 0 });
    G.set([garis, volume], { strokeDasharray: 1, strokeDashoffset: 1 }); G.set([muka, bayang, jangkar], { opacity: 0 });
    tl.fromTo(intro.querySelector(".intro-id"), { opacity: 0, letterSpacing: ".4em" }, { opacity: 0.7, letterSpacing: ".22em", duration: t(0.1) }, 0)
      .to(tegak, { strokeDashoffset: 0, duration: t(0.12) }, 0);
    baris.forEach((r, n) => {
      const mulai = 0.08 + n * 0.135, kunci = mulai + 0.17, isi = huruf.filter((x) => x.nb === n), { g, a } = perBaris[n];
      // garis bantu baris ini muncul lebih dulu sebagai target
      tl.to(g, { strokeDashoffset: 0, duration: t(0.08), ease: "power2.inOut" }, t(mulai - 0.05)).to(a, { opacity: 1, duration: t(0.03) }, t(mulai - 0.02));
      isi.forEach(({ bagian, asli }, i) => {
        const kapan = t(mulai + (i / isi.length) * 0.06), tengah = (bagian.length - 1) / 2;
        // tiap potongan hanya bergerak di lajur hurufnya sendiri, jadi tidak menabrak huruf atau baris lain
        bagian.forEach((keping1, k) => tl.fromTo(keping1, { opacity: 0, x: (k % 2 ? 10 : -10), y: (k - tengah) * r.t * 0.3, rotation: (k - tengah) * 5 },
          { opacity: 1, x: 0, y: 0, rotation: 0, duration: t(0.11), ease: "back.out(1.15)", immediateRender: false }, kapan));
        tl.to(bagian, { color: warna, webkitTextStrokeColor: "rgba(0,0,0,0)", duration: t(0.04) }, kapan + t(0.09))
          .set(asli, { opacity: 1 }, kapan + t(0.135)).set(bagian, { display: "none" }, kapan + t(0.135));
      });
      // begitu baris terkunci, garisnya ditarik keluar
      tl.to(g, { strokeDashoffset: -1, opacity: 0, duration: t(0.08), ease: "power2.in" }, t(kunci + 0.02)).to(a, { opacity: 0, duration: t(0.05) }, t(kunci + 0.02));
    });
    tl.to(tegak, { strokeDashoffset: -1, opacity: 0, duration: t(0.1), ease: "power2.in" }, t(0.68))
      // volume: rangka lalu permukaan, kedalaman, dan bayangan
      .to(volume, { strokeDashoffset: 0, duration: t(0.22), stagger: t(0.015), ease: "power2.inOut" }, t(0.22))
      .to(muka, { opacity: 1, duration: t(0.14), stagger: t(0.02) }, t(0.46)).to(bayang, { opacity: 1, duration: t(0.18) }, t(0.55))
      .fromTo(judul, { rotationY: -9, rotationX: 4, x: 14 }, { rotationY: 0, rotationX: 0, x: 0, duration: t(0.18), ease: "power2.inOut", immediateRender: false }, t(0.7))
      .fromTo(judul, { "--dalam": "0px" }, { "--dalam": "2px", duration: t(0.12) }, t(0.72))
      .to(volume, { opacity: 0.45, duration: t(0.1) }, t(0.76)).to(intro.querySelector(".intro-id"), { opacity: 1, duration: t(0.08) }, t(0.8))
      // final hold: semua diam, waktu baca sebelum keluar
      .set({}, {}, D + TAHAN);
    return tl;
  }

  // ---------- keluar: satu master timeline untuk intro, halaman, dan header ----------
  function bersih() {
    clearTimeout(waktu); genesis?.kill();
    removeEventListener("aset", cek); removeEventListener("wheel", geser); removeEventListener("touchmove", geser);
    akar.classList.add("seen"); akar.classList.remove("memuat"); intro.remove(); history.scrollRestoration = "auto";
  }
  function keluar() {
    if (keluarMulai) return; keluarMulai = true;
    akar.classList.remove("memuat");
    if (tenang) { intro.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" }).onfinish = bersih; return; }
    genesis?.pause(); intro.style.pointerEvents = "none";
    const nav = document.querySelector(".nav"), hero = document.querySelector(".hero");
    if (nav) nav.style.zIndex = 40; // header tampil di atas intro sejak awal keluar
    const opsi = { duration: KELUAR * 1000, easing: "cubic-bezier(.62,0,.22,1)", fill: "both" };
    const gerakkan = (el, dari, ke, lain) => el?.animate([dari, ke], { ...opsi, ...lain });
    const utama = gerakkan(intro, { transform: "translate3d(0,0,0)" }, { transform: "translate3d(0,-101%,0)" });
    const ikut = [
      gerakkan(judul, { translate: "0 0" }, { translate: "0 -70px" }),
      gerakkan(intro.querySelector(".intro-volume"), { transform: "translateY(0)" }, { transform: "translateY(-130px)" }),
      gerakkan(nav, { transform: "translateY(-100%)", opacity: 0 }, { transform: "translateY(0)", opacity: 1 }, { duration: KELUAR * 750 }),
      gerakkan(hero, { transform: "translateY(60px)" }, { transform: "translateY(0)" }),
    ];
    utama.onfinish = () => { ikut.forEach((a) => a?.cancel()); if (nav) nav.style.zIndex = ""; bersih(); };
  }

  // ---------- kesiapan aset & kontrol ----------
  function cek() {
    const total = perlu.reduce((a, [, b]) => a + b, 0), kini = perlu.reduce((a, [n, b]) => a + (window.aset.nilai[n] || 0) * b, 0);
    siapAset = perlu.every(([n]) => window.aset.nilai[n] >= 1);
    teks.textContent = siapAset ? "SIAP" : `MEMUAT ${Math.floor((kini / total) * 100)}%`;
    if (siapAset && siapGerak && !keluarMulai) keluar();
  }
  const geser = () => { if (siapGerak) keluar(); }; // gulir/usap setelah headline terbaca
  tombol.onclick = keluar;
  addEventListener("wheel", geser, { passive: true }); addEventListener("touchmove", geser, { passive: true });
  addEventListener("aset", cek);
  waktu = setTimeout(keluar, 90000); // jangan pernah macet
  if (tenang) cek();
  else Promise.race([document.fonts.ready, new Promise((ok) => setTimeout(ok, 800))]).then(() => {
    if (keluarMulai) return;
    genesis = bangun(); intro.classList.add("jalan"); genesis.play(); cek();
  });
})();
