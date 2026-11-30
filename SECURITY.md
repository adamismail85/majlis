# Security Notes

- Repository GitHub Pages adalah public; semua fail frontend boleh dibaca umum.
- Jangan commit password, token, data peribadi murid atau export Google Sheets ke repository.
- Kekalkan Google Spreadsheet dengan akses terhad kepada editor yang diberi kuasa.
- Aktifkan MFA pada akaun Google pemilik Apps Script.
- Gunakan kata laluan admin unik dan kuat; jangan kongsi melalui GitHub.
- Semak dan dapatkan kelulusan sekolah/penjaga sebelum memaparkan nama murid serta keputusan kepada umum.
- Paparkan hanya data minimum yang diperlukan.
- Buat backup spreadsheet dan uji proses pemulihan.
- Untuk deployment organisasi berisiko tinggi, pertimbangkan Google Identity/SSO dengan allowlist akaun pentadbir dan semakan keselamatan tambahan.
