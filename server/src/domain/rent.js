import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { Account, Config, RentInvoice, Product, ServiceRequest, Tenant } from '../models.js';
import { emailEnabled, sendEmail } from '../email.js';
import { limiter, sharedStore } from '../security.js';
import { audit, notifyAdmins } from './shared.js';

// Dua sisi dari sewa: situs MejaServis (PLATFORM=1) menagih dan memantau,
// sedangkan tiap toko (RENT_URL dan RENT_KEY) melapor dan menampilkan tagihannya.
export const isPlatform = () => process.env.PLATFORM === '1';
const isLinked = () => Boolean(process.env.RENT_URL && process.env.RENT_KEY);
const hash = (key) => createHash('sha256').update(key).digest('hex');

// Masa sewa dihitung per tanggal WIB, disimpan sebagai YYYY-MM-DD.
const today = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const addDays = (day, count) => new Date(Date.parse(day) + count * 864e5).toISOString().slice(0, 10);
// Tanggal 31 menjadi akhir bulan pada bulan pendek, lalu kembali ke 31.
export function nextMonth(day, anchor, months = 1) {
  const [year, month] = day.split('-').map(Number);
  const target = month - 1 + months;
  const last = new Date(Date.UTC(year, target + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, target, Math.min(anchor, last))).toISOString().slice(0, 10);
}

const planNames = { basic: 'Dasar', full: 'Lengkap' };
// Bayar 6 bulan seharga 5 bulan, atau setahun seharga 10 bulan.
const billings = {
  month: { months: 1, paid: 1, label: 'bulanan' },
  half: { months: 6, paid: 5, label: '6 bulanan' },
  year: { months: 12, paid: 10, label: 'tahunan' },
};
const TRIAL_MS = 24 * 3600e3;
const BASIC_STAFF = 2;
const defaults = { priceBasic: 199000, priceFull: 249000, invoiceDays: 7, bankName: '', bankAccountNumber: '', bankAccountHolder: '' };
const settings = async () => {
  const saved = (await Config.findOne({ key: 'rent' }).lean())?.value || {};
  return Object.fromEntries(Object.entries(defaults).map(([key, value]) => [key, saved[key] ?? value]));
};
// Alamat situs MejaServis untuk iklan di kaki halaman toko.
export const providerUrl = () =>
  !isPlatform() && /^https?:\/\//.test(process.env.RENT_URL || '')
    ? process.env.RENT_URL.replace(/\/+$/, '')
    : null;
export const rentPrices = async () => {
  const { priceBasic, priceFull } = await settings();
  return { basic: priceBasic, full: priceFull };
};
const rupiah = (value) => `Rp${value.toLocaleString('id-ID')}`;

// Toko yang disewa sebelum ada dua paket memakai Lengkap.
const chosen = ({ plan = 'full', billing = 'month' }) => ({ plan, billing });

export async function createDueInvoices(now = today()) {
  const { invoiceDays } = await settings();
  const prices = await rentPrices();
  const limit = addDays(now, invoiceDays);
  // Selama coba gratis belum ada tagihan.
  const due = { status: 'active', nextStart: { $lte: limit }, trialEndsAt: { $not: { $gt: new Date() } } };
  for (const tenant of await Tenant.find(due).lean()) {
    const { plan, billing } = chosen(tenant);
    const amount = prices[plan] * billings[billing].paid;
    let start = tenant.nextStart;
    while (start <= limit) {
      const next = nextMonth(start, tenant.anchorDay, billings[billing].months);
      const dueDate = start > tenant.firstDue ? start : tenant.firstDue;
      try {
        await RentInvoice.create({
          tenantId: String(tenant._id),
          periodStart: start,
          periodEnd: addDays(next, -1),
          dueDate,
          amount,
          plan,
          billing,
          status: 'unpaid',
        });
        if (emailEnabled())
          await sendEmail({
            to: tenant.email,
            subject: `Tagihan sewa MejaServis ${tenant.storeName}`,
            text: `Tagihan sewa ${tenant.storeName} (paket ${planNames[plan]}, ${billings[billing].label}) sebesar ${rupiah(amount)} jatuh tempo ${dueDate}. Rincian dan nomor rekening ada di menu Tagihan sewa di aplikasi toko Anda.`,
          }).catch((error) => console.warn(`[rent] Email tagihan gagal: ${error.message}`));
      } catch (error) {
        // Masa sewa ini sudah ditagih oleh pemeriksaan lain yang berjalan bersamaan.
        if (error.code !== 11000) throw error;
      }
      await Tenant.updateOne({ _id: tenant._id, nextStart: start }, { $set: { nextStart: next } });
      start = next;
    }
  }
}

// Keadaan sewa toko ini menurut laporan terakhir dari MejaServis.
let rent = null;
export const rentStatus = () => (isLinked() ? rent?.status || 'active' : null);
// Paket yang berlaku di toko ini. Toko yang belum terhubung tidak dibatasi.
export const shopPlan = () =>
  isLinked() && rent?.plan === 'basic' && !(new Date(rent.trialEndsAt || 0) > new Date()) ? 'basic' : 'full';
export const fullPlan = (_req, res, next) =>
  shopPlan() === 'full' ? next() : res.status(402).json({ error: 'Bagian ini ada di paket Lengkap. Pemilik toko bisa pindah paket dari menu Tagihan sewa.' });
// Pesan penolakan bila satu karyawan aktif lagi melewati batas paket Dasar.
export async function staffLimit() {
  if (shopPlan() === 'full') return null;
  const staff = await Account.countDocuments({
    roles: { $in: ['technician_internal', 'admin'], $ne: 'super_admin' },
    status: { $ne: 'suspended' },
  });
  return staff < BASIC_STAFF
    ? null
    : `Paket Dasar memuat ${BASIC_STAFF} karyawan aktif. Nonaktifkan salah satu, atau pindah ke paket Lengkap dari menu Tagihan sewa.`;
}
async function callPlatform(path, body) {
  const response = await fetch(`${process.env.RENT_URL.replace(/\/+$/, '')}/api/platform/${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RENT_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`MejaServis menjawab ${response.status}.`);
  return response.json();
}
async function syncRent() {
  const [openServices, monthServices, staff, products, last] = await Promise.all([
    ServiceRequest.countDocuments({ status: { $nin: ['delivered', 'cancelled'] } }),
    ServiceRequest.countDocuments({ createdAt: { $gte: new Date(Date.now() - 30 * 864e5) } }),
    Account.countDocuments({
      roles: { $in: ['technician_internal', 'admin', 'super_admin'] },
      status: 'active',
    }),
    Product.countDocuments({ active: true }),
    ServiceRequest.findOne().sort({ updatedAt: -1 }).select('updatedAt').lean(),
  ]);
  rent = await callPlatform('heartbeat', {
    openServices,
    monthServices,
    staff,
    products,
    lastServiceAt: last?.updatedAt || null,
  });
  await Config.updateOne({ key: 'rentState' }, { $set: { value: rent } }, { upsert: true });
}
export async function startRentJobs() {
  if (!isPlatform() && !isLinked()) return;
  // Bila MejaServis tidak terjangkau setelah mulai ulang, keadaan terakhir tetap berlaku.
  rent = (await Config.findOne({ key: 'rentState' }).lean())?.value || null;
  const run = async () => {
    try {
      if (isPlatform()) await createDueInvoices();
      if (isLinked()) await syncRent();
    } catch (error) {
      console.warn(`[rent] ${error.message}`);
    }
  };
  setInterval(run, 10 * 60 * 1000).unref();
  run();
}

const text = (max, min = 0) => z.string().trim().min(min).max(max);
const tenantInput = z
  .object({
    storeName: text(80, 2),
    ownerName: text(80, 2),
    phone: text(30).regex(/^\+?[0-9][0-9 -]{7,}$/),
    email: text(180).email().toLowerCase(),
    city: text(80, 2),
    note: text(500).optional(),
  })
  .strict();
const planInput = z.object({ plan: z.enum(['basic', 'full']), billing: z.enum(Object.keys(billings)) }).strict();
const signupInput = tenantInput.extend({
  plan: planInput.shape.plan.default('full'),
  billing: planInput.shape.billing.default('month'),
});
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => !Number.isNaN(Date.parse(v)));

export function registerRentRoutes(app, { requireAuth, allow }) {
  // Toko yang dihentikan sementara tetap bisa membaca datanya dan membayar sewa.
  app.use('/api', (req, res, next) =>
    ['suspended', 'ended'].includes(rentStatus()) &&
    req.method !== 'GET' &&
    !/^\/(auth|rent|platform|notifications)(\/|$)/.test(req.path)
      ? res.status(402).json({ error: 'Toko ini sedang dihentikan sementara, jadi data tidak dapat diubah.' })
      : next()
  );
  app.get('/api/rent', requireAuth, allow('super_admin'), async (_req, res) => {
    if (!isLinked()) return res.json({ linked: false });
    let stale = false;
    try {
      await syncRent();
    } catch (error) {
      console.warn(`[rent] ${error.message}`);
      stale = true;
    }
    res.json({ linked: true, stale, ...rent });
  });
  app.post('/api/rent/invoices/:id/report', requireAuth, allow('super_admin'), async (req, res) => {
    if (!isLinked()) return res.status(404).json({ error: 'Toko ini tidak memakai tagihan sewa.' });
    try {
      rent = await callPlatform('report', { invoiceId: req.params.id });
    } catch (error) {
      console.warn(`[rent] ${error.message}`);
      return res.status(502).json({ error: 'Laporan belum terkirim ke MejaServis. Coba lagi sebentar.' });
    }
    res.json({ linked: true, ...rent });
  });
  if (!isPlatform()) return;

  const owner = [requireAuth, allow('super_admin')];
  const listInvoices = async (filter, count) => {
    const now = today();
    const rows = await RentInvoice.find(filter).sort({ periodStart: -1, _id: -1 }).limit(count).lean();
    return rows.map((row) => ({
      ...row,
      overdue: ['unpaid', 'reported'].includes(row.status) && row.dueDate < now,
    }));
  };
  const tenantView = async (tenant) => {
    const { bankName, bankAccountNumber, bankAccountHolder } = await settings();
    return {
      status: tenant.status,
      ...chosen(tenant),
      trialEndsAt: tenant.trialEndsAt || null,
      prices: await rentPrices(),
      bankName,
      bankAccountNumber,
      bankAccountHolder,
      invoices: await listInvoices({ tenantId: String(tenant._id) }, 24),
    };
  };
  const byKey = async (req, res, next) => {
    const key = req.headers.authorization?.replace(/^Bearer\s+/i, '');
    req.tenant = key && (await Tenant.findOne({ keyHash: hash(key) }).lean());
    if (!req.tenant) return res.status(401).json({ error: 'Kunci toko tidak dikenal.' });
    next();
  };
  app.post('/api/platform/heartbeat', byKey, async (req, res) => {
    const count = z.number().int().min(0);
    const stats = z
      .object({
        openServices: count,
        monthServices: count,
        staff: count,
        products: count,
        lastServiceAt: z.string().datetime().nullable(),
      })
      .parse(req.body);
    await createDueInvoices();
    await Tenant.updateOne({ _id: req.tenant._id }, { $set: { stats, lastSeenAt: new Date() } });
    res.json(await tenantView(req.tenant));
  });
  app.post('/api/platform/report', byKey, async (req, res) => {
    const { invoiceId } = z.object({ invoiceId: z.string().regex(/^[a-f0-9]{24}$/) }).parse(req.body);
    const invoice = await RentInvoice.findOneAndUpdate(
      { _id: invoiceId, tenantId: String(req.tenant._id), status: 'unpaid' },
      { $set: { status: 'reported', reportedAt: new Date() } }
    );
    if (invoice)
      await notifyAdmins('rent', `${req.tenant.storeName} melaporkan transfer sewa ${rupiah(invoice.amount)}. Periksa rekening Anda.`);
    res.json(await tenantView(req.tenant));
  });

  app.post(
    '/api/platform/signup',
    limiter({ windowMs: 60 * 60 * 1000, limit: 10, store: sharedStore('daftar-toko') }, 'Terlalu banyak pendaftaran. Coba lagi dalam satu jam.'),
    async (req, res) => {
      const tenant = await Tenant.create({ ...signupInput.parse(req.body), status: 'new', source: 'form' });
      await notifyAdmins('tenant', `${tenant.get('storeName')} mendaftar paket ${planNames[tenant.get('plan')]}.`);
      res.status(201).json({ received: true });
    }
  );
  app.get('/api/platform/tenants', ...owner, async (_req, res) => {
    await createDueInvoices();
    const [tenants, open, closed, value] = await Promise.all([
      Tenant.find().select('-keyHash').sort({ createdAt: -1 }).lean(),
      listInvoices({ status: { $in: ['unpaid', 'reported'] } }, 1000),
      listInvoices({ status: { $in: ['paid', 'void'] } }, 100),
      settings(),
    ]);
    res.json({ tenants, invoices: [...open, ...closed], settings: value, now: new Date() });
  });
  app.post('/api/platform/tenants', ...owner, async (req, res) => {
    const tenant = await Tenant.create({ ...signupInput.parse(req.body), status: 'new', source: 'manual' });
    await audit(req.user.id, 'tenant_added', 'Tenant', tenant.id);
    res.status(201).json(tenant);
  });
  app.patch('/api/platform/tenants/:id', ...owner, async (req, res) => {
    const tenant = await Tenant.findByIdAndUpdate(req.params.id, { $set: tenantInput.parse(req.body) }, { new: true }).select('-keyHash');
    if (!tenant) return res.status(404).json({ error: 'Toko tidak ditemukan.' });
    res.json(tenant);
  });
  // Kunci hanya diperlihatkan sekali; yang disimpan hanya hash-nya.
  const newKey = () => {
    const key = randomBytes(32).toString('hex');
    return { key, keyHash: hash(key) };
  };
  app.post('/api/platform/tenants/:id/activate', ...owner, async (req, res) => {
    const { address, startDate, trial, plan, billing } = planInput
      .partial()
      .extend({
        address: text(200).url().regex(/^https?:\/\//),
        startDate: day.default(today()),
        trial: z.boolean().default(false),
      })
      .parse(req.body);
    // Coba gratis dihitung sejak toko diaktifkan, jadi sewanya paling cepat mulai besok.
    const earliest = addDays(today(), trial ? 1 : 0);
    const start = trial && startDate < earliest ? earliest : startDate;
    const { key, keyHash } = newKey();
    const { invoiceDays } = await settings();
    const tenant = await Tenant.findOneAndUpdate(
      { _id: req.params.id, status: 'new' },
      {
        $set: {
          status: 'active',
          address,
          keyHash,
          activatedAt: new Date(),
          ...(plan && { plan }),
          ...(billing && { billing }),
          trialEndsAt: trial ? new Date(Date.now() + TRIAL_MS) : null,
          nextStart: start,
          anchorDay: Number(start.slice(8)),
          // Tagihan pertama terbit di awal sewa, jadi pemilik toko tetap punya waktu membayar.
          firstDue: addDays(earliest, invoiceDays),
        },
      }
    );
    if (!tenant) return res.status(409).json({ error: 'Toko ini sudah pernah diaktifkan.' });
    await createDueInvoices();
    await audit(req.user.id, 'tenant_activated', 'Tenant', tenant.id);
    res.json({ key });
  });
  // Menu toko mengikuti dalam sepuluh menit; harga baru dipakai pada tagihan berikutnya.
  app.post('/api/platform/tenants/:id/plan', ...owner, async (req, res) => {
    const input = planInput.parse(req.body);
    const tenant = await Tenant.findByIdAndUpdate(req.params.id, { $set: input });
    if (!tenant) return res.status(404).json({ error: 'Toko tidak ditemukan.' });
    await audit(req.user.id, 'tenant_plan_changed', 'Tenant', tenant.id, input);
    res.status(204).end();
  });
  app.post('/api/platform/tenants/:id/key', ...owner, async (req, res) => {
    const { key, keyHash } = newKey();
    const tenant = await Tenant.findOneAndUpdate({ _id: req.params.id, status: { $ne: 'new' } }, { $set: { keyHash } });
    if (!tenant) return res.status(404).json({ error: 'Toko aktif tidak ditemukan.' });
    await audit(req.user.id, 'tenant_key_changed', 'Tenant', tenant.id);
    res.json({ key });
  });
  app.post('/api/platform/tenants/:id/status', ...owner, async (req, res) => {
    const { status } = z.object({ status: z.enum(['active', 'suspended', 'ended']) }).strict().parse(req.body);
    const tenant = await Tenant.findById(req.params.id).lean();
    if (!tenant || tenant.status === 'new' && status !== 'ended')
      return res.status(409).json({ error: 'Aktifkan toko ini dulu.' });
    if (status === 'active' && !tenant.keyHash)
      return res.status(409).json({ error: 'Toko ini belum pernah diaktifkan.' });
    const now = today();
    await Tenant.updateOne(
      { _id: tenant._id },
      {
        $set: {
          status,
          // Bulan saat toko dihentikan tidak ditagih.
          ...(status === 'active' && tenant.status !== 'active' && tenant.nextStart < now
            ? { nextStart: now, anchorDay: Number(now.slice(8)) }
            : {}),
        },
      }
    );
    await audit(req.user.id, `tenant_${status}`, 'Tenant', tenant._id);
    res.status(204).end();
  });
  app.post('/api/platform/invoices/:id/status', ...owner, async (req, res) => {
    const { status } = z.object({ status: z.enum(['paid', 'unpaid', 'void']) }).strict().parse(req.body);
    const invoice = await RentInvoice.findOneAndUpdate(
      { _id: req.params.id, status: { $in: ['unpaid', 'reported'] } },
      { $set: { status, ...(status === 'paid' ? { paidAt: new Date() } : {}) } }
    );
    if (!invoice) return res.status(409).json({ error: 'Tagihan ini sudah ditutup.' });
    await audit(req.user.id, `rent_${status}`, 'RentInvoice', invoice.id);
    res.status(204).end();
  });
  app.put('/api/platform/settings', ...owner, async (req, res) => {
    const value = z
      .object({
        priceBasic: z.number().int().min(1000).max(100000000),
        priceFull: z.number().int().min(1000).max(100000000),
        invoiceDays: z.number().int().min(1).max(28),
        bankName: text(60),
        bankAccountNumber: text(40).regex(/^[0-9 -]*$/),
        bankAccountHolder: text(80),
      })
      .strict()
      .parse(req.body);
    await Config.updateOne({ key: 'rent' }, { $set: { value } }, { upsert: true });
    await audit(req.user.id, 'rent_settings', 'Config', 'rent');
    res.json(value);
  });
}
