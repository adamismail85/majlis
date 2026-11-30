# Panduan Deployment — EduPersonalHUB / Anugerah 2026

## 1. Struktur repository

Muat naik keseluruhan kandungan ZIP ke root repository `adamismail85/EduPersonalHUB`. Pastikan struktur berikut dikekalkan:

```text
EduPersonalHUB/
├── index.html
├── README.md
├── .nojekyll
└── apps/
    └── anugerah2026/
        ├── index.html
        ├── app-config.js
        ├── Code.gs
        ├── README.md
        ├── DEPLOYMENT.md
        ├── SECURITY.md
        └── templates/
```

## 2. Google Sheets dan Apps Script
1. Cipta Google Spreadsheet baharu.
2. Dari Spreadsheet tersebut, pilih Extensions → Apps Script.
3. Gantikan kandungan `Code.gs` dengan fail `apps/anugerah2026/Code.gs`.
4. Save dan jalankan `initializeDatabase()` sekali. Beri kebenaran yang diminta. Fungsi ini mencipta header dan tetapan kosong; ia tidak memasukkan data murid, anugerah atau penerima contoh.
5. Jalankan `setupAdminAccount('username_pilihan', 'KataLaluanUnikSekurangKurangnya14Aksara!')` dengan nilai pilihan anda. Jalankan terus daripada editor Apps Script. Jangan masukkan kata laluan ke GitHub.
6. Deploy → New deployment → Web app. Pilih Execute as: Me. Tetapkan Who has access mengikut keperluan akses awam dan polisi organisasi.
7. Deploy dan salin URL yang berakhir dengan `/exec`.

## 3. Konfigurasi frontend
Edit `apps/anugerah2026/app-config.js` dan masukkan URL Web App:

```js
window.APP_CONFIG = Object.freeze({
  GAS_API_URL: 'https://script.google.com/macros/s/DEPLOYMENT_ID/exec'
});
```

URL endpoint bukan rahsia. Jangan masukkan password, token atau credentials. Commit perubahan ke `main`.

## 4. Aktifkan GitHub Pages
1. Buka repository `adamismail85/EduPersonalHUB`.
2. Settings → Pages.
3. Source: Deploy from a branch.
4. Branch: `main`; Folder: `/ (root)`.
5. Save dan tunggu deployment selesai.

URL portal: `https://adamismail85.github.io/EduPersonalHUB/`
URL aplikasi: `https://adamismail85.github.io/EduPersonalHUB/apps/anugerah2026/`

## 5. Data rasmi
Masukkan data yang telah disahkan ke worksheet `STUDENTS`, `AWARDS` dan `RECIPIENTS`. Gunakan templat CSV kosong dalam folder `templates/`. Isi `SETTINGS` dengan maklumat rasmi sekolah dan majlis. Jangan gunakan nombor MyKad sebagai ID murid.

## 6. Ujian sebelum go-live
- [ ] URL API dikonfigurasikan.
- [ ] `initializeDatabase()` berjaya.
- [ ] Tiada data contoh.
- [ ] Admin account diwujudkan secara manual.
- [ ] Web App boleh dicapai daripada GitHub Pages.
- [ ] Carian murid dan paparan anugerah diuji dengan data sebenar yang diluluskan.
- [ ] Login admin dan semua operasi CRUD diuji.
- [ ] Kad tahniah PNG diuji pada telefon.
- [ ] Spreadsheet mempunyai backup dan akses editor dihadkan.

## 7. Kemas kini
- Frontend: commit perubahan ke GitHub; Pages akan deploy semula.
- Backend: kemas kini Apps Script, kemudian Deploy → Manage deployments → Edit → New version → Deploy.
- Data: kemas kini Google Sheets atau gunakan portal admin.

**Nota:** Apps Script Web App cross-origin behavior dan polisi Google Workspace boleh berbeza mengikut akaun. Uji GET, POST, login dan CRUD daripada URL GitHub Pages sebenar sebelum mengedarkan pautan kepada pengguna.
