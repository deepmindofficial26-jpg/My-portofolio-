// Luminous Particle Field: Adaptive Orbital Illumination. Latar layar sempit (saat ruang 3D tidak tampil).
// Kisi titik redup; beberapa lingkaran cahaya tak terlihat mengembara dan tertarik ke sentuhan.
"use strict";
(() => {
  const canvas = document.getElementById("titik"), room = document.getElementById("ruang"), g = canvas.getContext("2d");
  const base = document.createElement("canvas"), still = matchMedia("(prefers-reduced-motion: reduce)");
  const JARAK = 15, TINGKAT = 14, DIAM = 0.11, PUNCAK = 0.85;
  let W = 0, H = 0, cols = 0, rows = 0, level, lingkar = [], raf = 0, last = 0, ptr = null, held = null;
  const rand = (a, b) => a + Math.random() * (b - a);
  const gelap = () => document.documentElement.dataset.theme !== "light";

  // tujuan baru dipilih sejauh mungkin dari tujuan lingkaran lain, supaya tidak bergerombol
  function tujuan(self) {
    let best = null, jauh = -1;
    for (let i = 0; i < 10; i++) {
      const x = rand(0, W), y = rand(0, H);
      const d = Math.min(...lingkar.filter((c) => c !== self).map((c) => Math.hypot(c.tx - x, c.ty - y)), 1e9);
      if (d > jauh) { jauh = d; best = [x, y]; }
    }
    return best;
  }
  function jalan(c, now, jeda) {
    [c.tx, c.ty] = tujuan(c); c.sx = c.x; c.sy = c.y; c.mulai = now + jeda; c.lama = rand(4200, 8500);
  }
  function setup() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = Math.max(innerHeight, canvas.clientHeight);
    for (const c of [canvas, base]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    cols = Math.ceil(W / JARAK) + 1; rows = Math.ceil(H / JARAK) + 1; level = new Float32Array(cols * rows);
    const b = base.getContext("2d");
    b.setTransform(dpr, 0, 0, dpr, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    b.fillStyle = gelap() ? `rgba(242,242,240,${DIAM})` : `rgba(23,35,48,${DIAM + 0.06})`;
    b.beginPath();
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { b.moveTo(i * JARAK + 1, j * JARAK); b.arc(i * JARAK, j * JARAK, 1, 0, 6.284); }
    b.fill();
    const n = Math.max(5, Math.min(8, Math.round((W * H) / 60000)));
    lingkar = [];
    for (let k = 0; k < n; k++) { const c = { x: rand(0, W), y: rand(0, H), R: rand(100, 165) }; c.tx = c.x; c.ty = c.y; lingkar.push(c); jalan(c, performance.now(), rand(0, 1500)); }
  }
  function draw() {
    level.fill(0);
    for (const c of lingkar) {
      const R = c.R, terang = c === held ? 1.15 : 1;
      for (let j = Math.max(0, Math.ceil((c.y - R) / JARAK)); j < Math.min(rows, (c.y + R) / JARAK); j++)
        for (let i = Math.max(0, Math.ceil((c.x - R) / JARAK)); i < Math.min(cols, (c.x + R) / JARAK); i++) {
          const d = Math.hypot(i * JARAK - c.x, j * JARAK - c.y); if (d >= R) continue;
          const v = Math.min(1, (1 - d / R) ** 2 * terang * 1.25); // radial falloff (1-d/R)^2
          if (v > level[j * cols + i]) level[j * cols + i] = v;
        }
    }
    const paths = Array.from({ length: TINGKAT }, () => new Path2D());
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      let v = level[j * cols + i], x = i * JARAK, y = j * JARAK;
      if (ptr) { // tepat di bawah jari: lebih terang dan sedikit tertarik mendekat
        const dx = ptr.x - x, dy = ptr.y - y, d = Math.hypot(dx, dy);
        if (d < 80) { const q = (1 - d / 80) ** 2; v = Math.min(1, v + q); x += dx * q * 0.28; y += dy * q * 0.28; }
      }
      if (v < 0.04) continue;
      const k = Math.min(TINGKAT - 1, Math.floor(v * TINGKAT)), r = 1 + v * 0.9;
      paths[k].moveTo(x + r, y); paths[k].arc(x, y, r, 0, 6.284);
    }
    g.clearRect(0, 0, W, H); g.drawImage(base, 0, 0, W, H);
    paths.forEach((p, k) => {
      const v = (k + 1) / TINGKAT, a = DIAM + (PUNCAK - DIAM) * v;
      // tepi medan berwarna Liquid Chrome Blue, pusatnya memutih
      const putih = Math.max(0, v - 0.45) / 0.55;
      const rgb = gelap() ? [139 + 103 * putih, 169 + 73 * putih, 201 + 39 * putih] : [63 - 40 * putih, 96 - 61 * putih, 127 - 79 * putih];
      g.fillStyle = `rgba(${rgb.map(Math.round)},${a})`; g.fill(p);
    });
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < 32) return; // cukup 30 bingkai per detik
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    for (const c of lingkar) {
      if (c === held && ptr) { const k = 1 - Math.exp(-9 * dt); c.x += (ptr.x - c.x) * k; c.y += (ptr.y - c.y) * k; continue; }
      const t = (now - c.mulai) / c.lama; if (t <= 0) continue;
      const e = t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; // pelan, cepat, pelan
      c.x = c.sx + (c.tx - c.sx) * e; c.y = c.sy + (c.ty - c.sy) * e;
      if (t >= 1) jalan(c, now, rand(300, 2600)); // berhenti sejenak sebelum pergi lagi
    }
    draw();
  }
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  function apply(rebuild) {
    stop();
    canvas.hidden = !room.hidden; if (canvas.hidden) return;
    if (rebuild || !W) setup();
    if (still.matches) draw(); else if (!document.hidden) raf = requestAnimationFrame(frame);
  }
  function touch(x, y) {
    if (canvas.hidden || still.matches) return;
    ptr = { x, y };
    if (!held) held = lingkar.reduce((a, c) => (Math.hypot(c.x - x, c.y - y) < Math.hypot(a.x - x, a.y - y) ? c : a));
  }
  const release = () => { if (held) jalan(held, performance.now(), 500); held = ptr = null; };
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") touch(e.clientX, e.clientY); }, { passive: true });
  document.documentElement.addEventListener("mouseleave", release);
  for (const t of ["touchstart", "touchmove"]) addEventListener(t, (e) => touch(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
  for (const t of ["touchend", "touchcancel"]) addEventListener(t, release, { passive: true });
  let lastW = innerWidth;
  addEventListener("resize", () => { if (innerWidth !== lastW || innerHeight > H) { lastW = innerWidth; apply(true); } });
  document.addEventListener("visibilitychange", () => apply(false));
  new MutationObserver(() => apply(false)).observe(room, { attributes: true, attributeFilter: ["hidden"] });
  new MutationObserver(() => apply(true)).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  apply(true);
})();
