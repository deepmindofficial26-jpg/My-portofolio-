const $ = (s) => document.querySelector(s); // alat cari satu benda di halaman
const aman = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`); // bikin tulisan jinak, tidak jadi kode
const linkAman = (u) => /^(https?:|mailto:)/.test(u) ? aman(u) : "#"; // hanya alamat yang wajar
let cfg, user, akun, repos = [], kacaList = []; // kotak penyimpan data
const gelap = () => document.documentElement.dataset.tema === "gelap"; // lagi gelap atau tidak?

const antre = new Set(); // daftar tunggu yang mau diberi kaca
let sibuk = false; // apakah antrean sedang jalan

function buatKaca(el) { // buat satu kaca
    const g = LiquidGlass.create({ // buat kaca dengan setelan standar pustaka
      element: el, // tempel di benda ini
      width: "auto", height: "auto", // ukuran ikut isinya
      radius: el.matches(".tombol") ? 999 : 24, // tombol bulat, kotak agak bulat
      blur: 2, fallbackBlur: 5, // TIDAK pakai buram sama sekali
      appearance: gelap() ? "dark" : "light", // ikut tema
      refraction: 56, // bengkokan di tepi dibuat kuat (bawaan 26)
      bezel: 30, // tepi lengkung dibuat lebar
      ior: 1.9, // kaca lebih "padat", cahaya makin belok
      thickness: 34, // kaca lebih tebal (bawaan 18)
      dispersion: 0, // pelangi tipis, batasnya 0 sampai 0.4
      aberration: 0, // geser merah dan biru, batasnya 0 sampai 12
      chrome: 0, // pantulan logam di tepi, batasnya 0 sampai 1.5
      press: false, // tidak membal saat ditekan
      touchGlow: 0, // tidak ada cahaya yang mengikuti jari
    }); // selesai membuat
    kacaList.push({ el, g }); // catat supaya bisa diubah nanti
} // selesai fungsi

function lepasKaca(el) { // copot kaca biar HP tidak capek
  antre.delete(el); // keluarkan dari antrean
  kacaList = kacaList.filter((k) => k.el !== el || (k.g.destroy(), false)); // hancurkan kacanya
} // selesai fungsi

function giliran() { // pasang satu kaca tiap satu gambar layar, supaya tidak macet
  const el = antre.values().next().value; // ambil yang paling depan
  if (!el) return (sibuk = false); // antrean habis
  antre.delete(el); // keluarkan
  if (el.isConnected && !el.classList.contains("liquid-glass")) buatKaca(el); // pasang kalau belum ada
  requestAnimationFrame(giliran); // lanjut berikutnya
} // selesai fungsi

const mata = new IntersectionObserver((daftar) => { // mengawasi benda mana yang kelihatan
  daftar.forEach(({ target, isIntersecting }) => { // periksa satu satu
    if (isIntersecting) antre.add(target); else lepasKaca(target); // terlihat: antre, jauh: copot
  }); // selesai periksa
  if (!sibuk && antre.size) { sibuk = true; requestAnimationFrame(giliran); } // jalankan antrean
}, { rootMargin: "120px" }); // mulai sedikit sebelum masuk layar

function pasangKaca() { // daftarkan semua yang bertanda "kaca"
  kacaList.filter((k) => !k.el.isConnected).forEach((k) => { mata.unobserve(k.el); lepasKaca(k.el); }); // bersihkan halaman lama
  document.querySelectorAll(".kaca").forEach((el) => mata.observe(el)); // awasi
} // selesai fungsi

const mataGambar = new IntersectionObserver((daftar) => daftar.forEach((d) => { // gambar kartu dicari saat hampir terlihat
  if (d.isIntersecting) { mataGambar.unobserve(d.target); isiGambar(d.target); } // cukup sekali
}), { rootMargin: "200px" }); // sedikit lebih awal

function aturTema(t) { // ganti terang atau gelap
  document.documentElement.dataset.tema = t; // pasang tanda tema
  $("#tema").textContent = t === "gelap" ? "Mode terang" : "Mode gelap"; // ganti tulisan tombol
  try { localStorage.setItem("tema", t); } catch {} // ingat pilihan
  kacaList.forEach((k) => k.g.set({ appearance: t === "gelap" ? "dark" : "light" })); // kaca ikut berubah
} // selesai fungsi

function bacaReadme(nama) { // ambil README dari database
  const dasar = `https://raw.githubusercontent.com/${akun}/${nama}/HEAD/`; // alamat untuk gambar di README
  return { teks: repos.find((r) => r.name === nama)?.readme || "", dasar }; // isinya
} // selesai fungsi

function htmlReadme({ teks, dasar }) { // ubah README jadi tampilan aman
  const kotak = document.createElement("div"); // kotak sementara
  kotak.innerHTML = DOMPurify.sanitize(marked.parse(teks), { FORBID_TAGS: ["style", "form"] }); // ubah lalu bersihkan
  kotak.querySelectorAll("img[src]").forEach((i) => { i.src = new URL(i.getAttribute("src"), dasar).href; }); // betulkan alamat gambar
  kotak.querySelectorAll("a[href]").forEach((a) => { // betulkan alamat tautan
    const h = a.getAttribute("href"); // baca alamatnya
    if (h.startsWith("#")) return; // lompatan dalam README diurus hias.js
    a.href = new URL(h, `https://github.com/${akun}/${dasar.split("/")[4]}/blob/HEAD/`).href; // arahkan ke GitHub
  }); // selesai tautan
  kotak.querySelectorAll("img").forEach((i) => { i.loading = "lazy"; i.decoding = "async"; }); // gambar dimuat saat perlu
  return kotak; // kasih kotaknya
} // selesai fungsi

async function isiGambar(el) { // cari gambar kecil untuk satu kartu
  const gbr = [...htmlReadme(bacaReadme(el.dataset.repo)).querySelectorAll("img")].find((i) => !/shields\.io|badge/i.test(i.src)); // gambar pertama yang bukan lencana
  if (!gbr) return; // tidak ada, biarkan ikon kosong
  const baru = new Image(); // siapkan gambar
  baru.className = "gambar"; // beri baju
  baru.alt = `Pratinjau ${el.dataset.repo}`; // keterangan untuk pembaca layar
  baru.onload = () => el.replaceWith(baru); // kalau berhasil dimuat, tukar
  baru.src = gbr.src; // mulai muat
} // selesai fungsi

function beranda() { // gambar halaman utama
  const bahasa = {}; // hitungan bahasa
  repos.forEach((r) => { if (r.language) bahasa[r.language] = (bahasa[r.language] || 0) + 1; }); // hitung tiap bahasa
  const tautan = Object.entries({ GitHub: cfg.github, Email: cfg.email && `mailto:${cfg.email}`, ...cfg.tautan }).filter(([, u]) => u); // tautan yang terisi saja
  const data = { Lokasi: cfg.lokasi || user.location, "Repo publik": repos.length, Pengikut: user.followers, ...cfg.metadata }; // data yang dipamerkan
  $("#isi").innerHTML = ` 
    <header class="kaca panel profil"><img class="foto" src="${aman(user.avatar_url)}" alt="Foto profil"><div>
      <h1>${aman(cfg.nama || user.name || akun)}</h1><p>${aman(cfg.jabatan)}</p><p>${aman(cfg.deskripsi || user.bio)}</p>
      <div class="baris">${tautan.map(([n, u]) => `<a class="kaca tombol" href="${linkAman(u)}">${aman(n)}</a>`).join("")}</div></div></header>
    <section class="kaca panel"><h2>Tentang</h2><dl>${Object.entries(data).filter(([, v]) => v !== "" && v != null).map(([k, v]) => `<dt>${aman(k)}</dt><dd>${aman(v)}</dd>`).join("")}</dl></section>
    <section class="kaca panel"><h2>Bahasa dan keahlian</h2><div class="baris">${(cfg.keahlian || []).map((k) => `<span class="kaca tombol">${aman(k)}</span>`).join("")}</div>
      <div class="pita">${Object.entries(bahasa).map(([b, n]) => `<i style="flex:${n};--w:${warna(b)}" title="${aman(b)}"></i>`).join("")}</div>
      <p>Dari repo: ${Object.entries(bahasa).sort((a, b) => b[1] - a[1]).map(([b, n]) => `${aman(b)} (${n})`).join(", ") || "belum ada"}</p></section>
    <section class="panel"><h2>Proyek</h2><div class="kisi">${repos.map((r) => `
      <a class="kaca kartu" href="#/proyek/${encodeURIComponent(r.name)}">
        <div class="gambar kosong" data-repo="${aman(r.name)}"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 5h18v14H3zM3 17l5-5 4 4M14 14l2-2 5 5M4 4l16 16"/></svg><small>Gambar tidak tersedia</small></div>
        <h3>${aman(r.name)}</h3><p>${aman(r.description || "Belum ada deskripsi.")}</p><div class="kaki">${r.language ? `<span><i class="titik" style="--w:${warna(r.language)}"></i>${aman(r.language)}</span>` : ""}<span>★ ${r.stargazers_count}</span><span>${new Date(r.pushed_at).toLocaleDateString("id-ID", { month: "short", year: "numeric" })}</span></div></a>`).join("")}</div></section>`; // selesai menyusun tampilan
  document.querySelectorAll("[data-repo]").forEach((el) => mataGambar.observe(el)); // gambar menyusul saat terlihat
} // selesai fungsi

async function proyek(nama) { // gambar halaman satu proyek
  const r = repos.find((x) => x.name === nama); // cari repo itu
  if (!r) return beranda(); // tidak ada, pulang
  $("#isi").innerHTML = `<header class="buram panel"><h2>${aman(r.name)}</h2><p>${aman(r.description)}</p>
    <dl><dt>Bahasa</dt><dd>${aman(r.language || "-")}</dd><dt>Bintang</dt><dd>${r.stargazers_count}</dd><dt>Diperbarui</dt><dd>${new Date(r.pushed_at).toLocaleDateString("id-ID")}</dd></dl></header>
    <div class="baris"><a class="kaca tombol" href="#/">Kembali</a><a class="kaca tombol" href="${linkAman(r.html_url)}">Buka di GitHub</a>${r.homepage ? `<a class="kaca tombol" href="${linkAman(r.homepage)}">Lihat demo</a>` : ""}</div>
    <article class="buram panel readme" id="readme">Memuat README…</article>`; // selesai menyusun
  pasangKaca(); // pasang kaca
  const isi = htmlReadme(bacaReadme(r.name)); // ambil README
  $("#readme")?.replaceChildren(...(isi.childNodes.length ? isi.childNodes : ["Repo ini belum punya README."])); // tampilkan
  hiasReadme($("#readme")); // rapikan seperti GitHub
} // selesai fungsi

async function tampil() { // pilih halaman sesuai alamat
  const cocok = location.hash.match(/^#\/proyek\/(.+)$/); // apakah minta proyek?
  if (cocok) await proyek(decodeURIComponent(cocok[1])); else beranda(); // gambar halamannya
  pasangKaca(); // pasang kaca
  scrollTo(0, 0); // naik ke atas
} // selesai fungsi

async function mulai() { // langkah pertama
  let simpan = null; // pilihan tema lama
  try { simpan = localStorage.getItem("tema"); } catch {} // baca simpanan
  aturTema(simpan || "terang"); // bawaan: putih
  $("#tema").onclick = () => aturTema(gelap() ? "terang" : "gelap"); // tombol ganti tema
  pasangKaca(); // kaca untuk menu
  pembuka("My Portofolio"); // animasi pembuka, ganti tulisannya di sini
  try { // coba ambil semua data
    const baca = async (f) => { // alat baca file JSON
      const r = await fetch(f, { cache: "no-cache" }); // selalu tanya versi terbaru
      if (!r.ok) throw new Error(`${f} belum ada. Jalankan: node scripts/ambil-data.mjs`); // beri petunjuk
      return r.json(); // hasilnya
    }; // selesai alat
    const [setelan, db] = await Promise.all([baca("config.json"), baca("data.json")]); // baca dua file
    cfg = setelan; // setelan kamu
    ({ akun, user } = db); // profil dari database
    repos = db.repos.filter((r) => !(cfg.sembunyikanRepo || []).includes(r.name)); // buang yang disembunyikan
    document.title = `${cfg.nama || user.name || akun} | Portofolio`; // judul tab
    $("#merek").textContent = cfg.nama || user.name || akun; // nama di menu
    addEventListener("hashchange", () => { if (/^(#\/.*)?$/.test(location.hash)) tampil(); }); // pindah halaman
    tampil(); // tampilkan
  } catch (e) { // kalau ada yang gagal
    $("#isi").innerHTML = `<p class="kaca panel">${aman(e.message)}</p>`; // bilang masalahnya
    pasangKaca(); // tetap pakai kaca
  } // selesai
} // selesai fungsi
mulai(); // jalankan!
