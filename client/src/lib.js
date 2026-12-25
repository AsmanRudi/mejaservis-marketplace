export const API = (
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:4000/api' : '/api')
).replace(/\/+$/, '');
export const money = (value) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value || 0);
export const displayEmail = (email) => (email?.endsWith('@techcare.test') ? 'Akun demo' : email);
export const roles = {
  customer: 'Customer',
  technician_internal: 'Teknisi internal',
  technician_partner: 'Teknisi mitra',
  seller: 'Seller',
  business: 'Bisnis',
  admin: 'Admin',
  super_admin: 'Super Admin',
};
export const methods = {
  walk_in: 'Datang ke toko',
  technician_visit: 'Teknisi ke lokasi',
  pickup_delivery: 'Jemput & antar',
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
  awaiting_seller: 'Menunggu seller',
  picked_up: 'Dijemput kurir',
  in_transit: 'Dalam perjalanan',
  exception: 'Ada kendala',
  delivered_order: 'Tiba',
};
export const paymentLabels = {
  pending: 'Menunggu pembayaran',
  paid: 'Lunas (simulasi)',
  refunded: 'Dana dikembalikan',
};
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
  'warranty',
];

export function pageFromHash() {
  const page = window.location.hash.slice(1);
  return pages.includes(page) ? page : 'home';
}

export function readSession() {
  try {
    return JSON.parse(localStorage.getItem('techcare-session') || 'null');
  } catch {
    return null;
  }
}
