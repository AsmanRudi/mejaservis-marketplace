export const API = (
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:4000/api' : '/api')
).replace(/\/+$/, '');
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
