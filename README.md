# SMPN 2 Blitar — Sistem Informasi Sekolah

Aplikasi web manajemen sekolah (akademik, E-Ujian, E-Presensi, E-Rapor, perpustakaan, kantin, UKS, ekstrakurikuler) berbasis React + Vite.

## Teknologi

- React 18 + TypeScript
- Vite 5
- Tailwind CSS
- react-router-dom
- xlsx (ekspor Excel)
- Penyimpanan data: `localStorage` browser (kunci `smpn2-blitar-v9`)

## Prasyarat

- Node.js 18 atau lebih baru
- npm 9 atau lebih baru
- Git

## Instalasi

```bash
git clone <url-repo-anda>.git
cd <nama-folder-repo>
npm install
```

## Menjalankan di komputer lokal

```bash
npm run dev
```

Buka `http://localhost:3000` di browser. Login admin bawaan: `admin` / `12345678`.

## Build produksi

```bash
npm run build
```

Hasil build ada di folder `dist/`. Untuk pratinjau hasil build:

```bash
npm run preview
```

## Struktur penting

- `src/pages/` — halaman administrator.
- `src/publik/` — situs publik (Kantin, UKS, Perpustakaan).
- `src/eujian/` — portal E-Ujian siswa.
- `src/data/seed.ts` — data awal (akun admin + struktur pengurus placeholder).
- `src/store.tsx` — penyimpanan data di `localStorage`.

## Catatan data

Data disimpan di `localStorage` browser per perangkat. Data tidak tersinkron antar perangkat dan bisa hilang jika cache browser dibersihkan. Untuk penggunaan nyata (multi-user, permanen), rencanakan migrasi ke backend + database (misalnya Convex, Supabase, atau server sendiri).

## Push ke GitHub

1. Buat repository baru di GitHub (misalnya `smpn2-blitar`).
2. Di folder proyek, jalankan:

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/<username>/<nama-repo>.git
git push -u origin main
```

Jika repository sudah ada, cukup:

```bash
git remote add origin https://github.com/<username>/<nama-repo>.git
git push -u origin main
```

## Deploy ke GitHub Pages

1. Jika repository bukan root domain (misalnya `https://username.github.io/smpn2-blitar/`), set `base` di `vite.config.ts`:

```ts
export default defineConfig({
  base: "/smpn2-blitar/",
  // ...
});
```

Jika deploy ke domain root, biarkan `base` default (`/`).

2. Build ulang:

```bash
npm run build
```

3. Deploy folder `dist/` ke GitHub Pages. Cara paling mudah: gunakan GitHub Actions. Buat file `.github/workflows/deploy.yml`:

```yaml
name: Deploy to GitHub Pages
on:
  push:
    branches: [main]
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: false
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
      - run: npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

4. Di GitHub: Settings → Pages → Source → pilih "GitHub Actions".
5. Push ke `main`; workflow akan build dan deploy otomatis.

## Catatan deploy

- Aplikasi ini adalah SPA dengan beberapa entry HTML (`index.html`, `portal-e-ujian.html`, `publik.html`, dll.). Pastikan `base` sesuai nama repository.
- Karena data di `localStorage`, setiap pengguna melihat data perangkatnya sendiri.
- Untuk multi-user/permanen, pertimbangkan migrasi ke backend + database.

## Lisensi

Hak cipta SMPN 2 Blitar.