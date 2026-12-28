import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { z } from 'zod';
import * as db from '../models.js';
const {
  Account,
  TechnicianProfile,
  ServiceCategory,
  ServiceRequest,
  DiagnosisReport,
  ServiceQuote,
  ServiceReview,
  Warranty,
  WarrantyClaim,
  Message,
  Dispute,
  Config,
  Handover,
  Commission,
} = db;
import {
  serviceRows,
  accountsById,
  serviceSteps,
  scheduleConflictFilter,
  statusLabels,
  decisionLabels,
  money,
  audit,
  notify,
  notifyAdmins,
  logActivity,
  ownsService,
  isValidServiceImage,
  findBusinessProfile,
  isAdmin,
  setFields,
  canTransitionService,
  canStartPaidRepair,
  canAssignTechnician,
} from './shared.js';
import { photoUrl, savePhoto } from '../storage.js';
import { shopPlan } from './rent.js';
import { conditionInput, conditionPhotos, heldDeposit, photosAllowed, photosDenied, statusKey, storeSignature } from './handover.js';
const closedStatuses = ['delivered', 'cancelled'];
async function createTickets(actorId, requests, shared, note = 'Permintaan servis dibuat.') {
  const made = [];
  for (const d of requests) {
    const risk = /baterai.*(bengkak|panas)|terbakar|asap|kejutan listrik|tersengat/i.test(
      d.complaint
    );
    const ai = {
      summary: risk
        ? 'Ada indikasi risiko keselamatan. Hentikan penggunaan dan serahkan perangkat kepada teknisi kompeten.'
        : `Keluhan ${d.category.toLowerCase()} pada ${d.device.brand} ${d.device.model}. Teknisi perlu memeriksa perangkat untuk memastikan penyebab.`,
      possibleCauses: risk
        ? ['Potensi risiko baterai atau kelistrikan']
        : [
            'Komponen terkait mungkin perlu pemeriksaan',
            'Kerusakan perangkat lunak atau konektor perlu disingkirkan',
          ],
      followUpQuestions: [
        'Kapan masalah pertama kali muncul?',
        'Apakah perangkat pernah jatuh atau terkena cairan?',
      ],
      suggestedCategory: d.category,
      safetyFlag: risk,
      disclaimer: 'Indikasi AI bukan diagnosis final. Diagnosis akhir dilakukan teknisi.',
    };
    const row = await ServiceRequest.create({
      ...d,
      ...shared,
      activity: [{ event: shared.status, actorId, note }],
      quoteApproved: false,
      diagnosisFee: 0,
    });
    await DiagnosisReport.create({
      requestId: row.id,
      type: 'ai_initial',
      ...ai,
      model: 'deterministic-demo-adapter',
    });
    setFields(row, { diagnosis: ai });
    await row.save();
    await notify(shared.technicianId, 'service.new', `Tiket servis baru: ${d.category}.`);
    made.push(row);
  }
  await audit(
    actorId,
    'service.created',
    'ServiceRequest',
    made.map((x) => x.id)
  );
  return made;
}
// Pelanggan tanpa akun menjawab langsung di toko; petugas yang menangani mencatatkan jawabannya.
const actsForCustomer = (user, row) =>
  String(row.customerId) === user.id ||
  (row.walkIn === true && (isAdmin(user) || String(row.technicianId) === user.id));
export function registerServiceRoutes(app, { requireAuth, allow }) {
  app.get('/api/services/categories', async (_req, res) =>
    res.json(await ServiceCategory.find({ active: true }).sort({ name: 1 }))
  );
  app.get('/api/services/technicians', async (_req, res) => {
    const profiles = await TechnicianProfile.find({ available: true, verified: true })
      .select('userId skills areas methods available verified rating jobsDone reviewCount')
      .lean();
    const accounts = await accountsById(profiles.map((p) => p.userId), 'name');
    const rows = profiles.map((p) => ({ ...p, user: accounts.get(String(p.userId)) || null }));
    res.json(rows.sort((a, b) => b.rating - a.rating || b.jobsDone - a.jobsDone));
  });
  app.get(
    '/api/technician/profile',
    requireAuth,
    allow('technician_internal', 'technician_partner'),
    async (req, res) => {
      const profile = await TechnicianProfile.findOne({ userId: req.user.id });
      if (!profile) return res.status(404).json({ error: 'Profil teknisi tidak ditemukan.' });
      res.json(profile);
    }
  );
  app.patch(
    '/api/technician/profile',
    requireAuth,
    allow('technician_internal', 'technician_partner'),
    async (req, res) => {
      const b = z
        .object({
          available: z.boolean(),
          methods: z.array(z.enum(['walk_in', 'technician_visit', 'pickup_delivery'])).min(1).max(3),
          skills: z.array(z.string().trim().min(2).max(100)).max(30),
          areas: z.array(z.string().trim().min(2).max(60)).max(30),
        })
        .partial()
        .strict()
        .parse(req.body);
      // Pencabutan verifikasi tetap berlaku: tugas hanya diberikan bila verified juga true.
      const profile = await TechnicianProfile.findOneAndUpdate(
        { userId: req.user.id },
        { $set: b },
        { new: true }
      );
      if (!profile) return res.status(404).json({ error: 'Profil teknisi tidak ditemukan.' });
      await audit(req.user.id, 'technician.profile.updated', 'TechnicianProfile', profile.id);
      res.json(profile);
    }
  );
  app.get('/api/services', requireAuth, async (req, res) => {
    const admin = isAdmin(req.user);
    const technician =
      req.user.roles.includes('technician_internal') ||
      req.user.roles.includes('technician_partner');
    const business = req.user.roles.includes('business')
      ? await findBusinessProfile(req.user.id)
      : null;
    const filter = admin
      ? {}
      : technician
        ? { $or: [{ technicianId: req.user.id }, { status: 'requested', technicianId: null }] }
        : {
            $or: [
              { customerId: req.user.id },
              ...(business?._id
                ? [{ businessId: business._id }]
                : req.user.businessId
                  ? [{ businessId: req.user.businessId }]
                  : []),
            ],
          };
    const conditions = [filter];
    if (req.query.state === 'open') conditions.push({ status: { $nin: closedStatuses } });
    if (req.query.state === 'done') conditions.push({ status: { $in: closedStatuses } });
    const q = String(req.query.q || '').trim().slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (q) {
      const match = new RegExp(q, 'i');
      const people = await Account.find({ $or: [{ name: match }, { phone: match }] })
        .select('_id')
        .limit(200)
        .lean();
      conditions.push({
        $or: [
          { 'device.brand': match },
          { 'device.model': match },
          { category: match },
          { customerId: { $in: people.map((row) => String(row._id)) } },
          { $expr: { $regexMatch: { input: { $toString: '$_id' }, regex: `${q}$`, options: 'i' } } },
        ],
      });
    }
    const rows = await ServiceRequest.find({ $and: conditions })
      .select('-media')
      .sort({ createdAt: -1 })
      .limit(100);
    res.json(await serviceRows(rows));
  });
  app.post('/api/services', requireAuth, allow('customer', 'business'), async (req, res) => {
    const body = z
      .object({
        device: z.object({
          brand: z.string().min(1).max(50),
          model: z.string().min(1).max(80),
          type: z.enum(['Phone', 'Laptop', 'Tablet', 'Other']).default('Phone'),
        }),
        categoryId: z.string().optional(),
        category: z.string().min(2).max(100),
        complaint: z.string().min(10).max(1500),
        method: z.enum(['walk_in', 'technician_visit', 'pickup_delivery']),
        preferredTechnicianId: z.string().optional(),
        scheduledAt: z.string().datetime().optional(),
        address: z.string().max(240).optional(),
        businessRequest: z.boolean().default(false),
        media: z
          .array(
            z
              .string()
              .max(280000)
              .refine(isValidServiceImage, 'Foto tidak valid atau lebih dari 200 KB')
          )
          .max(3)
          .default([]),
        devices: z
          .array(
            z.object({
              brand: z.string().min(1).max(50),
              model: z.string().min(1).max(80),
              type: z.enum(['Phone', 'Laptop', 'Tablet', 'Other']).default('Phone'),
              category: z.string().min(2).max(100),
              complaint: z.string().min(10).max(1500),
            })
          )
          .max(25)
          .optional(),
      })
      .parse(req.body);
    if (body.scheduledAt && Date.parse(body.scheduledAt) <= Date.now())
      return res.status(400).json({ error: 'Jadwal servis harus berada di waktu mendatang.' });
    let technicianId = body.preferredTechnicianId || null;
    if (technicianId) {
      const profile = await TechnicianProfile.findOne({
        userId: technicianId,
        available: true,
        verified: true,
      });
      if (!profile || !profile.methods?.includes(body.method))
        return res.status(400).json({ error: 'Teknisi tidak tersedia untuk metode servis ini.' });
      if (body.scheduledAt) {
        const conflict = await ServiceRequest.exists({
          technicianId,
          status: { $nin: ['cancelled', 'delivered'] },
          ...scheduleConflictFilter(body.scheduledAt),
        });
        if (conflict)
          return res.status(409).json({ error: 'Jadwal teknisi sudah terisi pada waktu tersebut.' });
      }
    } else {
      const candidates = await TechnicianProfile.find({
        available: true,
        verified: true,
        methods: body.method,
      });
      const busyTechnicians = body.scheduledAt
        ? await ServiceRequest.distinct('technicianId', {
            status: { $nin: ['cancelled', 'delivered'] },
            ...scheduleConflictFilter(body.scheduledAt),
          })
        : [];
      const ranked = candidates
        .filter((p) => !busyTechnicians.some((id) => String(id) === String(p.userId)))
        .map((p) => ({
          p,
          score:
            (p.skills?.some((skill) => skill.toLowerCase() === body.category.toLowerCase())
              ? 100
              : 0) +
            (body.address &&
            p.areas?.some((area) => body.address.toLowerCase().includes(area.toLowerCase()))
              ? 20
              : 0) +
            (p.rating || 0) * 10 +
            (p.jobsDone || 0) / 1000,
        }))
        .sort((a, b) => b.score - a.score || String(a.p.userId).localeCompare(String(b.p.userId)));
      technicianId = ranked[0]?.p.userId || null;
    }
    const media = body.businessRequest
      ? []
      : await Promise.all(body.media.map((photo) => savePhoto(photo, 'servis')));
    const businessProfile = body.businessRequest ? await findBusinessProfile(req.user.id) : null;
    if (body.businessRequest && !businessProfile)
      return res
        .status(403)
        .json({ error: 'Profil bisnis aktif diperlukan untuk permintaan massal.' });
    const requests =
      body.businessRequest && body.devices?.length
        ? body.devices.map((d) => ({
            device: { brand: d.brand, model: d.model, type: d.type },
            category: d.category,
            complaint: d.complaint,
          }))
        : [{ device: body.device, category: body.category, complaint: body.complaint }];
    const made = await createTickets(req.user.id, requests, {
      customerId: req.user.id,
      businessId: body.businessRequest ? businessProfile.id : null,
      media,
      technicianId,
      method: body.method,
      scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : undefined,
      address: body.address,
      status: 'requested',
    });
    res.status(201).json({ requests: made, request: made[0] });
  });
  // Pelanggan datang langsung: toko mencatatkan tiketnya tanpa pelanggan perlu punya akun.
  app.post(
    '/api/services/walk-in',
    requireAuth,
    allow('technician_internal', 'admin', 'super_admin'),
    async (req, res) => {
      const b = z
        .object({
          customerName: z.string().trim().min(2).max(80),
          customerPhone: z.string().trim().max(30).regex(/^[+\d][\d\s-]{7,}$/),
          device: z.object({
            brand: z.string().trim().min(1).max(50),
            model: z.string().trim().min(1).max(80),
            type: z.enum(['Phone', 'Laptop', 'Tablet', 'Other']),
          }),
          category: z.string().trim().min(2).max(100),
          complaint: z.string().trim().min(5).max(1500),
          accessories: z.string().trim().max(200).default(''),
          technicianId: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
          media: conditionPhotos,
          condition: conditionInput.optional(),
        })
        .strict()
        .parse(req.body);
      if (!photosAllowed(b.media)) return res.status(402).json(photosDenied);
      const technicianId = isAdmin(req.user) ? b.technicianId || null : req.user.id;
      if (
        technicianId &&
        technicianId !== req.user.id &&
        !(await TechnicianProfile.exists({ userId: technicianId, available: true, verified: true }))
      )
        return res.status(400).json({ error: 'Teknisi ini sedang tidak menerima tugas.' });
      // Hanya akun yang dicatat toko yang dipakai ulang. Nomor pada akun hasil pendaftaran belum
      // terbukti milik orangnya, jadi tiket tidak ditautkan ke sana.
      const phone = b.customerPhone.replace(/\D/g, '').replace(/^62/, '0');
      const customer =
        (await Account.findOne({ walkIn: true, phone, name: b.customerName })) ||
        (await Account.create({
          name: b.customerName,
          phone,
          email: `${randomUUID()}@pelanggan.invalid`,
          passwordHash: 'tanpa-login',
          walkIn: true,
        }));
      const condition = b.condition && (await storeSignature(b.condition));
      const [row] = await createTickets(
        req.user.id,
        [{ device: b.device, category: b.category, complaint: b.complaint }],
        {
          customerId: customer.id,
          businessId: null,
          media: await Promise.all(b.media.map((photo) => savePhoto(photo, 'servis'))),
          technicianId,
          method: 'walk_in',
          accessories: b.accessories,
          walkIn: true,
          status: technicianId ? 'confirmed' : 'requested',
        },
        'Perangkat diterima di toko.'
      );
      if (condition) await Handover.create({ requestId: row.id, by: req.user.id, ...condition });
      res.status(201).json(row);
    }
  );
  app.get('/api/services/:id', requireAuth, async (req, res) => {
    const row = await ServiceRequest.findById(req.params.id);
    if (!row) return res.status(404).json({ error: 'Tiket tidak ditemukan.' });
    if (!ownsService(req.user, row)) {
      const business =
        row.businessId && req.user.roles.includes('business')
          ? await findBusinessProfile(req.user.id)
          : null;
      if (!business || String(business.id) !== String(row.businessId))
        return res.status(403).json({ error: 'Tidak berhak melihat tiket ini.' });
    }
    const [diagnoses, quotes, messages, claims, review] = await Promise.all([
      DiagnosisReport.find({ requestId: row.id }).sort({ createdAt: -1 }),
      ServiceQuote.find({ requestId: row.id }).sort({ revision: -1 }),
      Message.find({ contextType: 'service', contextId: row.id }).sort({ createdAt: 1 }),
      WarrantyClaim.find({ requestId: row.id }).sort({ createdAt: -1 }),
      ServiceReview.findOne({ requestId: row.id }),
    ]);
    const staff = isAdmin(req.user) || String(row.technicianId) === req.user.id;
    // Pelanggan melihat catatan kondisi, tetapi tanda tangannya hanya untuk petugas toko.
    const handover = await Handover.findOne({ requestId: row.id }).lean();
    const [request] = await serviceRows([row], staff ? 'name email phone walkIn' : undefined);
    res.json({
      request: { ...request, media: (request.media || []).map(photoUrl) },
      diagnoses,
      quotes,
      activity: row.activity || [],
      messages,
      claims,
      review,
      condition: handover && {
        faults: handover.faults,
        untested: handover.untested,
        note: handover.note,
        at: handover.createdAt,
        signed: Boolean(handover.signature),
        ...(staff && { signature: photoUrl(handover.signature) }),
      },
      ...(staff && { statusKey: statusKey(row.id) }),
      warranty: await Warranty.findOne({ requestId: row.id }),
    });
  });
  app.post('/api/services/:id/reviews', requireAuth, async (req, res) => {
    const row = await ServiceRequest.findById(req.params.id);
    if (!row || String(row.customerId) !== req.user.id)
      return res.status(404).json({ error: 'Tiket servis tidak ditemukan.' });
    if (row.status !== 'delivered' || !row.technicianId)
      return res.status(409).json({ error: 'Ulasan dapat diberikan setelah perangkat diserahkan.' });
    const body = z
      .object({
        rating: z.number().int().min(1).max(5),
        review: z.string().trim().min(10).max(1000),
      })
      .strict()
      .parse(req.body);
    try {
      const review = await ServiceReview.create({
        requestId: row.id,
        customerId: req.user.id,
        technicianId: row.technicianId,
        ...body,
      });
      const [summary] = await ServiceReview.aggregate([
        { $match: { technicianId: row.technicianId } },
        { $group: { _id: null, rating: { $avg: '$rating' }, count: { $sum: 1 } } },
      ]);
      const ratingSummary = summary || { rating: body.rating, count: 1 };
      await TechnicianProfile.updateOne(
        { userId: row.technicianId },
        {
          $set: {
            rating: Math.round(ratingSummary.rating * 10) / 10,
            reviewCount: ratingSummary.count,
          },
        }
      );
      await notify(row.technicianId, 'service.review', 'Pelanggan memberi ulasan setelah servis.');
      await audit(req.user.id, 'service.review.created', 'ServiceReview', review.id);
      return res.status(201).json(review);
    } catch (error) {
      if (error?.code === 11000)
        return res.status(409).json({ error: 'Ulasan untuk tiket ini sudah pernah dikirim.' });
      throw error;
    }
  });
  app.post(
    '/api/services/:id/assign',
    requireAuth,
    allow('technician_internal', 'technician_partner', 'admin', 'super_admin'),
    async (req, res) => {
      const row = await ServiceRequest.findById(req.params.id);
      if (!row) return res.status(404).json({ error: 'Tiket tidak ditemukan.' });
      const isAdmin = req.user.roles.some((role) => ['admin', 'super_admin'].includes(role));
      const target = z.string().regex(/^[a-f0-9]{24}$/i).optional().parse(req.body.technicianId || undefined) || req.user.id;
      if (!canAssignTechnician({ actorId: req.user.id, targetId: target, isAdmin }))
        return res.status(403).json({ error: 'Teknisi hanya dapat menerima tugas untuk dirinya.' });
      if (!isAdmin && row.technicianId && String(row.technicianId) !== req.user.id)
        return res.status(403).json({ error: 'Tiket sudah ditugaskan ke teknisi lain.' });
      const profile = await TechnicianProfile.findOne({
        userId: target,
        available: true,
        verified: true,
      });
      // Pemilik atau admin boleh mengerjakan sendiri tanpa profil teknisi.
      const self = isAdmin && String(target) === req.user.id;
      if (!self && (!profile || !profile.methods?.includes(row.method)))
        return res.status(403).json({ error: 'Profil teknisi terverifikasi diperlukan.' });
      if (row.status !== 'requested')
        return res.status(409).json({ error: 'Penugasan hanya berlaku untuk tiket baru.' });
      if (row.scheduledAt) {
        const conflict = await ServiceRequest.exists({
          _id: { $ne: row._id },
          technicianId: target,
          status: { $nin: ['cancelled', 'delivered'] },
          ...scheduleConflictFilter(row.scheduledAt),
        });
        if (conflict)
          return res.status(409).json({ error: 'Teknisi sudah memiliki tiket pada jadwal tersebut.' });
      }
      setFields(row, { technicianId: target, status: 'confirmed' });
      logActivity(row, req.user.id, 'confirmed', 'Teknisi menerima tugas.');
      await row.save();
      await notify(row.customerId, 'service.confirmed', 'Tiket servis telah dikonfirmasi teknisi.');
      await audit(req.user.id, 'service.assigned', 'ServiceRequest', row.id);
      res.json(row);
    }
  );
  app.post(
    '/api/services/:id/quotes',
    requireAuth,
    allow('technician_internal', 'technician_partner', 'admin', 'super_admin'),
    async (req, res) => {
      const row = await ServiceRequest.findById(req.params.id);
      if (!row || (!isAdmin(req.user) && String(row.technicianId) !== req.user.id))
        return res.status(404).json({ error: 'Tiket teknisi tidak ditemukan.' });
      if (!['confirmed', 'diagnosing', 'awaiting_approval', 'approved'].includes(row.status))
        return res.status(409).json({ error: 'Tahap tiket belum mengizinkan penawaran.' });
      const category = await ServiceCategory.findOne({ name: row.category });
      const settings = await Config.findOne({ key: 'platform' });
      const deviceTypeKey = String(row.device?.type || '')
        .toLowerCase()
        .includes('laptop')
        ? 'laptop'
        : 'phone';
      const warrantyMinimumDays = Number(
        category?.warrantyMinimumDays ?? settings?.value?.warrantyDefaults?.[deviceTypeKey] ?? 30
      );
      const b = z
        .object({
          diagnosis: z.string().min(5).max(1200),
          diagnosisFee: money.default(0),
          visitFee: money.default(0),
          pickupFee: money.default(0),
          items: z
            .array(z.object({ description: z.string().min(2).max(180), amount: money }))
            .min(1)
            .max(20),
          warrantyDays: z
            .number()
            .int()
            .min(warrantyMinimumDays)
            .max(3650)
            .default(warrantyMinimumDays),
          warrantyTerms: z
            .string()
            .max(1000)
            .default(
              'Garansi sesuai ketentuan servis; tidak mencakup kerusakan baru, benturan, atau cairan.'
            ),
        })
        .parse(req.body);
      const revision = (await ServiceQuote.countDocuments({ requestId: row.id })) + 1;
      const total =
        b.diagnosisFee + b.visitFee + b.pickupFee + b.items.reduce((n, x) => n + x.amount, 0);
      const quote = await ServiceQuote.create({
        requestId: row.id,
        technicianId: req.user.id,
        ...b,
        total,
        revision,
        status: 'pending',
        warrantySnapshot: { days: b.warrantyDays, terms: b.warrantyTerms },
      });
      setFields(row, {
        quoteApproved: false,
        quoteRevision: revision,
        status: 'awaiting_approval',
        currentQuoteId: quote.id,
      });
      logActivity(
        row,
        req.user.id,
        'awaiting_approval',
        `Penawaran revisi ${revision} menunggu persetujuan.`
      );
      await row.save();
      await notify(
        row.customerId,
        'service.quote',
        'Penawaran biaya servis menunggu persetujuan Anda.'
      );
      await audit(req.user.id, 'service.quote.created', 'ServiceQuote', quote.id);
      res.status(201).json(quote);
    }
  );
  app.post('/api/services/:id/quotes/:quoteId/decision', requireAuth, async (req, res) => {
    const row = await ServiceRequest.findById(req.params.id),
      quote = await ServiceQuote.findById(req.params.quoteId);
    if (!row || !quote || !actsForCustomer(req.user, row))
      return res.status(404).json({ error: 'Penawaran tidak ditemukan.' });
    if (
      row.status !== 'awaiting_approval' ||
      String(row.currentQuoteId) !== quote.id ||
      quote.status !== 'pending'
    )
      return res.status(409).json({ error: 'Penawaran ini sudah tidak aktif.' });
    const { decision } = z.object({ decision: z.enum(['approve', 'reject']) }).parse(req.body);
    setFields(quote, {
      status: decision === 'approve' ? 'approved' : 'rejected',
      decidedAt: new Date(),
      decisionBy: req.user.id,
    });
    await quote.save();
    setFields(row, {
      quoteApproved: decision === 'approve',
      status: decision === 'approve' ? 'approved' : 'confirmed',
      approvedQuoteId: decision === 'approve' ? quote.id : null,
      ...(decision === 'approve' ? { warrantySnapshot: quote.warrantySnapshot } : {}),
    });
    logActivity(
      row,
      req.user.id,
      decision === 'approve' ? 'approved' : 'confirmed',
      decision === 'approve'
        ? `Penawaran revisi ${quote.revision} disetujui${row.walkIn ? ' pelanggan dan dicatat toko' : ''}.`
        : `Penawaran revisi ${quote.revision} ditolak; teknisi dapat mengirim revisi.`
    );
    await row.save();
    await audit(req.user.id, `service.quote.${decision}d`, 'ServiceQuote', quote.id);
    await notify(
      row.technicianId,
      `service.quote.${decision}`,
      decision === 'approve'
        ? `Pelanggan menyetujui penawaran revisi ${quote.revision}.`
        : `Pelanggan menolak penawaran revisi ${quote.revision}.`
    );
    res.json({ request: row, quote });
  });
  app.post(
    '/api/services/:id/payment',
    requireAuth,
    allow('technician_internal', 'technician_partner', 'admin', 'super_admin'),
    async (req, res) => {
      const row = await ServiceRequest.findById(req.params.id);
      const admin = req.user.roles.some((role) => ['admin', 'super_admin'].includes(role));
      if (!row || (!admin && String(row.technicianId) !== req.user.id))
        return res.status(404).json({ error: 'Tiket teknisi tidak ditemukan.' });
      if (!['in_progress', 'quality_check', 'completed'].includes(row.status))
        return res.status(409).json({ error: 'Pembayaran dicatat setelah pengerjaan dimulai.' });
      if (row.payment) return res.status(409).json({ error: 'Pembayaran sudah dicatat.' });
      const b = z
        .object({
          method: z.enum(['cash', 'transfer', 'qris']),
          amount: money,
          note: z.string().trim().max(300).default(''),
        })
        .strict()
        .parse(req.body);
      const quote = await ServiceQuote.findById(row.approvedQuoteId);
      const deposit = heldDeposit(row);
      const due = (quote?.total || 0) - deposit;
      if (due < 0)
        return res
          .status(409)
          .json({ error: 'Uang muka lebih besar dari biaya servis. Kembalikan uang mukanya, lalu catat pembayaran penuh.' });
      if (b.amount !== due && b.note.length < 5)
        return res
          .status(400)
          .json({ error: 'Jumlah berbeda dari sisa tagihan. Tuliskan alasannya pada catatan.' });
      // Persen komisi dibekukan saat servis dibayar, jadi perubahan persen tidak mengubah laporan lama.
      const technician =
        row.technicianId && shopPlan() === 'full'
          ? await Account.findById(row.technicianId).select('commissionPercent').lean()
          : null;
      if (technician?.commissionPercent)
        await Commission.updateOne(
          { requestId: row.id },
          { $set: { technicianId: String(row.technicianId), percent: technician.commissionPercent } },
          { upsert: true }
        );
      setFields(row, { payment: { ...b, deposit, receivedBy: req.user.id, at: new Date() } });
      logActivity(row, req.user.id, 'payment', `Pembayaran Rp${b.amount.toLocaleString('id-ID')} dicatat.`);
      await row.save();
      await notify(row.customerId, 'service.paid', 'Pembayaran servis Anda sudah dicatat.');
      await audit(req.user.id, 'service.payment.recorded', 'ServiceRequest', row.id, {
        amount: b.amount,
        method: b.method,
      });
      res.status(201).json(row);
    }
  );
  app.patch('/api/services/:id/status', requireAuth, async (req, res) => {
    const row = await ServiceRequest.findById(req.params.id);
    if (!row) return res.status(404).json({ error: 'Tiket tidak ditemukan.' });
    if (!ownsService(req.user, row))
      return res.status(403).json({ error: 'Tidak berhak mengubah tiket ini.' });
    const { status, note = '' } = z
      .object({
        status: z.enum([...serviceSteps, 'cancelled', 'disputed']),
        note: z.string().max(500).optional(),
      })
      .parse(req.body);
    const admin = req.user.roles.some((r) => ['admin', 'super_admin'].includes(r));
    const technician = ['technician_internal', 'technician_partner'].some((r) =>
      req.user.roles.includes(r)
    );
    const customer = String(row.customerId) === req.user.id;
    const assignedTechnician = technician && String(row.technicianId) === req.user.id;
    const canAct =
      status === 'cancelled'
        ? customer || admin
        : status === 'disputed'
          ? customer || admin
          : assignedTechnician || admin;
    if (!canAct)
      return res.status(403).json({ error: 'Peran tidak dapat melakukan perubahan ini.' });
    if (status === 'cancelled' && !['requested', 'confirmed'].includes(row.status))
      return res.status(409).json({ error: 'Tiket tidak dapat dibatalkan pada tahap ini.' });
    if (status === 'disputed' && ['cancelled', 'disputed'].includes(row.status))
      return res.status(409).json({ error: 'Tiket tidak dapat disengketakan pada tahap ini.' });
    if (!['cancelled', 'disputed'].includes(status) && !canTransitionService(row.status, status))
      return res
        .status(409)
        .json({
          error: `Perubahan ${statusLabels[row.status]} → ${statusLabels[status]} tidak diperbolehkan.`,
        });
    if (
      ['in_progress', 'quality_check', 'completed', 'delivered'].includes(status) &&
      !canStartPaidRepair(row)
    )
      return res
        .status(409)
        .json({ error: 'Penawaran yang disetujui pelanggan diperlukan sebelum pengerjaan.' });
    if (status === 'delivered' && !row.payment) {
      const quote = await ServiceQuote.findById(row.approvedQuoteId);
      if (quote?.total > 0)
        return res
          .status(409)
          .json({ error: 'Catat pembayaran servis sebelum perangkat diserahkan.' });
    }
    setFields(row, { status });
    logActivity(row, req.user.id, status, note || `Status diperbarui menjadi ${statusLabels[status]}.`);
    await row.save();
    await notify(row.customerId, 'service.status', `Status servis sekarang: ${statusLabels[status]}.`);
    if (status === 'delivered') {
      await TechnicianProfile.updateOne({ userId: row.technicianId }, { $inc: { jobsDone: 1 } });
      const quote = await ServiceQuote.findById(row.approvedQuoteId);
      const days = row.warrantySnapshot?.days ?? quote?.warrantyDays ?? 30;
      if (days > 0)
        await Warranty.updateOne(
          { requestId: row.id },
          {
            $setOnInsert: {
              requestId: row.id,
              customerId: row.customerId,
              technicianId: row.technicianId,
              quoteId: row.approvedQuoteId,
              issuedAt: new Date(),
              expiresAt: new Date(Date.now() + days * 86400000),
              daysSnapshot: days,
              termsSnapshot: row.warrantySnapshot?.terms || quote?.warrantyTerms,
            },
          },
          { upsert: true }
        );
    }
    if (status === 'disputed') {
      await Dispute.create({
        contextType: 'service',
        contextId: row.id,
        openedBy: req.user.id,
        status: 'open',
        description: note,
      });
      await notifyAdmins('dispute.opened', 'Sengketa servis baru perlu ditinjau admin.');
    }
    await audit(req.user.id, `service.status.${status}`, 'ServiceRequest', row.id);
    res.json(row);
  });
  app.post('/api/services/:id/warranty-claims', requireAuth, async (req, res) => {
    const row = await ServiceRequest.findById(req.params.id);
    const w =
      row && actsForCustomer(req.user, row) && (await Warranty.findOne({ requestId: row.id }));
    if (!w) return res.status(404).json({ error: 'Garansi tidak ditemukan.' });
    const body = z.object({ description: z.string().min(10).max(1200) }).parse(req.body);
    if (new Date() > w.expiresAt)
      return res.status(409).json({ error: 'Masa garansi telah berakhir.' });
    let claim = null;
    await mongoose.connection.transaction(async (session) => {
      // Garansi ikut ditulis agar dua klaim bersamaan bertabrakan, lalu yang kedua diperiksa ulang.
      await Warranty.updateOne({ _id: w.id }, { $set: { lastClaimAt: new Date() } }, { session });
      const waiting = await WarrantyClaim.exists({
        requestId: req.params.id,
        status: { $in: ['open', 'investigating'] },
      }).session(session);
      claim = waiting
        ? null
        : (
            await WarrantyClaim.create(
              [
                {
                  requestId: req.params.id,
                  warrantyId: w.id,
                  customerId: w.customerId,
                  technicianId: w.technicianId,
                  ...body,
                  status: 'open',
                },
              ],
              { session }
            )
          )[0];
    });
    if (!claim)
      return res.status(409).json({ error: 'Klaim sebelumnya masih ditangani toko. Tunggu jawabannya dulu.' });
    await notify(w.technicianId, 'warranty.claim', 'Klaim garansi baru perlu ditinjau.');
    await audit(req.user.id, 'warranty.claim.created', 'WarrantyClaim', claim.id);
    res.status(201).json(claim);
  });
  app.patch('/api/warranty-claims/:id', requireAuth, async (req, res) => {
    const claim = await WarrantyClaim.findById(req.params.id);
    if (!claim) return res.status(404).json({ error: 'Klaim tidak ditemukan.' });
    const admin = req.user.roles.some((r) => ['admin', 'super_admin'].includes(r));
    if (!admin && String(claim.technicianId) !== req.user.id)
      return res.status(403).json({ error: 'Tidak berhak menangani klaim ini.' });
    const b = z
      .object({
        decision: z.enum(['investigating', 'approved', 'rejected']),
        reason: z.string().min(5).max(1000),
      })
      .parse(req.body);
    if (!['open', 'investigating'].includes(claim.status))
      return res.status(409).json({ error: 'Klaim sudah ditangani.' });
    setFields(claim, {
      status: b.decision,
      decisionReason: b.reason,
      reviewedBy: req.user.id,
      reviewedAt: new Date(),
    });
    await claim.save();
    await notify(
      claim.customerId,
      'warranty.claim.updated',
      `Klaim garansi ${decisionLabels[claim.status]}. ${b.reason}`
    );
    await audit(req.user.id, `warranty.claim.${b.decision}`, 'WarrantyClaim', claim.id);
    res.json(claim);
  });
}
