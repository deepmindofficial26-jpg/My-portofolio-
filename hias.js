const WARNA = { JavaScript: "#e0b400", TypeScript: "#3178c6", Python: "#3572a5", "C++": "#f34b7d", C: "#777777", Rust: "#c96f45", Go: "#00add8", HTML: "#e34c26", CSS: "#663399", Shell: "#5cb82c" }; // warna tiap bahasa
const warna = (b) => WARNA[b] || "#8b95a7"; // bahasa lain warnanya abu
const JENIS = { NOTE: ["Catatan", "#2f81f7"], TIP: ["Tips", "#1a9f55"], IMPORTANT: ["Penting", "#8957e5"], WARNING: ["Peringatan", "#c98a00"], CAUTION: ["Hati-hati", "#e5484d"] }; // jenis kotak khusus

function hiasReadme(kotak) { // bikin README mirip GitHub
  if (!kotak) return; // tidak ada kotak, sudah
  kotak.querySelectorAll("blockquote").forEach((q) => { // cari kutipan
    const p = q.querySelector("p"), m = p?.innerHTML.match(/^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](<br>)?/i); // apakah bertanda khusus?
    if (!m) return; // kutipan biasa
    p.innerHTML = p.innerHTML.slice(m[0].length); // buang tandanya
    const [judul, w] = JENIS[m[1].toUpperCase()]; // ambil judul dan warna
    const d = document.createElement("div"); // buat kotak baru
    d.className = "peringatan"; d.style.setProperty("--w", w); // beri baju
    d.innerHTML = `<b>${judul}</b>`; d.append(...q.childNodes); q.replaceWith(d); // isi lalu tukar
  }); // selesai kutipan
  const pakai = {}, judul = [...kotak.querySelectorAll("h1,h2,h3,h4")]; // kumpulkan judul
  judul.forEach((h) => { // beri nama tiap judul, seperti GitHub
    const s = h.textContent.trim().toLowerCase().replace(/[^\p{L}\p{N}\p{M} _-]/gu, "").replace(/ /g, "-"); // nama dari teks
    h.id = pakai[s] ? `${s}-${pakai[s]}` : s; pakai[s] = (pakai[s] || 0) + 1; // nama kembar diberi angka
  }); // selesai judul
  kotak.querySelectorAll("pre").forEach((pre) => { // tiap blok kode
    const kode = pre.querySelector("code") || pre; // ambil isinya
    if (window.hljs && /language-/.test(kode.className)) hljs.highlightElement(kode); // warnai kalau bahasanya disebut
    const bungkus = document.createElement("div"), t = document.createElement("button"); // tempat dan tombol
    bungkus.className = "bungkus"; t.className = "salin"; t.textContent = "Salin"; // beri nama
    t.onclick = () => navigator.clipboard.writeText(kode.textContent).then(() => { t.textContent = "Tersalin"; }); // salin kode
    pre.replaceWith(bungkus); bungkus.append(pre, t); // pasang
  }); // selesai kode
  const utama = judul.filter((h) => /H[23]/.test(h.tagName)); // judul untuk daftar isi
  if (utama.length > 2) { // cukup banyak, buat daftar isi
    const d = document.createElement("details"); d.className = "daftar-isi"; // kotak lipat
    d.innerHTML = "<summary>Daftar isi</summary>"; // judulnya
    utama.forEach((h) => { const a = document.createElement("a"); a.href = `#${h.id}`; a.textContent = h.textContent; d.append(a); }); // isi daftar
    kotak.prepend(d); // taruh paling atas
  } // selesai daftar isi
  kotak.onclick = (e) => { // saat README ditekan
    const a = e.target.closest('a[href^="#"]'); // apakah lompatan?
    if (!a) return; // bukan
    e.preventDefault(); // jangan ubah alamat
    document.getElementById(decodeURIComponent(a.getAttribute("href").slice(1)))?.scrollIntoView({ behavior: "smooth" }); // gulir ke sana
  }; // selesai tekan
} // selesai fungsi

function pembuka(judul) { // animasi saat pertama datang
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; // tidak suka gerak, lewati
  try { if (sessionStorage.getItem("sudah")) return; sessionStorage.setItem("sudah", "1"); } catch {} // cukup sekali
  const layar = document.createElement("div"); // layar penutup
  layar.className = "pembuka"; layar.setAttribute("aria-label", judul); // baju dan keterangan
  let n = 0; // nomor urut huruf
  judul.split(" ").forEach((kata) => { // tiap kata
    const k = document.createElement("span"); k.className = "kata"; // bungkus kata
    [...kata].forEach((h) => { const b = document.createElement("b"); b.textContent = h; b.style.setProperty("--n", n++); k.append(b); }); // tiap huruf
    layar.append(k); // pasang
  }); // selesai kata
  document.body.append(layar); // tampilkan
  let selesai = false; // supaya tidak ditutup dua kali
  const tutup = () => { // buka tirai
    if (selesai) return; selesai = true; // tandai
    layar.classList.add("naik-tirai"); document.body.classList.add("awal"); // tirai naik, isi muncul
    setTimeout(() => { layar.remove(); document.body.classList.remove("awal"); }, 1200); // bereskan
  }; // selesai tutup
  setTimeout(tutup, 2100); // otomatis
  layar.onclick = tutup; // tekan untuk lewati
} // selesai fungsi
