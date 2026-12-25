<!-- MejaServis README -->

<p align="center">
  <img src="client/public/mejaservis-mark.svg" alt="Logo MejaServis" width="76" height="76" />
</p>

<h1 align="center">MejaServis</h1>

<p align="center">Platform demo untuk alur servis HP/laptop dan marketplace di Padang.</p>

## 1. Masalah yang diselesaikan

Pemesanan servis, komunikasi biaya, pelacakan perbaikan, garansi, dan penjualan perangkat sering berjalan di saluran terpisah. MejaServis menyatukan alur pelanggan, teknisi, seller, dan bisnis: pelanggan membuat permintaan, teknisi mengirim estimasi untuk disetujui, lalu proses servis dapat dipantau sampai selesai.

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
- **Akses dan validasi:** JWT, pemeriksaan role di server, Zod, Helmet, dan pembatasan laju login.
- **Integrasi eksternal:** adapter AI, pembayaran, pengiriman, dan notifikasi memisahkan layanan live dari mode demo/simulasi.

## 5. Batasan

- Versi ini ditujukan untuk demo dan pilot terbatas; belum dinyatakan siap produksi organisasi.
- Pembayaran, refund, payout, dan pengiriman otomatis masih sandbox/mock; tidak memindahkan dana atau membuat resi kurir sungguhan.
- Chat AI dan WhatsApp membutuhkan kredensial/provider; WhatsApp juga memerlukan opt-in, template Meta yang disetujui, dan webhook.
- Email/reset sandi eksternal belum tersambung. Foto servis disimpan pada tiket dengan batas tiga gambar, maksimal 200 KB per gambar.
- Staging belum diterbitkan karena URI MongoDB Atlas produksi belum tersedia. Socket.IO realtime lokal tidak bertahan di Vercel Functions; produksi memerlukan layanan realtime terpisah.
- Jangan gunakan akun demo atau database lokal untuk data produksi. Sebelum rilis, siapkan backup, observability, kebijakan privasi, dan uji keamanan.

## 6. Tiga issue berikutnya yang masuk akal

1. **Deploy staging dan smoke test** — siapkan Atlas dan environment Vercel, lalu verifikasi frontend, API, login, dan alur servis. *(T-004)*
2. **Uji WhatsApp end-to-end** — lengkapi kredensial Meta, template yang disetujui, webhook, status kirim, dan uji kirim nyata. *(T-064)*
3. **Pilih integrasi pembayaran dan logistik produksi** — ganti sandbox/mock setelah provider dipilih, lalu uji webhook, settlement, tracking, dan alur gagal sebelum rilis lebih luas.
