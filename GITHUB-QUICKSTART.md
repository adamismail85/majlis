# Cara upload pakej ini ke repository EduPersonalHUB

1. Muat turun dan extract ZIP ini pada komputer.
2. Buka https://github.com/adamismail85/EduPersonalHUB
3. Klik **Add file → Upload files**.
4. Buka folder `EduPersonalHUB-GitHub-Package` yang telah diextract dan pilih semua kandungannya (termasuk `index.html`, `.nojekyll`, `apps/`, `README.md` dan `GITHUB-QUICKSTART.md`).
5. Drag semua fail/folder tersebut ke ruang upload GitHub. Pastikan `index.html` berada di root repository, bukan di dalam folder ZIP.
6. Masukkan commit message `Add EduPersonalHUB and Anugerah 2026 production package`.
7. Klik **Commit changes**.
8. Aktifkan GitHub Pages: Settings → Pages → Deploy from a branch → `main` → `/ (root)` → Save.
9. URL portal: https://adamismail85.github.io/EduPersonalHUB/
10. URL sistem anugerah: https://adamismail85.github.io/EduPersonalHUB/apps/anugerah2026/

**Penting:** Jangan upload fail spreadsheet yang mengandungi data murid, password admin atau token ke GitHub. `Code.gs` ialah source backend untuk dipasang ke Apps Script, bukan fail yang dijalankan oleh GitHub Pages.
