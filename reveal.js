// Animasi saat digulir, diputar sekali:
//   Chromatic Lift Reveal (tulisan) dan Sculpted Rise (komponen).
"use strict";
window.reveal = (() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return () => {};
  const TEXT = ".nav nav a, .brand, h1, .block h2, .creed, .eyebrow, .descriptor, .lead, #bio, .ask, #stamp, .back, #detail .status, #detail section > h2, #detail section > p";
  const ITEMS = ".work, #detail > .plate, #facts > *, .caps > *, #loglist li, #links > *";
  const root = document.documentElement;
  const show = (el) => {
    el.classList.add("in");
    const delay = parseFloat(el.style.getPropertyValue("--d")) || 0;
    setTimeout(() => el.classList.remove("rv", "rv-text", "rv-item", "in"), delay + 1500); // bersihkan setelah selesai
  };
  const seen = new WeakSet();
  const io = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting)
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
      .forEach((e, i) => { // yang masuk bersamaan muncul berurutan, jedanya pendek dan tetap
        e.target.style.setProperty("--d", `${Math.min(i, 9) * 80}ms`);
        show(e.target); io.unobserve(e.target);
      });
  }, { rootMargin: "0px 0px -7% 0px", threshold: 0.01 });
  document.addEventListener("focusin", (e) => { const el = e.target.closest(".rv:not(.in)"); if (el) { show(el); io.unobserve(el); } });

  return (scope) => {
    const fresh = [];
    const mark = (sel, kind) => scope.querySelectorAll(sel).forEach((el) => {
      if (seen.has(el) || el.closest(".readme")) return;
      seen.add(el); el.classList.add("rv", kind); fresh.push(el);
    });
    mark(TEXT, "rv-text"); mark(ITEMS, "rv-item");
    const intro = document.getElementById("intro");
    const wait = root.classList.contains("seen") ? 0 : Math.max(0, 1550 - performance.now());
    const go = () => fresh.forEach((el) => el.classList.contains("rv") && !el.classList.contains("in") && io.observe(el));
    if (!wait) return requestAnimationFrame(() => requestAnimationFrame(go));
    const timer = setTimeout(go, wait);
    intro.addEventListener("click", () => { clearTimeout(timer); go(); }, { once: true });
  };
})();
