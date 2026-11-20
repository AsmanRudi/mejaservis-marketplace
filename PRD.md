# Product Requirements Document (PRD)
## Platform Marketplace Servis HP & Laptop Terintegrasi

**Versi:** 1.0  
**Status:** Spesifikasi Full Feature Demo  
**Tanggal:** 19 November 2026  
**Wilayah awal:** Kota Padang, Sumatera Barat, Indonesia  
**Tim:** Solo developer dengan bantuan Codex AI  
**Target:** Demo terintegrasi dalam 7 hari  
**Stack:** MongoDB, Express.js, React.js, Node.js (MERN)

> **Batasan rilis:** V1.0 adalah demonstrasi fitur terintegrasi, **bukan** peluncuran produksi. Pembayaran, payout, dan integrasi logistik dapat menggunakan sandbox/mock. Semua simulasi wajib diberi label jelas.

## 1. Ringkasan Eksekutif

Platform ini adalah marketplace **layanan servis HP dan laptop sebagai bisnis utama**, didukung marketplace multi-vendor untuk penjualan HP, laptop, dan aksesori baru maupun bekas. Platform menghubungkan pelanggan individu (B2C), perusahaan (B2B), teknisi internal, teknisi mitra, seller, dan admin.

Nilai utama: pemesanan mudah, diagnosis awal AI, rekomendasi teknisi, harga transparan, persetujuan biaya sebelum pengerjaan, pelacakan status, pembayaran terpusat melalui penyedia pembayaran, dan garansi digital.

## 2. Masalah dan Tujuan

### Masalah pengguna
- Sulit menemukan teknisi tepercaya dan sesuai spesialisasi.
- Harga servis tidak transparan dan dapat berubah tanpa persetujuan.
- Status pengerjaan dan komunikasi sulit dipantau.
- Booking walk-in, kunjungan, dan antar-jemput belum terintegrasi.
- Perusahaan kesulitan mengelola servis banyak perangkat.
- Seller membutuhkan kanal penjualan dan pengelolaan pesanan.

### Tujuan V1.0
1. Mendemonstrasikan alur servis end-to-end.
2. Mendemonstrasikan alur penjualan produk end-to-end.
3. Mendukung multi-role dengan persetujuan admin.
4. Menghubungkan AI diagnosis, penawaran biaya, pembayaran sandbox, pengiriman, garansi, dan admin.
5. Menyediakan data seed, tes alur kritis, dan deployment demo.

### Di luar target demo
- Pemrosesan dana nyata dan pencairan dana produksi.
- Jaminan SLA operasional lapangan.
- Klaim kepatuhan atau keamanan tingkat produksi tanpa audit.
- Integrasi logistik live bila akses API belum tersedia.

## 3. Persona dan Peran

| Peran | Kebutuhan utama |
|---|---|
| Customer | Diagnosis, booking, pembelian, pembayaran, tracking, klaim |
| Technician Internal | Menerima tugas internal, diagnosis, penawaran, pengerjaan |
| Technician Partner | Profil keahlian, jadwal, pekerjaan, pendapatan |
| Seller | Toko, produk, stok, pesanan, pengiriman |
| Business Account | Inventaris perangkat, servis massal, laporan |
| Admin | Persetujuan peran, moderasi, sengketa, konfigurasi |
| Super Admin | Pengaturan sistem dan pengelolaan admin |

**Multi-role:** satu akun dapat memiliki beberapa peran. Akun baru mendapat peran `customer`. Peran tambahan memerlukan persetujuan admin. Peran admin/super-admin tidak boleh diajukan secara publik. Backend wajib memvalidasi izin setiap endpoint.

## 4. Ruang Lingkup dan Persyaratan Fungsional

### 4.1 Autentikasi dan RBAC (FR-AUTH)
- Registrasi, login, logout, reset password, profil.
- Pengajuan peran dan dokumen verifikasi.
- Admin menyetujui/menolak permohonan disertai alasan.
- Perpindahan dashboard sesuai peran yang telah disetujui.
- Middleware otorisasi di server; perubahan `activeRole` di frontend tidak memberi izin baru.
- Audit log tindakan administratif.

**Acceptance:** pengguna tanpa peran seller tidak dapat mengakses endpoint pengelolaan produk.

### 4.2 Marketplace servis (FR-SRV)
- Kategori servis HP/laptop dan harga referensi.
- Form keluhan terstruktur, unggah foto/video, detail perangkat.
- Pilihan metode: **walk-in**, **on-site**, **pickup & delivery**.
- Pemilihan jadwal dan teknisi.
- Booking, pembatalan, riwayat, status, bukti serah terima.
- Dukungan teknisi internal dan mitra.

**Acceptance:** pelanggan membuat tiket; tiket muncul di dashboard pelanggan dan teknisi terkait.

### 4.3 Diagnosis awal AI (FR-AI)
- Menganalisis keluhan dan informasi perangkat.
- Menanyakan klarifikasi, menyarankan kemungkinan penyebab dan kategori servis.
- Menganalisis foto jika model mendukung.
- Menyimpan hasil dan keterbatasan analisis di tiket.
- Diagnosis final tetap dilakukan teknisi.
- Hindari instruksi perbaikan berbahaya; lindungi media dan data pribadi.

**Acceptance:** analisis tersimpan dan terlihat oleh teknisi.

### 4.4 Technician matching (FR-MAT)
- Rekomendasi berdasarkan spesialisasi, lokasi/area, rating, ketersediaan, dan metode layanan.
- Pelanggan bebas memilih teknisi secara manual.
- Untuk demo gunakan scoring deterministik yang dapat diuji.

### 4.5 Harga, penawaran, dan persetujuan (FR-PRC)
- Platform menampilkan **kisaran harga referensi**, bukan harga final.
- Teknisi membuat diagnosis final dan penawaran terperinci (jasa, suku cadang, kunjungan, biaya tambahan, masa berlaku).
- Pelanggan menyetujui atau menolak penawaran.
- Setiap revisi biaya memerlukan persetujuan ulang.
- Biaya diagnosis/kunjungan harus diumumkan sebelum dikenakan.
- Simpan histori versi penawaran dan waktu persetujuan.

**Aturan kritis:** perbaikan berbayar **tidak boleh dimulai** tanpa persetujuan atas versi penawaran yang berlaku.

### 4.6 Operasional dan tracking servis (FR-OPS)
Alur utama:

`requested → confirmed → diagnosing → awaiting_approval → approved → in_progress → quality_check → completed → delivered`

Status tambahan `cancelled` dan `disputed` diterapkan sesuai aturan transisi. Sistem menyimpan aktor, waktu, dan catatan setiap perubahan. Backend harus menolak transisi ilegal.

### 4.7 Garansi dan klaim (FR-WAR)
- Platform menetapkan **garansi minimum** berdasarkan kategori servis.
- Teknisi dapat menambahkan garansi yang lebih panjang.
- Garansi aktif setelah servis selesai dan perangkat diserahkan.
- Bukti garansi digital, klaim, pemeriksaan, persetujuan/penolakan dengan alasan, dan eskalasi admin.
- Simpan snapshot ketentuan garansi saat transaksi; kebijakan baru tidak mengubah transaksi lama.
- Durasi, pengecualian, dan penanggung biaya klaim dikonfigurasi admin dan harus disahkan sebelum produksi.

### 4.8 Marketplace multi-vendor (FR-MKT)
- Seller mendaftar dan diverifikasi admin.
- Produk HP, laptop, aksesori; kondisi baru atau bekas.
- Untuk barang bekas wajib checklist kondisi, kelengkapan, dan kerusakan.
- Katalog, pencarian, stok, variasi, keranjang, checkout, pesanan, ulasan, retur, sengketa.
- Validasi stok di server dan cegah overselling.

### 4.9 Pengiriman hybrid (FR-SHP)
**Keputusan final:** mendukung **pengiriman manual seller** dan **integrasi logistik otomatis**.

- Manual: seller memilih kurir, mencatat biaya dan resi jika tersedia, memperbarui status.
- Otomatis: adapter logistik untuk opsi kurir, estimasi ongkir, nomor pelacakan, status.
- Pelanggan melihat metode dan biaya sebelum menyetujui checkout.
- Demo dapat menggunakan mock logistics adapter; UI harus menandai data simulasi.
- Perubahan ongkir setelah checkout tidak boleh dilakukan sepihak.
- Status contoh: `pending`, `packed`, `shipped`, `in_transit`, `delivered`, `failed`, `returned`.

### 4.10 Pembayaran, komisi, dan payout (FR-PAY)
- Checkout dan pembayaran **sandbox** melalui payment gateway adapter.
- Webhook dengan verifikasi tanda tangan, idempotensi, dan pencatatan status.
- Ledger komisi platform, saldo mitra, refund simulasi, payout simulasi.
- Jangan menganggap platform berhak menahan/menyalurkan dana secara langsung tanpa penyedia dan pengaturan legal yang sesuai.
- Nilai komisi dibuat konfigurabel; tidak mengarang persentase final.
- Status payout demo harus jelas bertuliskan **simulasi**, bukan transfer nyata.

### 4.11 B2B (FR-B2B)
- Profil perusahaan dan anggota tim.
- Inventaris perangkat.
- Permintaan servis massal yang menghasilkan tiket per perangkat.
- Pelacakan pekerjaan dan laporan biaya.

### 4.12 Chat dan notifikasi (FR-COM)
- Chat terkait tiket/pesanan, riwayat pesan, notifikasi dalam aplikasi.
- Notifikasi perubahan status, penawaran, persetujuan, dan klaim.
- Email/kanal eksternal dapat menggunakan mock adapter.

### 4.13 Dashboard admin (FR-ADM)
- Ringkasan statistik dan aktivitas.
- Persetujuan role, verifikasi teknisi/seller.
- Kategori, harga referensi, konfigurasi garansi dan komisi.
- Pesanan, pembayaran sandbox, klaim, sengketa, audit log.
- Riwayat penawaran dan persetujuan tidak boleh diubah tanpa audit trail.

## 5. Model Data MongoDB

| Koleksi | Tanggung jawab |
|---|---|
| `users` | Identitas, kredensial, roles, activeRole, status |
| `roleApplications` | Role yang diajukan, bukti, status, reviewer |
| `technicianProfiles` | Spesialisasi, area, jadwal, reputasi |
| `sellerProfiles` | Identitas dan verifikasi toko |
| `businessProfiles` | Perusahaan dan anggota |
| `devices` | Perangkat customer/perusahaan |
| `serviceCategories` | Jenis servis dan harga referensi |
| `serviceRequests` | Tiket, metode, jadwal, teknisi, status |
| `diagnosisReports` | AI dan diagnosis teknisi |
| `serviceQuotes` | Item biaya, versi, status, approval |
| `warranties` | Snapshot garansi |
| `warrantyClaims` | Klaim, bukti, keputusan |
| `products` | Katalog, stok, kondisi |
| `carts` | Keranjang |
| `orders` | Pesanan, item snapshot, total |
| `shipments` | Metode, provider, resi, status |
| `payments` | Provider sandbox, reference, status |
| `ledgerEntries` | Pencatatan komisi dan saldo |
| `payoutRequests` | Payout simulasi |
| `conversations`, `messages` | Komunikasi |
| `notifications` | Notifikasi |
| `disputes` | Sengketa |
| `auditLogs` | Jejak perubahan penting |

Gunakan indeks sesuai pola akses, validasi schema, dan transaksi MongoDB pada perubahan stok serta pencatatan finansial yang memerlukan konsistensi.

## 6. Arsitektur dan Integrasi

**Frontend:** React, Vite, Tailwind CSS, React Router, TanStack Query.  
**Backend:** Node.js, Express.js, REST API, Socket.IO.  
**Database:** MongoDB, Mongoose.  
**Integrasi:** AI API, payment sandbox, logistics mock/live adapter, object storage, notification adapter.

**Pola:** modular monolith dalam satu repository, dengan domain `auth`, `users`, `roles`, `services`, `diagnosis`, `technicians`, `quotes`, `warranties`, `products`, `orders`, `shipping`, `payments`, `b2b`, `chat`, `notifications`, `admin`.

Contoh struktur:
```text
/
├── client/
│   └── src/
│       ├── app/
│       ├── components/
│       ├── features/
│       ├── pages/
│       └── lib/
├── server/
│   └── src/
│       ├── config/
│       ├── middleware/
│       ├── modules/
│       ├── integrations/
│       ├── jobs/
│       └── tests/
├── docs/
├── scripts/
└── .env.example
```

**Keamanan minimum:** password hashing, validasi request, RBAC server-side, rate limiting, pembatasan upload, perlindungan data pribadi, verifikasi webhook, idempotensi pembayaran, audit log, pengelolaan secret melalui environment variables. Demo tidak boleh diklaim aman untuk produksi tanpa pengujian lebih lanjut.

## 7. API Awal (Contoh Kontrak)

| Method | Endpoint | Fungsi |
|---|---|---|
| POST | `/api/auth/register` | Registrasi |
| POST | `/api/auth/login` | Login |
| POST | `/api/role-applications` | Ajukan peran |
| PATCH | `/api/admin/role-applications/:id` | Review peran |
| POST | `/api/services` | Buat tiket servis |
| GET | `/api/services/:id` | Detail tiket |
| POST | `/api/services/:id/diagnosis-ai` | Diagnosis AI |
| GET | `/api/technicians/recommendations` | Rekomendasi teknisi |
| POST | `/api/services/:id/quotes` | Kirim penawaran |
| POST | `/api/quotes/:id/approve` | Setujui penawaran |
| PATCH | `/api/services/:id/status` | Ubah status |
| POST | `/api/warranty-claims` | Ajukan klaim |
| POST | `/api/products` | Buat produk |
| GET | `/api/products` | Katalog |
| POST | `/api/orders` | Checkout |
| POST | `/api/shipping/quotes` | Estimasi ongkir |
| PATCH | `/api/shipments/:id` | Update pengiriman manual |
| POST | `/api/payments/checkout` | Mulai pembayaran sandbox |
| POST | `/api/payments/webhook` | Webhook provider |
| POST | `/api/b2b/service-batches` | Servis massal |
| GET | `/api/admin/overview` | Ringkasan admin |

Seluruh endpoint perlu validasi payload, autentikasi dan otorisasi sesuai domain. Kontrak detail (request/response/error) disusun sebelum implementasi masing-masing modul.

## 8. Rencana Pengembangan 7 Hari

| Hari | Fokus | Kriteria selesai |
|---|---|---|
| 1 | Repo, database, auth, RBAC, dashboard | Login dan perpindahan multi-role |
| 2 | Booking, teknisi, metode servis, tracking | Tiket servis terbentuk dan terlihat |
| 3 | AI diagnosis, matching, quotation | Penawaran disetujui sebelum pengerjaan |
| 4 | Seller, katalog, cart, checkout | Pesanan produk terbentuk |
| 5 | Payment sandbox, shipping, B2B | Simulasi pembayaran, pengiriman, servis massal |
| 6 | Chat, notifikasi, garansi, sengketa, admin | Alur operasional lintas peran |
| 7 | Integrasi, seed, tes, perbaikan, deployment | Demo end-to-end berjalan |

**Catatan kelayakan:** tujuh hari untuk solo developer sangat agresif. Target yang realistis adalah demo alur utama dengan mock/sandbox; bukan seluruh kedalaman fitur siap produksi. Prioritaskan kestabilan alur kritis dan keamanan dasar.

## 9. Skenario Uji Penerimaan

- [x] Customer mendaftar dan login.
- [x] Customer mengajukan role Seller; admin menyetujui.
- [x] Customer membuat tiket servis dan menerima diagnosis AI.
- [x] Customer memilih teknisi dan metode servis.
- [x] Teknisi mengirim penawaran; customer menyetujui.
- [x] Backend menolak memulai pekerjaan tanpa approval.
- [x] Revisi penawaran memerlukan approval ulang.
- [x] Teknisi menyelesaikan servis dan garansi digital diterbitkan.
- [x] Customer mengajukan klaim garansi.
- [x] Seller membuat produk baru dan bekas.
- [x] Checkout berhasil dengan pengiriman manual.
- [x] Checkout berhasil dengan logistik mock.
- [x] Pembayaran sandbox memperbarui status pesanan secara idempoten.
- [x] Stok produk berkurang dengan benar dan tidak menjadi negatif.
- [x] Perusahaan membuat servis untuk beberapa perangkat.
- [x] Admin menangani sengketa dan melihat audit log.
- [x] Pengguna tanpa role terkait ditolak oleh API.
- [x] Seluruh alur demo dapat dilakukan tanpa mengubah database secara manual.

Status `[x]` mengacu pada API smoke dan skenario E2E-01–05 yang dicatat dalam `MONITOR_PROGRESS.md` per 20 November 2026. Ini membuktikan demo lokal; bukan deployment staging atau kesiapan produksi.

## 10. Risiko, Asumsi, dan Keputusan Terbuka

**Risiko:** jadwal singkat, ketergantungan API eksternal, kompleksitas transaksi, risiko keamanan, integrasi antar-modul, dan belum siapnya operasional teknisi/seller nyata.

**Asumsi yang perlu dikonfirmasi sebelum produksi:**
- Persentase komisi dan struktur biaya platform.
- Durasi garansi per kategori, pengecualian, dan penanggung biaya klaim.
- Biaya diagnosis, pembatalan, refund, dan retur.
- SLA layanan dan sengketa.
- Pilihan provider payment gateway, logistik, media, dan notifikasi.
- Ketentuan hukum dan privasi serta verifikasi mitra.
- Mekanisme settlement dan payout yang sesuai dengan provider berizin.

Semua parameter yang belum diputuskan harus dibuat **configurable**, bukan diasumsikan sebagai kebijakan final.

## 11. Definition of Done

Full Feature Demo V1.0 selesai bila:
1. Semua peran utama dapat masuk dan menjalankan alur relevan.
2. Alur servis, penawaran, garansi, produk, pembayaran sandbox, dan pengiriman simulasi berjalan terintegrasi.
3. Data tersimpan konsisten, termasuk stok dan histori penawaran.
4. Pengujian kritis autentikasi, otorisasi, pembayaran, dan transisi status lulus.
5. Data seed dan akun demo tersedia.
6. Aplikasi berjalan pada lingkungan staging/demo dan memiliki petunjuk setup.
7. Seluruh mock/sandbox diberi label jelas; tidak ada klaim kesiapan produksi.

## 12. Master Prompt untuk Codex AI

```text
Act as a senior full-stack engineer and software architect.

Build a responsive MERN-stack web application using this PRD.md as the source of truth.

TARGET:
Full Feature Demo V1.0 in 7 days, built by one developer with Codex AI.
This is NOT a production launch. Use sandbox/mock adapters for payment,
payout, logistics, and unavailable external services.

STACK:
React + Vite + Tailwind CSS; Node.js + Express.js; MongoDB + Mongoose;
Socket.IO. Use a modular monolith.

REQUIRED DOMAINS:
Auth/RBAC and admin-approved multi-role; service booking; AI preliminary
diagnosis; technician matching; quote approval; repair tracking; warranties
and claims; multi-vendor products; hybrid manual/automatic shipping;
sandbox payments; commission ledger; simulated payouts; B2B bulk service;
chat; notifications; admin; disputes; audit logs.

NON-NEGOTIABLE RULES:
- No paid repair before approval of the current quote version.
- Any quote revision requires renewed customer approval.
- AI output is preliminary, not the technician's final diagnosis.
- Additional user roles require admin approval.
- Used products require condition disclosures.
- Simulated payouts must never be represented as real transfers.
- Never trust client-side roles or payment statuses.
- Verify webhook authenticity and idempotency.
- Validate stock and critical status transitions on the server.

PROCESS:
1. Inspect the existing repository before changing files.
2. Propose architecture, repository tree, data models, and API contracts.
3. Implement Day 1 foundations and keep the application runnable.
4. Continue module-by-module following the 7-day roadmap.
5. Include seed data for all roles and end-to-end demo flows.
6. Add tests for authorization, quotes, payment, stock, and state changes.
7. Provide .env.example, setup instructions, demo credentials, and
   a clear list of mocked integrations and production gaps.

Start with the repository architecture and Day 1 implementation.
```

---

> **💡 Pro Tip:** Are you ready to create a slide deck from this PRD? Don't start from scratch. Use **Gamma** to convert this PRD into a presentation automatically.
Use the [Gamma AI Presentation Generator](https://try.gamma.app/PRD)
_(Sponsored)_
✅ Professional slides, auto-formatted  
✅ Dozens of polished, customizable templates  
✅ Export and share easily (PDF/PowerPoint)  
✅ No credit card required  

👉 **[Create with Gamma AI – For Free](https://try.gamma.app/PRD)**
