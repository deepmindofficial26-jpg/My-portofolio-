import { readFile, writeFile, rename } from "node:fs/promises"; // alat baca dan tulis file

const cfg = JSON.parse(await readFile("config.json", "utf8")); // baca setelan kamu
const akun = new URL(cfg.github).pathname.split("/")[1]; // ambil nama akun dari link
const jeda = Math.max(1, Number(cfg.perbaruiTiapHari) || 3); // ambil data tiap berapa hari
const hari = (t) => Math.floor(new Date(t).getTime() / 86400000); // ubah waktu jadi nomor hari

let lama = null; // tempat data lama
try { lama = JSON.parse(await readFile("data.json", "utf8")); } catch {} // baca kalau sudah ada

if (!process.env.PAKSA && lama?.akun === akun && lama.versi === 2 && hari(Date.now()) - hari(lama.diambil) < jeda) { // belum waktunya?
  console.log(`Belum ${jeda} hari, pakai data lama.`); // beri tahu
  process.exit(0); // selesai, tidak minta apa-apa ke GitHub
} // selesai cek jadwal

const kepala = process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}; // kartu masuk, kalau ada

async function api(jalur) { // minta data ke GitHub
  const r = await fetch(`https://api.github.com/${jalur}`, { headers: kepala }); // kirim permintaan
  if (!r.ok) throw new Error(`GitHub menjawab ${r.status} untuk ${jalur}`); // gagal: berhenti, data lama aman
  return r.json(); // baca jawabannya
} // selesai fungsi

async function readme(repo) { // ambil tulisan README
  for (const f of ["README.md", "readme.md", "Readme.md"]) { // coba beberapa nama
    const r = await fetch(`https://raw.githubusercontent.com/${akun}/${repo}/HEAD/${f}`); // minta file
    if (r.ok) return r.text(); // ketemu
    if (r.status !== 404) throw new Error(`README ${repo} gagal: ${r.status}`); // gangguan: berhenti
  } // selesai mencoba
  return ""; // memang tidak punya README
} // selesai fungsi

const u = await api(`users/${akun}`); // data profil
const semua = []; // keranjang repo
for (let hal = 1; ; hal++) { // halaman demi halaman
  const bagian = await api(`users/${akun}/repos?per_page=100&sort=pushed&page=${hal}`); // 100 repo
  semua.push(...bagian); // masukkan keranjang
  if (bagian.length < 100) break; // sudah habis
} // selesai ambil

const repos = []; // daftar yang akan disimpan
for (const r of semua.filter((x) => !(cfg.sembunyikanRepo || []).includes(x.name))) { // lewati yang disembunyikan
  const { name, language, description, stargazers_count, pushed_at, html_url, homepage } = r; // ambil yang perlu saja
  const aman = (p, c) => api(p).catch(() => c); // gagal tambahan tidak menghentikan
  const bahasa = await aman(`repos/${akun}/${name}/languages`, {}); // ukuran tiap bahasa
  const commit = (await aman(`repos/${akun}/${name}/commits?per_page=3`, [])).map((c) => ({ pesan: c.commit.message.split("\n")[0], tanggal: c.commit.author.date, url: c.html_url })); // tiga commit terakhir
  repos.push({ bahasa, commit, name, language, description, stargazers_count, pushed_at, html_url, homepage, readme: await readme(name) }); // simpan
} // selesai semua repo

const { name, avatar_url, bio, location, followers } = u; // data profil yang perlu
const baru = { versi: 2, diambil: new Date().toISOString(), akun, user: { name, avatar_url, bio, location, followers }, repos }; // susun database
await writeFile("data.tmp", JSON.stringify(baru)); // tulis ke file sementara dulu
await rename("data.tmp", "data.json"); // baru ganti yang lama, supaya tidak pernah setengah jadi
console.log(`Tersimpan ${repos.length} repo.`); // beri tahu
