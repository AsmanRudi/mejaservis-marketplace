// Di produksi web dan API harus satu alamat, karena cookie sesi tidak dikirim antar situs.
export const API = import.meta.env.DEV
  ? (import.meta.env.VITE_API_URL || 'http://localhost:4000/api').replace(/\/+$/, '')
  : '/api';
export const money = (value) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value || 0);
export const displayEmail = (email) =>
  email?.endsWith('@techcare.test') ? 'Akun demo' : email?.endsWith('@pelanggan.invalid') ? 'Tanpa akun' : email;
export const roles = {
  customer: 'Pelanggan',
  technician_internal: 'Teknisi toko',
  technician_partner: 'Teknisi mitra',
  seller: 'Penjual',
  business: 'Bisnis',
  admin: 'Admin toko',
  super_admin: 'Pemilik toko',
};
export const methods = {
  walk_in: 'Datang ke toko',
  technician_visit: 'Teknisi ke lokasi',
  pickup_delivery: 'Jemput dan antar',
};
export const statuses = {
  requested: 'Permintaan baru',
  confirmed: 'Terkonfirmasi',
  diagnosing: 'Diagnosis',
  awaiting_approval: 'Menunggu persetujuan',
  approved: 'Disetujui',
  in_progress: 'Sedang diperbaiki',
  quality_check: 'Pemeriksaan kualitas',
  completed: 'Selesai diperbaiki',
  delivered: 'Sudah diserahkan',
  cancelled: 'Dibatalkan',
  disputed: 'Dalam sengketa',
  pending: 'Menunggu pembayaran',
  paid: 'Dibayar',
  processing: 'Diproses',
  awaiting_payment: 'Menunggu pembayaran',
  refunded: 'Dana dikembalikan',
  shipped: 'Dikirim',
  label_created: 'Label dibuat',
  awaiting_seller: 'Menunggu dikirim penjual',
  picked_up: 'Dijemput kurir',
  in_transit: 'Dalam perjalanan',
  exception: 'Ada kendala',
  delivered_order: 'Tiba',
};
export const paymentLabels = {
  pending: 'Menunggu pembayaran',
  paid: 'Lunas',
  refunded: 'Dana dikembalikan',
  cancelled: 'Dibatalkan',
};
export const paymentMethods = {
  cash: 'Tunai',
  transfer: 'Transfer',
  qris: 'QRIS',
  bank_transfer: 'Transfer bank',
  sandbox_transfer: 'Transfer simulasi',
  sandbox_card: 'Kartu simulasi',
};
export const reviewLabels = {
  open: 'Terbuka',
  investigating: 'Sedang ditinjau',
  resolved: 'Selesai',
  requested: 'Menunggu tinjauan',
  pending: 'Menunggu',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  refunded: 'Dana dikembalikan',
  paid: 'Sudah ditransfer',
  simulated: 'Simulasi',
};
export const deviceTypes = { Phone: 'HP', Laptop: 'Laptop', Tablet: 'Tablet', Other: 'Lainnya' };
export const shortId = (id) => String(id).slice(-6).toUpperCase();
export const date = (value) =>
  new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
export const dateTime = (value) =>
  new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
// Nomor MejaServis untuk calon penyewa, bukan nomor toko.
// Paket sewa. Setahun dibayar seharga sepuluh bulan, sama dengan hitungan server.
export const planNames = { basic: 'Dasar', full: 'Lengkap' };
export const planPrice = (prices, plan, billing) => prices[plan] * (billing === 'year' ? 10 : 1);
export const planText = ({ plan, billing }) => `Paket ${planNames[plan]}, dibayar per ${billing === 'year' ? 'tahun' : 'bulan'}`;
export const providerPhone = '082388587200';
export const waLink = (phone, text = '') =>
  `https://wa.me/${phone.replace(/\D/g, '').replace(/^0/, '62')}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

// Menjalankan aksi, menampilkan hasil atau kesalahannya, dan mengembalikan true bila berhasil.
export async function attempt(notify, action, success) {
  try {
    await action();
    if (success) notify(success);
    return true;
  } catch (error) {
    notify(error.message);
    return false;
  }
}
// Foto kamera HP biasanya 3-8 MB; dikecilkan di perangkat agar hemat kuota dan penyimpanan.
export async function compressPhoto(file) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('Foto tidak dapat dibaca. Gunakan JPEG, PNG, atau WebP.');
  });
  const canvas = document.createElement('canvas');
  for (const [size, quality] of [
    [1280, 0.8],
    [1280, 0.6],
    [960, 0.6],
    [640, 0.5],
  ]) {
    const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const photo = canvas.toDataURL('image/jpeg', quality);
    if (photo.length < 260000) return photo;
  }
  throw new Error('Foto terlalu besar. Coba foto lain.');
}
// Tepi kosong dibuang agar logo tidak tampak kecil. Latar transparan dipertahankan.
export async function prepareLogo(file) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('Logo tidak dapat dibaca. Gunakan PNG, JPEG, atau WebP.');
  });
  const canvas = document.createElement('canvas');
  const draw = (size, x, y, width, height) => {
    const scale = Math.min(1, size / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(bitmap, x, y, width, height, 0, 0, canvas.width, canvas.height);
    return context;
  };
  const { data } = draw(1024, 0, 0, bitmap.width, bitmap.height).getImageData(0, 0, canvas.width, canvas.height);
  const clear = data[3] < 10;
  const blank = (i) =>
    data[i + 3] < 10 || (!clear && data[i] > 245 && data[i + 1] > 245 && data[i + 2] > 245);
  let [left, top, right, bottom] = [canvas.width, canvas.height, -1, -1];
  for (let y = 0; y < canvas.height; y++)
    for (let x = 0; x < canvas.width; x++)
      if (!blank((y * canvas.width + x) * 4)) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = y;
      }
  if (right < 0) throw new Error('Gambar ini kosong. Pilih berkas logo yang lain.');
  const ratio = bitmap.width / canvas.width;
  const area = [left, top, right - left + 1, bottom - top + 1].map((n) => n * ratio);
  for (const size of [512, 384, 256, 128]) {
    draw(size, ...area);
    const logo = canvas.toDataURL('image/png');
    if (logo.length < 260000) return logo;
  }
  throw new Error('Logo terlalu besar. Coba berkas lain.');
}
export const initials = (name) =>
  (name.match(/[\p{L}\p{N}]+/gu) || []).slice(0, 2).map((word) => [...word][0].toUpperCase()).join('');
export const whatsappStatuses = {
  pending: 'Menunggu dikirim',
  not_configured: 'API belum dikonfigurasi',
  not_opted_in: 'Belum memberi persetujuan',
  invalid_phone: 'Nomor tidak valid',
  accepted: 'Diterima Meta',
  sent: 'Terkirim',
  delivered: 'Terkirim ke penerima',
  read: 'Dibaca',
  failed: 'Gagal',
};
export const demoAccounts = import.meta.env.DEV
  ? [
      { role: 'customer', email: 'customer@techcare.test' },
      { role: 'technician_partner', email: 'technician@techcare.test' },
      { role: 'technician_internal', email: 'internal@techcare.test' },
      { role: 'seller', email: 'seller@techcare.test' },
      { role: 'business', email: 'business@techcare.test' },
      { role: 'admin', email: 'admin@techcare.test' },
      { role: 'super_admin', email: 'superadmin@techcare.test' },
    ]
  : [];

const pages = [
  'home',
  'services',
  'marketplace',
  'cart',
  'dashboard',
  'orders',
  'products',
  'notifications',
  'devices',
  'admin',
  'intake',
  'tickets',
  'staff',
  'cash',
  'parts',
  'rent',
  'warranty',
  'privacy',
  'terms',
  'contact',
];

export function pageFromHash() {
  const page = window.location.hash.slice(1);
  return pages.includes(page) ? page : 'home';
}

export function readSession() {
  try {
    // Hanya data tampilan. Kunci sesinya ada di cookie yang tidak terbaca JavaScript.
    const saved = JSON.parse(localStorage.getItem('techcare-session') || 'null');
    return saved?.user ? { user: saved.user } : null;
  } catch {
    return null;
  }
}
