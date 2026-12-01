# YukBanyuwangi — Trip Operation & Report (v2.2.1)

Frontend statis (HTML/CSS/JS) untuk GitHub Pages. Backend: Google Apps Script (berkas `.gs` diberikan terpisah).

- Isi `js/config.js` dengan URL Web App Apps Script (`.../exec`). Selama belum diisi, aplikasi berjalan dalam **Mode Demo**.
- Akun demo (PIN 123456): `nadia` (Superadmin) · `laras` (Admin, jabatan Finance) · `bagas` (Admin) — bisa juga memakai email `admin@yukbanyuwangi.demo` / `finance@yukbanyuwangi.demo`. Tombol Google di demo adalah simulasi.
- Gambar bawaan halaman masuk ada di `assets/login/` (ilustrasi). Ganti dengan foto sendiri lewat **Pengaturan → Halaman masuk**.
- Login Google: Superadmin menempel Google OAuth Client ID di Pengaturan → Login & akun (bukan di berkas ini).
- Panduan lengkap: `PANDUAN-INSTALASI-v2.2.1.md` (diberikan terpisah).

Tidak ada token, kunci, atau ID file di folder ini — semuanya (termasuk token WhatsApp Business API, Client ID/Secret Mekari untuk Qontak, dan Google OAuth Client ID) disimpan di Script Properties backend.
