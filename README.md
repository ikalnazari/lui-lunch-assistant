# LUI Lunch Assistant — local integration build

Dashboard React/Vite dengan backend lokal sebagai perantara aman ke Google Apps Script. Pada build ini hanya saldo karyawan yang dibaca dari Google Sheets; pencatatan deposit/pemakaian dan WhatsApp belum diaktifkan.

## Persiapan
1. Install Node.js LTS.
2. Ekstrak ZIP ini.
3. Buka folder `lui-lunch-assistant` di VS Code.
4. Jalankan `npm install`.
5. Duplikat `.env.example` menjadi `.env`.
6. Isi `APPS_SCRIPT_URL` dengan URL Web App Apps Script dan `API_KEY` dengan API key dari Script Properties. Jangan kirim atau commit file `.env`.

## Struktur frontend
- `src/app/` berisi komposisi aplikasi, state operasional, dan definisi rute.
- `src/pages/` berisi tampilan untuk setiap rute.
- `src/components/` berisi komponen layout, feedback, dan komponen bersama.
- `src/data/` dan `src/utils/` berisi data awal serta helper format.
- `src/styles/` membagi CSS berdasarkan fondasi, layout, komponen, dan responsivitas. Setiap file sumber dijaga di bawah 500 baris.

Rute dashboard tersedia pada `/dashboard`; modul lain memakai `/employees`, `/attendance`, `/orders`, `/deposits`, `/transactions`, dan `/reports`. Tombol navigasi browser Back/Forward mengikuti rute tersebut.

## Menjalankan
Buka dua terminal di folder project:

Terminal 1:
```bash
npm run server
```

Terminal 2:
```bash
npm run dev
```

Buka `http://localhost:5173`. Label di kanan atas akan menunjukkan apakah Google Sheets tersambung.

## Batasan dan keamanan
- Apps Script Web App harus dapat menerima request tanpa login Google agar backend lokal bisa memanggilnya; akses dilindungi API key acak yang disimpan di Script Properties dan file `.env` backend. Jangan taruh API key di React.
- Endpoint yang dipakai hanya membaca saldo. Belum ada operasi tulis ke `Log Deposit` atau `Log Pemakaian`.
- Attendance, pesanan, dan transaksi di UI masih data lokal/demo dan hilang saat refresh. Jangan gunakan untuk transaksi operasional sebelum alur tulis, validasi, idempotensi, autentikasi admin, dan penyimpanan permanen selesai diuji.
- Jangan mengekspos server lokal ini ke internet.


## Integrasi Google Sheets (read-only)

- Backend lokal membaca endpoint Apps Script melalui `server/index.js`.
- Isi `APPS_SCRIPT_URL`, `API_KEY`, dan `API_PORT` pada `.env` lokal.
- Dashboard memuat saldo saat dibuka dan menyediakan tombol **Refresh saldo**.
- Saldo gabungan pada Dashboard dihitung dari saldo karyawan yang dibaca dari Google Sheets.
- Penambahan deposit dan pemotongan makan sengaja dinonaktifkan sampai endpoint tulis transaksi dibuat dan diuji.
- Jangan membagikan `.env`, API key, atau URL Web App. Jangan mengekspos backend lokal ke internet.


## WhatsApp personal (tahap awal)
- Nomor WhatsApp dibaca dari properti `nomorWhatsApp` Apps Script (kolom Kontak pada Dashboard Deposit).
- Di halaman Karyawan, tombol **Buka WhatsApp** membuka chat personal `wa.me` dengan pesan yang sudah diisi. Admin tetap menekan tombol Kirim secara manual di WhatsApp Business.
- Fitur ini belum mengirim pesan otomatis dan belum menyertakan tautan form pesanan publik. Form publik akan dibuat pada tahap hosting/backend berikutnya.
- Nomor telepon hanya dipakai untuk membuka chat dari dashboard lokal; jangan mempublikasikan respons Apps Script yang berisi saldo dan nomor karyawan.
