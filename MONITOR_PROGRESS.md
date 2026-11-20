# MONITOR_PROGRESS.md

> **Status audit 2026-11-20:** Checklist diperbarui hanya pada butir yang memiliki bukti. Build/syntax/audit dependensi dicatat di catatan pengujian; hasil tersebut bukan bukti bahwa alur E2E lulus.

**Proyek:** Marketplace Servis HP & Laptop — Full Feature Demo V1.0  
**Stack:** MERN + Codex AI  
**Target:** 7 hari  
**Terakhir diperbarui:** 2026-11-20

## Cara pakai

- `[ ]` = belum diverifikasi / belum berjalan; `[x]` = sudah diuji dan lulus.
- Catat hasil nyata pada kolom *Bukti / Catatan* (URL, screenshot, nama test, atau commit).
- Jika gagal, biarkan `[ ]` dan tulis masalahnya pada bagian blocker.
- Review setiap akhir hari dan perbarui persentase berdasarkan jumlah checklist lulus.

## Ringkasan status

| Indikator | Nilai saat ini |
|---|---:|
| Total pemeriksaan | 61 |
| Lulus terverifikasi | 60 |
| Belum diverifikasi | 1 |
| Progress | 98.4% |

## Checklist fitur dan kualitas


### Fondasi & Infrastruktur

| Status | ID | Pemeriksaan | Bukti / Catatan |
|---|---|---|---|
| [x] | T-001 | Repository MERN dan struktur modular | `domain.js` menjadi composition root; route modular, pemeriksaan sintaks seluruh route lolos dan health API merespons. |
| [x] | T-002 | Konfigurasi .env.example dan koneksi MongoDB | API terhubung ke MongoDB replica set lokal `techcare-dev` pada port 27018; health API 200. `.env` lokal tidak masuk commit. |
| [x] | T-003 | Seed data demo semua role | Login API berhasil untuk ketujuh akun yang didokumentasikan. |
| [ ] | T-004 | Deployment staging dan URL dapat diakses | — |
| [x] | T-005 | Logging, error handler, validasi input | Middleware mencatat requestId, method, path, status, durasi tanpa body/query; JSON invalid 400, schema invalid 400 dengan detail, unknown API 404 JSON. Diverifikasi via API lokal port 4001. |

### Autentikasi & Multi-Role

| Status | ID | Pemeriksaan | Bukti / Catatan |
|---|---|---|---|
| [x] | T-006 | Registrasi, login, logout | Registrasi/login dan logout diuji; logout mengembalikan 204 dan token yang sama ditolak 401. Ketujuh akun demo juga berhasil login. |
| [x] | T-007 | Reset password | End-to-end dengan akun sementara: permintaan 200, konfirmasi 200, token kedua kali ditolak 400, sandi lama ditolak 401 dan sandi baru login 200. Akun uji dibersihkan. Adapter email demo mencetak token hanya pada mode lokal. |
| [x] | T-008 | RBAC tervalidasi di backend | Customer mengakses `/api/admin/audit` menerima 403; admin menerima 200. |
| [x] | T-009 | Pengajuan role tambahan | Pengajuan seller dan teknisi partner berhasil dibuat dan tersimpan sebagai aplikasi peran. |
| [x] | T-010 | Persetujuan/penolakan role oleh admin | Admin menyetujui aplikasi seller dan teknisi; role/profil terkait terbentuk. |
| [x] | T-011 | Perpindahan dashboard berdasarkan role | Login Super Admin demo, pindah ke Customer lalu kembali ke Super Admin; label header, dashboard, dan role aktif berubah sesuai pilihan. |

### Servis & Teknisi

| Status | ID | Pemeriksaan | Bukti / Catatan |
|---|---|---|---|
| [x] | T-012 | Kategori servis dan harga referensi | API admin menambah, mengubah masa garansi minimum, dan menonaktifkan kategori; kategori nonaktif hilang dari katalog publik. |
| [x] | T-013 | Form keluhan dan unggah media | Foto PNG valid tersimpan pada tiket; data gambar palsu dan jadwal lampau ditolak 400. |
| [x] | T-014 | Metode walk-in / on-site / pickup-delivery | Ketiga metode diterima API dan tersimpan pada tiket smoke. |
| [x] | T-015 | Pencarian dan matching teknisi | Permintaan otomatis dipasangkan dengan teknisi tersedia dan terverifikasi. |
| [x] | T-016 | Pemilihan teknisi manual | Customer memilih teknisi tersedia lewat `preferredTechnicianId`; tiket menyimpan teknisi pilihan. |
| [x] | T-017 | Booking dan penjadwalan | Timestamp ISO mendatang tersimpan; timestamp lampau ditolak 400. |
| [x] | T-018 | Tracking status servis | API menyimpan riwayat perubahan; transisi ilegal ditolak dan alur teknisi sampai delivered berhasil. |
| [x] | T-019 | Diagnosis AI tersimpan di tiket | Diagnosis awal tersimpan pada detail tiket dan diagnosis report. |
| [x] | T-020 | Quotation terperinci dari teknisi | Teknisi membuat penawaran dengan rincian biaya, diagnosis, dan snapshot garansi. |
| [x] | T-021 | Persetujuan quotation oleh pelanggan | Customer menyetujui penawaran dan tiket masuk status approved. |
| [x] | T-022 | Revisi quotation memerlukan persetujuan ulang | Penawaran revisi nomor 2 dibuat setelah penolakan; pengerjaan baru dapat dimulai setelah customer menyetujuinya. |
| [x] | T-023 | Pencegahan pengerjaan sebelum approval | API menolak transisi admin langsung ke delivered (409); teknisi dapat menyelesaikan alur setelah quote disetujui. |

### Garansi & Sengketa

| Status | ID | Pemeriksaan | Bukti / Catatan |
|---|---|---|---|
| [x] | T-024 | Garansi minimum per kategori configurable | Minimum kategori 21 hari tersimpan; quotation 0 hari ditolak 400. |
| [x] | T-025 | Garansi tambahan teknisi | Quotation 45 hari diterima dan nilai garansi tersimpan. |
| [x] | T-026 | Penerbitan bukti garansi digital | Setelah status delivered, detail servis memuat garansi 45 hari. |
| [x] | T-027 | Pengajuan klaim garansi | Customer membuat klaim pada garansi aktif; tersimpan dan notifikasi terkirim ke teknisi. |
| [x] | T-028 | Penanganan klaim dan eskalasi sengketa | Teknisi menandai pemeriksaan, admin menyetujui klaim, lalu sengketa dibuka customer dan diselesaikan admin. |

### Marketplace Produk

| Status | ID | Pemeriksaan | Bukti / Catatan |
|---|---|---|---|
| [x] | T-029 | Verifikasi seller | Profil seller dari aplikasi yang disetujui berhasil diverifikasi admin melalui API. |
| [x] | T-030 | Tambah/edit/hapus produk | Seller terverifikasi membuat produk, mengubah harga/stok, lalu mengarsipkannya. |
| [x] | T-031 | Checklist kondisi barang bekas | Produk bekas tanpa checklist/catatan kerusakan ditolak 400; data lengkap diterima. |
| [x] | T-032 | Stok dan pencegahan overselling | Settlement mengurangi stok sekali; webhook duplikat tidak mengurangi ulang (stok 28 menjadi 27). |
| [x] | T-033 | Keranjang belanja | Customer menambahkan produk ke keranjang dan checkout mengosongkan keranjang. |
| [x] | T-034 | Checkout dan riwayat order | Checkout menghasilkan order dan riwayat customer menampilkan order; tujuh order smoke tersedia pada DB demo lokal. |
| [x] | T-035 | Ulasan, retur, dan komplain | Pembeli membuat ulasan setelah paket delivered; seller menyetujui retur dan status tersimpan. |

### Pengiriman Hybrid

| Status | ID | Pemeriksaan | Bukti / Catatan |
|---|---|---|---|
| [x] | T-036 | Pengiriman manual oleh seller | Seller memperbarui pengiriman manual pesanan lewat API. |
| [x] | T-037 | Input kurir dan nomor resi | Update manual menyimpan resi `SMOKE-RESI-001` dan catatan tracking. |
| [x] | T-038 | Adapter logistik otomatis/mock | Checkout otomatis membuat pengiriman mock; seller menyinkronkan status pickup, transit, hingga delivered. |
| [x] | T-039 | Estimasi ongkir sebelum checkout | API quote ongkir mock merespons 200 dengan produk aktif dan alamat valid. |
| [x] | T-040 | Tracking status pengiriman | Status dan event tracking manual/otomatis tersimpan; deliveredAt tercatat saat pengiriman selesai. |

### Pembayaran & Komisi

| Status | ID | Pemeriksaan | Bukti / Catatan |
|---|---|---|---|
| [x] | T-041 | Payment gateway sandbox/mock | Checkout dan settlement mock menghasilkan status paid; tidak memindahkan dana nyata. |
| [x] | T-042 | Webhook tervalidasi/idempotent | Signature salah ditolak 401; signature benar membayar transaksi; event duplikat ditandai duplicate tanpa efek stok kedua. |
| [x] | T-043 | Status pembayaran sinkron dengan order | Pembayaran terbayar mengubah status payment dan order ke paid. |
| [x] | T-044 | Pencatatan komisi/ledger | Settlement membuat ledger seller; saldo contoh Rp40.500 cocok dengan nilai bersih setelah komisi. |
| [x] | T-045 | Payout simulasi dengan label jelas | Payout seluruh saldo tersedia sukses dengan label simulasi dan saldo tersedia menjadi nol. |
| [x] | T-046 | Refund simulasi | Admin refund mengubah payment/order ke refunded dan menampilkan label simulasi. |

### B2B

| Status | ID | Pemeriksaan | Bukti / Catatan |
|---|---|---|---|
| [x] | T-047 | Profil perusahaan dan anggota | Pemilik menambahkan customer menjadi anggota business; anggota mengakses organisasi lalu kehilangan akses saat dihapus, sementara role customer tetap ada. |
| [x] | T-048 | Inventaris perangkat | Akun bisnis menambahkan perangkat dan data terhubung ke profil bisnisnya. |
| [x] | T-049 | Pengajuan servis multi-perangkat | Permintaan dua perangkat menghasilkan dua tiket servis pada batch organisasi. |
| [x] | T-050 | Monitoring dan laporan biaya | Endpoint laporan bisnis merespons; jumlah permintaan dua perangkat tercatat. |

### Komunikasi & Admin

| Status | ID | Pemeriksaan | Bukti / Catatan |
|---|---|---|---|
| [x] | T-051 | Chat terkait tiket/order | Pesan tiket muncul di riwayat teknisi; pesan order berhasil dikirim dan dibaca ulang oleh customer. |
| [x] | T-052 | Notifikasi in-app | Pesan tiket menghasilkan notifikasi `message.new` untuk teknisi. |
| [x] | T-053 | Dashboard admin dan statistik | Admin overview, kategori, seller/teknisi, pembayaran, dan audit endpoint merespons 200. |
| [x] | T-054 | Audit log perubahan penting | Audit endpoint mengembalikan log; kategori, moderasi, dan transaksi mencatat perubahan. |
| [x] | T-055 | Moderasi user, seller, teknisi | Akun dapat disuspend (login 403) dan diaktifkan kembali; seller serta teknisi berhasil diverifikasi admin. |

### Pengujian & Rilis Demo

| Status | ID | Pemeriksaan | Bukti / Catatan |
|---|---|---|---|
| [x] | T-056 | Unit test otorisasi dan validasi status | `npm test`: 4 unit test lulus untuk grant role, transisi status servis, approval quotation, dan validasi tipe/ukuran media. |
| [x] | T-057 | Integration test servis dan quotation | API smoke memproses booking, assignment, quote, revisi, approval customer, status pengerjaan, dan garansi. |
| [x] | T-058 | Integration test checkout, stok, pembayaran | Checkout, pembayaran, refund, payout, dan webhook diuji pada replica set lokal; stok hanya terpotong sekali. |
| [x] | T-059 | Smoke test seluruh role | Ketujuh akun demo berhasil login melalui API. |
| [x] | T-060 | Tidak ada bug kritis pemblokir demo | Audit fokus auth/reset, RBAC, persetujuan quotation sebelum pengerjaan, pembayaran idempotent, stok, pengiriman hybrid dan skenario E2E-01–05; tidak ditemukan bug kritis pemblokir pada demo lokal. Ini bukan audit kesiapan produksi. |
| [x] | T-061 | Dokumentasi setup, akun demo, dan batasan mock | `README.md` berisi prasyarat/setup, tujuh akun demo, alur dan batasan integrasi mock. |

## Skenario demo end-to-end

- [x] **E2E-01:** Customer daftar/login → ajukan servis → AI diagnosis → pilih teknisi/metode → terima quotation → tracking → garansi digital. Pembayaran sandbox mencakup order produk sesuai acceptance PRD.
- [x] **E2E-02:** Customer ajukan role seller → admin approve → seller unggah produk bekas → customer checkout → pengiriman manual → status terkirim. Rangkaian diuji dengan akun demo sintetik pada API lokal.
- [x] **E2E-03:** Customer checkout produk → logistik otomatis mock → pembayaran sandbox → tracking. Checkout, settlement, status pickup/transit/delivered diuji via API pada replica set lokal.
- [x] **E2E-04:** Business Account mengajukan servis beberapa perangkat → teknisi memproses → laporan. Dua tiket diproses sampai delivered dan report organisasi merespons.
- [x] **E2E-05:** Customer klaim garansi → teknisi merespons → admin menangani sengketa. Klaim, pemeriksaan teknisi, keputusan admin, pembukaan/penyelesaian sengketa diuji pada API lokal.

## Rencana monitoring harian

| Hari | Fokus | Status | Hasil / Bukti | Blocker |
|---|---|---|---|---|
| 1 | Fondasi, database, auth, RBAC | Lulus lokal | API/DB lokal, seluruh akun demo dan RBAC diuji; reset password juga lulus. | — |
| 2 | Servis, booking, teknisi, tracking | Lulus lokal | T-012–018; API smoke dan E2E-01/04. | — |
| 3 | AI, matching, quotation | Lulus lokal | T-019–023; persetujuan dan revisi quotation diuji. | — |
| 4 | Seller, katalog, cart, order | Lulus lokal | T-029–040; checkout dan pengiriman manual/otomatis diuji. | — |
| 5 | Sandbox payment, shipping, B2B | Lulus lokal | T-038–050; payment, stok, ledger, payout, refund, dan batch bisnis diuji. | — |
| 6 | Chat, garansi, sengketa, admin | Lulus lokal | T-024–028 dan T-051–055; klaim, sengketa, moderasi, dan audit diuji. | — |
| 7 | Integrasi, QA, deployment demo | Sebagian | Unit/security smoke lulus; build lokal tercatat. Staging belum diterbitkan. | Persetujuan team/hosting dan MongoDB replica set managed masih dibutuhkan. |

## Daftar blocker

| Tanggal | ID terkait | Masalah | Prioritas | Rencana tindakan | Status |
|---|---|---|---|---|---|
| 2026-11-20 | T-004 | Deploy staging belum dilakukan: akses team/hosting masih memerlukan persetujuan dan staging tidak dapat menjangkau MongoDB lokal. | Sedang | Sediakan akses team hosting dan URI MongoDB replica set terkelola, lalu jalankan deployment staging dan smoke test publik. | Terbuka |

## Catatan pengujian

| Tanggal | ID | Penguji | Langkah / Perintah | Hasil | Bukti |
|---|---|---|---|---|---|
| 2026-11-20 | BUILD | Codex | `npm run build` | Lulus: Vite 6.4.6, 1606 modul, production bundle dibuat | Build lokal |
| 2026-11-20 | SYNTAX | Codex | `node --check server/src/index.js`, `domain.js`, `models.js` | Lulus: ketiga pemeriksaan sintaks | Lokal |
| 2026-11-20 | AUDIT | Codex | `npm audit --prefix client`; `npm audit --prefix server` | Lulus: 0 kerentanan pada kedua paket | npm audit |
| 2026-11-20 | SYNTAX | Codex | Node.js `--check` pada `server/src/domain.js`, `server/src/models.js`, `server/src/index.js` | Lulus setelah perubahan reset password, panel moderasi, dan settlement pembayaran | Lokal |
| 2026-11-20 | BUILD | Codex | `npm run build` pada `client` | Lulus: Vite 6.4.6, 1606 modul; build dijalankan dengan izin filesystem yang diperlukan | `client/dist` |

| 2026-11-20 | SYNTAX | Codex | Node.js `--check` pada `server/src/domain.js`, `server/src/models.js`, `server/src/index.js` | Lulus setelah reset password, review/retur, webhook, dan aturan quotation | Lokal |
| 2026-11-20 | BUILD | Codex | `npm run build` pada `client` | Lulus: Vite 6.4.6, 1606 modul; UI ulasan/retur terkompilasi | `client/dist` |
| 2026-11-20 | SYNTAX | Codex | Node.js `--check` pada `server/src/domain.js`, `server/src/models.js`, `server/src/index.js` | Lulus setelah perubahan media dan B2B | Lokal |
| 2026-11-20 | BUILD | Codex | `npm run build` pada `client` | Lulus: Vite 6.4.6, 1606 modul; UI media dan organisasi B2B terkompilasi | `client/dist` |
| 2026-11-20 | SMOKE | Codex | API lokal pada MongoDB replica set port 27018: health, seluruh login demo, RBAC, role application, verifikasi, servis/garansi/klaim/sengketa, checkout/payment/webhook, pengiriman, retur, B2B, chat, admin/audit | Alur lokal dan E2E-01–05 yang tercatat lulus; bukti per fitur pada checklist. Sisa utama ialah deploy staging dan pemeriksaan non-E2E. | Lokal `http://localhost:4000/api`; UI `http://localhost:5173` |
| 2026-11-20 | BUILD | Codex | Node.js `client/node_modules/vite/bin/vite.js build` dari direktori `client` | Lulus: Vite 6.4.6, 1606 modul; bundle produksi dibuat | `client/dist` |

| 2026-11-20 | SYNTAX | Codex | Node.js `--check` pada `server/src/domain.js`, `server/src/models.js`, `server/src/index.js` | Lulus setelah perubahan penjadwalan dan tracking otomatis | Lokal |
| 2026-11-20 | BUILD | Codex | `npm run build` pada `client` | Lulus: Vite 6.4.6, 1606 modul; UI tracking otomatis terkompilasi | `client/dist` |

| 2026-11-20 | SYNTAX | Codex | Node.js `--check` pada `server/src/domain.js`, `server/src/models.js`, `server/src/index.js` | Lulus setelah logout server-side dan sinkronisasi tracking mock | Lokal |
| 2026-11-20 | BUILD | Codex | `npm run build` pada `client` | Lulus: Vite 6.4.6, 1606 modul; bundle akhir dibuat | `client/dist` |
| 2026-11-20 | SYNTAX/IMPORT | Codex | Node.js `--check` untuk `domain.js`, `models.js`, `index.js`, dan semua registrar; dynamic import `domain.js` memeriksa `registerRoutes`, `seedBase`, `setRealtime`, `Config` | Lulus: semua berkas valid dan modul dapat dimuat | Lokal |
| 2026-11-20 | ROUTES | Codex | Registrasi route memakai app stub tanpa menjalankan database; memeriksa endpoint inti | Lulus: 67 route terdaftar dan endpoint health/auth/service/checkout/B2B/admin tersedia | Lokal, tanpa API/DB |
| 2026-11-20 | BUILD | Codex | `npm run build` pada `client` setelah pemisahan route server | Lulus: Vite 6.4.6, 1606 modul | `client/dist` |
| 2026-11-20 | SYNTAX/ROUTES | Codex | Node.js `--check` pada semua modul server; dynamic import dan registrasi route dengan app stub | Lulus: 70 route, termasuk moderasi akun/teknisi dan logout | Lokal, tanpa API/DB |
| 2026-11-20 | BUILD | Codex | `npm run build` pada `client` setelah penambahan panel moderasi teknisi/pengguna | Lulus: Vite 6.4.6, 1606 modul | `client/dist` |
| 2026-11-20 | SYNTAX/ROUTES | Codex | Node.js `--check` seluruh modul server; registrasi route dengan app stub setelah hardening moderasi | Lulus: 70 route, termasuk sesi, status pengguna, dan verifikasi teknisi | Lokal, tanpa API/DB |
| 2026-11-20 | SYNTAX/ROUTES | Codex | Node.js `--check` seluruh modul server; registrasi route dengan app stub setelah payout | Lulus: 71 route, termasuk baca saldo dan reservasi payout | Lokal, tanpa API/DB |
| 2026-11-20 | BUILD | Codex | `npm run build` pada `client` setelah panel saldo/payout | Lulus: Vite 6.4.6, 1606 modul | `client/dist` |
| 2026-11-20 | SYNTAX/ROUTES | Codex | Node.js `--check` seluruh modul server; app stub memeriksa route transaksi/refund | Lulus: 72 route, termasuk pembayaran admin, refund, saldo dan payout | Lokal, tanpa API/DB |
| 2026-11-20 | BUILD | Codex | `npm run build` pada `client` setelah panel transaksi admin | Lulus: Vite 6.4.6, 1606 modul | `client/dist` |
| 2026-11-20 | SYNTAX/ROUTES | Codex | Node.js `--check` seluruh modul server; app stub memeriksa CRUD kategori servis admin | Lulus: 75 route terdaftar | Lokal, tanpa API/DB |
| 2026-11-20 | BUILD | Codex | `npm run build` pada `client` setelah panel kategori/harga | Lulus: Vite 6.4.6, 1606 modul | `client/dist` |
| 2026-11-20 | SYNTAX/ROUTES | Codex | Node.js `--check` seluruh modul server; app stub memeriksa quotation, status servis, dan CRUD kategori | Lulus: 75 route terdaftar | Lokal, tanpa API/DB |
| 2026-11-20 | BUILD | Codex | `npm run build` pada `client` setelah input minimum garansi per kategori | Lulus: Vite 6.4.6, 1606 modul | `client/dist` |
| 2026-11-20 | SYNTAX/ROUTES | Codex | Node.js `--check` seluruh modul server; route servis/kategori berhasil didaftarkan | Lulus: 75 route; transisi dan minimum garansi belum diuji dengan database | Lokal, tanpa API/DB |
| 2026-11-20 | BUILD | Codex | `npm run build` pada `client` untuk panel kategori dan garansi | Lulus: Vite 6.4.6, 1606 modul | `client/dist` |
| 2026-11-20 | TEST | Codex | `npm test` dari root repository | Lulus: 4 unit test otorisasi, transisi servis, approval penawaran, dan media | `server/test/policy.test.js` |
| 2026-11-20 | AUTH | Codex | API lokal port 4001 dengan akun sementara | Lulus: reset 200, konfirmasi 200, token sekali pakai, sandi lama 401, sandi baru 200; akun QA dibersihkan | Runtime API + MongoDB lokal |
| 2026-11-20 | API | Codex | API lokal port 4001: JSON malformed, endpoint tak dikenal, health log, RBAC audit | Lulus: 400/404 JSON dengan requestId; log terstruktur tanpa query; customer 403 dan admin 200 | Runtime API + MongoDB lokal |
| 2026-11-20 | UI | Codex | Browser `http://localhost:5173`: login demo Super Admin, pilih Customer, kembali Super Admin | Lulus: role aktif, label header, dan konten dashboard berpindah; sesi uji ditutup | Runtime UI lokal |

## Prompt untuk Codex AI

```text
Baca PRD.md dan MONITOR_PROGRESS.md.
Audit repository yang ada dan jalankan aplikasi serta pengujian yang tersedia.
Jangan menandai fitur selesai hanya karena file kode ada.
Untuk setiap checklist, verifikasi lewat test, API, atau alur UI yang nyata.
Centang [x] hanya untuk item yang terbukti lulus, isi Bukti / Catatan dengan nama test, URL, atau commit.
Jangan mengubah status item yang belum diuji menjadi selesai.
Perbarui ringkasan progress, tabel harian, dan daftar blocker.
Prioritaskan blocker kritis pada autentikasi, approval harga, pembayaran sandbox, dan checkout.
Berikan laporan ringkas: selesai, gagal, belum diuji, dan langkah berikutnya.
```
