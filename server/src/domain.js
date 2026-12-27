import {
  Account,
  TechnicianProfile,
  SellerProfile,
  BusinessProfile,
  Product,
  ServiceCategory,
} from './models.js';
import { isDemo } from './domain/shared.js';
import { registerAuthRoutes } from './domain/auth.js';
import { registerServiceRoutes } from './domain/services.js';
import { registerMarketplaceRoutes } from './domain/marketplace.js';
import { registerBusinessRoutes } from './domain/business.js';
import { registerAdminRoutes } from './domain/admin.js';
import { registerAssistantRoutes } from './domain/assistant.js';
import { registerFinanceRoutes } from './domain/finance.js';
import { registerHandoverRoutes } from './domain/handover.js';
import { registerRentRoutes } from './domain/rent.js';
import { registerWhatsAppRoutes } from './domain/whatsapp.js';
export {
  ROLES,
  serviceSteps,
  safe,
  setRealtime,
  shippingAdapter,
  Config,
} from './domain/shared.js';
export async function seedBase() {
  const categories = [
    ['Ganti layar', 'Phone', 150000, 1800000, 'Layar retak atau sentuh tidak responsif'],
    ['Ganti baterai', 'Phone', 120000, 950000, 'Baterai boros atau perangkat mati mendadak'],
    ['Perbaikan laptop', 'Laptop', 150000, 1500000, 'Laptop lambat, panas, atau bermasalah'],
    ['Port pengisian', 'Phone', 100000, 550000, 'Perangkat sulit atau tidak bisa mengisi daya'],
    [
      'Perbaikan perangkat lunak',
      'Semua',
      75000,
      450000,
      'Bootloop, pembaruan, atau pemulihan sistem',
    ],
  ];
  for (const [name, deviceType, min, max, description] of categories)
    await ServiceCategory.updateOne(
      { name },
      {
        $setOnInsert: {
          name,
          deviceType,
          minPrice: min,
          maxPrice: max,
          description,
          warrantyMinimumDays: 30,
          active: true,
        },
      },
      { upsert: true }
    );
  if (!isDemo()) return;
  const demoUsers = [
    ['Rani Putri', 'customer@techcare.test', 'customer', 'customer'],
    ['Dimas Teknisi', 'technician@techcare.test', 'technician_partner', 'technician_partner'],
    ['Internal Care', 'internal@techcare.test', 'technician_internal', 'technician_internal'],
    ['Toko Selular Padang', 'seller@techcare.test', 'seller', 'seller'],
    ['PT Minang Solusi', 'business@techcare.test', 'business', 'business'],
    ['Admin MejaServis', 'admin@techcare.test', 'admin', 'admin'],
    ['Super Admin', 'superadmin@techcare.test', 'super_admin', 'super_admin'],
  ];
  const bcrypt = await import('bcryptjs');
  for (const [name, email, role, activeRole] of demoUsers) {
    let account = await Account.findOne({ email });
    if (!account)
      account = await Account.create({
        name,
        email,
        passwordHash: await bcrypt.default.hash('demo1234', 10),
        roles: [...new Set(['customer', role])],
        activeRole,
      });
    else if (email === 'admin@techcare.test' && account.name === 'Admin TechCare')
      await Account.updateOne({ _id: account.id }, { $set: { name } });
    if (role.includes('technician'))
      await TechnicianProfile.updateOne(
        { userId: account.id },
        {
          $setOnInsert: {
            userId: account.id,
            skills: ['Ganti layar', 'Ganti baterai', 'Perbaikan perangkat lunak'],
            areas: ['Padang', 'Kuranji', 'Padang Barat'],
            methods: ['walk_in', 'technician_visit', 'pickup_delivery'],
            available: true,
            rating: 4.9,
            jobsDone: 128,
            verified: true,
          },
        },
        { upsert: true }
      );
    if (role === 'seller')
      await SellerProfile.updateOne(
        { userId: account.id },
        {
          $setOnInsert: {
            userId: account.id,
            storeName: name,
            verified: true,
            shippingMethods: ['manual', 'automatic'],
          },
        },
        { upsert: true }
      );
    if (role === 'business')
      await BusinessProfile.updateOne(
        { ownerId: account.id },
        {
          $setOnInsert: {
            ownerId: account.id,
            name,
            members: [account.id],
            city: 'Padang',
            active: true,
          },
        },
        { upsert: true }
      );
  }
  await grantConfiguredSuperAdmin();
  const seller = await Account.findOne({ email: 'seller@techcare.test' });
  const samples = [
    {
      name: 'Baterai iPhone 12 OEM',
      category: 'Baterai',
      price: 650000,
      stock: 8,
      condition: 'new',
      shippingType: 'manual',
      manualCourier: 'JNE REG',
      manualShippingCost: 18000,
      description: 'Baterai pengganti berkualitas dengan garansi toko 30 hari.',
      image: '🔋',
      sku: 'BAT-IP12',
    },
    {
      name: 'Samsung Galaxy A54 5G',
      category: 'Smartphone',
      price: 2750000,
      stock: 1,
      condition: 'used',
      shippingType: 'automatic',
      description: 'Perangkat bekas terawat, layar mulus, fungsi normal.',
      image: '📱',
      sku: 'SAM-A54-U1',
      conditionChecklist: ['Layar mulus', 'Semua fungsi normal', 'Baterai sehat 88%'],
      damageNotes: 'Baret halus pada frame kanan. Termasuk kotak dan kabel.',
    },
    {
      name: 'Adaptor USB-C 25W',
      category: 'Aksesori',
      price: 185000,
      stock: 20,
      condition: 'new',
      shippingType: 'automatic',
      description: 'Adaptor fast charging USB-C, aman untuk perangkat kompatibel.',
      image: '🔌',
      sku: 'ACC-25W',
    },
    {
      name: 'Laptop ThinkPad X1 Carbon Gen 8',
      category: 'Laptop',
      price: 7200000,
      stock: 2,
      condition: 'used',
      shippingType: 'manual',
      manualCourier: 'JNE Trucking',
      manualShippingCost: 45000,
      description: 'Laptop bisnis responsif untuk kerja dan produktivitas.',
      image: '💻',
      sku: 'TP-X1-G8',
      conditionChecklist: ['Keyboard normal', 'SSD sehat', 'Layar normal'],
      damageNotes: 'Baret pemakaian ringan pada penutup.',
    },
    {
      name: 'Tempered Glass Universal',
      category: 'Aksesori',
      price: 45000,
      stock: 30,
      condition: 'new',
      shippingType: 'automatic',
      description: 'Pelindung layar dengan pemasangan gratis di toko.',
      image: '✨',
      sku: 'ACC-TG-01',
    },
  ];
  for (const p of samples)
    await Product.updateOne(
      { sku: p.sku },
      { $setOnInsert: { ...p, sellerId: seller.id, active: true } },
      { upsert: true }
    );
}

async function grantConfiguredSuperAdmin() {
  const superAdminEmail = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  if (!superAdminEmail) return;
  const account = await Account.findOne({ email: superAdminEmail }).select('_id roles activeRole');
  if (!account) return;
  if (!account.roles.includes('super_admin') || account.activeRole !== 'super_admin') {
    await Account.updateOne(
      { _id: account.id },
      {
        $addToSet: { roles: 'super_admin' },
        $set: { activeRole: 'super_admin' },
        $inc: { tokenVersion: 1 },
      }
    );
    console.info('[seed] Configured super administrator role enabled.');
  }
}
export function registerRoutes(app, dependencies) {
  registerRentRoutes(app, dependencies);
  registerAssistantRoutes(app);
  registerWhatsAppRoutes(app);
  registerAuthRoutes(app, dependencies);
  registerServiceRoutes(app, dependencies);
  registerFinanceRoutes(app, dependencies);
  registerHandoverRoutes(app, dependencies);
  registerMarketplaceRoutes(app, dependencies);
  registerBusinessRoutes(app, dependencies);
  registerAdminRoutes(app, dependencies);
}
