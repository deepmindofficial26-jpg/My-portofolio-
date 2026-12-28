// Animasi saat digulir, diputar sekali:
//   Chromatic Lift Reveal (tulisan) dan Sculpted Rise (komponen).
"use strict";
window.flux = (() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window) || !Element.prototype.animate) return () => {};
  const EASE = "cubic-bezier(.7,0,.15,1)", seen = new WeakSet();
  // tiap digit tersusun dari beberapa rupa angka lain yang terdistorsi tipis, lalu mengunci di angka aslinya
  function play(el) {
    const teks = el.textContent;
    el.setAttribute("aria-label", teks); el.setAttribute("role", "img");
    const cells = [...teks].map((c, i) => {
      const cell = document.createElement("span"); cell.className = "cell"; cell.setAttribute("aria-hidden", "true"); cell.textContent = c;
      if (/\d/.test(c)) {
        const dur = 1000 + Math.min(i, 4) * 40, jeda = i * 90;
        cell.textContent = "";
        const rupa = [(+c + 7) % 10, (+c + 3) % 10, c];
        rupa.forEach((d, k) => {
          const g = document.createElement("i"); g.textContent = d; cell.append(g);
          const akhir = k === rupa.length - 1;
          const masuk = { offset: [0, 0.22, 0.48][k], opacity: 0, transform: `translateY(${[0.16, 0.22, 0.14][k]}em) scaleY(1.35) skewX(${k % 2 ? 9 : -9}deg)`, filter: "blur(2.5px)" };
          const frames = akhir
            ? [{ offset: 0, opacity: 0 }, masuk, { offset: 1, opacity: 1, transform: "none", filter: "blur(0px)" }]
            : [{ offset: 0, opacity: k === 0 ? 0.25 : 0 }, { ...masuk, offset: masuk.offset + 0.01 },
               { offset: masuk.offset + 0.17, opacity: 0.85, transform: "translateY(0) scaleY(.92) skewX(0deg)", filter: "blur(.6px)" },
               { offset: masuk.offset + 0.36, opacity: 0, transform: "translateY(-.18em) scaleY(1.2) skewX(6deg)", filter: "blur(2.5px)" },
               { offset: 1, opacity: 0 }];
          g.animate(frames, { duration: dur, delay: jeda, easing: EASE, fill: "both" });
        });
        setTimeout(() => { cell.textContent = c; }, jeda + dur + 40);
      }
      return cell;
    });
    el.replaceChildren(...cells);
  }
  const io = new IntersectionObserver((list) => list.forEach((e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target); setTimeout(() => { e.target.classList.remove("wait"); play(e.target); }, 260);
  }), { threshold: 0.6 });
  return (scope) => scope.querySelectorAll(".flux").forEach((el) => { if (!seen.has(el)) { seen.add(el); el.classList.add("wait"); io.observe(el); } });
})();

window.reveal = (() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return () => {};
  const TEXT = ".nav nav a, .brand, h1, .block h2, .ket, .creed, .eyebrow, .descriptor, .lead, #bio, .ask, #stamp, .back, #detail .status, #detail section > h2, #detail section > p";
  const ITEMS = ".work, #detail > .plate, .stat, #facts > *, .caps > *, #loglist li, #links > *";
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
      if (seen.has(el) || el.closest(".readme") || el.classList.contains("diam")) return;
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
