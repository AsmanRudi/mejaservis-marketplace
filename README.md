<p align="center">
  <img src="client/public/mejaservis-mark.svg" alt="Logo MejaServis" width="88" height="88" />
</p>

<h1 align="center">MejaServis</h1>

<p align="center">
  <strong>Servis selesai. Perangkat kembali. Tenang dari awal.</strong><br />
  Marketplace servis HP dan laptop yang menghubungkan pelanggan, teknisi, seller, dan bisnis di Padang.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Status-Demo%20V1.0-F05B45?style=flat-square" alt="Status Demo V1.0" />
  <img src="https://img.shields.io/badge/Frontend-React%20%2B%20Vite-61DAFB?style=flat-square&logo=react&logoColor=20232A" alt="React dan Vite" />
  <img src="https://img.shields.io/badge/Backend-Node.js%20%2B%20Express-43853D?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js dan Express" />
  <img src="https://img.shields.io/badge/Database-MongoDB-47A248?style=flat-square&logo=mongodb&logoColor=white" alt="MongoDB" />
</p>

<p align="center">
  <a href="#tentang-mejaservis">Tentang</a> ·
  <a href="#fitur-utama">Fitur</a> ·
  <a href="#menjalankan-di-lokal">Mulai</a> ·
  <a href="#akun-demo">Akun demo</a> ·
  <a href="#batasan-demo">Batasan</a>
</p>

---

## Tentang MejaServis

MejaServis adalah demonstrasi platform marketplace dengan **layanan servis sebagai fokus utama**, didukung toko multi-seller untuk perangkat dan aksesori. Pengguna dapat mengikuti proses servis dari booking hingga garansi, sementara bisnis dapat mengelola banyak perangkat dalam satu akun.

> **Wilayah demo:** Padang, Sumatera Barat · **Rilis:** Full Feature Demo V1.0 · **Status:** berjalan lokal; staging belum diterbitkan.

## Fitur utama

| Area | Yang tersedia |
|---|---|
| 🔐 Akun & akses | Registrasi, login, logout, reset sandi demo, multi-role, dan pemeriksaan izin di backend. |
| 🛠️ Servis perangkat | Booking HP/laptop, pilihan walk-in/kunjungan/antar-jemput, jadwal, media, dan tracking status. |
| 🧠 Diagnosis awal | Indikasi diagnosis demo tersimpan di tiket; diagnosis akhir tetap dilakukan teknisi. |
| 💬 Penawaran biaya | Rincian quotation, revisi, persetujuan pelanggan, dan penguncian pengerjaan sebelum quotation disetujui. |
| 🧰 Teknisi | Pencocokan teknisi terverifikasi berdasarkan keahlian, area, metode, dan ketersediaan. |
| 🛍️ Marketplace | Katalog, kondisi barang bekas, stok, keranjang, checkout, ulasan, retur, dan komplain. |
| 🚚 Pengiriman | Pengiriman manual oleh seller atau opsi logistik otomatis simulasi dengan tracking. |
| 💳 Pembayaran | Payment sandbox, webhook idempoten, ledger, refund, dan payout simulasi. Tidak ada dana nyata yang dipindahkan. |
| 🏢 Bisnis | Anggota, inventaris, permintaan servis massal, dan laporan biaya. |
| 🛡️ Operasional | Chat, notifikasi, garansi digital, klaim, sengketa, moderasi, dan audit log. |

## Teknologi

| Bagian | Teknologi |
|---|---|
| Frontend | React 18, Vite, CSS responsif, Lucide Icons |
| Backend | Node.js, Express, REST API, Socket.IO |
| Database | MongoDB, Mongoose; replica set untuk transaksi |
| Validasi | Zod |
| Keamanan dasar | bcrypt, JWT, Helmet, rate limit, RBAC server-side |

## Menjalankan di lokal

### Prasyarat

- Node.js **22.23.5** (atau Node.js 20+)
- npm 10+
- MongoDB 6+ yang berjalan sebagai replica set
- PowerShell di Windows

### 1. Jalankan MongoDB replica set

Buka PowerShell pertama dari folder proyek dan biarkan terminal ini berjalan:

```powershell
New-Item -ItemType Directory -Force .local-mongo
mongod --replSet techcare-dev --port 27018 --dbpath .local-mongo --bind_ip 127.0.0.1
```

Inisialisasi replica set satu kali dari PowerShell kedua:

```powershell
mongosh "mongodb://127.0.0.1:27018/admin" --eval "rs.initiate({_id:'techcare-dev',members:[{_id:0,host:'127.0.0.1:27018'}]})"
```

### 2. Siapkan konfigurasi dan dependency

Jalankan dari folder proyek:

```powershell
nvm use 22.23.5
npm install
npm --prefix client install
npm --prefix server install
Copy-Item server/.env.example server/.env
```

Isi `server/.env` dengan secret lokal acak untuk `JWT_SECRET` dan `PAYMENT_WEBHOOK_SECRET` (masing-masing minimal 32 karakter). Untuk lokal, `MONGO_URI` contoh sudah mengarah ke replica set port 27018. File `server/.env` tidak di-commit.

`SUPER_ADMIN_EMAIL` opsional. Atur ke email akun yang sudah terdaftar untuk menjadikannya super admin saat API mulai. Untuk menguji reset sandi lokal, aktifkan `PASSWORD_RESET_DEMO=true`; token akan dicetak di terminal server.

### 3. Jalankan aplikasi

```powershell
npm run dev
```

| Layanan | Alamat |
|---|---|
| Web | <http://localhost:5173> |
| API health | <http://localhost:4000/api/health> |

Seed demo dibuat idempoten saat API mulai. Jika ingin menjalankan seed manual:

```powershell
npm run seed
```

## Akun demo

Semua akun di bawah memakai kata sandi **`demo1234`**. Gunakan hanya untuk demo lokal.

| Peran | Email |
|---|---|
| Customer | `customer@techcare.test` |
| Teknisi mitra | `technician@techcare.test` |
| Teknisi internal | `internal@techcare.test` |
| Seller | `seller@techcare.test` |
| Bisnis | `business@techcare.test` |
| Admin | `admin@techcare.test` |
| Super Admin | `superadmin@techcare.test` |

## Alur demo yang disarankan

1. Masuk sebagai customer, buat tiket servis dan tinjau indikasi awal.
2. Masuk sebagai teknisi, terima tiket, lalu kirim quotation terperinci.
3. Kembali sebagai customer untuk menyetujui quotation; setelah itu teknisi dapat memproses servis hingga garansi digital terbit.
4. Masuk sebagai seller untuk mengelola produk dan pengiriman; checkout serta pembayaran memakai simulasi.
5. Coba akun bisnis untuk menambahkan perangkat dan membuat permintaan servis massal.
6. Masuk sebagai admin untuk meninjau verifikasi, sengketa, transaksi, kategori, dan audit.

## Pemeriksaan

```powershell
npm test
npm run build
```

Unit test mencakup aturan role, transisi status servis, syarat persetujuan quotation, dan validasi media.

## Struktur proyek

```text
.
├── client/                 # React + Vite
│   ├── public/              # Logo MejaServis
│   └── src/                 # UI, halaman, dan styling
├── server/                 # Express + MongoDB
│   ├── src/domain/           # Route domain auth, servis, marketplace, bisnis, admin
│   └── test/                 # Unit test kebijakan
├── PRD.md                   # Spesifikasi produk
└── MONITOR_PROGRESS.md      # Checklist implementasi dan bukti uji
```

## Batasan demo

- Diagnosis AI, pembayaran, payout, notifikasi email, dan integrasi logistik memakai adapter simulasi.
- Pembayaran, refund, serta payout demo tidak memindahkan dana nyata.
- Reset sandi menggunakan adapter email demo; email/SMS eksternal belum terhubung.
- Foto servis disimpan di dokumen tiket dengan batas maksimal tiga gambar, 200 KB per gambar.
- Data demo dan akun bersama bukan untuk produksi. Sebelum peluncuran, siapkan kebijakan privasi, penyimpanan media, provider resmi, backup, observability, dan audit keamanan.
- Deployment staging masih menunggu proyek Vercel dan database replica set terkelola.

## Dokumentasi proyek

- [PRD platform](PRD.md)
- [Monitor progres dan bukti pengujian](MONITOR_PROGRESS.md)

---

<p align="center">
  © 2026 MejaServis Padang · Dibuat dengan perhatian.<br />
  Programer: <strong>Rudi Asman Salim</strong>
</p>
