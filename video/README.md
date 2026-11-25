# MejaServis · Promo 60 detik

Video vertikal 9:16 berbasis Remotion, 60 detik, 30 fps, 720 × 1280. Isinya motion graphic informatif tentang alur servis, teknisi, transparansi estimasi, garansi tercatat, dan marketplace lokal.

## Menjalankan di VS Code

```powershell
npm install
npm run audio
npm run studio
```

Studio akan menampilkan komposisi `MejaServisPromo` untuk ditinjau. Render MP4 dengan:

```powershell
npm run render
```

Hasil render tersimpan di `out/mejaservis-promo-60s.mp4`. Audio latar adalah musik ambient sintetis buatan lokal; tidak memakai musik berlisensi eksternal. Salin logo resmi dari `client/public/mejaservis-mark.svg` ke `public/` sebelum render jika belum tersedia.

Untuk kualitas 1080 × 1920, ubah `width` dan `height` komposisi di `src/root.jsx`, lalu jalankan render kembali.
