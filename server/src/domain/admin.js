import mongoose from 'mongoose';
import { z } from 'zod';
import * as db from '../models.js';
const {
  Account,
  RoleApplication,
  TechnicianProfile,
  SellerProfile,
  BusinessProfile,
  ServiceCategory,
  ServiceRequest,
  WarrantyClaim,
  Product,
  Order,
  Payment,
  LedgerEntry,
  PayoutRequest,
  Message,
  Notification,
  Dispute,
  AuditLog,
  ServiceReview,
  Config,
} = db;
import {
  money,
  audit,
  notify,
  notifyAdmins,
  ownsService,
  disconnectUserSockets,
  setFields,
  accountsById,
  decisionLabels,
} from './shared.js';
import { normalizeWhatsAppNumber, sendWhatsAppNotification, whatsappConfig } from './whatsapp.js';
export function registerAdminRoutes(app, { requireAuth, allow }) {
  app.get('/api/notifications', requireAuth, async (req, res) =>
    res.json(await Notification.find({ userId: req.user.id }).sort({ createdAt: -1 }).limit(100))
  );
  app.post('/api/notifications/read', requireAuth, async (req, res) => {
    await Notification.updateMany({ userId: req.user.id, read: false }, { $set: { read: true } });
    res.status(204).end();
  });
  app.get(
    '/api/admin/notifications',
    requireAuth,
    allow('admin', 'super_admin'),
    async (req, res) => {
      const query = z
        .object({
          status: z
            .enum(['pending', 'not_configured', 'not_opted_in', 'invalid_phone', 'accepted', 'sent', 'delivered', 'read', 'failed'])
            .optional(),
          limit: z.coerce.number().int().min(1).max(100).default(50),
        })
        .parse(req.query);
      const rows = await Notification.find(query.status ? { whatsappStatus: query.status } : {})
        .sort({ createdAt: -1 })
        .limit(query.limit)
        .lean();
      const accounts = await Account.find({ _id: { $in: rows.map((row) => row.userId) } })
        .select('name')
        .lean();
      const names = new Map(accounts.map((account) => [String(account._id), account.name]));
      res.json(rows.map((row) => ({ ...row, recipientName: names.get(String(row.userId)) || 'Akun dihapus' })));
    }
  );
  app.post(
    '/api/admin/notifications/:id/retry',
    requireAuth,
    allow('admin', 'super_admin'),
    async (req, res) => {
      if (!whatsappConfig().enabled)
        return res.status(503).json({ error: 'WhatsApp Business API belum dikonfigurasi.' });
      const current = await Notification.findById(req.params.id);
      if (!current) return res.status(404).json({ error: 'Catatan notifikasi tidak ditemukan.' });
      if (current.whatsappStatus !== 'failed')
        return res.status(409).json({ error: 'Hanya pengiriman berstatus gagal yang dapat dicoba ulang.' });
      const account = await Account.findById(current.userId).select('phone whatsappNotifications');
      if (account?.whatsappNotifications !== true || !normalizeWhatsAppNumber(account.phone))
        return res.status(409).json({ error: 'Penerima belum memberi persetujuan atau nomor WhatsApp tidak valid.' });
      const notification = await Notification.findOneAndUpdate(
        { _id: current._id, whatsappStatus: 'failed' },
        {
          $set: {
            whatsappStatus: 'pending',
            whatsappErrorCode: null,
            whatsappStatusAt: new Date(),
            whatsappAttempts: (current.whatsappAttempts || 1) + 1,
          },
        },
        { new: true }
      );
      if (!notification)
        return res.status(409).json({ error: 'Notifikasi sedang diproses atau sudah dicoba ulang.' });
      let result;
      try {
        result = await sendWhatsAppNotification({ account, text: notification.text });
      } catch {
        result = { whatsappStatus: 'failed', whatsappErrorCode: 'dispatch_error' };
      }
      setFields(notification, { ...result, whatsappStatusAt: new Date() });
      await notification.save();
      await audit(req.user.id, 'notification.whatsapp.retry', 'Notification', notification.id, {
        status: notification.whatsappStatus,
        attempts: notification.whatsappAttempts,
      });
      res.json(notification);
    }
  );
  app.post('/api/services/:id/messages', requireAuth, async (req, res) => {
    const row = await ServiceRequest.findById(req.params.id);
    if (!row || !ownsService(req.user, row))
      return res.status(404).json({ error: 'Tiket tidak ditemukan.' });
    const b = z.object({ text: z.string().trim().min(1).max(2000) }).parse(req.body);
    const msg = await Message.create({
      contextType: 'service',
      contextId: row.id,
      userId: req.user.id,
      text: b.text,
    });
    const to = String(row.customerId) === req.user.id ? row.technicianId : row.customerId;
    await notify(to, 'message.new', 'Pesan baru pada tiket servis.');
    res.status(201).json(msg);
  });
  app.get('/api/orders/:id/messages', requireAuth, async (req, res) => {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    if (
      String(order.userId) !== req.user.id &&
      !order.items.some((i) => String(i.sellerId) === req.user.id)
    )
      return res.status(403).json({ error: 'Tidak berhak melihat pesanan ini.' });
    res.json(
      await Message.find({ contextType: 'order', contextId: order.id }).sort({ createdAt: 1 })
    );
  });
  app.post('/api/orders/:id/messages', requireAuth, async (req, res) => {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    const allowed =
      String(order.userId) === req.user.id ||
      order.items.some((i) => String(i.sellerId) === req.user.id);
    if (!allowed) return res.status(403).json({ error: 'Tidak berhak melihat pesanan ini.' });
    const b = z.object({ text: z.string().trim().min(1).max(2000) }).parse(req.body);
    const message = await Message.create({
      contextType: 'order',
      contextId: order.id,
      userId: req.user.id,
      text: b.text,
    });
    const recipients =
      String(order.userId) === req.user.id
        ? new Set(order.items.map((i) => String(i.sellerId)))
        : [order.userId];
    for (const to of recipients) await notify(to, 'message.new', 'Pesan baru pada pesanan.');
    res.status(201).json(message);
  });
  app.get('/api/role-applications', requireAuth, allow('admin', 'super_admin'), async (_req, res) =>
    res.json(await RoleApplication.find().sort({ createdAt: -1 }).limit(200))
  );
  app.post('/api/role-applications', requireAuth, async (req, res) => {
    const role = z
      .enum(['technician_internal', 'technician_partner', 'seller', 'business'])
      .parse(req.body.role);
    if (req.user.roles.includes(role))
      return res.status(409).json({ error: 'Peran ini sudah aktif.' });
    if (await RoleApplication.exists({ userId: req.user.id, role, status: 'pending' }))
      return res.status(409).json({ error: 'Pengajuan peran masih menunggu.' });
    const appRow = await RoleApplication.create({
      userId: req.user.id,
      role,
      status: 'pending',
      details: z.string().max(1200).optional().parse(req.body.details),
    });
    await notifyAdmins('role.application.new', 'Pengajuan peran baru menunggu peninjauan admin.');
    await audit(req.user.id, 'role.application.created', 'RoleApplication', appRow.id);
    res.status(201).json(appRow);
  });
  app.patch(
    '/api/role-applications/:id',
    requireAuth,
    allow('admin', 'super_admin'),
    async (req, res) => {
      const b = z
        .object({ decision: z.enum(['approve', 'reject']), note: z.string().max(400).optional() })
        .parse(req.body);
      const appRow = await RoleApplication.findById(req.params.id);
      if (!appRow || appRow.status !== 'pending')
        return res.status(404).json({ error: 'Pengajuan tidak ditemukan atau sudah ditangani.' });
      setFields(appRow, {
        status: b.decision === 'approve' ? 'approved' : 'rejected',
        reviewedBy: req.user.id,
        reviewedAt: new Date(),
        reviewNote: b.note,
      });
      await appRow.save();
      if (b.decision === 'approve') {
        const account = await Account.findById(appRow.userId);
        account.roles = [...new Set([...account.roles, appRow.role])];
        await account.save();
        if (appRow.role === 'seller')
          await SellerProfile.updateOne(
            { userId: account.id },
            {
              $setOnInsert: {
                userId: account.id,
                storeName: account.name,
                verified: false,
                shippingMethods: ['manual', 'automatic'],
              },
            },
            { upsert: true }
          );
        if (appRow.role.startsWith('technician'))
          await TechnicianProfile.updateOne(
            { userId: account.id },
            {
              $setOnInsert: {
                userId: account.id,
                skills: [],
                areas: ['Padang'],
                methods: ['walk_in'],
                available: false,
                verified: false,
              },
            },
            { upsert: true }
          );
        if (appRow.role === 'business')
          await BusinessProfile.updateOne(
            { ownerId: account.id },
            {
              $setOnInsert: {
                ownerId: account.id,
                name: account.name,
                members: [account.id],
                city: 'Padang',
                active: true,
              },
            },
            { upsert: true }
          );
      }
      await notify(
        appRow.userId,
        'role.application',
        `Pengajuan peran ${appRow.role} ${decisionLabels[appRow.status]}.`
      );
      await audit(req.user.id, `role.application.${appRow.status}`, 'RoleApplication', appRow.id);
      res.json(appRow);
    }
  );
  app.get('/api/admin/overview', requireAuth, allow('admin', 'super_admin'), async (_req, res) => {
    const [users, requests, orders, applications, disputes, products, claims, revenue, settings] =
      await Promise.all([
        Account.countDocuments(),
        ServiceRequest.countDocuments(),
        Order.countDocuments(),
        RoleApplication.countDocuments({ status: 'pending' }),
        Dispute.countDocuments({ status: 'open' }),
        Product.countDocuments({ active: true }),
        WarrantyClaim.countDocuments({ status: 'open' }),
        Payment.aggregate([
          { $match: { status: 'paid' } },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ]),
        Config.findOne({ key: 'platform' }),
      ]);
    res.json({
      users,
      requests,
      orders,
      pendingApplications: applications,
      openDisputes: disputes,
      activeProducts: products,
      openWarrantyClaims: claims,
      sandboxVolume: revenue[0]?.total || 0,
      settings: {
        commissionRate: 0.1,
        warrantyDefaults: { phone: 30, laptop: 30 },
        diagnosisFee: 0,
        visitFee: 0,
        cancellationPolicy: 'Sebelum konfirmasi teknisi',
        refundPolicy: 'Ditinjau admin secara simulasi',
        ...settings?.value,
      },
    });
  });
  app.get('/api/admin/reports', requireAuth, allow('admin', 'super_admin'), async (_req, res) => {
    const [services, orders, payments, commissions, technicianTotals, reviews, openClaims, openDisputes, failedWhatsApp] =
      await Promise.all([
        ServiceRequest.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
        Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
        Payment.aggregate([
          { $group: { _id: '$status', count: { $sum: 1 }, amount: { $sum: '$amount' } } },
        ]),
        LedgerEntry.aggregate([{ $group: { _id: null, total: { $sum: '$commission' } } }]),
        ServiceRequest.aggregate([
          { $match: { technicianId: { $ne: null } } },
          { $group: { _id: '$technicianId', total: { $sum: 1 }, delivered: { $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0] } } } },
          { $sort: { delivered: -1, total: -1 } },
          { $limit: 10 },
        ]),
        ServiceReview.aggregate([
          { $group: { _id: '$technicianId', averageRating: { $avg: '$rating' }, reviewCount: { $sum: 1 } } },
        ]),
        WarrantyClaim.countDocuments({ status: 'open' }),
        Dispute.countDocuments({ status: 'open' }),
        Notification.countDocuments({ whatsappStatus: 'failed' }),
      ]);
    const technicianIds = [...new Set([...technicianTotals, ...reviews].map((row) => String(row._id)))];
    const technicians = await Account.find({ _id: { $in: technicianIds } }).select('name').lean();
    const names = new Map(technicians.map((row) => [String(row._id), row.name]));
    const ratings = new Map(reviews.map((row) => [String(row._id), row]));
    res.json({
      services,
      orders,
      payments,
      sandboxCommission: commissions[0]?.total || 0,
      openClaims,
      openDisputes,
      failedWhatsApp,
      technicians: technicianTotals.map((row) => ({
        userId: String(row._id),
        name: names.get(String(row._id)) || 'Teknisi',
        total: row.total,
        delivered: row.delivered,
        averageRating: ratings.get(String(row._id))?.averageRating || null,
        reviewCount: ratings.get(String(row._id))?.reviewCount || 0,
      })),
    });
  });
  app.patch('/api/admin/settings', requireAuth, allow('admin', 'super_admin'), async (req, res) => {
    const b = z
      .object({
        commissionRate: z.number().min(0).max(0.5).optional(),
        diagnosisFee: money.optional(),
        visitFee: money.optional(),
        warrantyDefaults: z.record(z.number().int().min(0).max(3650)).optional(),
        cancellationPolicy: z.string().max(800).optional(),
        refundPolicy: z.string().max(800).optional(),
        returnPolicy: z.string().max(800).optional(),
        returnWindowDays: z.number().int().min(1).max(60).optional(),
        slaHours: z.number().int().min(1).max(720).optional(),
      })
      .strict()
      .parse(req.body);
    const cfg = await Config.findOneAndUpdate(
      { key: 'platform' },
      { $set: Object.fromEntries(Object.entries(b).map(([key, value]) => [`value.${key}`, value])) },
      { upsert: true, new: true }
    );
    await audit(req.user.id, 'admin.settings.updated', 'Config', cfg.id);
    res.json(cfg.value);
  });
  app.get(
    '/api/admin/service-categories',
    requireAuth,
    allow('admin', 'super_admin'),
    async (_req, res) => res.json(await ServiceCategory.find().sort({ name: 1 }))
  );
  app.post(
    '/api/admin/service-categories',
    requireAuth,
    allow('admin', 'super_admin'),
    async (req, res) => {
      const b = z
        .object({
          name: z.string().trim().min(2).max(80),
          deviceType: z.enum(['Phone', 'Laptop', 'Semua']),
          minPrice: money,
          maxPrice: money,
          description: z.string().trim().min(5).max(400),
          warrantyMinimumDays: z.number().int().min(0).max(3650).default(30),
          active: z.boolean().default(true),
        })
        .strict()
        .parse(req.body);
      if (b.maxPrice < b.minPrice)
        return res
          .status(400)
          .json({ error: 'Harga maksimum harus sama atau lebih tinggi dari harga minimum.' });
      if (await ServiceCategory.exists({ name: b.name }))
        return res.status(409).json({ error: 'Nama kategori sudah digunakan.' });
      const category = await ServiceCategory.create(b);
      await audit(req.user.id, 'service_category.created', 'ServiceCategory', category.id);
      res.status(201).json(category);
    }
  );
  app.patch(
    '/api/admin/service-categories/:id',
    requireAuth,
    allow('admin', 'super_admin'),
    async (req, res) => {
      const b = z
        .object({
          name: z.string().trim().min(2).max(80).optional(),
          deviceType: z.enum(['Phone', 'Laptop', 'Semua']).optional(),
          minPrice: money.optional(),
          maxPrice: money.optional(),
          description: z.string().trim().min(5).max(400).optional(),
          warrantyMinimumDays: z.number().int().min(0).max(3650).optional(),
          active: z.boolean().optional(),
        })
        .strict()
        .parse(req.body);
      const category = await ServiceCategory.findById(req.params.id);
      if (!category) return res.status(404).json({ error: 'Kategori tidak ditemukan.' });
      const minPrice = b.minPrice ?? category.minPrice;
      const maxPrice = b.maxPrice ?? category.maxPrice;
      if (maxPrice < minPrice)
        return res
          .status(400)
          .json({ error: 'Harga maksimum harus sama atau lebih tinggi dari harga minimum.' });
      if (b.name && (await ServiceCategory.exists({ _id: { $ne: category._id }, name: b.name })))
        return res.status(409).json({ error: 'Nama kategori sudah digunakan.' });
      setFields(category, b);
      await category.save();
      await audit(req.user.id, 'service_category.updated', 'ServiceCategory', category.id, {
        changes: b,
      });
      res.json(category);
    }
  );
  app.get('/api/admin/users', requireAuth, allow('admin', 'super_admin'), async (_req, res) =>
    res.json(await Account.find().select('-passwordHash').sort({ createdAt: -1 }).limit(200))
  );
  app.patch(
    '/api/admin/users/:id/status',
    requireAuth,
    allow('admin', 'super_admin'),
    async (req, res) => {
      const b = z
        .object({
          status: z.enum(['active', 'suspended']),
          reason: z.string().trim().min(5).max(500),
        })
        .strict()
        .parse(req.body);
      if (req.params.id === req.user.id)
        return res
          .status(409)
          .json({ error: 'Admin tidak dapat mengubah status akunnya sendiri.' });
      const target = await Account.findById(req.params.id).select('roles');
      if (!target) return res.status(404).json({ error: 'Akun tidak ditemukan.' });
      const elevated = target.roles.some((role) => ['admin', 'super_admin'].includes(role));
      if (elevated && !req.user.roles.includes('super_admin'))
        return res
          .status(403)
          .json({ error: 'Hanya super admin yang dapat mengubah status akun admin.' });
      if (b.status === 'suspended' && target.roles.includes('super_admin'))
        return res
          .status(409)
          .json({ error: 'Akun super admin tidak dapat dinonaktifkan melalui moderasi pengguna.' });
      const account = await Account.findByIdAndUpdate(
        req.params.id,
        { $set: { status: b.status }, $inc: { tokenVersion: 1 } },
        { new: true, runValidators: true }
      ).select('-passwordHash');
      if (b.status === 'suspended') disconnectUserSockets(account.id);
      await audit(req.user.id, `account.status.${b.status}`, 'Account', account.id);
      await notify(
        account.id,
        'account.status',
        b.status === 'active'
          ? 'Akun Anda telah diaktifkan kembali.'
          : 'Akun Anda dinonaktifkan oleh admin.'
      );
      res.json(account);
    }
  );
  app.get('/api/admin/sellers', requireAuth, allow('admin', 'super_admin'), async (_req, res) => {
    const profiles = await SellerProfile.find().sort({ createdAt: -1 }).lean();
    const accounts = await accountsById(profiles.map((row) => row.userId), 'name email');
    res.json(profiles.map((row) => ({ ...row, user: accounts.get(String(row.userId)) || null })));
  });
  app.patch(
    '/api/admin/sellers/:id',
    requireAuth,
    allow('admin', 'super_admin'),
    async (req, res) => {
      const b = z
        .object({ verified: z.boolean(), note: z.string().max(500).optional() })
        .parse(req.body);
      const profile = await SellerProfile.findByIdAndUpdate(
        req.params.id,
        {
          $set: {
            verified: b.verified,
            reviewedBy: req.user.id,
            reviewedAt: new Date(),
            reviewNote: b.note,
          },
        },
        { new: true }
      );
      if (!profile) return res.status(404).json({ error: 'Profil seller tidak ditemukan.' });
      await audit(
        req.user.id,
        `seller.verification.${b.verified ? 'approved' : 'revoked'}`,
        'SellerProfile',
        profile.id
      );
      await notify(
        profile.userId,
        'seller.verification',
        b.verified ? 'Toko Anda telah diverifikasi.' : 'Verifikasi toko ditolak atau dicabut.'
      );
      res.json(profile);
    }
  );
  app.get(
    '/api/admin/technicians',
    requireAuth,
    allow('admin', 'super_admin'),
    async (_req, res) => {
      const profiles = await TechnicianProfile.find().sort({ createdAt: -1 }).lean();
      const accounts = await accountsById(profiles.map((row) => row.userId), 'name email status');
      res.json(profiles.map((row) => ({ ...row, user: accounts.get(String(row.userId)) || null })));
    }
  );
  app.patch(
    '/api/admin/technicians/:id',
    requireAuth,
    allow('admin', 'super_admin'),
    async (req, res) => {
      const b = z
        .object({ verified: z.boolean(), note: z.string().trim().min(5).max(500).optional() })
        .strict()
        .parse(req.body);
      if (!b.verified && !b.note)
        return res.status(400).json({ error: 'Alasan pencabutan verifikasi wajib diisi.' });
      const updates = {
        verified: b.verified,
        reviewedBy: req.user.id,
        reviewedAt: new Date(),
        reviewNote: b.note,
      };
      if (!b.verified) updates.available = false;
      const profile = await TechnicianProfile.findByIdAndUpdate(
        req.params.id,
        { $set: updates },
        { new: true }
      );
      if (!profile) return res.status(404).json({ error: 'Profil teknisi tidak ditemukan.' });
      await audit(
        req.user.id,
        `technician.verification.${b.verified ? 'approved' : 'revoked'}`,
        'TechnicianProfile',
        profile.id
      );
      await notify(
        profile.userId,
        'technician.verification',
        b.verified ? 'Profil teknisi Anda telah diverifikasi.' : 'Verifikasi teknisi Anda dicabut.'
      );
      res.json(profile);
    }
  );
  app.get(
    '/api/admin/warranty-claims',
    requireAuth,
    allow('admin', 'super_admin'),
    async (_req, res) => res.json(await WarrantyClaim.find().sort({ createdAt: -1 }).limit(200))
  );
  app.get('/api/admin/disputes', requireAuth, allow('admin', 'super_admin'), async (_req, res) =>
    res.json(await Dispute.find().sort({ createdAt: -1 }).limit(200))
  );
  app.patch(
    '/api/admin/disputes/:id',
    requireAuth,
    allow('admin', 'super_admin'),
    async (req, res) => {
      const b = z
        .object({
          status: z.enum(['open', 'investigating', 'resolved', 'rejected']),
          resolution: z.string().max(1200).optional(),
        })
        .parse(req.body);
      const d = await Dispute.findByIdAndUpdate(
        req.params.id,
        {
          $set: { ...b, resolvedBy: req.user.id, resolvedAt: new Date() },
          $push: {
            history: {
              actorId: req.user.id,
              status: b.status,
              resolution: b.resolution,
              at: new Date(),
            },
          },
        },
        { new: true }
      );
      if (!d) return res.status(404).json({ error: 'Sengketa tidak ditemukan.' });
      await audit(req.user.id, 'dispute.updated', 'Dispute', d.id);
      res.json(d);
    }
  );
  app.get('/api/admin/audit', requireAuth, allow('admin', 'super_admin'), async (_req, res) =>
    res.json(await AuditLog.find().sort({ createdAt: -1 }).limit(250))
  );
  app.get('/api/admin/payouts', requireAuth, allow('admin', 'super_admin'), async (_req, res) =>
    res.json(await PayoutRequest.find().sort({ createdAt: -1 }).limit(100))
  );
  app.get(
    '/api/payouts/balance',
    requireAuth,
    allow('seller', 'technician_internal', 'technician_partner'),
    async (req, res) => {
      const entries = await LedgerEntry.find({
        userId: req.user.id,
        type: 'sale_pending',
        payoutId: null,
      }).select('net');
      const available = entries.reduce((sum, entry) => sum + entry.net, 0);
      const payouts = await PayoutRequest.find({ userId: req.user.id })
        .sort({ createdAt: -1 })
        .limit(20);
      res.json({ available, payoutCount: payouts.length, payouts });
    }
  );
  app.post(
    '/api/payouts',
    requireAuth,
    allow('seller', 'technician_internal', 'technician_partner'),
    async (req, res) => {
      const amount = money.min(1).parse(req.body.amount);
      const session = await mongoose.startSession();
      let payout;
      try {
        await session.withTransaction(async () => {
          const entries = await LedgerEntry.find({
            userId: req.user.id,
            type: 'sale_pending',
            payoutId: null,
          }).session(session);
          const balance = entries.reduce((sum, entry) => sum + entry.net, 0);
          if (balance <= 0 || amount > balance)
            throw Object.assign(new Error('Saldo simulasi tidak mencukupi.'), { status: 409 });
          if (amount !== balance)
            throw Object.assign(
              new Error('Demo payout hanya mencairkan seluruh saldo yang tersedia.'),
              { status: 400 }
            );
          [payout] = await PayoutRequest.create(
            [
              {
                userId: req.user.id,
                amount: balance,
                status: 'simulated',
                simulation: true,
                label: 'SIMULASI — tidak memindahkan dana nyata',
              },
            ],
            { session }
          );
          const reserved = await LedgerEntry.updateMany(
            {
              _id: { $in: entries.map((entry) => entry._id) },
              userId: req.user.id,
              payoutId: null,
            },
            { $set: { payoutId: payout._id } },
            { session }
          );
          if (reserved.modifiedCount !== entries.length)
            throw Object.assign(
              new Error('Saldo berubah saat payout diproses. Muat ulang saldo dan coba kembali.'),
              { status: 409 }
            );
        });
      } catch (error) {
        return res
          .status(error.status || 409)
          .json({ error: error.status ? error.message : 'Payout simulasi gagal diproses.' });
      } finally {
        await session.endSession();
      }
      await audit(req.user.id, 'payout.simulated', 'PayoutRequest', payout.id, {
        amount: payout.amount,
        simulation: true,
      });
      res.status(201).json(payout);
    }
  );
  app.get('/api/admin/payments', requireAuth, allow('admin', 'super_admin'), async (_req, res) =>
    res.json(await Payment.find().sort({ createdAt: -1 }).limit(200))
  );
  app.post(
    '/api/admin/payments/:id/refund',
    requireAuth,
    allow('admin', 'super_admin'),
    async (req, res) => {
      const { reason } = z
        .object({ reason: z.string().trim().min(5).max(500) })
        .strict()
        .parse(req.body);
      const session = await mongoose.startSession();
      let result;
      try {
        await session.withTransaction(async () => {
          const payment = await Payment.findOne({ _id: req.params.id, status: 'paid' }).session(
            session
          );
          if (!payment)
            throw Object.assign(new Error('Transaksi belum dapat direfund.'), { status: 409 });
          const order = await Order.findById(payment.orderId).session(session);
          if (!order || order.paymentStatus !== 'paid')
            throw Object.assign(new Error('Pesanan tidak tersedia untuk refund.'), { status: 409 });
          const ledger = await LedgerEntry.find({
            orderId: order.id,
            type: 'sale_pending',
          }).session(session);
          if (ledger.some((entry) => entry.payoutId))
            throw Object.assign(
              new Error('Refund ditolak karena saldo pesanan sudah masuk ke payout simulasi.'),
              { status: 409 }
            );
          await LedgerEntry.deleteMany(
            { _id: { $in: ledger.map((entry) => entry._id) } },
            { session }
          );
          setFields(payment, {
            status: 'refunded',
            refundedAt: new Date(),
            refundReason: reason,
            simulation: true,
          });
          await payment.save({ session });
          setFields(order, {
            paymentStatus: 'refunded',
            status: 'refunded',
            refundedAt: new Date(),
            refundReason: reason,
          });
          await order.save({ session });
          result = { payment, order };
        });
      } catch (error) {
        return res
          .status(error.status || 409)
          .json({ error: error.status ? error.message : 'Refund simulasi gagal diproses.' });
      } finally {
        await session.endSession();
      }
      await audit(req.user.id, 'payment.refund.simulated', 'Payment', result.payment.id, {
        reason,
        simulation: true,
      });
      res.json({ ...result, label: 'SIMULASI — tidak memindahkan dana nyata' });
    }
  );
}
