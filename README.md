<!-- MejaServis README -->

<p align="center">
  <img src="client/public/mejaservis-mark.svg" alt="Logo MejaServis" width="76" height="76" />
</p>

<h1 align="center">MejaServis</h1>

<p align="center">Aplikasi untuk toko servis HP dan laptop: tiket, persetujuan biaya, garansi, dan penjualan.</p>

## 1. Masalah yang diselesaikan

Pemesanan servis, komunikasi biaya, pelacakan perbaikan, garansi, dan penjualan perangkat sering berjalan di saluran terpisah. MejaServis menyatukan alur pelanggan, teknisi, penjual, dan bisnis: pelanggan membuat permintaan, teknisi mengirim estimasi untuk disetujui, lalu proses servis dapat dipantau sampai selesai.

MejaServis disiapkan untuk disewa per bulan oleh toko servis. Setiap toko memakai proses dan database sendiri; langkahnya ada di `docs/TOKO-BARU.md` pada komputer pemilik (folder `docs` tidak ikut ke GitHub). Halaman depan menampilkan promosi dan simulasi selama nama toko kosong, lalu berganti menjadi halaman toko setelah nama diisi di **Kelola toko, Profil toko**. Situs MejaServis sendiri memakai `PLATFORM=1` untuk menerima pendaftaran, menagih sewa, dan memantau semua toko.

## 2. Cara menjalankan

**Prasyarat:** Node.js 22.23.5, npm 10+, MongoDB 6+ dengan replica set, dan PowerShell.

1. Dari folder proyek, pasang dependency dan salin konfigurasi lokal:

```powershell
nvm use 22.23.5
npm install
npm --prefix client install
npm --prefix server install
Copy-Item server/.env.example server/.env
```

2. Ubah `JWT_SECRET` dan `PAYMENT_WEBHOOK_SECRET` di `server/.env` menjadi secret acak minimal 32 karakter. URI MongoDB lokal bawaan memakai port `27018` dan replica set `techcare-dev`.

3. Di PowerShell terpisah, jalankan MongoDB:

```powershell
New-Item -ItemType Directory -Force .local-mongo
mongod --replSet techcare-dev --port 27018 --dbpath .local-mongo --bind_ip 127.0.0.1
```

Inisialisasi replica set satu kali di terminal lain:

```powershell
mongosh "mongodb://127.0.0.1:27018/admin" --eval "rs.initiate({_id:'techcare-dev',members:[{_id:0,host:'127.0.0.1:27018'}]})"
```

4. Jalankan web dan API:

```powershell
npm run dev
```

Web tersedia di <http://localhost:5173>, API di <http://localhost:4000>. Jika `mongod` tidak dikenali, instal MongoDB Community Server dan tambahkan folder `bin` ke PATH, atau atur `MONGO_URI` ke database yang dapat diakses.

Akun dan produk demo hanya aktif bila `NODE_ENV` bukan `production` dan `MONGO_URI` menunjuk ke MongoDB di komputer sendiri (`127.0.0.1` atau `localhost`).

Untuk menjalankan tes API, pakai replica set MongoDB khusus uji. Tes membuat dan menghapus database uji sendiri; tanpa `TEST_MONGO_URI` tes ini dilewati:

```powershell
$env:TEST_MONGO_URI = 'mongodb://127.0.0.1:27018/?replicaSet=techcare-dev'
npm --prefix server test
```

## 3. Contoh output

Cek API di <http://localhost:4000/api/health>. Pada mode lokal, responsnya berbentuk:

```json
{
  "ok": true,
  "service": "MejaServis Padang API",
  "mode": "demo",
  "database": "MongoDB",
  "adapters": [
    "AI chat optional",
    "payment sandbox",
    "shipping mock",
    "notifications mock"
  ]
}
```

Contoh alur servis: pelanggan membuat permintaan → teknisi mengirim estimasi → pelanggan menyetujui → teknisi memperbarui status → garansi tercatat setelah servis selesai.

## 4. Keputusan teknis

- **Frontend:** React 18 dan Vite; antarmuka memakai CSS proyek.
- **Backend:** Node.js, Express REST API, dan Socket.IO untuk realtime lokal.
- **Data:** MongoDB dengan Mongoose; transaksi membutuhkan replica set.
- **Akses dan validasi:** sesi JWT di cookie HttpOnly dengan batas waktu, pemeriksaan role dan asal permintaan di server, Zod, Helmet, dan pembatasan percobaan masuk. Angka batasnya ada di `server/src/security.js`.
- **Integrasi eksternal:** adapter AI, pembayaran, pengiriman, dan notifikasi memisahkan layanan live dari mode demo/simulasi.

## 5. Batasan

- Belum pernah dipasang di VPS atau dipakai toko sungguhan; siap untuk uji coba terbatas.
- Aplikasi tidak memindahkan uang. Pembeli transfer ke rekening toko dan admin mengonfirmasi; refund dan pencairan juga ditransfer manual lalu dicatat.
- Kurir dan ongkir diisi penjual. Pembayaran dan pengiriman otomatis hanya simulasi pada mode demo.
- Tagihan sewa toko dicatat manual di luar aplikasi.
- Chat AI dan WhatsApp membutuhkan kredensial/provider; WhatsApp juga memerlukan opt-in, template Meta yang disetujui, dan webhook.
- Email reset sandi memakai Resend dan foto memakai Cloudflare R2 bila kuncinya diisi di `server/.env`; keduanya belum dicoba dengan akun sungguhan. Tanpa R2, foto disimpan di MongoDB. Tiap tiket memuat paling banyak tiga foto.
- Pembatasan login disimpan di memori proses, jadi satu toko hanya boleh memakai satu proses.
- Situs MejaServis terbit di Vercel (`https://mejaservis-api.vercel.app`) dari branch `main`. Socket.IO realtime lokal tidak bertahan di Vercel Functions; produksi memerlukan layanan realtime terpisah.
- Jangan gunakan akun demo atau database lokal untuk data produksi. Sebelum rilis, siapkan backup, observability, kebijakan privasi, dan uji keamanan.

## 6. Tiga issue berikutnya yang masuk akal

1. **Pasang satu toko di VPS** — ikuti `docs/TOKO-BARU.md` dengan akun R2 dan Resend sungguhan, uji cadangan, lalu ukur memorinya. *(T-083, T-084, T-085)*
2. **Uji WhatsApp end-to-end** — lengkapi kredensial Meta, template yang disetujui, webhook, status kirim, dan uji kirim nyata. *(T-064)*
3. **Pembayaran dan tagihan otomatis** — pilih payment gateway setelah beberapa toko pertama berjalan, untuk pembayaran pelanggan dan sewa toko.
