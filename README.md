# Portofolio · THE CONTINUUM / 001

## Coba di komputer / Termux
    python3 -m http.server      # lalu buka http://localhost:8000
Harus lewat server, bukan dibuka langsung dari file.

## Mesin data (sama seperti versi sebelumnya)
- `scripts/ambil-data.mjs` mengambil profil, repo, commit, dan README ke `data.json`.
- Jarak pengambilan: `perbaruiTiapHari` di `config.json` (bawaan 3).
- Ambil sekarang: `PAKSA=1 node scripts/ambil-data.mjs`.
- `.github/workflows/perbarui.yml` menjalankannya otomatis.

Pasang di GitHub: push semua (termasuk `.github`), Actions > Workflow permissions: Read and write,
Pages > Source: GitHub Actions, buat variable `PAKAI_PAGES` = `true`, lalu Run workflow.

## Yang bisa diubah di config.json
- `statusRepo`: `COMPLETED`, `IN DEVELOPMENT`, `EXPERIMENT`, `ARCHIVED` per nama repo.
  Kalau kosong: diubah dalam 90 hari = IN DEVELOPMENT, lebih lama = ARCHIVED.
- `studiKasus`: isi halaman proyek, contoh:
  `"NamaRepo": { "pendekatan": "...", "arsitektur": "...", "fitur": ["..."], "tantangan": "..." }`
- `tautan`: LinkedIn, Instagram (yang kosong tidak ditampilkan).

## Daftar tautan dan nomor (config.json)
Di layar lebar mendatar, tautan tampil sebagai tag kertas 3D yang menggantung (Three.js + Rapier, `vendor/tag3d.min.js`).
Satu gantungan berisi empat lembar; lebih dari empat tautan dimuat bergantian lewat tombol.
Gambar lembar diambil otomatis oleh `node scripts/tangkap-layar.mjs` (butuh Chrome/Chromium; GitHub Actions menjalankannya sendiri).
Tiap blok boleh diberi `status` dan `gambar` (URL https atau berkas di `assets/`). Layar tegak memakai daftar biasa.

Tambah satu blok di `daftarTautan` untuk tiap baris baru:

    "daftarTautan": [
      { "nama": "Nama situs", "url": "https://contoh.com", "deskripsi": "Teks di panel." }
    ]

- `deskripsi` kosong: panel menampilkan teks pengganti. Daftar kosong: bagiannya menampilkan petunjuk pengisian.
- `judulTautan`: judul bagian (bawaan `Links`).
- `nomor`: tampil di About setelah Fokus. Kosong = `-`.

## Latar ruang
`ruang.js` menggambar galeri lengkung 3D (WebGL2) yang "dimasuki" saat halaman digulir, plus pantulan objek.
`ruang` di config.json: `otomatis` (layar selebar 740px ke atas), `selalu`, atau `mati`.
Saat ruang tidak tampil, latarnya partikel cahaya (`partikel.js`).

## Galeri projek
`spiral.js` menampilkan projek sebagai panel melengkung pada spiral. Gambar diambil dari README
tiap repo; bila tidak ada, dibuatkan komposisi warna. Projek berulang bila jumlahnya kurang dari sepuluh.
Jarak antar lengkung dan ukurannya ada di baris `const float P=...`; kecepatan berjalan di `scrollY * 0.0055`.

## Setelan objek 3D (config.json)
| Kunci | Isi | Arti |
|---|---|---|
| `bentukAwal` | `1` sampai `4` | Bentuk yang tampil pertama. Urutan tetap: contoh `3` lanjut ke 4, 1, 2. Bentuk yang dipilih di ruang preset menggantikan nilai ini di browser tersebut. |
| `temaawal` | `"default"`, `"gelap"`, `"terang"` | Tema awal. `default` mengikuti tema perangkat. Tombol tema tetap bisa dipakai. |
| `modefocus` | `true` / `false` | `false`: objek tetap di atas tanpa bayangan; ketuk dua kali tetap membuka ruang preset. |
| `lockobject` | `true` / `false` | `true`: bentuk tidak berganti sendiri, hanya saat 01-04 ditekan (atau Enter). |
| `detikPerPutaran` | angka, bawaan `36` | Lama satu putaran 360 derajat. `0`: objek diam, gambar dirender paling tajam. |
| `tanggalLahir` | `"2001-08-17"` atau `"17/08/2001"` | Untuk Umur dan Tanggal lahir di About. |
| `mulaiEngineering` | `"2021"`, `"2021-03"`, atau tanggal lengkap | Untuk Pengalaman engineering di About. |
| `kualitas` | `low`, `medium`, `high`, `ultra`, `extreme` atau `1`-`5` | Ketajaman objek. Makin tinggi makin berat dan makin lama menajam. |

## Animasi
- `artefak.js`: urutan Shape 01 > 02 > 03 > 04 > 01. Konstanta `ATUR`: `diam` (lama tiap bentuk), `lebur` (lama perpindahan),
  `alir`, `pusar`, `riak`, `kental`, `pegas`.
- `assets/shape1.sdf` sampai `shape4.sdf`: volume 3D tiap bentuk (gzip).
- `reveal.js`: Chromatic Lift Reveal (tulisan) dan Sculpted Rise (komponen).
- `lens.js`: Adaptive Inverted Lens. Ukurannya mengikuti layar; batasnya ada di fungsi `ukur()`.

Mutu gambar: saat berputar, mutunya disesuaikan otomatis dengan kemampuan perangkat. Saat `detikPerPutaran` 0 dan diam, objek dirender sekali dalam resolusi tinggi (dicicil, sekitar setengah detik).
Saat diseret, beriak, atau melebur, resolusinya diturunkan supaya gerak tetap lancar.

Butuh browser dengan WebGL2. Tanpa itu, yang tampil gambar diam.

## Objek 3D di layar lebar (`fokus.js`)
- Objek ikut saat halaman digulir. Memutar dengan seret hanya bisa di paling atas.
- Setelah menggulir, ketuk dua kali pada objek untuk mode lihat. Tombol "Kembali" atau Esc menutupnya.
- `labelBentuk` di config.json: nama untuk bentuk 1 sampai 4. Kosong = `Shape 01` dan seterusnya.

## Sinema setelah About
Hanya tampil di layar lebar mendatar (laptop, tablet). Kecepatan daftar proyek diatur lewat `kecepatanDaftarProyek` di `config.json`.
`sinema.js` menggambar 304 frame ke canvas mengikuti gulir. Kualitas diatur di `config.json` > `videoSinema`:

| Kunci | Nilai | Arti |
|---|---|---|
| `resolusi` | `"auto"`, `960`, `1280`, `1890` | Lebar frame. `1890` = resolusi asli video (paling tajam). |
| `ketajaman` | `0` – `1` | Penajaman di GPU. `0` = mati. |
| `memoriMB` | `80` – `1024` | Jatah memori untuk frame. Naikkan bila gambar tertinggal saat gulir cepat. |

Ganti video: `sh scripts/buat-frame.sh video.mp4` (samakan `N` dan `SET` di `sinema.js`). Teksnya dari `config.json`. GSAP ada di `vendor/` (lisensi standar GreenSock, https://gsap.com/standard-license).

## Deskripsi bagian
`deskripsiProyek`, `deskripsiTautan`, `deskripsiKapabilitas`, dan `deskripsiLog` di `config.json`. Kosongkan untuk menyembunyikan.

## Intro (Artifact Genesis)
`intro.js`: headline disusun dari pecahan huruf, lalu naik bersama masuknya header. Intro keluar otomatis setelah animasi selesai dan aset siap; tombol Skip Intro selalu tersedia. Atur `durasiIntro` (4.5–6.5 detik) dan `durasiKeluar` (0.7–3, makin besar makin pelan) di `config.json`. `jedaBaca` (0.5–3 detik) lama jeda sebelum keluar; `warnaIntro` `"gelap"` atau `"tema"`.
