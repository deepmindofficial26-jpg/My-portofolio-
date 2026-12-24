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

## Animasi gulir
`reveal.js` mengatur elemen mana yang dianimasikan (`TITLES`, `TEXT`, `ITEMS`). Otomatis mati kalau perangkat meminta gerak dikurangi.

## Objek 3D
`artefak.js`, konstanta `LIQUID`: `gelombang` (perubahan bentuk), `riakHalus`, `riakKetuk`, `kental`, `pegas`.
Bentuknya ada di `assets/continuum.bin`, dibuat dari kontur gambar asli.
Tampak depan memakai gambar asli sebagai dasar; saat diputar, pantulan studio dihitung langsung.
