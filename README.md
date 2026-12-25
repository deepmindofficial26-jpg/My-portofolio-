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

## Setelan objek 3D (config.json)
| Kunci | Isi | Arti |
|---|---|---|
| `bentukAwal` | `1` sampai `4` | Bentuk yang tampil pertama. Ia bertukar tempat dengan bentuk 1. Contoh `3`: urutan jadi 3, 2, 1, 4. |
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
- `lens.js`: Adaptive Inverted Lens. Ukuran diatur di `R` dan `#lens` pada `style.css`.

Mutu gambar: saat berputar, mutunya disesuaikan otomatis dengan kemampuan perangkat. Saat `detikPerPutaran` 0 dan diam, objek dirender sekali dalam resolusi tinggi (dicicil, sekitar setengah detik).
Saat diseret, beriak, atau melebur, resolusinya diturunkan supaya gerak tetap lancar.

Butuh browser dengan WebGL2. Tanpa itu, yang tampil gambar diam.
