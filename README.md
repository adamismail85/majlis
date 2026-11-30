# Sistem Majlis Anugerah Kecemerlangan 2026

Aplikasi ini diletakkan di `apps/anugerah2026/` dalam repository `adamismail85/EduPersonalHUB`.

## Seni bina
- Frontend: HTML, CSS dan JavaScript di GitHub Pages.
- Backend: Google Apps Script Web App (`Code.gs`).
- Database: Google Sheets.
- Tiada rekod murid, kategori anugerah atau penerima contoh.
- Tiada akaun pentadbir atau kata laluan lalai.

## Konfigurasi ringkas
1. Cipta Google Spreadsheet khusus untuk sistem ini.
2. Buka Extensions → Apps Script dan salin `Code.gs` ke projek Apps Script.
3. Jalankan `initializeDatabase()` sekali daripada Apps Script yang dibuka melalui Spreadsheet sasaran.
4. Jalankan `setupAdminAccount('username_pilihan', 'KataLaluanUnikMinimum14Aksara!')` secara manual dalam editor Apps Script. Jangan simpan kata laluan di GitHub.
5. Deploy sebagai Web App; Execute as: Me. Pilih akses yang membolehkan pengguna awam mencapai endpoint jika polisi Google Workspace membenarkan.
6. Salin URL `/exec` dan masukkan ke `GAS_API_URL` dalam `app-config.js`.
7. Commit perubahan ke branch `main`.

## URL GitHub Pages
Selepas Pages diaktifkan pada branch `main` / folder `/ (root)`, URL aplikasi ialah:

`https://adamismail85.github.io/EduPersonalHUB/apps/anugerah2026/`

## Dokumentasi
- `DEPLOYMENT.md` — panduan backend, frontend dan ujian.
- `SECURITY.md` — amalan keselamatan.
- `templates/` — templat CSV kosong.

**Penting:** GitHub Pages hanya menghoskan frontend statik. Ia tidak menjalankan `Code.gs`. Kod backend mesti dipasang dan dideploy secara berasingan melalui Google Apps Script. Aplikasi belum live sehingga URL API, Spreadsheet, akaun pentadbir dan data rasmi disediakan serta diuji.
