// Adaptive Inverted Lens: lingkaran yang membalik warna teks dan garis di dalamnya.
// Warna dibalik oleh CSS (mix-blend-mode: difference), jadi tidak ada warna elemen yang diubah lewat JS.
// Lensa hanya muncul di dekat tulisan atau garis, dan tidak pernah saat menyentuh sekitar objek 3D.
"use strict";
(() => {
  const lens = document.getElementById("lens");
  // ukuran mengikuti layar, dilihat dari sisi terpendek: kecil di ponsel, besar di tablet dan laptop
  let R = 75;
  function ukur() {
    const s = Math.min(innerWidth, innerHeight);
    const d = Math.round(s < 600 ? Math.max(72, Math.min(100, s * 0.22)) : Math.max(140, Math.min(200, s * 0.21)));
    R = d / 2; lens.style.width = lens.style.height = `${d}px`;
  }
  ukur(); addEventListener("resize", ukur);
  // elemen bergaris: sisi mana yang bergaris
  const LINES = [[".nav", "b"], [".hero-foot", "t"], [".meta", "t"], [".creed", "b"], [".caps dt", "t"], ["#facts", "t"], ["#loglist", "l"], [".work .plate, #detail .plate", "tblr"], [".ratio", "t"], ["#detail section", "t"], [".row", "tblr"], ["footer", "t"], ["#seq", "t"]];
  let tx = 0, ty = 0, x = 0, y = 0, on = false, raf = 0, hideTimer = 0, checked = 0, live = false;

  const circleHits = (r) => { const dx = x - Math.max(r.left, Math.min(x, r.right)), dy = y - Math.max(r.top, Math.min(y, r.bottom)); return dx * dx + dy * dy <= R * R * 0.8; };
  const off = (r) => r.bottom < y - R || r.top > y + R || r.right < x - R || r.left > x + R;
  function nearInk() {
    for (const [sel, sides] of LINES) for (const el of document.querySelectorAll(sel)) {
      const r = el.getBoundingClientRect(); if (!r.width || off(r)) continue;
      const edge = { t: [r.left, r.top, r.right, r.top], b: [r.left, r.bottom, r.right, r.bottom], l: [r.left, r.top, r.left, r.bottom], r: [r.right, r.top, r.right, r.bottom] };
      for (const s of sides) { const [left, top, right, bottom] = edge[s]; if (circleHits({ left, top, right, bottom })) return true; }
    }
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), range = document.createRange();
    for (let n; (n = walk.nextNode()); ) {
      const el = n.parentElement;
      if (!n.data.trim() || el.closest("script,style,#intro,.skip,[hidden]")) continue;
      if (off(el.getBoundingClientRect())) continue;
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) if (circleHits(r)) return true;
    }
    return false;
  }
  function tick(now) {
    raf = 0;
    const dx = tx - x, dy = ty - y; x += dx * 0.28; y += dy * 0.28;
    lens.style.transform = `translate3d(${x - R}px,${y - R}px,0)`;
    if (now - checked > 60) { // periksa beberapa kali per detik saja
      checked = now;
      lens.classList.toggle("on", on && !(!document.body.classList.contains("turun") && window.artefak?.touches(x, y, R)) && !document.body.classList.contains("lihat") && nearInk());
    }
    if (on) raf = requestAnimationFrame(tick); // objek 3D bergerak sendiri, jadi terus diperiksa
  }
  function move(px, py) {
    tx = px; ty = py; clearTimeout(hideTimer);
    if (!live) { x = px; y = py; live = true; }
    on = true; if (!raf) raf = requestAnimationFrame(tick);
  }
  const hide = () => { on = false; live = false; lens.classList.remove("on"); };
  addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") move(e.clientX, e.clientY); }, { passive: true });
  document.documentElement.addEventListener("mouseleave", hide);
  // sentuhan: pakai touch events supaya lensa tetap mengikuti jari selagi halaman digulir
  const touch = (e) => move(e.touches[0].clientX, e.touches[0].clientY);
  addEventListener("touchstart", touch, { passive: true }); addEventListener("touchmove", touch, { passive: true });
  const lift = () => { hideTimer = setTimeout(hide, 700); };
  addEventListener("touchend", lift, { passive: true }); addEventListener("touchcancel", lift, { passive: true });
  addEventListener("scroll", () => { checked = 0; }, { passive: true });
  addEventListener("hashchange", () => { checked = 0; });
})();
