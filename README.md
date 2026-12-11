# Dashboard Commercial VexaGame (GitHub Pages + Google Sheets dua arah)

Isi folder: `index.html` (dashboard), `news.json`, `leads.json`, `Code.gs` (skrip Google Apps Script).

Cara kerja:
- **Sheets ke dashboard:** dashboard membaca tab Pipeline tiap 60 detik.
- **Dashboard ke Sheets:** tombol Edit, Tambah, Hapus, dan Update Harian menulis ke Google Sheets lewat skrip
  Apps Script. Riwayat update harian disimpan di tab baru **Update Harian** dan terlihat semua pekerja.

Kolom A sampai O di tab Pipeline jangan diubah urutannya. Sel dengan tulisan "Nama partner" harus tetap ada.

## A. Pasang skrip penulis (sekali saja, sekitar 5 menit)
`Code.gs` sudah berisi kode akses edit, jadi tidak perlu menjalankan fungsi apa pun.
1. Buka spreadsheet, lalu menu **Extensions > Apps Script**.
2. Hapus isi `Code.gs` bawaan, tempel seluruh isi file `Code.gs` dari folder ini, klik ikon simpan.
3. Klik **Deploy > New deployment**, ikon roda gigi, pilih **Web app**.
   Execute as: **Me**. Who has access: **Anyone**. Klik **Deploy**, beri izin saat diminta, lalu salin URL yang berakhiran `/exec`.
4. Isi URL itu ke `SCRIPT_URL:""` di `index.html` (atau kirim ke Claude agar diisikan).
5. Tiap kali `Code.gs` diubah: **Deploy > Manage deployments > Edit > New version**.
Kode akses edit ada di baris `const TOKEN` pada `Code.gs`. Ganti bila bocor, lalu buat versi deploy baru.

## B. Izinkan dashboard membaca Sheets
Pilih salah satu:
- Bagikan spreadsheet ke "Siapa saja yang memiliki link" sebagai Pelihat, atau
- File > Bagikan > Publikasikan ke web (tab Pipeline, CSV), lalu isi URL-nya ke `CSV_URL`.
Lihat bagian Privasi di bawah sebelum memilih.

## C. Pasang di GitHub Pages
1. Buat repository baru di github.com, upload `index.html`, `news.json`, `leads.json`, `README.md`.
   `Code.gs` tidak perlu diupload, karena sudah ada di Google.
2. Settings > Pages > Deploy from a branch > main > / (root) > Save.
3. Alamat: `https://<username>.github.io/<nama-repo>/`

## D. Cara pekerja mengedit
Buka dashboard, klik **Akses edit**, masukkan kode rahasia dari langkah A3 (disimpan di browser itu saja).
Tombol berubah menjadi "Edit: tersambung ke Sheets". Tanpa kode, dashboard hanya bisa dilihat.
Perubahan muncul di dashboard dalam beberapa detik sampai semenit setelah tersimpan di sheet.

## Aturan penulisan ke sheet (kolom A sampai O di tab Pipeline)
| Di dashboard | Masuk kolom sheet |
|---|---|
| Form Tambah/Edit Partner: Nama, Prioritas, Tipe, Kategori, Sumber, PIC Vexa, PIC partner, Kontak partner, Tahap, Masuk tahap, Next action, Due, Estimasi serapan, Alasan hold/lost, Catatan | A, B, C, D, E, F, G, H, I, J, K, L, M, N, O |
| Update Harian: **Tanggal update** | J **Masuk tahap** (setiap update) |
| Update Harian: **Apa yang perlu di-follow up** (rekomendasi aksi) | K **Next action** (jika dikosongkan dan Next action masih kosong, diisi rekomendasi sesuai tahap) |
| Update Harian: **Tanggal follow-up berikutnya** | L **Due** |
| Update Harian: **Tahap partner sekarang** | I **Tahap** (hanya bila berubah) |
| Update Harian: apa yang terjadi, pekerja | tab baru **Update Harian** (riwayat) |
| Tombol **+ Pipeline** di tab Prospek Harian | baris baru di Pipeline (Sumber Outbound, Tahap 0 Listing, Kategori dari segmen) |

**Partner baru** mengisi baris kosong pertama di bawah header. Kalau tidak ada baris kosong, baris baru ditambahkan
di akhir. Format sel dan dropdown disalin dari baris di atasnya, sehingga tampilannya sama dengan baris lain.
Pilihan Tahap, Prioritas, Sumber, dan Alasan hold/lost di dashboard mengikuti tab Master.

Aturan lain:
- Hanya kolom yang Anda ubah di form yang dikirim, jadi isi sel lain di baris itu tidak tertimpa.
- Nomor di kolom Kontak partner tampil tersamarkan di dashboard. Nomor asli di sheet tidak berubah kecuali Anda
  mengetik nomor baru di kolom itu.
- Tombol Hapus menghapus baris dari Google Sheets setelah konfirmasi. Tidak bisa dibatalkan dari dashboard.
- Setelah mengubah `Code.gs`: **Deploy > Manage deployments > pensil > New version > Deploy** (URL tidak berubah).

## Privasi
- Kode rahasia tidak ada di dalam `index.html`. Siapa pun yang tidak punya kode tidak bisa menulis ke sheet.
  Siapa pun yang memegang kode bisa menulis, jadi bagikan hanya ke tim.
- Nomor telepon (9 digit atau lebih) ditampilkan sebagai `•••• •••• 939`. Ini penyamaran tampilan, bukan enkripsi.
  Selama sheet bisa dibaca lewat link, CSV-nya tetap memuat nomor lengkap.
- Agar nomor lengkap tidak keluar dari Google, buat tab **Pipeline Publik** berisi salinan tersamarkan:
  1. Tab baru, sel `A1`: `=Pipeline!A1:G`
  2. Sel `H1`: `=ARRAYFORMULA(IF(Pipeline!H1:H="","",IF(ROW(Pipeline!H1:H)=1,Pipeline!H1,IF(REGEXMATCH(Pipeline!H1:H,"\d{9,}"),"•••• •••• "&RIGHT(REGEXREPLACE(Pipeline!H1:H,"\D",""),3),Pipeline!H1:H))))`
  3. Sel `I1`: `=Pipeline!I1:O`
  4. Jangan bagikan seluruh spreadsheet. Publikasikan ke web hanya tab Pipeline Publik (CSV) dan isi `CSV_URL`.
  Penulisan lewat Apps Script tetap menulis ke tab Pipeline asli.

## E. Berita otomatis setiap hari (GitHub Actions)
Berita diperbarui sendiri oleh GitHub tiap hari pukul 07.00 WIB, tanpa Claude dan tanpa komputer Anda menyala.
Skrip `scripts/update-news.mjs` membaca RSS Liputan6, detikInet, Kompas, CNN Indonesia, Antara, Tempo, PC Gamer, IGN,
Game Developer, Esports Insider, The Verge, dan TechCrunch. Hasilnya digabung ke `news.json` (judul, sumber, tanggal,
tautan), berita bulan lalu dibuang, lalu otomatis di-commit sehingga dashboard ikut terbarui.

Pasang:
1. Upload folder `scripts` dan `.github` bersama file lain ke repo. Jika folder `.github` tidak ikut terupload
   (folder berawalan titik kadang tersembunyi), buat manual: **Add file > Create new file**, ketik nama
   `.github/workflows/news.yml`, lalu tempel isi file `news.yml`.
2. Buka tab **Actions**. Jika diminta, klik tombol hijau untuk mengaktifkan workflow.
3. Pilih **Perbarui berita harian > Run workflow** untuk uji pertama. Buka hasil run dan lihat log: baris `OK` berarti
   feed berhasil dibaca, baris `GAGAL` berarti alamat RSS media itu perlu diganti di daftar `FEEDS`.
4. Setelah berhasil, `news.json` ter-commit dan GitHub Pages memperbarui situs dalam 1 sampai 2 menit.

Catatan: GitHub dapat menonaktifkan jadwal otomatis pada repo yang tidak ada aktivitas selama 60 hari, buka tab Actions
dan aktifkan kembali bila itu terjadi. Berita dari RSS hanya memuat judul, sumber, dan tautan (tanpa ringkasan).

## Berita dan prospek (manual)
`leads.json` diperbarui dengan mengganti isi file lalu commit. Berita bulan lalu otomatis disembunyikan.
