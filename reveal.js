// Animasi saat digulir: Text Reveal (tulisan) dan Staggered Fade-Up (komponen). Diputar sekali saja.
"use strict";
window.reveal = (() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return () => {};
  const TITLES = "h1, .block h2, .creed, #detail section > h2";
  const TEXT = ".eyebrow, .descriptor, .lead, #bio, .ask, #stamp, .back, #detail .status, #detail section > p";
  const ITEMS = ".work, #detail > .plate, #facts > *, .caps > *, #loglist li, #links > *";
  const root = document.documentElement;

  const show = (el) => {
    el.classList.add("in");
    // setelah selesai, buang jejak animasi supaya tidak mengganggu hover dan cetak
    const delay = parseFloat(el.style.getPropertyValue("--d")) || 0;
    setTimeout(() => el.classList.add("done"), delay + 1800);
  };
  const io = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting)
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
      .forEach((e, i) => { // yang masuk bersamaan muncul berurutan
        const el = e.target;
        el.style.setProperty("--d", `${Math.min(i, 8) * 90 + (el.classList.contains("rv-title") ? 120 : 0)}ms`);
        show(el); io.unobserve(el);
      });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.01 });

  // judul dipecah per kata; tiap kata naik dari balik garisnya sendiri
  const split = (el) => {
    const words = el.textContent.trim().split(/\s+/);
    el.replaceChildren(...words.flatMap((w, i) => {
      const mask = document.createElement("span"), word = document.createElement("span");
      mask.className = "mask"; word.textContent = w; word.style.setProperty("--i", i); mask.append(word);
      return i ? [" ", mask] : [mask];
    }));
  };

  // fokus keyboard tidak boleh mendarat di elemen yang masih tersembunyi
  document.addEventListener("focusin", (e) => { const el = e.target.closest(".rv:not(.in)"); if (el) { show(el); io.unobserve(el); } });

  return (scope) => {
    const fresh = [];
    const mark = (sel, kind) => scope.querySelectorAll(sel).forEach((el) => {
      if (el.classList.contains("rv") || el.closest(".readme")) return;
      if (kind === "rv-title") split(el);
      el.classList.add("rv", kind); fresh.push(el);
    });
    mark(TITLES, "rv-title"); mark(TEXT, "rv-text"); mark(ITEMS, "rv-item");
    // tunggu intro selesai sebelum halaman pertama mulai bergerak
    const intro = document.getElementById("intro");
    const wait = root.classList.contains("seen") ? 0 : Math.max(0, 1550 - performance.now());
    const go = () => fresh.forEach((el) => !el.classList.contains("in") && io.observe(el));
    if (!wait) return requestAnimationFrame(() => requestAnimationFrame(go));
    const timer = setTimeout(go, wait);
    intro.addEventListener("click", () => { clearTimeout(timer); go(); }, { once: true });
  };
})();
