// Links sebagai tag kertas 3D yang menggantung (design.md: Gravity-Driven Hanging Project Tags).
// Render: Three.js. Fisika: Rapier (vendor/tag3d.min.js, dimuat saat section ini sudah dekat).
"use strict";
window.tautan = (cfg) => {
  // Tag 3D hanya untuk layar lebar mendatar (tablet, laptop). Layar tegak memakai daftar biasa.
  const mendatar = matchMedia("(min-width: 740px) and (min-height: 420px) and (orientation: landscape)");
  mendatar.addEventListener("change", () => location.reload(), { once: true });
  if (!mendatar.matches) return window.tautanDaftar(cfg);
  const section = document.getElementById("tautan"), list = document.getElementById("rows");
  const items = (Array.isArray(cfg.daftarTautan) ? cfg.daftarTautan : []).filter((x) => x && (x.nama || x.url));
  if (cfg.judulTautan) section.querySelector("h2").textContent = cfg.judulTautan;
  if (!items.length) { list.innerHTML = `<p class="note">Belum ada tautan. Tambahkan di config.json, bagian daftarTautan.</p>`; return; }
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const data = items.map((x, i) => {
    let url = String(x.url ?? "").trim();
    if (url && !/^[a-z][a-z0-9+.-]*:/i.test(url)) url = "https://" + url;
    const aman = /^(https?|mailto):/i.test(url);
    let domain = "tautan"; try { domain = new URL(url).hostname.replace(/^www\./, "") || "email"; } catch {}
    return { no: "#" + String(i + 1).padStart(3, "0"), nama: String(x.nama || domain), url: aman ? url : "", asli: String(x.url ?? "").trim(), domain, teks: String(x.deskripsi ?? "").trim() || "Deskripsi untuk tautan ini belum ditulis.", status: String(x.status ?? ""), gambar: /^(https:|assets\/)/.test(x.gambar ?? "") ? x.gambar : "" };
  });

  section.classList.add("gantung");
  const pin = document.createElement("div"); pin.className = "gpin";
  pin.append(section.querySelector("h2"), section.querySelector(".ket"), list); section.append(pin);
  list.innerHTML = `<canvas aria-hidden="true"></canvas><ul class="gdaftar">${data.map((d) => `<li><a ${d.url ? `href="${esc(d.url)}" target="_blank" rel="noopener"` : `tabindex="0"`}>${esc(d.nama)}, ${esc(d.domain)}</a></li>`).join("")}</ul>`;
  pin.insertAdjacentHTML("beforeend", `<div class="ginfo" aria-live="polite"><h3></h3><p></p></div>
    <div class="gkendali"><button type="button" data-a="acak">Shuffle</button><button type="button" data-a="jeda">Pause Physics</button><button type="button" data-a="lagi"${data.length > 4 ? "" : " hidden"}>Muat lembar berikutnya</button></div>
    <p class="gnotif" role="status"></p>`);
  const canvas = list.querySelector("canvas"), links = [...list.querySelectorAll("a")];
  const gagal = (e) => { console.warn(e); section.classList.add("polos"); };
  let T, R, renderer, scene, cam, world, tags = [], jeda = false, halaman = 0, fokus = 0, urut = [0, 1, 2, 3], baca = null, tb = 0, rantai, cincin, rig, gantung, gy = 0, puncak = 0, phi = 0, vphi = 0, tekan = null, terakhir = null, potret = {}, visible = false, raf = 0, last = 0, sisa = 0, t = 0, drag = null, ppu = 200, W = 0, H = 0, jatuh = true;
  let seed = 0; try { seed = +sessionStorage.getItem("seed-tag"); } catch {}
  seed = seed || 1 + Math.floor(Math.random() * 1e6);
  const gambarLama = new Map();
  // ---------- tekstur ----------
  function kanvas(w, h, lukis) {
    const c = document.createElement("canvas"); c.width = w; c.height = h; lukis(c.getContext("2d"));
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; return tex;
  }
  function depan(d, img) {
    return kanvas(1024, 1392, (g) => {
      g.fillStyle = "#dcd9d5"; g.fillRect(0, 0, 1024, 1392);
      if (!d) { g.fillStyle = "#8a8d91"; g.font = '200 56px "DM Sans", sans-serif'; g.fillText("Lembar kosong", 70, 260); return; }
      g.fillStyle = "#17191b"; let px = 88; do g.font = `600 ${px}px "DM Sans", sans-serif`; while (g.measureText(d.nama).width > 884 && (px -= 4) > 44);
      g.fillText(d.nama, 70, 250, 884);
      g.fillStyle = "#55595e"; g.font = '300 40px "DM Sans", sans-serif'; g.fillText(d.domain, 70, 312, 884);
      g.save(); g.beginPath(); g.roundRect(70, 360, 884, 600, 20); g.clip(); g.fillStyle = "#1a1f29"; g.fillRect(70, 360, 884, 600);
      if (img) { const k = Math.max(884 / img.width, 600 / img.height); g.drawImage(img, 512 - (img.width * k) / 2, 360, img.width * k, img.height * k); }
      else { g.fillStyle = "#b9c9e0"; g.font = '200 44px "DM Sans", sans-serif'; g.textAlign = "center"; g.fillText("Tangkapan layar belum ada", 512, 675); }
      g.restore();
      g.fillStyle = "#2b2e32"; g.font = '400 34px "DM Sans", sans-serif';
      const lipat = (kata, y, maks, sambung) => { let baris = "", n = 1; for (const k of kata) { if (g.measureText(baris + k).width > 884 && baris) { if (++n > maks) { baris += "…"; break; } g.fillText(baris, 70, y, 884); baris = ""; y += 46; } baris += k + sambung; } g.fillText(baris, 70, y, 884); };
      lipat(d.teks.split(/\s+/), 1030, 3, " ");
      g.fillStyle = "#1f4f7d"; g.font = '500 34px "DM Sans", sans-serif';
      lipat([...(d.url || "Alamat belum diisi").replace(/^https?:\/\//, "")], 1210, 2, ""); // alamat tautan, utuh
      g.fillStyle = "#17191b"; g.font = '600 38px "DM Sans", sans-serif'; g.fillText(d.no + (d.status ? " · " + d.status : ""), 70, 1340, 884);
    });
  }
  // punggung: digambar sangat kecil lalu dibesarkan GPU, sehingga buram alami dan gelap
  const belakang = () => kanvas(24, 32, (g) => {
    g.fillStyle = "#0b0d11"; g.fillRect(0, 0, 24, 32);
    const r = g.createRadialGradient(12, 17, 1, 12, 17, 13); r.addColorStop(0, "#3a4a63"); r.addColorStop(1, "rgba(11,13,17,0)"); g.fillStyle = r; g.fillRect(0, 0, 24, 32);
  });

  // ---------- bentuk ----------
  function bentuk(v) {
    const s = new T.Shape(), x = 0.5, y = 0.68, r = v === 1 ? 0.2 : 0.06;
    if (v === 2) { [[-0.32, y], [0.32, y], [x, 0.5], [x, -y], [-x, -y], [-x, 0.5]].forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b))); return s; }
    s.moveTo(-x + r, y); s.lineTo(x - r, y); s.quadraticCurveTo(x, y, x, y - r); s.lineTo(x, -y + 0.06); s.quadraticCurveTo(x, -y, x - 0.06, -y);
    s.lineTo(-x + 0.06, -y); s.quadraticCurveTo(-x, -y, -x, -y + 0.06); s.lineTo(-x, y - r); s.quadraticCurveTo(-x, y, -x + r, y); return s;
  }
  function muka(s) { const g = new T.ShapeGeometry(s), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + 0.5, p.getY(i) / 1.36 + 0.5); return g; }

  const logam = () => new T.MeshStandardMaterial({ color: 0xcfd6de, metalness: 1, roughness: 0.22 });
  const cincinBaru = (r, tebal) => new T.Mesh(new T.TorusGeometry(r, tebal, 14, 40), logam());
  // satu lembar: s = slot 0..3; isinya diganti tiap ganti halaman
  function buat(s) {
    const b = bentuk(0), grup = new T.Group();
    b.holes.push(new T.Shape().absarc(0, 0.6, 0.045, 0, Math.PI * 2, true));
    const badan = new T.Mesh(new T.ExtrudeGeometry(b, { depth: 0.012, bevelEnabled: false }), new T.MeshStandardMaterial({ color: 0x8a909a, roughness: 0.9 })); badan.position.z = -0.006;
    const depanM = new T.Mesh(muka(b), new T.MeshBasicMaterial()); depanM.position.z = 0.008;
    const punggung = new T.Mesh(muka(b), new T.MeshBasicMaterial({ map: belakang() })); punggung.position.z = -0.008; punggung.rotation.y = Math.PI;
    const lubang = cincinBaru(0.052, 0.012); lubang.position.set(0, 0.6, 0.012);
    const L = 0.74 + s * 0.045; // tiap lembar punya ring sendiri, panjangnya beda
    const ring = cincinBaru(0.04, 0.009); ring.position.set(0, (L + 0.58) / 2, 0); ring.scale.y = (L - 0.54) / 0.08; ring.rotation.y = 1.1;
    grup.add(badan, depanM, punggung, lubang, ring); rig.add(grup);
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0, -0.68, 0).enabledTranslations(true, true, false).enabledRotations(false, false, true).setLinearDamping(0.2).setAngularDamping(0.5).setCanSleep(false));
    world.createCollider(R.ColliderDesc.cuboid(0.5, 0.68, 0.02).setCollisionGroups(0), body); // lembar tidak saling dorong
    return { s, grup, depanM, badan, body, z: 0, L, d: null, yaw: 0, vyaw: 0, diputar: 0 };
  }
  const nomor = (g) => halaman * 4 + g.s;
  function isi(g) {
    const d = (g.d = data[nomor(g)] || null);
    const pasang = (img) => { if (g.d !== d) return; g.depanM.material.map?.dispose(); g.depanM.material.map = depan(d, img); g.depanM.material.needsUpdate = true; wake(); };
    const src = d && (d.gambar || potret[d.asli]);
    pasang(gambarLama.get(src));
    if (src && !gambarLama.has(src)) { const img = new Image(); img.crossOrigin = "anonymous"; img.onload = () => { gambarLama.set(src, img); pasang(img); }; img.src = src; }
  }
  const q = (a) => ({ x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) });
  function susun() {
    W = list.clientWidth; H = list.clientHeight; if (!W || !H || !renderer) return;
    ppu = Math.max(110, Math.min(230, (H - 300) / 1.65));
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(W, H, false);
    cam.aspect = W / H; cam.position.set(0, 0, H / ppu / 2 / Math.tan((15 * Math.PI) / 180)); cam.updateProjectionMatrix();
    const atas = H / ppu / 2; gy = atas - 120 / ppu; puncak = atas + 3; phi = vphi = 0;
    rantai.clear();
    for (let k = 0, n = Math.floor((puncak - gy - 0.2) / 0.1); k < n; k++) { const m = cincinBaru(0.05, 0.013); m.position.y = -(k + 0.5) * 0.1; m.scale.y = 1.4; m.rotation.y = k % 2 ? 1.35 : 0.2; rantai.add(m); }
    rantai.position.set(0, puncak, 0);
    gantung ||= world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
    gantung.setTranslation({ x: 0, y: gy, z: 0 }, true);
    tags.forEach((g) => {
      if (g.sendi) world.removeImpulseJoint(g.sendi, true);
      g.body.setTranslation({ x: 0, y: gy - g.L, z: 0 }, true); g.body.setRotation(q(0), true);
      g.sendi = world.createImpulseJoint(R.JointData.spherical({ x: 0, y: 0, z: 0 }, { x: 0, y: g.L, z: 0 }), gantung, g.body, true);
    });
    wake();
  }
  // Gravitasi yang menentukan pose: semua lembar jatuh lurus, hanya selisih kecil supaya tepinya terlihat.
  const MIRING = [0, -0.055, 0.065, -0.1];
  function langkah() {
    t += 1 / 60;
    const panjang = puncak - gy;
    if (tekan?.rantai) { const x = tekan.x3 ?? 0, baru = Math.max(-0.3, Math.min(0.3, Math.asin(Math.max(-1, Math.min(1, x / panjang))))); vphi = (baru - phi) * 60 * 0.4; phi += (baru - phi) * 0.4; }
    else { vphi += (-(9.81 / panjang) * Math.sin(phi) - 0.5 * vphi) / 60; phi += vphi / 60; } // bandul rantai
    gantung.setNextKinematicTranslation({ x: Math.sin(phi) * panjang, y: puncak - Math.cos(phi) * panjang, z: 0 });
    for (const g of tags) {
      const b = g.body, lapis = urut.indexOf(g.s), m = b.mass();
      const angin = still.matches ? 0 : Math.sin(t * (0.9 + g.s * 0.37) + g.s * 2.1) * 0.018;
      b.applyTorqueImpulse({ x: 0, y: 0, z: ((MIRING[lapis] + angin) * m * 9.81 * g.L) / 60 }, true);
      // putaran kertas: bebas saat diseret, lalu pelan-pelan kembali menghadap depan
      if (tekan?.g !== g) {
        g.yaw += g.vyaw / 60; g.vyaw *= 0.965;
        if (t - g.diputar > 2.5) { const depanLagi = Math.round(g.yaw / (2 * Math.PI)) * 2 * Math.PI; g.yaw += (depanLagi - g.yaw) * 0.03; }
      }
    }
    world.step();
  }
  function frame(now) {
    raf = 0; const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60; sisa += dt; last = now;
    for (; sisa >= 1 / 60; sisa -= 1 / 60) if (!jeda && !baca) langkah(); // saat dibaca: fisika beku
    tb += ((baca ? 1 : 0) - tb) * (still.matches ? 1 : Math.min(1, dt * 7));
    const a = gantung.translation();
    cincin.position.set(a.x, a.y + 0.1, 0); rantai.rotation.z = Math.atan2(a.x, puncak - a.y);
    const fokusG = baca || tags.find((g) => g === terakhir);
    let bergerak = false;
    for (const g of tags) {
      const lapis = urut.indexOf(g.s), zt = -lapis * 0.09, p = g.body.translation(), r = g.body.rotation();
      g.z += (zt - g.z) * Math.min(1, dt * 7); if (Math.abs(zt - g.z) > 0.002) bergerak = true;
      const angin = still.matches || baca ? 0 : Math.sin(t * (0.7 + g.s * 0.19) + g.s) * 0.07;
      let sudut = 2 * Math.atan2(r.z, r.w), x = p.x, y = p.y;
      if (g === fokusG) { // yang dibaca diluruskan, tetap tergantung di ring-nya
        sudut *= 1 - tb; x += (a.x - x) * tb; y += (a.y - g.L - y) * tb;
      }
      const putar = g.yaw + angin * (1 - tb);
      g.grup.position.set(x + Math.abs(zt - g.z) * (g.s % 2 ? 3 : -3), y, g.z + Math.abs(Math.sin(putar)) * 0.55);
      g.grup.rotation.set(0, putar, sudut, "ZYX");
      // cahaya datang dari depan: makin dimiringkan makin gelap
      const cahaya = 0.14 + 0.86 * Math.max(0, Math.cos(putar)) ** 3;
      g.depanM.material.color.setScalar((lapis ? 0.8 - lapis * 0.09 : 0.95) * cahaya * (g === fokusG ? 1 : 1 - tb * 0.65));
      g.badan.material.color.setHex(0x8a909a).multiplyScalar(cahaya);
    }
    // zoom: seluruh rangkaian (rantai, ring, semua lembar) ikut turun dan mendekat bersama
    if (fokusG) {
      const tinggi = fokusG.L + 0.68, lihat = 2 * cam.position.z * Math.tan((15 * Math.PI) / 180);
      const k = 1 + ((lihat * 0.76) / tinggi - 1) * tb;
      rig.scale.setScalar(k);
      rig.position.set(-a.x * k * tb, -(a.y - tinggi / 2 + 0.1) * k * tb, 0);
    }
    pin.classList.toggle("baca", !!baca);
    renderer.render(scene, cam);
    if (visible && !document.hidden && (!jeda || tekan || bergerak || Math.abs(tb - (baca ? 1 : 0)) > 0.002)) wake(); else last = 0;
  }
  function wake() { if (!raf && visible && renderer) raf = requestAnimationFrame(frame); }
  function pilih(g) { // ke paling depan; yang tadinya depan jadi urutan kedua
    urut = [g.s, ...urut.filter((s) => s !== g.s)];
    g.yaw = g.vyaw = 0;
    if (g.d) { baca = terakhir = g; pin.querySelector(".ginfo h3").textContent = g.d.nama; pin.querySelector(".ginfo p").textContent = g.d.teks; }
    wake();
  }
  const tutup = () => { baca = null; wake(); };
  let jamNotif;
  function notif() {
    const a = halaman * 4 + 1, z = Math.min(data.length, a + 3), el = pin.querySelector(".gnotif");
    el.textContent = z > a ? `Lembar ${a}–${z} baru dimuat` : `Lembar ${a} baru dimuat`;
    el.classList.remove("on"); void el.offsetWidth; el.classList.add("on");
    clearTimeout(jamNotif); jamNotif = setTimeout(() => el.classList.remove("on"), 3200);
  }

  // ---------- sentuh, tarik, ketuk ----------
  function sinar(e) {
    const b = canvas.getBoundingClientRect(), ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), cam); return ray;
  }
  const kena = (e) => { const hit = sinar(e).intersectObjects(tags.map((g) => g.grup))[0]; return hit && tags.find((g) => g.grup === hit.object.parent); };
  const titik = (e) => sinar(e).ray.intersectPlane(new T.Plane(new T.Vector3(0, 0, 1), 0), new T.Vector3());
  canvas.addEventListener("pointerdown", (e) => {
    if (!renderer) return;
    const p = titik(e), a = gantung.translation();
    const diRantai = !baca && p.y > a.y - 0.02 && Math.abs(p.x - a.x * ((puncak - p.y) / (puncak - a.y))) < 0.3;
    tekan = { x: e.clientX, y: e.clientY, px: e.clientX, rantai: diRantai, x3: a.x, g: diRantai ? null : kena(e) };
    canvas.setPointerCapture(e.pointerId); wake();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!renderer) return;
    if (!tekan) { if (e.pointerType === "mouse") canvas.style.cursor = kena(e) ? "pointer" : ""; return; }
    if (Math.hypot(e.clientX - tekan.x, e.clientY - tekan.y) > 8) tekan.geser = true;
    const dx = e.clientX - tekan.px; tekan.px = e.clientX;
    if (tekan.rantai) { const p = titik(e); tekan.x3 = p.x * ((puncak - gy) / Math.max(1, puncak - p.y)); }
    else if (tekan.g && tekan.geser) { const g = tekan.g; g.yaw += dx * 0.012; g.vyaw = dx * 0.4; g.diputar = t; if (baca) g.diputar = t + 1e9; }
    wake();
  });
  canvas.addEventListener("pointerup", (e) => {
    const h = tekan; tekan = null; wake(); if (!h || h.rantai || h.geser) return;
    const g = kena(e);
    if (!baca) { if (g) pilih(g); }
    else if (g !== baca) tutup();
    else if (baca.d.url) links[nomor(baca)].click(); // ketuk lagi lembar yang dibaca: buka alamatnya
  });
  canvas.addEventListener("pointercancel", () => (tekan = null));
  addEventListener("pointerdown", (e) => { if (baca && e.target !== canvas) tutup(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape") tutup(); });
  addEventListener("scroll", () => { if (baca && Math.abs(section.getBoundingClientRect().top + innerHeight * 0.3) > innerHeight) tutup(); }, { passive: true });
  links.forEach((a, i) => a.addEventListener("focus", () => {
    if (!renderer || !a.matches(":focus-visible")) return;
    if (Math.floor(i / 4) !== halaman) muatHalaman(Math.floor(i / 4));
    pilih(tags[i % 4]);
  }));
  function muatHalaman(h) { baca = null; tb = 0; halaman = h; urut = [0, 1, 2, 3]; tags.forEach((g) => { isi(g); g.body.applyTorqueImpulse({ x: 0, y: 0, z: (g.s - 1.5) * 0.03 }, true); }); notif(); wake(); }
  pin.querySelector(".gkendali").onclick = (e) => {
    const aksi = e.target.dataset.a; if (!aksi || !renderer) return;
    if (aksi === "jeda") { jeda = !jeda; e.target.textContent = jeda ? "Resume Physics" : "Pause Physics"; }
    else if (aksi === "lagi") muatHalaman((halaman + 1) % Math.ceil(data.length / 4));
    else { urut.sort(() => Math.random() - 0.5); tags.forEach((g) => g.body.applyTorqueImpulse({ x: 0, y: 0, z: (Math.random() - 0.5) * 0.3 }, true)); }
    wake();
  };

  let dimuat = false;
  async function muat() {
    if (dimuat) return; dimuat = true;
    await new Promise((ok, no) => { const s = document.createElement("script"); s.src = "vendor/tag3d.min.js"; s.onload = ok; s.onerror = no; document.head.append(s); });
    T = window.Tag3D; R = T.RAPIER; await R.init(); await document.fonts.load('600 40px "DM Sans"').catch(() => {});
    const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    scene = new T.Scene(); cam = new T.PerspectiveCamera(30, 1, 0.1, 100);
    scene.environment = new T.PMREMGenerator(r).fromScene(new T.RoomEnvironment(), 0.04).texture;
    const lampu = new T.DirectionalLight(0xbfd4ff, 2); lampu.position.set(3, 4, 2);
    scene.add(lampu, new T.AmbientLight(0xffffff, 0.3));
    world = new R.World({ x: 0, y: -9.81, z: 0 }); world.timestep = 1 / 60;
    potret = await fetch("assets/tangkapan/index.json", { cache: "no-cache" }).then((x) => x.json()).catch(() => ({}));
    cincin = cincinBaru(0.13, 0.018); rantai = new T.Group(); rig = new T.Group(); rig.add(cincin, rantai); scene.add(rig);
    tags = [0, 1, 2, 3].map(buat); tags.forEach(isi);
    renderer = r; susun(); r.compile(scene, cam); // shader disiapkan sekarang, bukan saat pertama terlihat
  }

  muat().catch(gagal).finally(() => window.aset?.lapor("tag", 1)); // disiapkan selama intro

  // saat section ini memenuhi layar, elemen di atas naik dan elemen di bawah turun menjauh
  function gulir() {
    const h = innerHeight, r = section.getBoundingClientRect();
    const hadir = section.offsetParent ? Math.max(0, Math.min(1, Math.min((h - r.top) / h, r.bottom / h))) : 0;
    const jauh = still.matches ? 0 : Math.max(0, Math.min(1, (hadir - 0.45) / 0.5));
    for (const [sel, arah] of [["#works", -1], [".nav", -1], ["#about", 1]]) {
      const el = document.querySelector(sel);
      el.style.translate = jauh ? `0 ${arah * jauh * (sel === ".nav" ? 110 : 28)}${sel === ".nav" ? "%" : "vh"}` : "";
      el.style.filter = jauh ? `opacity(${1 - jauh})` : "";
    }
  }
  addEventListener("scroll", gulir, { passive: true });
  addEventListener("resize", () => { susun(); gulir(); });
  addEventListener("hashchange", () => requestAnimationFrame(gulir));
  document.addEventListener("visibilitychange", wake);
  new IntersectionObserver(([e]) => { if (e.isIntersecting) muat().catch(gagal); }, { rootMargin: "100% 0px" }).observe(section);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { last = 0; wake(); } }).observe(section);
};
