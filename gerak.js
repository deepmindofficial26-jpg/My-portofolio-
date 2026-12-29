// Satu penggerak untuk semua elemen yang menjauh/mengecil saat digulir.
// Nilai dari tiap bagian digabung, dikejar halus tiap bingkai, dan hanya memakai transform + opacity (ringan untuk GPU).
"use strict";
window.gerak = (() => {
  const data = new Map(), tenang = matchMedia("(prefers-reduced-motion: reduce)");
  let raf = 0, last = 0;
  function atur(sumber, el, { y = 0, s = 1, o = 1, origin } = {}) {
    if (!el) return;
    let d = data.get(el);
    if (!d) { if (!y && s === 1 && o === 1) return; data.set(el, (d = { dari: {}, y: 0, s: 1, o: 1 })); el.style.willChange = "transform, opacity"; el.style.transition = "none"; }
    d.dari[sumber] = { y, s, o }; if (origin) el.style.transformOrigin = origin;
    if (!raf) raf = requestAnimationFrame(langkah);
  }
  function langkah(kini) {
    const k = tenang.matches ? 1 : 1 - Math.exp(-(last ? Math.min(0.05, (kini - last) / 1000) : 1 / 60) * 9);
    last = kini; let lanjut = false;
    for (const [el, d] of data) {
      let y = 0, s = 1, o = 1;
      for (const v of Object.values(d.dari)) { y += v.y; s *= v.s; o *= v.o; }
      d.y += (y - d.y) * k; d.s += (s - d.s) * k; d.o += (o - d.o) * k;
      if (Math.abs(y - d.y) < 0.3 && Math.abs(s - d.s) < 0.001 && Math.abs(o - d.o) < 0.004) { d.y = y; d.s = s; d.o = o; } else lanjut = true;
      if (!d.y && d.s === 1 && d.o === 1) { el.style.transform = el.style.opacity = el.style.willChange = el.style.transition = ""; data.delete(el); continue; }
      el.style.transform = `translate3d(0,${d.y.toFixed(2)}px,0) scale(${d.s.toFixed(4)})`; el.style.opacity = d.o.toFixed(3);
    }
    if (lanjut) raf = requestAnimationFrame(langkah); else { raf = 0; last = 0; }
  }
  return { atur };
})();
