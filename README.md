# Portofolio

## Database data.json
- `scripts/ambil-data.mjs` menyimpan profil, repo, dan README ke `data.json`.
- Atur jarak pengambilan di `config.json`: `perbaruiTiapHari` (bawaan 3).
- Coba di komputer: `node scripts/ambil-data.mjs` (Node 18 ke atas), lalu `python3 -m http.server`.

## Pasang di GitHub
1. Push seluruh folder, termasuk `.github`, ke satu repo.
2. Settings > Actions > General > Workflow permissions: pilih Read and write.
3. Untuk GitHub Pages: Settings > Pages > Source: GitHub Actions. Lalu Settings > Secrets and variables > Actions > Variables: buat `PAKAI_PAGES` bernilai `true`.
4. Tab Actions > Perbarui data portofolio > Run workflow (ambil data sekarang).

Netlify atau Vercel: cukup hubungkan repo, lewati langkah 3.
