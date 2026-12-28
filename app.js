// Isi halaman dibaca dari config.json (setelan kamu) dan data.json (hasil ekstraksi GitHub).
"use strict";
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const safeUrl = (u) => (/^(https?:|mailto:)/i.test(u) ? esc(u) : "#");
const date = (t) => new Date(t).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
let cfg = {}, db = { repos: [] }, repos = [], lastScroll = 0;

// tema
const themeBtn = $("#theme");
function setTheme(t) { document.documentElement.dataset.theme = t; themeBtn.textContent = t === "dark" ? "Light" : "Dark"; themeBtn.setAttribute("aria-label", t === "dark" ? "Ganti ke tema terang" : "Ganti ke tema gelap"); }
setTheme(document.documentElement.dataset.theme || "dark");
themeBtn.onclick = () => { const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; window.tema.simpan(t); setTheme(t); };
window.tema.ikuti(setTheme); // temaawal "default": ikut berubah saat tema perangkat berubah
// intro hanya sekali per kunjungan
try { if (sessionStorage.getItem("intro")) document.documentElement.classList.add("seen"); sessionStorage.setItem("intro", "1"); } catch {}
$("#intro").onclick = () => document.documentElement.classList.add("seen");
$("#year").textContent = new Date().getFullYear();

// README: ubah ke HTML lalu saring dengan daftar izin
const TAGS = new Set("a b blockquote br code del details div em h1 h2 h3 h4 h5 h6 hr i img input kbd li ol p pre s span strong sub summary sup table tbody td th thead tr ul".split(" "));
const DROP = new Set("script style iframe object embed form svg math template noscript".split(" "));
const ATTRS = new Set("href src alt title width height align colspan rowspan open type checked disabled".split(" "));
function readme(repo) {
  const raw = `https://raw.githubusercontent.com/${db.akun}/${repo.name}/HEAD/`, blob = `https://github.com/${db.akun}/${repo.name}/blob/HEAD/`;
  const doc = new DOMParser().parseFromString(marked.parse(repo.readme || ""), "text/html"); // dokumen mati: tidak ada yang dijalankan
  doc.body.querySelectorAll("*").forEach((el) => {
    const tag = el.localName;
    if (DROP.has(tag)) return el.remove();
    if (!TAGS.has(tag) || (tag === "input" && el.getAttribute("type") !== "checkbox")) return el.replaceWith(...el.childNodes);
    [...el.attributes].forEach((a) => { if (!ATTRS.has(a.name)) el.removeAttribute(a.name); });
    for (const name of ["href", "src"]) {
      const v = el.getAttribute(name); if (v === null) continue;
      let u; try { u = new URL(v, name === "src" ? raw : blob); } catch { u = null; }
      if (v.startsWith("#") || !u || !/^(https?|mailto):$/.test(u.protocol)) el.removeAttribute(name); else el.setAttribute(name, u.href);
    }
    if (tag === "img") el.setAttribute("loading", "lazy");
    if (tag === "input") el.setAttribute("disabled", "");
  });
  return doc.body;
}

// menerima "2001-08-17", "17/08/2001", "2021-03", atau "2021"
function tanggal(v) {
  const s = String(v ?? "").trim(); let y, m, h, x;
  if ((x = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/))) [, h, m, y] = x;
  else if ((x = s.match(/^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/))) [, y, m, h] = x;
  else return null;
  const d = new Date(+y, (+m || 1) - 1, +h || 1);
  if (d > new Date() || d.getMonth() !== (+m || 1) - 1) return null;
  const dd = (n) => String(n).padStart(2, "0");
  return { d, teks: h ? `${dd(h)} / ${dd(m)} / ${y}` : m ? `${dd(m)} / ${y}` : y };
}
function selisihTahun(d) {
  const n = new Date();
  return n.getFullYear() - d.getFullYear() - (n < new Date(n.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0);
}

const langs = (r) => Object.entries(r.bahasa && Object.keys(r.bahasa).length ? r.bahasa : r.language ? { [r.language]: 1 } : {}).sort((a, b) => b[1] - a[1]);
// status dari config.json > statusRepo; kalau kosong, dilihat dari kapan terakhir diubah
const status = (r) => cfg.statusRepo?.[r.name] || (Date.now() - new Date(r.pushed_at) < 90 * 864e5 ? "IN DEVELOPMENT" : "ARCHIVED");
const pad = (n) => String(n).padStart(3, "0");

function plate(r, i) {
  const shot = [...readme(r).querySelectorAll("img[src]")].find((im) => !/shields\.io|badge|actions\/workflows/i.test(im.src));
  const l = langs(r);
  return `<div class="plate"><span class="index">PROJECT <span class="flux">${pad(i + 1)}</span></span><b aria-hidden="true">${esc(r.name[0].toUpperCase())}</b>
    <div class="ratio" aria-hidden="true">${l.map(([, n]) => `<i style="flex:${Number(n) || 1}"></i>`).join("")}</div>
    ${shot ? `<img src="${safeUrl(shot.src)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</div>`;
}
const card = (r) => { const i = repos.indexOf(r); return `<a class="work" href="#/project/${encodeURIComponent(r.name)}">${plate(r, i)}
  <h3>${esc(r.name.replace(/-+$/, ""))}</h3><p>${esc(r.description?.trim() || "Belum ada deskripsi.")}</p>
  <div class="meta"><span>${esc(langs(r).slice(0, 3).map(([n]) => n).join(", ") || "Dokumentasi")} · ${new Date(r.pushed_at).getFullYear()}</span><span class="status">${esc(status(r))}</span></div></a>`; };

function home() {
  $("#worklist").innerHTML = repos.length ? repos.map(card).join("") : `<p class="note">Belum ada repo. Jalankan “node scripts/ambil-data.mjs”.</p>`;
  $("#bio").textContent = cfg.deskripsi || db.user?.bio || "";
  // angka di About; isi "tanggalLahir" dan "mulaiEngineering" di config.json
  const lahir = tanggal(cfg.tanggalLahir), mulai = tanggal(cfg.mulaiEngineering);
  const dua = (n) => (n == null ? "––" : String(n).padStart(2, "0"));
  $("#stats").innerHTML = [["Umur", lahir && selisihTahun(lahir.d), "tahun"], ["Pengalaman engineering", mulai && selisihTahun(mulai.d), "tahun"], ["Repo publik", repos.length, ""]]
    .map(([label, n, satuan]) => `<div class="stat"><p><span class="flux">${dua(n)}</span>${satuan && n != null ? `<small>${satuan}</small>` : ""}</p><h3>${label}</h3></div>`).join("");
  const facts = { Lokasi: cfg.lokasi || db.user?.location, "Tanggal lahir": lahir && lahir.teks, "Engineer sejak": mulai && mulai.teks, Keahlian: (cfg.keahlian || []).join(", "), ...cfg.metadata };
  const rows = Object.entries(facts).filter(([, v]) => v !== "" && v != null).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`);
  // "nomor" di config.json, tepat setelah Fokus; kosong = "-". Animasinya sama dengan baris lain.
  const fokus = rows.findIndex((h) => h.startsWith("<dt>Fokus</dt>"));
  rows.splice(fokus < 0 ? rows.length : fokus + 1, 0, `<dt>Nomor</dt><dd>${esc(String(cfg.nomor ?? "").trim() || "-")}</dd>`);
  $("#facts").innerHTML = rows.join("");
  // deskripsi di bawah judul bagian; kosongkan di config.json untuk menyembunyikannya
  document.querySelectorAll("[data-ket]").forEach((el) => { el.textContent = String(cfg[el.dataset.ket] ?? "").trim(); el.hidden = !el.textContent; });
  tautan(cfg);
  galeri(repos.map((r) => ({
    name: r.name, title: r.name.replace(/-+$/, ""), desc: r.description?.trim() || "Belum ada deskripsi.",
    lang: langs(r)[0]?.[0] || "Dokumentasi", year: new Date(r.pushed_at).getFullYear(), status: status(r),
    img: [...readme(r).querySelectorAll("img[src]")].find((im) => !/shields\.io|badge|actions\/workflows/i.test(im.src))?.src,
    href: `#/project/${encodeURIComponent(r.name)}`,
  })));
  const log = repos.flatMap((r) => (r.commit?.length ? r.commit : [{ pesan: "Pembaruan terakhir", tanggal: r.pushed_at, url: r.html_url }]).map((c) => ({ ...c, r }))).sort((a, b) => b.tanggal.localeCompare(a.tanggal)).slice(0, 8);
  $("#loglist").innerHTML = log.map((c) => `<li><small>${date(c.tanggal)} · ${esc(status(c.r))}</small><a href="${safeUrl(c.url)}">${esc(c.pesan)}</a><small>${esc(c.r.name)}</small></li>`).join("");
  if (db.diambil) $("#stamp").textContent = `Data GitHub diambil ${date(db.diambil)}, diperbarui tiap ${Math.max(1, Number(cfg.perbaruiTiapHari) || 3)} hari.`;
  const others = Object.entries({ GitHub: cfg.github, ...cfg.tautan }).filter(([, u]) => u);
  const anchors = others.map(([n, u]) => `<a href="${safeUrl(u)}">${esc(n)}</a>`).join("");
  $("#links").innerHTML = (cfg.email ? `<a class="cta" href="mailto:${esc(cfg.email)}">SEND AN EMAIL</a>` : "") + anchors + (cfg.email ? `<span class="mail">${esc(cfg.email)}</span>` : "");
  $("#footlinks").innerHTML = `<a href="#works">Works</a><a href="#tautan">Links</a><a href="#about">About</a><a href="#contact">Contact</a>` + anchors;
  reveal(document.body);
  flux(document.body);
}

function detail(r) {
  const i = repos.indexOf(r), k = cfg.studiKasus?.[r.name] || {}, l = langs(r), total = l.reduce((a, [, n]) => a + Number(n), 0);
  const block = (title, html) => (html ? `<section><h2>${title}</h2>${html}</section>` : "");
  const text = (v) => (Array.isArray(v) ? `<ul class="readme">${v.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : v ? `<p class="readme">${esc(v)}</p>` : "");
  const related = repos.filter((x) => x !== r).sort((a, b) => (b.language === r.language) - (a.language === r.language)).slice(0, 2);
  const el = $("#detail");
  el.innerHTML = `<a class="back" href="#works">Back to Selected Works</a>
    <h1>${esc(r.name.replace(/-+$/, ""))}</h1><p class="status">${esc(status(r))}</p>${plate(r, i)}
    ${block("Overview", text(k.ringkasan || r.description?.trim()))}
    ${block("Design &amp; engineering approach", text(k.pendekatan))}
    ${block("Architecture &amp; implementation", text(k.arsitektur) + (l.length && r.bahasa ? `<p class="note">${l.map(([n, v]) => `${esc(n)} ${((v / total) * 100).toFixed(1)}%`).join(", ")}</p>` : ""))}
    ${block("Key features", text(k.fitur))}
    ${block("Challenges and decisions", text(k.tantangan))}
    <section><h2>Documentation</h2><div class="readme" id="doc"></div></section>
    ${block("Current status", `<p class="readme">${esc(status(r))}, terakhir diubah ${date(r.pushed_at)}.</p><p class="actions" style="margin-top:20px"><a href="${safeUrl(r.html_url)}">Buka repository</a>${r.homepage ? `<a href="${safeUrl(r.homepage)}">Lihat demo</a>` : ""}</p>`)}
    ${block("Related projects", related.length ? `<div class="works">${related.map(card).join("")}</div>` : "")}
    <section><a class="back" href="#works">Back to Selected Works</a></section>`;
  const body = readme(r);
  $("#doc").append(...(body.childNodes.length ? body.childNodes : ["Repo ini belum punya README."]));
  reveal(el);
  flux(el);
}

let inDetail = false;
function route() {
  const m = location.hash.match(/^#\/project\/(.+)$/);
  let r; try { r = m && repos.find((x) => x.name === decodeURIComponent(m[1])); } catch {}
  if (r && !inDetail) lastScroll = scrollY;
  const leaving = inDetail && !r; inDetail = !!r;
  $("#home").hidden = !!r; $("#detail").hidden = !r;
  document.title = r ? `${r.name} · Iky` : "Iky · Engineer & Architect";
  if (r) { detail(r); scrollTo({ top: 0, behavior: "instant" }); $("#main").focus({ preventScroll: true }); }
  else if (leaving) { const id = location.hash.slice(1); id === "works" && lastScroll ? scrollTo({ top: lastScroll, behavior: "instant" }) : document.getElementById(id)?.scrollIntoView({ behavior: "instant" }); }
}

// penanda bagian aktif di menu
const spy = new IntersectionObserver((list) => list.forEach((e) => { if (!e.isIntersecting) return; document.querySelectorAll(".nav nav a").forEach((a) => (a.getAttribute("href") === "#" + e.target.id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"))); }), { rootMargin: "-40% 0px -55% 0px" });
document.querySelectorAll("#home section").forEach((s) => spy.observe(s));

(async () => {
  try {
    const read = async (f) => { const r = await fetch(f, { cache: "no-cache" }); if (!r.ok) throw Error(f); return r.json(); };
    [cfg, db] = window.__DATA || (await Promise.all([read("config.json"), read("data.json")]));
    repos = db.repos.filter((r) => !(cfg.sembunyikanRepo || []).includes(r.name));
    home(); addEventListener("hashchange", route); route();
    if (location.hash && !location.hash.startsWith("#/")) document.querySelector(location.hash)?.scrollIntoView();
  } catch (e) {
    console.warn(e);
    $("#worklist").innerHTML = `<p class="note">Data belum bisa dibaca. Buka lewat server (python3 -m http.server), bukan langsung dari file.</p>`;
  }
})();
