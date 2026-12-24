/*!
 * liquid-glass-kit v1.0.0  —  kaca cair (liquid glass) realistis, tanpa dependensi.
 *
 * PIPELINE FISIKA (urutan tetap, tiap tahap berdiri sendiri supaya rumus tidak saling campur):
 *   [1] Geometri   SDF bentuk (rounded-rect / elips) -> jarak ke tepi + normal 2D
 *   [2] Permukaan  profil tinggi bezel h(u), u = jarak/bezel (0 di tepi, 1 di datar) -> kemiringan -> sudut θ
 *   [3] Refraksi   hukum Snell  sinθ = n·sinθt  -> defleksi δ = θ-θt -> peta pergeseran (feDisplacementMap)
 *   [4] Dispersi   R/G/B dibelokkan dengan skala sedikit berbeda (pelangi di tepi)
 *   [5] Optik      Fresnel (Schlick) · pantulan lingkungan (chrome) · Beer-Lambert (serapan/tint)
 *   [6] Cahaya     Lambert bevel (terang/gelap) · spekular rim · pendar · kaustik di sisi berlawanan
 *   [7] Kedalaman  bayangan luar 3 lapis (kontak / umbra / penumbra) searah cahaya, skala = thickness
 * Refraksi memakai backdrop-filter:url(#svg) -> hanya Chromium. Safari/Firefox otomatis: blur biasa + semua cahaya.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else if (typeof define === "function" && define.amd) define(factory);
  else root.LiquidGlass = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg", RAD = Math.PI / 180;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const isNum = v => typeof v === "number" && isFinite(v);

  /* ---------- KONFIGURASI ---------- */
  const defaults = {
    /* bentuk */
    template: "capsule", width: undefined, height: undefined, radius: "auto",
    /* refraksi */
    refraction: 26,     // px pembelokan maksimum di tepi        0-80
    bezel: 24,          // lebar tepi lengkung (px)              4-60 (maks. setengah sisi terpendek)
    slope: 0.95,        // batas kemiringan pergeseran (px/px). <1 = tanpa lipatan & tanpa efek tangga; >1 = pusaran cair
    ior: 1.5,           // indeks bias kaca (Snell)              1-2.5
    surface: "squircle",// squircle | circle | concave | lip
    dispersion: 0.05,   // dispersi warna / pelangi              0-0.4
    magnify: 0,         // pembesaran lensa di tengah            0-0.5
    /* latar */
    blur: 1, saturate: 1.6, brightness: 1.06,
    /* tampilan */
    tint: "#ffffff", tintOpacity: 0.05, // warna & kepekatan isi kaca
    absorb: 0.08,       // serapan Beer-Lambert (makin tebal makin berwarna)   0-1
    specular: 0.8,      // kilau garis tepi                      0-1.5
    rim: 1.5,           // tebal garis kilau (px)                0.4-6
    glow: 0.5,          // pendar tepi + kaustik                 0-1.5
    chrome: 0.4,        // pantulan lingkungan ala logam di tepi 0-1.5
    /* warna ketebalan: "manual" = warna tetap (tint/shadowColor), "auto" = per piksel mengikuti latar */
    tintMode: "manual", shadowColorMode: "manual",
    adaptRadius: 14,    // seberapa luas latar yang dirata-rata untuk warna auto (px)   2-40
    aberration: 2,      // aberasi kromatik lensa: geser merah/biru ke arah tepi (px)   0-12
    /* tarikan elastis */
    elastic: false,
    elasticSettle: 0.9, // detik sampai diam; makin besar makin lama memantul            0.2-6
    elasticBounce: 2,   // frekuensi pantulan (Hz); pegas dengan momentum lepasan jari   1-6
    elasticSquash: 0.45,// menipis di sisi tegak lurus saat ditarik (volume terjaga)    0-0.8
    touchGlow: 0.8,     // kilau putih yang mengikuti jari saat disentuh/ditarik         0-1
    /* gerak bebas & penyatuan kaca (dari liquid-glass-kit) */
    movement: false,    // true: kaca bisa digeser ke mana saja; efek tarikan & pantulan elastis mati (diam)
    movementSpring: 0.78,   // redaman pegas 0.1 (sangat memantul) .. 0.98 (tanpa pantulan)
    movementMomentum: 0.3,  // 0-1: seberapa jauh kaca meluncur setelah dilepas
    movementBounds: "window", // "window": tetap di dalam layar | false: bebas
    morphing: false,    // true: kaca yang berdekatan (parent + grup sama) menyatu menjadi satu bentuk cair
    morphGroup: "default", // nama grup penyatuan; gunakan parent yang sama
    morphStrength: 1,   // pengali jarak penyatuan 0-2 (0 = tidak pernah menyatu)
    morphDistance: 28,  // px: celah maksimum antar kaca agar mulai menyatu
    morphPull: 1,       // tarikan kecil ke tepi yang tadi tersambung saat terlepas   0-2 (0 = mati)
    morphRecoil: 1,     // pantulan ke arah berlawanan setelah tercabut               0-2 (0 = mati)
    morphSettle: 0.7,   // detik sampai diam setelah terlepas                         0.2-2
    morphBounce: 2.5,   // frekuensi pantulan terlepas (Hz)                           1-6
    elasticMax: 60,     // batas tarikan (px)
    elasticOffCenter: 0.35, // pengaruh posisi pegang yang tidak di tengah              0-1
    /* kedalaman 3D */
    thickness: 18,      // tebal kaca (px): bayangan, bayangan bevel, serapan   0-80
    shadow: 0.5,        // kekuatan bayangan luar                0-1.5
    shadowColor: "#000000",
    lightAngle: -35,    // arah sumber cahaya (derajat; 0 = atas, 90 = kanan, -35 = kiri-atas)
    interactive: false, // true/"pointer": cahaya mengikuti pointer; "tilt": mengikuti kemiringan HP
    edge: 0.35,         // garis tepi tajam 1px (CSS, tampil juga di Safari/Firefox)  0-2
    /* gaya Apple */
    variant: "regular", // regular (berembun) | clear (bening)
    appearance: "light",// light | dark | auto (ikut sistem)
    press: false,       // true / angka (mis. 0.06): membesar dengan pantulan pegas + kilau di titik sentuh
    materialize: 0,     // ms: lensing muncul bertahap saat dibuat (Apple tidak fade-in)
    /* lain-lain */
    fallbackBlur: 10,   // blur untuk browser non-Chromium
    clip: true,         // potong isi mengikuti sudut
    parent: null, content: null, className: "", element: null
  };

  /* preset gaya Apple: dipakai hanya untuk konstanta yang tidak Anda isi sendiri */
  const VARIANT = { regular: { blur: 2, tintOpacity: 0.07 }, clear: { blur: 0, tintOpacity: 0, absorb: 0, glow: 0.35, specular: 1 } };
  const APPEAR = { light: {}, dark: { tint: "#0a0c14", tintOpacity: 0.2, absorb: 0.25, brightness: 0.9, specular: 0.6, shadow: 0.7 } };

  /* template = nilai awal bentuk; tambah sendiri: LiquidGlass.templates.kartu = {...} */
  const templates = {
    custom:   { width: 200, height: 120, radius: 24 },
    box:      { width: 160, height: 160, radius: 20 },
    card:     { width: 300, height: 190, radius: 28 },
    longbox:  { width: 360, height: 72,  radius: 18 },
    capsule:  { width: 240, height: 64,  radius: (w, h) => h / 2 },
    circle:   { width: 120, height: 120, radius: (w, h) => Math.min(w, h) / 2 },
    squircle: { width: 160, height: 160, radius: (w, h) => Math.min(w, h) * 0.36 },
    ellipse:  { width: 220, height: 140, shape: "ellipse" }
  };

  /* ---------- [1] GEOMETRI ---------- */
  // mengembalikan jarak ke tepi (dist>=0 di dalam) dan normal keluar (nx,ny)
  function shapeAt(shape, x, y, hw, hh, r, o) {
    if (shape === "ellipse") {
      const k0 = Math.hypot(x / hw, y / hh), k1 = Math.hypot(x / (hw * hw), y / (hh * hh));
      if (k1 < 1e-9) { o.d = Math.min(hw, hh); o.nx = 0; o.ny = 0; return; }
      o.d = -(k0 * (k0 - 1)) / k1; o.nx = x / (hw * hw) / k1; o.ny = y / (hh * hh) / k1; return;
    }
    const qx = Math.abs(x) - (hw - r), qy = Math.abs(y) - (hh - r);
    const ox = Math.max(qx, 0), oy = Math.max(qy, 0), out = Math.hypot(ox, oy), sx = Math.sign(x || 1), sy = Math.sign(y || 1);
    o.d = -(out + Math.min(Math.max(qx, qy), 0) - r);
    if (out > 0) { o.nx = ox / out * sx; o.ny = oy / out * sy; }
    else if (qx > qy) { o.nx = sx; o.ny = 0; } else { o.nx = 0; o.ny = sy; }
  }

  /* ---------- [2] PERMUKAAN: [tinggi, kemiringan] pada u (0 tepi .. 1 datar) ---------- */
  const SURF = {
    squircle: u => { const w = 1 - u, h4 = Math.max(1 - w ** 4, 1e-6); return [h4 ** 0.25, w ** 3 * h4 ** -0.75]; },
    circle:   u => { const w = 1 - u, h2 = Math.max(1 - w * w, 1e-6); return [Math.sqrt(h2), w / Math.sqrt(h2)]; }
  };
  SURF.concave = SURF.squircle;
  // lip: tepi menonjol (cembung) lalu melandai cekung di belakangnya -> kemiringan berbalik tanda
  SURF.lip = u => { const p = SURF.squircle(u); return [p[0], p[1] - 0.55 * Math.sin(Math.PI * u) ** 2 * (1 - u)]; };

  /* ---------- [3] REFRAKSI: tabel pembelokan Snell, dinormalkan 0..1 ---------- */
  // hasil dalam PIKSEL per langkah jarak dari tepi; kenaikan dibatasi `cap` px/px (slope) agar peta tidak "melipat"
  function refractTable(surface, n, cap, bezel, ref) {
    const N = 256, f = SURF[surface] || SURF.squircle, raw = new Float32Array(N + 1), out = new Float32Array(N + 1);
    let mx = 0;
    for (let i = 0; i <= N; i++) {
      const th = Math.atan(f(Math.max(i / N, 0.002))[1]);
      raw[i] = Math.tan(th - Math.asin(Math.min(1, Math.sin(th) / Math.max(n, 1.0001))));   // Snell: δ = θ - θt
      mx = Math.max(mx, Math.abs(raw[i]));
    }
    const step = bezel / N * cap;
    for (let i = N; i >= 0; i--) {                                                        // dari dalam (0 px) ke tepi
      const px = mx > 0 ? raw[i] / mx * ref : 0, prev = i === N ? 0 : out[i + 1];
      out[i] = Math.min(prev + step, Math.max(prev - step, px));
    }
    return out;
  }

  /* ---------- hitung dua peta piksel (murni, tanpa DOM; bisa diuji di Node) ----------
     disp : peta pergeseran RGBA (R=x, G=y)       -> hanya bergantung bentuk + optik
     light: lapisan tint/bayangan/cahaya RGBA     -> bergantung tampilan + arah cahaya */
  function hex(c) {
    c = String(c).trim();
    if (c[0] === "#") { if (c.length === 4) c = "#" + c[1] + c[1] + c[2] + c[2] + c[3] + c[3]; return [1, 3, 5].map(i => parseInt(c.substr(i, 2), 16) || 0); }
    const m = c.match(/[\d.]+/g); return m ? m.slice(0, 3).map(Number) : [255, 255, 255];
  }
  function computeDisp(w, h, r, shape, c, scale) {
    const cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale)), data = new Uint8ClampedArray(cw * ch * 4);
    const hw = w / 2, hh = h / 2, bezel = clamp(c.bezel, 1, Math.min(w, h) / 2), tab = refractTable(c.surface, c.ior, c.slope, bezel, c.refraction), sgn = c.surface === "concave" ? -1 : 1;
    const magPx = c.magnify * Math.max(w, h) / 2, o = {}, o2 = {}, r2 = Math.min(r + bezel, Math.min(w, h) / 2);
    let tm = 0; for (let i = 0; i < tab.length; i++) tm = Math.max(tm, Math.abs(tab[i]));
    const S = Math.max(tm + magPx, 1);
    for (let py = 0; py < ch; py++) for (let px = 0; px < cw; px++) {
      const x = (px + 0.5) / scale - hw, y = (py + 0.5) / scale - hh, k = (py * cw + px) * 4;
      shapeAt(shape, x, y, hw, hh, r, o);
      let vx = 0, vy = 0;                                    // pergeseran dalam px
      if (o.d >= 0 && o.d < bezel) {
        // arah dari persegi berradius lebih besar -> belokan sudut mulus (tanpa "punggung" di sudut)
        let dx = o.nx, dy = o.ny; if (shape !== "ellipse" && r2 > r) { shapeAt(shape, x, y, hw, hh, r2, o2); dx = o2.nx; dy = o2.ny; }
        const m = tab[Math.min(256, Math.round(o.d / bezel * 256))] * sgn; vx = -dx * m; vy = -dy * m;
      }
      if (c.magnify && o.d >= 0) { vx -= x / hw * magPx; vy -= y / hh * magPx; }
      data[k] = Math.round(127.5 + 127.5 * clamp(vx / S, -1, 1)); data[k + 1] = Math.round(127.5 + 127.5 * clamp(vy / S, -1, 1)); data[k + 2] = 128; data[k + 3] = 255;
    }
    return { data, cw, ch, S };
  }
  function computeLight(w, h, r, shape, c, scale) {
    const cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale)), data = new Uint8ClampedArray(cw * ch * 4);
    const hw = w / 2, hh = h / 2, bezel = clamp(c.bezel, 1, Math.min(w, h) / 2), f = SURF[c.surface] || SURF.squircle, sgn = c.surface === "concave" ? -1 : 1;
    const a = c.lightAngle * RAD, Lx = Math.sin(a), Ly = -Math.cos(a), ce = 0.766, se = 0.643;      // cahaya elevasi 40°
    const L = [Lx * ce, Ly * ce, se], Fl = (() => { const v = [-Lx * ce, -Ly * ce, 0.5], n = Math.hypot(...v); return v.map(q => q / n); })();
    const n = Math.max(c.ior, 1.0001), R0 = ((n - 1) / (n + 1)) ** 2, tk = clamp(c.thickness / bezel, 0.4, 2), tn = c.thickness / 24;
    const tint = hex(c.tint), sh = hex(c.shadowColor), o = {};
    const autoT = c.tintMode === "auto", autoS = c.shadowColorMode === "auto", mask = autoT || autoS ? new Uint8ClampedArray(cw * ch * 4) : null;
    for (let py = 0; py < ch; py++) for (let px = 0; px < cw; px++) {
      const x = (px + 0.5) / scale - hw, y = (py + 0.5) / scale - hh, k = (py * cw + px) * 4;
      shapeAt(shape, x, y, hw, hh, r, o);
      if (o.d < -0.5) continue;
      const cov = clamp(o.d + 0.5, 0, 1), d0 = Math.max(o.d, 0);
      let hn = 1, th = 0;
      if (d0 < bezel) { const p = f(Math.max(d0 / bezel, 0.002)); hn = p[0]; th = Math.atan(p[1] * tk); }
      const st = Math.sin(th), ct = Math.cos(th);
      const n3x = o.nx * st * sgn, n3y = o.ny * st * sgn, n3z = ct;                                   // normal permukaan 3D
      /* [5] optik */
      const F = R0 + (1 - R0) * (1 - ct) ** 5;                                                       // Fresnel (Schlick)
      const cosT = Math.sqrt(1 - (st / n) ** 2), path = hn * c.thickness / cosT;                     // panjang jalur di kaca
      const aAbs = 1 - Math.exp(-c.absorb * path / 24);                                              // Beer-Lambert
      const rx = 2 * ct * n3x, ry = 2 * ct * n3y, rz = 2 * ct * ct - 1;                              // vektor pantul
      const key = Math.max(0, rx * L[0] + ry * L[1] + rz * L[2]) ** 24, fill = 0.55 * Math.max(0, rx * Fl[0] + ry * Fl[1] + rz * Fl[2]) ** 16;
      const env = Math.min(1, key + fill + 0.3 * (1 - clamp(rz, 0, 1)) ** 2);                        // lingkungan (softbox + horizon)
      const Fc = Math.min(1, Math.pow(F, 0.6));
      /* [6] cahaya */
      const dl = n3x * L[0] + n3y * L[1] + n3z * L[2] - L[2];                                        // Lambert relatif datar
      const lit2 = (o.nx * Lx + o.ny * Ly) ** 2, opp = Math.max(0, -(o.nx * Lx + o.ny * Ly)) ** 2;
      const aSpec = Math.exp(-d0 / Math.max(0.2, c.rim)) * (0.22 + 0.78 * lit2) * c.specular;
      const aGlow = Math.exp(-d0 / (bezel * 0.55)) * (0.05 + 0.2 * lit2) * c.glow;
      const aCaus = Math.exp(-d0 / (bezel * 0.45)) * opp * c.glow * 0.18 * Math.min(1, tn);
      const aLit = Math.max(0, dl) * 0.22 * c.glow, aRefL = Fc * c.chrome * env * 1.1;
      const aShade = Math.max(0, -dl) * (0.05 + 0.14 * Math.min(1, tn)), aRefD = Fc * c.chrome * (1 - env) * 0.2;
      const aL = 1 - (1 - Math.min(1, aSpec)) * (1 - aGlow) * (1 - aCaus) * (1 - aLit) * (1 - Math.min(1, aRefL));
      let aD = 1 - (1 - Math.min(1, aShade)) * (1 - Math.min(1, aRefD));
      let aT = Math.min(1, c.tintOpacity + aAbs);
      if (mask) {                                            // bagian auto diwarnai di dalam filter, bukan di lapisan ini
        if (autoT) { mask[k] = aT * cov * 255; aT = 0; }
        if (autoS) { mask[k + 1] = Math.min(1, aD + 0.3 * Math.min(1, tn) * (1 - hn)) * cov * 255; aD = 0; }
        mask[k + 3] = 255;
      }
      /* komposit: tint -> gelap -> terang (alpha lurus) */
      const a1 = aD + aT * (1 - aD), c1 = a1 > 0 ? aT * (1 - aD) / a1 : 0, a2 = aL + a1 * (1 - aL);
      for (let i = 0; i < 3; i++) {
        const col1 = tint[i] * c1 + sh[i] * (a1 > 0 ? aD / a1 : 0);
        data[k + i] = a2 > 0 ? (255 * aL + col1 * a1 * (1 - aL)) / a2 : 0;
      }
      data[k + 3] = a2 * cov * 255;
    }
    return { data, mask, cw, ch };
  }
  /* aberasi lateral: medan radial yang tumbuh kuadratis dari pusat (lensa nyata) */
  function computeCA(w, h, scale, ab) {
    const cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale)), data = new Uint8ClampedArray(cw * ch * 4);
    for (let py = 0; py < ch; py++) for (let px = 0; px < cw; px++) {
      const x = (px + 0.5) / cw * 2 - 1, y = (py + 0.5) / ch * 2 - 1, q = Math.min(1, x * x + y * y), k = (py * cw + px) * 4;
      // geseran dibatasi jarak ke tepi kotak: sampel tidak boleh keluar (di luar = kosong -> garis kuning)
      const mx = clamp((Math.min(px, cw - 1 - px) / scale - 1) / ab, 0, 1), my = clamp((Math.min(py, ch - 1 - py) / scale - 1) / ab, 0, 1);
      data[k] = 127.5 + 127.5 * clamp(x * q, -mx, mx); data[k + 1] = 127.5 + 127.5 * clamp(y * q, -my, my); data[k + 2] = 128; data[k + 3] = 255;
    }
    return { data, cw, ch };
  }

  /* ---------- DOM ---------- */
  let uid = 0, svgRoot = null;
  const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
  const brands = typeof navigator !== "undefined" && navigator.userAgentData ? navigator.userAgentData.brands.map(b => b.brand).join() : "";
  const supported = typeof document !== "undefined" && (/Chromium/.test(brands) || (/Chrome\/\d+/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua))) &&
    !!(window.CSS && CSS.supports("backdrop-filter", "url(#a)"));
  const svgEl = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
  function defsRoot() {
    if (svgRoot && svgRoot.isConnected) return svgRoot;
    const s = svgEl("svg", { width: 0, height: 0, "aria-hidden": "true" }); s.style.cssText = "position:absolute;width:0;height:0;pointer-events:none";
    svgRoot = svgEl("defs", {}); s.appendChild(svgRoot); document.body.appendChild(s); return svgRoot;
  }
  function toURL(m) {
    const cv = document.createElement("canvas"); cv.width = m.cw; cv.height = m.ch;
    const g = cv.getContext("2d"), im = g.createImageData(m.cw, m.ch); im.data.set(m.data); g.putImageData(im, 0, 0); return cv.toDataURL("image/png");
  }
  function buildFilter(id, w, h, mapURL, S, c, caURL, maskURL) {
    const f = svgEl("filter", { id, filterUnits: "userSpaceOnUse", x: 0, y: 0, width: w, height: h, "color-interpolation-filters": "sRGB" });
    f.appendChild(svgEl("feGaussianBlur", { in: "SourceGraphic", stdDeviation: c.blur, edgeMode: "duplicate", result: "b0" }));
    // latar yang diterima filter berhenti di tepi kotak; blur memudarkan alpha tepi -> kunci alpha = 1 (cegah garis putih di rim)
    f.appendChild(svgEl("feColorMatrix", { in: "b0", type: "matrix", values: "1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0 1", result: "bl" }));
    f.appendChild(svgEl("feImage", { href: mapURL, x: 0, y: 0, width: w, height: h, preserveAspectRatio: "none", result: "map" }));
    const sc = S * 2, dp = c.dispersion, ab = c.aberration;
    const disp = (src, map, scale, res) => svgEl("feDisplacementMap", { in: src, in2: map, scale, "data-s": scale, xChannelSelector: "R", yChannelSelector: "G", result: res });
    if (ab > 0) f.appendChild(svgEl("feImage", { href: caURL, x: 0, y: 0, width: w, height: h, preserveAspectRatio: "none", result: "ca" }));
    if (dp > 0 || ab > 0) {                                  // [4] biru dibiaskan lebih kuat daripada merah (seperti kaca asli)
      [["R", -1, "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"], ["G", 0, "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"], ["B", 1, "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"]].forEach(([ch, m, mat]) => {
        f.appendChild(disp("bl", "map", sc * (1 + m * dp), "d" + ch));
        let src = "d" + ch;
        if (ab > 0 && m) { f.appendChild(disp(src, "ca", m * ab * 2, "a" + ch)); src = "a" + ch; }
        f.appendChild(svgEl("feColorMatrix", { in: src, type: "matrix", values: mat, result: "c" + ch }));
      });
      f.appendChild(svgEl("feBlend", { in: "cR", in2: "cG", mode: "screen", result: "rg" }));
      f.appendChild(svgEl("feBlend", { in: "rg", in2: "cB", mode: "screen", result: "disp" }));
    } else f.appendChild(disp("bl", "map", sc, "disp"));
    f.appendChild(svgEl("feColorMatrix", { in: "disp", type: "saturate", values: c.saturate, result: "sat" }));
    const ct = svgEl("feComponentTransfer", { in: "sat" });
    ["R", "G", "B"].forEach(ch => ct.appendChild(svgEl("feFunc" + ch, { type: "linear", slope: c.brightness })));
    f.appendChild(ct);
    if (maskURL) {                                           // [5b] tint & bayangan ketebalan dari piksel latar itu sendiri
      ct.setAttribute("result", "base");
      const add = (n, a) => f.appendChild(svgEl(n, a));
      const lin = (inp, slope, intercept, res) => { const t = svgEl("feComponentTransfer", { in: inp, result: res }); ["R", "G", "B"].forEach(k => t.appendChild(svgEl("feFunc" + k, { type: "linear", slope, intercept }))); f.appendChild(t); };
      add("feGaussianBlur", { in: "base", stdDeviation: c.adaptRadius, edgeMode: "duplicate", result: "soft" });
      add("feColorMatrix", { in: "soft", type: "saturate", values: 1.8, result: "amb" });
      lin("amb", 0.65, 0.35, "tc"); lin("amb", 0.28, 0, "sc");
      add("feImage", { href: maskURL, x: 0, y: 0, width: w, height: h, preserveAspectRatio: "none", result: "mk" });
      add("feColorMatrix", { in: "mk", type: "matrix", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0", result: "mt" });
      add("feColorMatrix", { in: "mk", type: "matrix", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 1 0 0 0", result: "ms" });
      add("feComposite", { in: "tc", in2: "mt", operator: "in", result: "tl" });
      add("feComposite", { in: "sc", in2: "ms", operator: "in", result: "sl" });
      const mg = svgEl("feMerge", {}); ["base", "tl", "sl"].forEach(i => mg.appendChild(svgEl("feMergeNode", { in: i }))); f.appendChild(mg);
    }
    return f;
  }
  const px = v => typeof v === "number" ? v + "px" : v;

  /* ---------- PENYATUAN KACA / MORPHING (geometri & fisika persis dari liquid-glass-kit) ---------- */
  let fseq = 0;
  /* engine: satu rAF untuk fisika gerak + render kaca gabungan (selalu sinkron satu frame) */
  const eng = { raf: 0, active: new Set(), dirty: new Set(), last: 0 };
  function engKick() { if (!eng.raf) eng.raf = requestAnimationFrame(engFrame); }
  function engFrame(now) {
    eng.raf = 0; const dt = clamp((now - (eng.last || now)) / 1000, 0, 0.034); eng.last = now;
    [...eng.active].forEach(c => { if (!c.step(dt, now)) eng.active.delete(c); });
    const list = [...eng.dirty]; eng.dirty.clear(); list.forEach(g => g.render(now));
    if (eng.active.size || eng.dirty.size) engKick(); else eng.last = 0;
  }
  /* gabungan beberapa bentuk (kaca cair): smooth-max eksponensial.
     d = max + k·ln Σ exp((dᵢ-max)/k)  ; normal = Σ wᵢ·nᵢ dengan wᵢ = softmax(dᵢ/k)
     Celah g antar dua bentuk menyatu bila g < 2k·ln2 ≈ 1.386k. ms: [{cx,cy,hw,hh,r,ell}] relatif pusat kotak. */
  function unionGeom(ms, k, bezel) {
    const N = ms.length, di = new Float64Array(N), nxs = new Float64Array(N), nys = new Float64Array(N), ex = new Float64Array(N), t = {};
    const make = big => {
      const rr = ms.map(m => big && !m.ell ? Math.min(m.r + bezel, Math.min(m.hw, m.hh)) : m.r), cut = 7 * k;   // bentuk > 7k dari piksel: kontribusi < 0.1% -> dilewati
      const x0 = ms.map(m => m.cx - m.hw - cut), x1 = ms.map(m => m.cx + m.hw + cut), y0 = ms.map(m => m.cy - m.hh - cut), y1 = ms.map(m => m.cy + m.hh + cut);
      return (x, y, o) => {
        let mx = -1e18, im = -1, S = 0;
        for (let i = 0; i < N; i++) {
          if (x < x0[i] || x > x1[i] || y < y0[i] || y > y1[i]) { di[i] = -1e9; continue; }
          const m = ms[i]; shapeAt(m.ell ? "ellipse" : "rect", x - m.cx, y - m.cy, m.hw, m.hh, rr[i], t);
          di[i] = t.d; nxs[i] = t.nx; nys[i] = t.ny; if (t.d > mx) { mx = t.d; im = i; }
        }
        if (im < 0) { o.d = -1e4; o.nx = 0; o.ny = -1; o.mx = 0; o.my = 0; return; }
        let nx = 0, ny = 0, mxx = 0, myy = 0;
        for (let i = 0; i < N; i++) { ex[i] = Math.exp((di[i] - mx) / k); S += ex[i]; }
        for (let i = 0; i < N; i++) {
          const wi = ex[i] / S; nx += wi * nxs[i]; ny += wi * nys[i];
          mxx += wi * (x - ms[i].cx) / ms[i].hw; myy += wi * (y - ms[i].cy) / ms[i].hh;
        }
        const L = Math.hypot(nx, ny); o.d = mx + k * Math.log(S);
        if (L > 1e-6) { o.nx = nx / L; o.ny = ny / L; } else { o.nx = nxs[im]; o.ny = nys[im]; }
        o.mx = mxx; o.my = myy;
      };
    };
    const weights = (x, y, out) => {
      let mx = -1e18, S = 0;
      for (let i = 0; i < N; i++) { const m = ms[i]; shapeAt(m.ell ? "ellipse" : "rect", x - m.cx, y - m.cy, m.hw, m.hh, m.r, t); di[i] = t.d; if (t.d > mx) mx = t.d; }
      for (let i = 0; i < N; i++) { out[i] = Math.exp((di[i] - mx) / k); S += out[i]; }
      for (let i = 0; i < N; i++) out[i] /= S;
    };
    return { sdf: make(false), dir: make(true), weights, magRef: Math.max(...ms.map(m => Math.max(m.hw, m.hh))), minHalf: Math.min(...ms.map(m => Math.min(m.hw, m.hh))) };
  }

  function computeField(w, h, g, scale) {
    const cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale)), n = cw * ch;
    const f = { cw, ch, scale, d: new Float32Array(n), nx: new Float32Array(n), ny: new Float32Array(n), mx: new Float32Array(n), my: new Float32Array(n) }, o = {};
    const hw = w / 2, hh = h / 2;
    for (let py = 0, k = 0; py < ch; py++) for (let px = 0; px < cw; px++, k++) {
      g.sdf((px + 0.5) / scale - hw, (py + 0.5) / scale - hh, o);
      f.d[k] = o.d; f.nx[k] = o.nx; f.ny[k] = o.ny; f.mx[k] = o.mx; f.my[k] = o.my;
    }
    return f;
  }

  /* ---------- hitung peta piksel (murni, tanpa DOM; bisa diuji di Node) ----------
     disp : peta pergeseran RGBA (R=x, G=y)       -> hanya bergantung bentuk + optik
     light: lapisan bevel/cahaya/spektrum RGBA    -> bergantung tampilan + arah cahaya
     mask : alpha = cakupan bentuk (untuk kaca gabungan) */
  function computeDispU(w, h, g, c, scale, fld) {
    fld = fld || computeField(w, h, g, scale);
    const { cw, ch } = fld, data = new Uint8ClampedArray(cw * ch * 4);
    const bezel = clamp(c.bezel, 1, g.minHalf), tab = refractTable(c.surface, c.ior, c.slope, bezel, c.refraction), sgn = c.surface === "concave" ? -1 : 1;
    const magPx = c.magnify * g.magRef, o2 = {}, hw = w / 2, hh = h / 2;
    let tm = 0; for (let i = 0; i < tab.length; i++) tm = Math.max(tm, Math.abs(tab[i]));
    const S = Math.max(tm + magPx, 1), twoDir = g.dir !== g.sdf;
    for (let py = 0, i = 0; py < ch; py++) for (let px = 0; px < cw; px++, i++) {
      const d = fld.d[i], k = i * 4; let vx = 0, vy = 0;                       // pergeseran dalam px
      if (d >= 0 && d < bezel) {
        let dx = fld.nx[i], dy = fld.ny[i];
        if (twoDir) { g.dir((px + 0.5) / fld.scale - hw, (py + 0.5) / fld.scale - hh, o2); dx = o2.nx; dy = o2.ny; }
        const m = tab[Math.min(256, Math.round(d / bezel * 256))] * sgn; vx = -dx * m; vy = -dy * m;
      }
      if (c.magnify && d >= 0) { vx -= fld.mx[i] * magPx; vy -= fld.my[i] * magPx; }
      data[k] = Math.round(127.5 + 127.5 * clamp(vx / S, -1, 1)); data[k + 1] = Math.round(127.5 + 127.5 * clamp(vy / S, -1, 1)); data[k + 2] = 128; data[k + 3] = 255;
    }
    return { data, cw, ch, S };
  }
  function computeMask(fld) {
    const { cw, ch } = fld, data = new Uint8ClampedArray(cw * ch * 4);
    for (let i = 0; i < cw * ch; i++) data[i * 4 + 3] = clamp(fld.d[i] + 0.5, 0, 1) * 255;
    return { data, cw, ch };
  }
  /* pencahayaan kaca gabungan: sama dengan computeLight kaca tunggal, tetapi memakai medan jarak gabungan.
     Garis tepi (edge) hanya digambar di kontur LUAR gabungan -> bagian yang menyatu tidak punya garis tepi. */
  function computeLightU(w, h, g, c, scale, fld) {
    const { cw, ch } = fld, data = new Uint8ClampedArray(cw * ch * 4);
    const bezel = clamp(c.bezel, 1, g.minHalf), f = SURF[c.surface] || SURF.squircle, sgn = c.surface === "concave" ? -1 : 1;
    const a = c.lightAngle * RAD, Lx = Math.sin(a), Ly = -Math.cos(a), ce = 0.766, se = 0.643;
    const L = [Lx * ce, Ly * ce, se], Fl = (() => { const v = [-Lx * ce, -Ly * ce, 0.5], n = Math.hypot(...v); return v.map(q => q / n); })();
    const n = Math.max(c.ior, 1.0001), R0 = ((n - 1) / (n + 1)) ** 2, tk = clamp(c.thickness / bezel, 0.4, 2), tn = c.thickness / 24;
    const tint = hex(c.tint), sh = hex(c.shadowColor), out = [0, 0, 0, 0];
    const shade = (d0, nx, ny) => {
      let hn = 1, th = 0;
      if (d0 < bezel) { const p = f(Math.max(d0 / bezel, 0.002)); hn = p[0]; th = Math.atan(p[1] * tk); }
      const st = Math.sin(th), ct = Math.cos(th);
      const n3x = nx * st * sgn, n3y = ny * st * sgn, n3z = ct;
      const F = R0 + (1 - R0) * (1 - ct) ** 5;
      const cosT = Math.sqrt(1 - (st / n) ** 2), path = hn * c.thickness / cosT;
      const aAbs = 1 - Math.exp(-c.absorb * path / 24);
      const rx = 2 * ct * n3x, ry = 2 * ct * n3y, rz = 2 * ct * ct - 1;
      const key = Math.max(0, rx * L[0] + ry * L[1] + rz * L[2]) ** 24, fill = 0.55 * Math.max(0, rx * Fl[0] + ry * Fl[1] + rz * Fl[2]) ** 16;
      const env = Math.min(1, key + fill + 0.3 * (1 - clamp(rz, 0, 1)) ** 2);
      const Fc = Math.min(1, Math.pow(F, 0.6));
      const dl = n3x * L[0] + n3y * L[1] + n3z * L[2] - L[2];
      const nL = nx * Lx + ny * Ly, lit2 = nL * nL, opp = Math.max(0, -nL) ** 2;
      const aSpec = Math.exp(-d0 / Math.max(0.2, c.rim)) * (0.22 + 0.78 * lit2) * c.specular;
      const aGlow = Math.exp(-d0 / (bezel * 0.55)) * (0.05 + 0.2 * lit2) * c.glow;
      const aCaus = Math.exp(-d0 / (bezel * 0.45)) * opp * c.glow * 0.18 * Math.min(1, tn);
      const aLit = Math.max(0, dl) * 0.22 * c.glow, aRefL = Fc * c.chrome * env * 1.1;
      const aShade = Math.max(0, -dl) * (0.05 + 0.14 * Math.min(1, tn)), aRefD = Fc * c.chrome * (1 - env) * 0.2;
      const aEdge = c.edge > 0 && d0 < 1.1 ? clamp(1.1 - d0, 0, 1) * c.edge * (0.6 * Math.max(0, nL) + 0.25 * Math.max(0, -nL) + 0.1) : 0;
      const aL = 1 - (1 - Math.min(1, aSpec)) * (1 - aGlow) * (1 - aCaus) * (1 - aLit) * (1 - Math.min(1, aRefL)) * (1 - Math.min(1, aEdge));
      const aD = 1 - (1 - Math.min(1, aShade)) * (1 - Math.min(1, aRefD));
      const aT = Math.min(1, c.tintOpacity + aAbs);
      const a1 = aD + aT * (1 - aD), c1 = a1 > 0 ? aT * (1 - aD) / a1 : 0, a2 = aL + a1 * (1 - aL);
      for (let j = 0; j < 3; j++) { const col1 = tint[j] * c1 + sh[j] * (a1 > 0 ? aD / a1 : 0); out[j] = a2 > 0 ? (255 * aL + col1 * a1 * (1 - aL)) / a2 : 0; }
      out[3] = a2 * 255;
    };
    const cutD = bezel * 2.6 + 6 * Math.max(0.2, c.rim); shade(1e4, 0, -1); const inter = out.slice();
    for (let py = 0, i = 0; py < ch; py++) for (let px = 0; px < cw; px++, i++) {
      const dd = fld.d[i]; if (dd < -0.5) continue;
      const k = i * 4, cov = clamp(dd + 0.5, 0, 1), d0 = Math.max(dd, 0);
      if (d0 >= cutD) { data[k] = inter[0]; data[k + 1] = inter[1]; data[k + 2] = inter[2]; data[k + 3] = inter[3] * cov; continue; }
      shade(d0, fld.nx[i], fld.ny[i]);
      data[k] = out[0]; data[k + 1] = out[1]; data[k + 2] = out[2]; data[k + 3] = out[3] * cov;
    }
    return { data, cw, ch };
  }

  const groups = new Map();
  function newGroup(parent, name) {
    const g = { isGroup: true, parent, name, members: [], layers: [], timer: 0 };
    g.render = now => renderGroup(g, now);
    g.destroy = () => { g.layers.forEach(l => { l.sh.remove(); l.gl.remove(); if (l.filterEl) l.filterEl.remove(); }); g.layers.length = 0; clearTimeout(g.timer); };
    return g;
  }
  function joinMorph(core) {
    const parent = core.el.parentElement; if (!parent || !core.cfg.morphing) return null;
    let byName = groups.get(parent); if (!byName) { byName = new Map(); groups.set(parent, byName); }
    const name = String(core.cfg.morphGroup || "default"); let g = byName.get(name);
    if (!g) { g = newGroup(parent, name); byName.set(name, g); }
    g.members.push(core); core.group = g; eng.dirty.add(g); engKick();
    return () => {
      const i = g.members.indexOf(core); if (i >= 0) g.members.splice(i, 1); core.group = null; unmerge(core);
      if (!g.members.length) { g.destroy(); byName.delete(name); if (!byName.size) groups.delete(parent); } else { eng.dirty.add(g); engKick(); }
    };
  }
  function setMerged(m) {
    m.merged = true; m.fxHide(true); const S = m.el.style;
    S.webkitBackdropFilter = S.backdropFilter = "none"; S.boxShadow = "none"; S.backgroundImage = "none";
    if (!m._zSet) { m._zSet = { pos: S.position, z: S.zIndex }; if (getComputedStyle(m.el).position === "static") S.position = "relative"; if (!S.zIndex) S.zIndex = "1"; }
    if (getComputedStyle(m.group.parent).position === "static") m.group.parent.style.position = "relative";
  }
  function unmerge(m) {
    if (!m.merged) return; m.merged = false; m.fxHide(false);
    if (m._zSet) { m.el.style.position = m._zSet.pos; m.el.style.zIndex = m._zSet.z; m._zSet = null; }
    m.renderSingle(true);
  }
  function makeLayer(parent) {
    const sh = document.createElement("div"), gl = document.createElement("div");
    sh.setAttribute("data-lg-layer", "shadow"); gl.setAttribute("data-lg-layer", "glass"); gl.setAttribute("aria-hidden", "true"); sh.setAttribute("aria-hidden", "true");
    const base = "position:absolute;pointer-events:none;z-index:0;box-sizing:border-box;background-repeat:no-repeat;background-size:100% 100%;";
    sh.style.cssText = base; gl.style.cssText = base + "-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;";
    parent.insertBefore(sh, parent.firstChild); parent.insertBefore(gl, sh.nextSibling);
    return { sh, gl, key: "", visible: true, filterEl: null, fid: "", budget: 4e5 };
  }
  function hideLayer(l) { if (!l.visible) return; l.visible = false; l.key = ""; l.gl.style.display = l.sh.style.display = "none"; }
  const kOf = c => { const s = c.cfg.morphStrength == null ? 1 : +c.cfg.morphStrength; return s <= 0.02 ? 0 : Math.max(1, (+c.cfg.morphDistance || 28) * clamp(s, 0.05, 2) / 1.386); };

  function renderGroup(g, now) {
    const ms = g.members.filter(m => m.el.isConnected && m.cfg.morphing && m.el.offsetWidth > 2 && m.el.offsetHeight > 2);
    const rects = ms.map(m => m.el.getBoundingClientRect()), n = ms.length, par = ms.map((_, i) => i);
    const find = i => par[i] === i ? i : (par[i] = find(par[i]));
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = rects[i], b = rects[j], gx = Math.max(b.left - a.right, a.left - b.right, 0), gy = Math.max(b.top - a.bottom, a.top - b.bottom, 0);
      const reach = 2.4 * Math.min(kOf(ms[i]), kOf(ms[j]));
      if (reach > 0 && Math.hypot(gx, gy) < reach) par[find(i)] = find(j);
    }
    const cl = new Map(); ms.forEach((m, i) => { const r = find(i); if (!cl.has(r)) cl.set(r, []); cl.get(r).push(i); });
    const multi = [...cl.values()].filter(c => c.length > 1), inSet = new Set(); multi.forEach(c => c.forEach(i => inSet.add(ms[i])));
    g.members.forEach(m => { if (m.merged && !inSet.has(m)) { if (m.nbr) m.kick(m.nbr[0], m.nbr[1]); m.nbr = null; unmerge(m); } });   // lepas: tarikan kecil + pantul
    multi.forEach(cl => cl.forEach(i => {                  // arah ke tetangga terdekat = tepi yang tersambung
      const a = rects[i]; let best = null, bd = 1e18;
      cl.forEach(j => { if (j === i) return; const b = rects[j], dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2, dd = Math.hypot(dx, dy); if (dd > 0 && dd < bd) { bd = dd; best = [dx / dd, dy / dd]; } });
      ms[i].nbr = best;
    }));
    inSet.forEach(m => { if (!m.merged) setMerged(m); });
    while (g.layers.length < multi.length) g.layers.push(makeLayer(g.parent));
    let moving = false;
    g.layers.forEach((l, i) => {
      if (i >= multi.length) return hideLayer(l);
      const mem = multi[i].map(ix => ms[ix]), rc = multi[i].map(ix => rects[ix]);
      if (mem.some(m => m.motionAge(now) < 150)) moving = true;
      renderLayer(g, l, mem, rc, now);
    });
    clearTimeout(g.timer);
    if (moving) g.timer = setTimeout(() => { eng.dirty.add(g); engKick(); }, 90);   // setelah gerakan berhenti: render ulang kualitas penuh
  }

  function renderLayer(g, l, ms, rects, now) {
    const t0 = performance.now(), lead = ms[0], cfg0 = lead.cfg, N = ms.length, moving = ms.some(m => m.motionAge(now) < 150);
    const kk = Math.max(1, kOf(lead));
    let L = 1e9, T = 1e9, R = -1e9, B = -1e9; rects.forEach(r => { L = Math.min(L, r.left); T = Math.min(T, r.top); R = Math.max(R, r.right); B = Math.max(B, r.bottom); });
    const pad = Math.ceil(kk * 1.7) + 3; L -= pad; T -= pad; R += pad; B += pad;
    const W = Math.max(4, Math.ceil(R - L)), H = Math.max(4, Math.ceil(B - T)), cxB = L + W / 2, cyB = T + H / 2;
    const mem = ms.map((m, i) => {
      const r = rects[i], ow = m.el.offsetWidth || r.width, oh = m.el.offsetHeight || r.height, rr = m.radiusFor(ow, oh) * (r.width / Math.max(1, ow));
      return { cx: r.left + r.width / 2 - cxB, cy: r.top + r.height / 2 - cyB, hw: r.width / 2, hh: r.height / 2, r: clamp(rr, 0, Math.min(r.width, r.height) / 2), ell: m.shapeName() === "ellipse" };
    });
    const measure = Math.max(...mem.map(m => Math.min(m.hw, m.hh) * 2)) * (1 + 0.12 * (N - 1));
    const per = ms.map(m => m.resolved(measure)), c0 = per[0];
    const minHalf = Math.min(...mem.map(m => Math.min(m.hw, m.hh))), bezel = clamp(cfg0.bezel, 1, minHalf);
    const avg = f => per.reduce((a, c) => a + f(c), 0) / N;
    const shCol = "rgb(" + [0, 1, 2].map(j => Math.round(avg(c => hex(c.shadowColor)[j]))).join(",") + ")";
    const c = Object.assign({}, c0, { bezel, shadow: avg(x => +x.shadow || 0), shadowColor: shCol, tintMode: "manual", shadowColorMode: "manual" });
    const dpr = Math.min(window.devicePixelRatio || 1, 2), budget = moving ? l.budget : 2.4e6, sc = clamp(Math.min(dpr, Math.sqrt(budget / (W * H))), moving ? 0.75 : 0.12, 2);   // saat bergerak tetap tajam (dulu turun sampai 0.35x)   // saat bergerak jangan terlalu kasar (tepi bergerigi)
    const key = [W, H, Math.round(L), Math.round(T), mem.map(m => [m.cx, m.cy, m.hw, m.hh, m.r, m.ell].map(v => typeof v === "number" ? Math.round(v * 4) : v).join(",")).join("|"),
      sc.toFixed(2), kk.toFixed(1), c.bezel, c.ior, c.surface, c.refraction, c.slope, c.magnify, c.blur, c.dispersion, c.aberration, c.saturate, c.brightness, c.thickness, c.absorb,
      c.tint, c.tintOpacity, c.specular, c.rim, c.glow, c.chrome, Math.round(c.lightAngle), c.edge, c.shadow.toFixed(2), c.shadowColor].join("#");
    if (!l.visible) { l.visible = true; l.gl.style.display = l.sh.style.display = ""; }
    // geometri DOM selalu mengikuti anggota (murah); gambar/peta dihitung hanya bila kunci berubah
    const pr = g.parent.getBoundingClientRect(), ox = pr.left + g.parent.clientLeft - g.parent.scrollLeft, oy = pr.top + g.parent.clientTop - g.parent.scrollTop;
    if (key === l.key) return;
    l.key = key;
    const geo = unionGeom(mem, kk, bezel), fld = computeField(W, H, geo, sc);
    const dispM = computeDispU(W, H, geo, c, sc, fld), lightM = computeLightU(W, H, geo, c, sc, fld), maskM = computeMask(fld);
    const GS = l.gl.style;
    GS.left = (L - ox) + "px"; GS.top = (T - oy) + "px"; GS.width = W + "px"; GS.height = H + "px";
    GS.backgroundImage = `url("${toURL(lightM)}")`;
    const maskURL = `url("${toURL(maskM)}")`; GS.webkitMaskImage = GS.maskImage = maskURL;
    if (supported) {
      const id = "lgm-" + (++fseq), nf = buildFilter(id, W, H, toURL(dispM), dispM.S, c, c.aberration > 0 ? toURL(computeCA(W, H, sc, c.aberration)) : null, null); defsRoot().appendChild(nf);
      GS.webkitBackdropFilter = GS.backdropFilter = `url(#${id})`; if (l.filterEl) l.filterEl.remove(); l.filterEl = nf; l.fid = id;
    } else GS.webkitBackdropFilter = GS.backdropFilter = `blur(${Math.max(c.blur, c.fallbackBlur)}px) saturate(${c.saturate}) brightness(${c.brightness})`;
    /* bayangan gabungan: silhouette -> 3 lapis blur (canvas shadowBlur) -> lubangi bagian dalam seperti box-shadow CSS */
    const SS = l.sh.style;
    if (c.shadow > 0 && c.thickness > 0) {
      const t = c.thickness, a = c.lightAngle * RAD, Lx = Math.sin(a), Ly = -Math.cos(a), ox2 = -Lx * t * 0.35, oy2 = -Ly * t * 0.35, sp = Math.ceil(t * 3.3 + Math.hypot(ox2, oy2) * 2.2 + 4);
      const ss = clamp(sc * 0.5, 0.12, 0.5), sw = Math.ceil((W + 2 * sp) * ss), shh = Math.ceil((H + 2 * sp) * ss), sil = document.createElement("canvas"); sil.width = maskM.cw; sil.height = maskM.ch;
      const sg = sil.getContext("2d"), sim = sg.createImageData(maskM.cw, maskM.ch); sim.data.set(maskM.data); sg.putImageData(sim, 0, 0);
      const cv = document.createElement("canvas"); cv.width = sw; cv.height = shh; const cx = cv.getContext("2d"), BIG = 6000, rgb = hex(c.shadowColor).map(Math.round).join(",");
      [[ox2 * 0.15, oy2 * 0.15 + 1, Math.max(1, t * 0.15), 0.3], [ox2, oy2, t * 1.2, 0.28], [ox2 * 2.2, oy2 * 2.2, t * 3, 0.2]].forEach(([dx, dy, bl, al]) => {
        cx.shadowColor = `rgba(${rgb},${clamp(al * c.shadow, 0, 1)})`; cx.shadowBlur = bl * ss; cx.shadowOffsetX = BIG + dx * ss; cx.shadowOffsetY = dy * ss;
        cx.drawImage(sil, sp * ss - BIG, sp * ss, W * ss, H * ss);
      });
      cx.shadowColor = "transparent"; cx.shadowBlur = 0; cx.shadowOffsetX = cx.shadowOffsetY = 0; cx.globalCompositeOperation = "destination-out"; cx.drawImage(sil, sp * ss, sp * ss, W * ss, H * ss);
      SS.left = (L - ox - sp) + "px"; SS.top = (T - oy - sp) + "px"; SS.width = (W + 2 * sp) + "px"; SS.height = (H + 2 * sp) + "px"; SS.backgroundImage = `url("${cv.toDataURL("image/png")}")`;
    } else SS.backgroundImage = "none";
    const dt = performance.now() - t0;   // anggaran piksel saat bergerak disetel otomatis (target ≈ 9 ms)
    if (moving) l.budget = clamp(dt > 16 ? l.budget * 0.88 : dt < 7 ? l.budget * 1.15 : l.budget, 2.5e5, 1.5e6);
  }


  /* ---------- API UTAMA ---------- */
  function create(a, b) {
    const userSet = typeof a === "string" ? Object.assign({}, b, { template: a }) : Object.assign({}, a);
    const mq = typeof matchMedia === "function" ? matchMedia("(prefers-color-scheme: dark)") : null;
    // urutan prioritas: defaults < variant < appearance < konstanta Anda
    const resolve = () => {
      const vr = userSet.variant || defaults.variant, ap0 = userSet.appearance || defaults.appearance, ap = ap0 === "auto" ? (mq && mq.matches ? "dark" : "light") : ap0;
      return Object.assign({}, defaults, VARIANT[vr], APPEAR[ap], userSet);
    };
    let cfg = resolve(), tpl = templates[cfg.template] || templates.custom;
    const el = cfg.element ? (typeof cfg.element === "string" ? document.querySelector(cfg.element) : cfg.element) : document.createElement("div");
    const id = "lg-" + (++uid), shape = () => tpl.shape || "rect";
    let filter = null, dispKey = "", lightKey = "", raf = 0, ro = null, maskURL = null, destroyed = false, ramped = false, overlay = "", pressed = false, hot = null;
    if (cfg.className) el.className += (el.className ? " " : "") + cfg.className;
    el.classList.add("liquid-glass");
    let morphLeave = null;
    /* objek inti: dibaca engine & penggabung kaca */
    const core = { el, isGroup: false, merged: false, group: null, _zSet: null, lastMotion: -1e9,
      get cfg() { return cfg; }, shapeName: shape, radiusFor: (w, h) => radiusFor(w, h),
      motionAge: now => mv.drag ? 0 : now - core.lastMotion, resolved: () => Object.assign({}, cfg),
      fxHide: on => { if (fx) fx.style.display = on ? "none" : ""; },
      nbr: null, kick: (ux, uy) => morphKick(ux, uy),
      step: (dt, now) => step(dt, now), render: () => {}, renderSingle: f => renderSingle(f) };

    function sizeStyles() {                                // lebar/tinggi: angka -> px, string -> apa adanya, kosong -> template
      let W = cfg.width, H = cfg.height;
      if (cfg.template === "circle") { if (W === undefined) W = H; if (H === undefined) H = W; }
      if (W === undefined) W = tpl.width; if (H === undefined) H = tpl.height;
      if (W !== "auto") el.style.width = px(W); else el.style.removeProperty("width");
      if (H !== "auto") el.style.height = px(H); else el.style.removeProperty("height");
    }
    function radiusFor(w, h) {
      const r = cfg.radius !== "auto" && isNum(cfg.radius) ? cfg.radius : (typeof tpl.radius === "function" ? tpl.radius(w, h) : (tpl.radius !== undefined ? tpl.radius : Math.min(w, h) / 2));
      return clamp(r, 0, Math.min(w, h) / 2);
    }
    function dprScale(w, h) { return Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1.2e6 / Math.max(1, w * h))); }

    function style(w, h, r) {                              // [7] kedalaman: bayangan 3 lapis + garis tepi tajam, searah cahaya
      const t = cfg.thickness, s = cfg.shadow, ang = cfg.lightAngle * RAD, Lx = Math.sin(ang), Ly = -Math.cos(ang), ox = -Lx * t * 0.35, oy = -Ly * t * 0.35, sc = hex(cfg.shadowColor).join(","), e = cfg.edge;
      const sd = [];
      if (e > 0) sd.push(`inset ${-Lx}px ${-Ly}px 0 0 rgba(255,255,255,${Math.min(1, 0.6 * e)})`, `inset ${Lx}px ${Ly}px 0 0 rgba(255,255,255,${Math.min(1, 0.25 * e)})`, `inset 0 0 0 1px rgba(255,255,255,${Math.min(1, 0.1 * e)})`);
      if (s > 0 && t > 0) sd.push(
        `${ox * 0.15}px ${oy * 0.15 + 1}px ${Math.max(1, t * 0.15)}px rgba(${sc},${0.3 * s})`,
        `${ox}px ${oy}px ${t * 1.2}px ${-t * 0.1}px rgba(${sc},${0.28 * s})`,
        `${ox * 2.2}px ${oy * 2.2}px ${t * 3}px ${-t * 0.2}px rgba(${sc},${0.2 * s})`);
      const S = el.style;
      S.boxSizing = "border-box"; S.boxShadow = sd.join(",") || "none"; S.borderRadius = shape() === "ellipse" ? "50%" : r + "px";
      S.overflow = cfg.clip ? "hidden" : ""; S.backgroundRepeat = "no-repeat"; S.backgroundSize = "100% 100%";
    }
    function paintBg() { el.style.backgroundImage = core.merged ? "none" : overlay; }   // kaca yang sudah menyatu TIDAK PERNAH menggambar kilau tepinya sendiri
    function materialize() {                               // lensing muncul bertahap (bukan fade-in)
      ramped = true; const t0 = performance.now(), T = cfg.materialize;
      const tick = now => {
        if (destroyed) return;
        const k = Math.min(1, (now - t0) / T), ease = 1 - (1 - k) ** 3;
        if (filter) filter.querySelectorAll("feDisplacementMap").forEach(n => n.setAttribute("scale", parseFloat(n.getAttribute("data-s")) * ease));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    function render() {
      raf = 0; if (destroyed) return;
      if (core.merged) { if (core.group) { eng.dirty.add(core.group); engKick(); } return; }
      renderSingle(false);
    }
    function renderSingle(force) {
      if (destroyed || core.merged) return;
      if (force) dispKey = lightKey = "";
      const w = el.offsetWidth, h = el.offsetHeight; if (!(w > 2 && h > 2)) return;
      const r = radiusFor(w, h), sc = dprScale(w, h), c = Object.assign({}, cfg, { bezel: clamp(cfg.bezel, 1, Math.min(w, h) / 2) });
      style(w, h, r);
      const dk = [w, h, r, shape(), c.bezel, c.ior, c.surface, c.refraction, c.slope, c.magnify, sc].join("|");
      const lk = [dk, c.thickness, c.absorb, c.tint, c.tintOpacity, c.specular, c.rim, c.glow, c.chrome, c.shadowColor, c.lightAngle.toFixed(0), c.tintMode, c.shadowColorMode].join("|");
      if (!supported) c.tintMode = c.shadowColorMode = "manual";
      if (lk !== lightKey) {
        const lm = computeLight(w, h, r, shape(), c, sc);
        overlay = `url("${toURL(lm)}")`; maskURL = lm.mask ? toURL({ data: lm.mask, cw: lm.cw, ch: lm.ch }) : null; lightKey = lk; paintBg();
      }
      let mapURL = null, S = 1;
      if (supported) {
        if (dk !== dispKey || !filter) { const m = computeDisp(w, h, r, shape(), c, sc); mapURL = toURL(m); S = m.S; dispKey = dk; }
        else mapURL = filter._map, S = filter._S;
        const key = [dk, c.blur, c.dispersion, c.saturate, c.brightness, c.aberration, c.adaptRadius, maskURL ? lk : ""].join("|");
        if (!filter || filter._key !== key) {
          if (filter) filter.remove();
          filter = buildFilter(id, w, h, mapURL, S, c, c.aberration > 0 ? toURL(computeCA(w, h, sc, c.aberration)) : null, maskURL); filter._map = mapURL; filter._S = S; filter._key = key; defsRoot().appendChild(filter);
        }
        el.style.webkitBackdropFilter = el.style.backdropFilter = `url(#${id})`;
        if (c.materialize > 0 && !ramped) materialize();
      } else {
        el.style.webkitBackdropFilter = el.style.backdropFilter = `blur(${Math.max(c.blur, c.fallbackBlur)}px) saturate(${c.saturate}) brightness(${c.brightness})`;
      }
    }
    const schedule = () => { if (destroyed) return; if (core.group) { eng.dirty.add(core.group); engKick(); } if (!raf) raf = requestAnimationFrame(render); };

    /* cahaya mengikuti pointer / kemiringan perangkat */
    const setLight = ang => { if (ang !== Math.round(cfg.lightAngle)) { cfg.lightAngle = userSet.lightAngle = ang; schedule(); } };
    function onMove(e) {
      const b = el.getBoundingClientRect(), dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height / 2);
      if (Math.hypot(dx, dy) >= 1) setLight(Math.round(Math.atan2(dx, -dy) / RAD / 3) * 3);
    }
    function onTilt(e) { if (e.gamma != null && e.beta != null) setLight(Math.round(Math.atan2(e.gamma, 45 - e.beta) / RAD / 3) * 3); }
    function bindInteractive() {
      document.removeEventListener("pointermove", onMove); window.removeEventListener("deviceorientation", onTilt);
      if (cfg.interactive === "tilt") window.addEventListener("deviceorientation", onTilt);
      else if (cfg.interactive) document.addEventListener("pointermove", onMove, { passive: true });
    }

    /* sentuhan terpadu ala Apple: kilau putih mengikuti jari + tekan (pegas) + tarikan elastis ATAU gerak bebas (movement: pegas + momentum).
       Satu loop (engine), hanya transform/opacity -> ringan, tanpa render ulang peta kaca. */
    const elasticOn = () => cfg.elastic && !cfg.movement && !core.merged;     // mode gerak bebas = tarikan & pantulan mati (diam)
    const amt = () => cfg.press === true ? 0.06 : (+cfg.press || (cfg.elastic && !cfg.movement ? 0.04 : 0));
    const local = e => { const b = el.getBoundingClientRect(); return { x: (e.clientX - b.left) / (b.width || 1) * el.offsetWidth, y: (e.clientY - b.top) / (b.height || 1) * el.offsetHeight }; };
    const mv = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, drag: false, moved: false, id: null, sx: 0, sy: 0, ox: 0, oy: 0, hist: [], base: null };
    const zeta = () => 0.22 + 0.78 * clamp(+cfg.movementSpring || 0.78, 0.05, 1);
    function boundT(tx, ty) {
      if (cfg.movementBounds !== "window" || !mv.base) return [tx, ty]; const b = mv.base;
      const x0 = -b.left, x1 = innerWidth - b.w - b.left, y0 = -b.top, y1 = innerHeight - b.h - b.top;
      return [x0 <= x1 ? clamp(tx, x0, x1) : tx, y0 <= y1 ? clamp(ty, y0, y1) : ty];
    }
    let ex = 0, ey = 0, evx = 0, evy = 0, ps = 1, pv = 0, tsc = 1, grab = null, held = false, pid = null, mvT = 0;
    let fx = null, gl = null, gx = 0, gy = 0, tx = 0, ty = 0, gR = 60;
    function ensureFx() {
      if (!fx) {
        fx = document.createElement("div"); fx.className = "lg-fx"; fx.setAttribute("aria-hidden", "true");
        fx.style.cssText = "position:absolute;left:0;top:0;right:0;bottom:0;border-radius:inherit;overflow:hidden;pointer-events:none;z-index:-1";
        gl = document.createElement("div");
        gl.style.cssText = "position:absolute;left:0;top:0;border-radius:50%;opacity:0;pointer-events:none;will-change:transform,opacity;background:radial-gradient(circle closest-side,rgba(255,255,255,.62),rgba(255,255,255,.28) 42%,rgba(255,255,255,0))";
        fx.appendChild(gl);
      }
      if (fx.parentNode !== el) el.insertBefore(fx, el.firstChild);
      if (getComputedStyle(el).position === "static") el.style.position = "relative";
    }
    const kk = { s: 0, v: 0, ux: 0, uy: 1, hw: 0, hh: 0 };   // pegas tarikan-lepas morphing (skalar sepanjang arah ke tetangga)
    function stretchM(x, y, ux, uy, hw, hh, gx, gy) {      // regangan searah (ux,uy), sisi seberang tertambat; menipis di sisi tegak lurus
      const H = Math.abs(ux) * hw + Math.abs(uy) * hh, L = Math.max(H, gx * ux + gy * uy + H), along = x * ux + y * uy;
      if (along < -0.6 * L) { const k = -0.6 * L / along; x *= k; y *= k; }            // jangan sampai terbalik
      const a = 1 + x * ux / L, b = y * ux / L, c = x * uy / L, d = 1 + y * uy / L, e = x * H / L, f = y * H / L;
      const sf = Math.max(0.4, 1 + (x * ux + y * uy) / L), q = Math.pow(sf, -cfg.elasticSquash) - 1;
      const q11 = 1 + q * uy * uy, q12 = -q * ux * uy, q22 = 1 + q * ux * ux;
      return [q11 * a + q12 * b, q12 * a + q22 * b, q11 * c + q12 * d, q12 * c + q22 * d, q11 * e + q12 * f, q12 * e + q22 * f];
    }
    const mul6 = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
    function morphKick(ux, uy) {                           // dipanggil saat kaca ini terlepas dari kaca lain
      const pull = clamp(+cfg.morphPull || 0, 0, 2) * 10, rec = clamp(+cfg.morphRecoil || 0, 0, 2) * 200;
      if (pull <= 0 && rec <= 0) return;
      kk.ux = ux; kk.uy = uy; kk.hw = el.offsetWidth / 2; kk.hh = el.offsetHeight / 2; kk.s = pull; kk.v = -rec; wake();
    }
    function paintT() {                                    // transformasi akhir = geser x (tarikan elastis x tarikan lepas) x skala tekan
      let M = null;
      if (grab && grab.u && (ex || ey)) M = stretchM(ex, ey, grab.u[0], grab.u[1], grab.hw, grab.hh, grab.x, grab.y);
      if (kk.s) {                                          // meregang ke tepi yang tadi tersambung, lalu terpental ke arah berlawanan
        const K = stretchM(kk.s * kk.ux, kk.s * kk.uy, kk.ux, kk.uy, kk.hw, kk.hh, kk.ux * kk.hw, kk.uy * kk.hh);
        if (kk.s < 0) { K[4] += kk.ux * kk.s * 0.8; K[5] += kk.uy * kk.s * 0.8; }
        M = M ? mul6(K, M) : K;
      }
      const T = mv.x || mv.y ? "translate3d(" + mv.x.toFixed(2) + "px," + mv.y.toFixed(2) + "px,0) " : "";
      if (M) { for (let i = 0; i < 6; i++) M[i] *= ps; el.style.transform = T + "matrix(" + M.join(",") + ")"; }
      else el.style.transform = (T + (Math.abs(ps - 1) < 5e-4 ? "" : "scale(" + ps + ")")).trim();
    }
    function wake() { eng.active.add(core); engKick(); }
    function step(dt, now) {
      const n = Math.ceil(dt / 0.006), h = dt / n, al = 4.6 / Math.max(0.1, cfg.elasticSettle), wd = 2 * Math.PI * cfg.elasticBounce, K = wd * wd + al * al, C = 2 * al;
      const kx = mv.drag ? 900 : 320, cm = 2 * (mv.drag ? 0.92 : zeta()) * Math.sqrt(kx);
      const mal = 4.6 / Math.max(0.1, cfg.morphSettle), mwd = 2 * Math.PI * cfg.morphBounce, MK = mwd * mwd + mal * mal, MC = 2 * mal;
      for (let i = 0; i < n; i++) {
        if (!held) { evx += (-K * ex - C * evx) * h; evy += (-K * ey - C * evy) * h; ex += evx * h; ey += evy * h; }   // pegas teredam 2D
        mv.vx += (-kx * (mv.x - mv.tx) - cm * mv.vx) * h; mv.x += mv.vx * h;                                        // gerak bebas (pegas + momentum)
        mv.vy += (-kx * (mv.y - mv.ty) - cm * mv.vy) * h; mv.y += mv.vy * h;
        if (kk.s || kk.v) { kk.v += (-MK * kk.s - MC * kk.v) * h; kk.s += kk.v * h; }                                  // tarikan-lepas morphing
        pv += (-380 * (ps - tsc) - 21 * pv) * h; ps += pv * h;                                                          // pegas skala tekan (sedikit overshoot)
      }
      if (mv.drag || Math.hypot(mv.vx, mv.vy) > 20 || Math.abs(pv) > 0.08) core.lastMotion = now;   // "bergerak" = cukup cepat; merayap di akhir dianggap diam
      const gk = 1 - Math.exp(-dt / 0.045); gx += (tx - gx) * gk; gy += (ty - gy) * gk;                                  // kilau mengikuti jari dengan sedikit tertinggal
      if (gl) gl.style.transform = "translate3d(" + (gx - gR) + "px," + (gy - gR) + "px,0)";
      paintT(); if (core.group) eng.dirty.add(core.group);
      const rest = !held && !mv.drag && Math.hypot(ex, ey) < 0.04 && Math.hypot(evx, evy) < 0.5 && Math.abs(ps - tsc) < 4e-4 && Math.abs(pv) < 0.02 && Math.abs(kk.s) < 0.03 && Math.abs(kk.v) < 0.5
        && Math.abs(mv.x - mv.tx) < 0.05 && Math.abs(mv.y - mv.ty) < 0.05 && Math.abs(mv.vx) < 0.8 && Math.abs(mv.vy) < 0.8 && Math.hypot(tx - gx, ty - gy) < 0.5;
      if (rest) { kk.s = kk.v = 0; ex = ey = evx = evy = 0; ps = tsc; mv.x = mv.tx; mv.y = mv.ty; mv.vx = mv.vy = 0; paintT(); if (core.group) eng.dirty.add(core.group); return false; }
      return true;
    }
    function pDown(e) {
      if (e.button > 0 || held) return;
      held = true; pid = e.pointerId; tsc = 1 + amt(); mvT = 0; evx = evy = 0;
      const p = local(e);
      if (cfg.touchGlow > 0 && !core.merged) {
        ensureFx(); gR = clamp(Math.min(el.offsetWidth, el.offsetHeight) * 0.9, 36, 150);
        gl.style.width = gl.style.height = gR * 2 + "px"; gx = tx = p.x; gy = ty = p.y;
        gl.style.transform = "translate3d(" + (gx - gR) + "px," + (gy - gR) + "px,0)";
        gl.style.transition = "opacity .1s ease-out"; gl.style.opacity = clamp(cfg.touchGlow, 0, 1);
      }
      if (cfg.movement) {
        const r = el.getBoundingClientRect(); mv.drag = true; mv.moved = false; mv.id = e.pointerId; mv.sx = e.clientX; mv.sy = e.clientY; mv.ox = mv.x; mv.oy = mv.y;
        mv.hist = [{ t: e.timeStamp, x: e.clientX, y: e.clientY }]; mv.base = { left: r.left - mv.x, top: r.top - mv.y, w: r.width / ps, h: r.height / ps }; mv.tx = mv.x; mv.ty = mv.y;
        if (el.setPointerCapture) try { el.setPointerCapture(e.pointerId); } catch (_) { /* abaikan */ }
      } else if (elasticOn()) {
        const hw = el.offsetWidth / 2, hh = el.offsetHeight / 2, x = clamp(p.x - hw, -hw, hw), y = clamp(p.y - hh, -hh, hh);
        // Sumbu deformasi ditentukan oleh arah gerakan jari, bukan posisi sentuhan awal.
        grab = { x, y, hw, hh, u: null, px0: e.clientX - ex, py0: e.clientY - ey };
      }
      window.addEventListener("pointermove", pMove); window.addEventListener("pointerup", pUp); window.addEventListener("pointercancel", pUp);
      wake();
    }
    function pMove(e) {
      if (e.pointerId !== pid) return;
      const p = local(e); tx = p.x; ty = p.y;
      if (mv.drag) {
        const dx = e.clientX - mv.sx, dy = e.clientY - mv.sy; if (Math.hypot(dx, dy) > 3) mv.moved = true;
        const t = boundT(mv.ox + dx, mv.oy + dy); mv.tx = t[0]; mv.ty = t[1];
        mv.hist.push({ t: e.timeStamp, x: e.clientX, y: e.clientY }); while (mv.hist.length > 2 && e.timeStamp - mv.hist[0].t > 90) mv.hist.shift();
        wake(); return;
      }
      if (!(elasticOn() && grab)) return;
      let dx = e.clientX - grab.px0, dy = e.clientY - grab.py0;
      const k = cfg.elasticOffCenter, ox = grab.x / grab.hw, oy = grab.y / grab.hh, ax = Math.abs(dx), ay = Math.abs(dy);
      if (ay >= ax) dx += ox * k * ay; else dy += oy * k * ax;                           // posisi pegang meleset dari tengah -> komponen menyamping
      const len = Math.hypot(dx, dy), max = cfg.elasticMax;
      if (len > 0) { const f = max * Math.tanh(len / max) / len; dx *= f; dy *= f; }     // makin jauh makin berat
      // Perbarui sumbu pada setiap gerakan agar tarikan dapat berbelok bebas mengikuti jari.
      // Gunakan arah perpindahan mentah (sebelum pembatasan elastis) agar orientasi tetap akurat.
      const directionLen = Math.hypot(e.clientX - grab.px0, e.clientY - grab.py0);
      if (directionLen > 3) grab.u = [(e.clientX - grab.px0) / directionLen, (e.clientY - grab.py0) / directionLen];
      const now = performance.now(), dt = Math.max(0.004, (now - (mvT || now - 16)) / 1000);
      evx = 0.5 * evx + 0.5 * (dx - ex) / dt; evy = 0.5 * evy + 0.5 * (dy - ey) / dt; mvT = now;
      ex = dx; ey = dy;
    }
    function pUp(e) {
      if (e && e.pointerId !== pid) return;
      held = false; pid = null; tsc = 1;
      if (mv.drag) {
        mv.drag = false; const hs = mv.hist, f = hs[0], l = hs[hs.length - 1], span = Math.max(16, l.t - f.t), k = clamp(+cfg.movementMomentum || 0, 0, 1) * 0.18;
        if (mv.moved && k > 0 && e && e.type === "pointerup") { const t = boundT(mv.tx + (l.x - f.x) / span * 1000 * k, mv.ty + (l.y - f.y) / span * 1000 * k); mv.tx = t[0]; mv.ty = t[1]; }
        if (el.hasPointerCapture && el.hasPointerCapture(mv.id)) try { el.releasePointerCapture(mv.id); } catch (_) { /* abaikan */ }
        if (mv.moved) { const stop = ev => { ev.stopPropagation(); ev.preventDefault(); }; window.addEventListener("click", stop, { capture: true, once: true }); setTimeout(() => window.removeEventListener("click", stop, true), 60); }
      }
      if (performance.now() - mvT > 90) evx = evy = 0;                                    // berhenti dulu sebelum lepas: tanpa momentum
      else { const v = Math.hypot(evx, evy), m = 1800; if (v > m) { evx *= m / v; evy *= m / v; } evx *= 0.7; evy *= 0.7; }
      if (gl) { gl.style.transition = "opacity .55s ease-out"; gl.style.opacity = 0; }
      window.removeEventListener("pointermove", pMove); window.removeEventListener("pointerup", pUp); window.removeEventListener("pointercancel", pUp);
      wake();
    }
    function bindPointer() {
      el.removeEventListener("pointerdown", pDown);
      if (cfg.elastic || cfg.movement || amt() > 0 || cfg.touchGlow > 0) el.addEventListener("pointerdown", pDown);
      if (!cfg.elastic || cfg.movement) { grab = null; ex = ey = evx = evy = 0; paintT(); }
      const lock = cfg.elastic || cfg.movement;
      el.style.touchAction = lock ? "none" : ""; el.style.userSelect = el.style.webkitUserSelect = lock ? "none" : ""; el.style.cursor = cfg.movement ? "grab" : "";
    }
    const onScheme = () => { cfg = resolve(); dispKey = lightKey = ""; schedule(); };
    if (mq && mq.addEventListener) mq.addEventListener("change", onScheme);

    sizeStyles(); bindInteractive(); bindPointer();
    if (cfg.content != null) { if (typeof cfg.content === "string") el.innerHTML = cfg.content; else el.appendChild(cfg.content); }
    if (!cfg.element) { const p = typeof cfg.parent === "string" ? document.querySelector(cfg.parent) : cfg.parent; if (p) p.appendChild(el); }
    if (window.ResizeObserver) { ro = new ResizeObserver(schedule); ro.observe(el); }
    window.addEventListener("resize", schedule);
    morphLeave = joinMorph(core);
    schedule();

    return {
      el, get config() { return Object.assign({}, cfg); },
      supported,
      set(patch) {
        Object.assign(userSet, patch); cfg = resolve();
        if ("template" in patch) tpl = templates[cfg.template] || templates.custom;
        if ("width" in patch || "height" in patch || "template" in patch) sizeStyles();
        bindInteractive(); bindPointer();
        if ("morphing" in patch || "morphGroup" in patch) { if (morphLeave) { morphLeave(); morphLeave = null; } morphLeave = joinMorph(core); }   // jangan lepas-pasang bila hanya blur dkk berubah (mencegah kedip tepi)
        dispKey = lightKey = ""; schedule(); return this;
      },
      get position() { return { x: mv.x, y: mv.y }; },
      moveTo(x, y, animate) {                              // pindahkan (offset px dari posisi layout); animate:false = langsung
        const t = boundT(x, y); mv.tx = t[0]; mv.ty = t[1];
        if (animate === false) { mv.x = mv.tx; mv.y = mv.ty; mv.vx = mv.vy = 0; paintT(); core.lastMotion = performance.now(); schedule(); } else wake();
        return this;
      },
      resetPosition(animate) { return this.moveTo(0, 0, animate); },
      resize(w, h) { return this.set({ width: w, height: h }); },
      refresh() { dispKey = lightKey = ""; schedule(); return this; },
      destroy() {
        destroyed = true; eng.active.delete(core); if (morphLeave) { morphLeave(); morphLeave = null; } cancelAnimationFrame(raf); if (ro) ro.disconnect(); window.removeEventListener("resize", schedule);
        document.removeEventListener("pointermove", onMove); window.removeEventListener("deviceorientation", onTilt);
        el.removeEventListener("pointerdown", pDown); window.removeEventListener("pointermove", pMove); window.removeEventListener("pointerup", pUp); window.removeEventListener("pointercancel", pUp); if (fx) fx.remove(); el.style.touchAction = el.style.userSelect = ""; if (mq && mq.removeEventListener) mq.removeEventListener("change", onScheme);
        if (filter) filter.remove();
        ["backdropFilter", "webkitBackdropFilter", "backgroundImage", "boxShadow", "transform", "transition"].forEach(k => el.style[k] = ""); el.classList.remove("liquid-glass");
        if (!cfg.element && el.parentNode) el.parentNode.removeChild(el);
      }
    };
  }

  return {
    create, createLiquidGlass: create, templates, defaults, supported, presets: { variant: VARIANT, appearance: APPEAR },
    setDefaults(p) { return Object.assign(defaults, p); },
    _compute: { computeDisp, computeLight, unionGeom, computeField, computeDispU, computeLightU, computeMask }                // untuk pengujian
  };
});
