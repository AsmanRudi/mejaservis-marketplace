import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { Handover, ServiceRequest, Warranty } from '../models.js';
import { savePhoto } from '../storage.js';
import { limiter } from '../security.js';
import { fullPlan, shopPlan } from './rent.js';
import { audit, isAdmin, isValidServiceImage, logActivity, money, serviceSteps, setFields } from './shared.js';

// Kunci tautan status dihitung dari id tiket, jadi tiket lama pun langsung punya tautan.
const sign = (id) =>
  createHmac('sha256', process.env.JWT_SECRET).update(`status:${id}`).digest('base64url').slice(0, 22);
export const statusKey = (id) => `${Buffer.from(String(id), 'hex').toString('base64url')}${sign(String(id))}`;
export function ticketFromKey(key) {
  if (!/^[\w-]{38}$/.test(key)) return null;
  const id = Buffer.from(key.slice(0, 16), 'base64url').toString('hex');
  return timingSafeEqual(Buffer.from(key), Buffer.from(statusKey(id))) ? id : null;
}

export const deviceParts = ['screen', 'touch', 'body', 'camera', 'sound', 'charging', 'buttons', 'signal', 'biometric'];
export const conditionInput = z
  .object({
    faults: z.array(z.enum(deviceParts)).max(deviceParts.length).default([]),
    untested: z.boolean().default(false),
    note: z.string().trim().max(300).default(''),
    signature: z
      .string()
      .max(80000)
      .refine((v) => v.startsWith('data:image/png') && isValidServiceImage(v), 'Tanda tangan tidak valid')
      .optional(),
  })
  .strict();
export const conditionPhotos = z
  .array(z.string().max(280000).refine(isValidServiceImage, 'Foto tidak valid'))
  .max(3)
  .default([]);
export const photosAllowed = (media) => !media.length || shopPlan() === 'full';
export const photosDenied = { error: 'Foto kondisi ada di paket Lengkap. Pemilik toko bisa pindah paket dari menu Tagihan sewa.' };
// Tanda tangan disimpan terpisah dari tiket, supaya tidak ikut terkirim ke pelanggan atau daftar servis.
export const storeSignature = async ({ signature, ...rest }) => ({
  ...rest,
  signature: signature ? await savePhoto(signature, 'tanda-tangan') : null,
});

export const heldDeposit = (row) =>
  (row.get('deposits') || []).reduce((sum, d) => sum + (d.refundedAt ? 0 : d.amount), 0);

export function registerHandoverRoutes(app, { requireAuth, allow }) {
  const staff = [requireAuth, allow('technician_internal', 'technician_partner', 'admin', 'super_admin')];
  const ticketFor = async (req, res) => {
    const row = await ServiceRequest.findById(req.params.id);
    if (row && (isAdmin(req.user) || String(row.technicianId) === req.user.id)) return row;
    res.status(404).json({ error: 'Tiket tidak ditemukan.' });
    return null;
  };

  // Dibuka tanpa masuk. Tidak memuat nama, nomor HP, keluhan, biaya, atau foto.
  app.get(
    '/api/status',
    limiter({ windowMs: 15 * 60 * 1000, limit: 60 }, 'Terlalu sering membuka status. Coba lagi dalam 15 menit.'),
    async (req, res) => {
      const id = ticketFromKey(String(req.query.key || ''));
      const row =
        id && (await ServiceRequest.findById(id).select('device status activity createdAt updatedAt').lean());
      if (!row) return res.status(404).json({ error: 'Tautan status ini tidak dikenal.' });
      const warranty = await Warranty.findOne({ requestId: id }).select('expiresAt').lean();
      const times = {};
      for (const { event, at } of row.activity || []) if (serviceSteps.includes(event)) times[event] = at;
      res.json({
        ticket: id.slice(-6).toUpperCase(),
        device: { brand: row.device?.brand, model: row.device?.model },
        status: row.status,
        receivedAt: row.createdAt,
        updatedAt: row.updatedAt,
        times,
        warrantyUntil: warranty?.expiresAt || null,
      });
    }
  );

  // Hanya sekali per tiket: catatan yang sudah ditandatangani pelanggan tidak boleh berubah.
  app.post('/api/services/:id/condition', ...staff, async (req, res) => {
    const { media, ...input } = conditionInput.extend({ media: conditionPhotos }).parse(req.body);
    const row = await ticketFor(req, res);
    if (!row) return;
    if (['delivered', 'cancelled'].includes(row.status))
      return res.status(409).json({ error: 'Tiket ini sudah ditutup.' });
    if (!photosAllowed(media)) return res.status(402).json(photosDenied);
    if (await Handover.exists({ requestId: row.id }))
      return res.status(409).json({ error: 'Kondisi perangkat sudah dicatat.' });
    const photos = await Promise.all(media.map((photo) => savePhoto(photo, 'servis')));
    await Handover.create({ requestId: row.id, by: req.user.id, ...(await storeSignature(input)) });
    if (photos.length) await ServiceRequest.updateOne({ _id: row.id }, { $push: { media: { $each: photos } } });
    await audit(req.user.id, 'service.condition.recorded', 'ServiceRequest', row.id);
    res.status(201).json({ recorded: true });
  });

  app.post('/api/services/:id/deposits', ...staff, fullPlan, async (req, res) => {
    const b = z
      .object({ amount: money.int().min(1), method: z.enum(['cash', 'transfer', 'qris']) })
      .strict()
      .parse(req.body);
    const row = await ticketFor(req, res);
    if (!row) return;
    if (row.get('payment') || ['delivered', 'cancelled', 'disputed'].includes(row.status))
      return res.status(409).json({ error: 'Uang muka hanya dicatat sebelum servis dibayar.' });
    setFields(row, {
      deposits: [...(row.get('deposits') || []), { id: randomUUID(), ...b, at: new Date(), receivedBy: req.user.id }],
    });
    logActivity(row, req.user.id, 'deposit', `Uang muka Rp${b.amount.toLocaleString('id-ID')} diterima.`);
    await row.save();
    await audit(req.user.id, 'service.deposit.recorded', 'ServiceRequest', row.id, b);
    res.status(201).json({ held: heldDeposit(row) });
  });
  // Tetap terbuka di paket Dasar, supaya uang muka lama bisa dikembalikan.
  app.post('/api/services/:id/deposits/refund', ...staff, async (req, res) => {
    const { method } = z.object({ method: z.enum(['cash', 'transfer']) }).strict().parse(req.body);
    const row = await ticketFor(req, res);
    if (!row) return;
    const amount = heldDeposit(row);
    if (!amount || row.get('payment'))
      return res.status(409).json({ error: 'Tidak ada uang muka yang bisa dikembalikan.' });
    const refundedAt = new Date();
    setFields(row, {
      deposits: row.get('deposits').map((d) => (d.refundedAt ? d : { ...d, refundedAt, refundMethod: method })),
    });
    logActivity(row, req.user.id, 'deposit', `Uang muka Rp${amount.toLocaleString('id-ID')} dikembalikan.`);
    await row.save();
    await audit(req.user.id, 'service.deposit.refunded', 'ServiceRequest', row.id, { amount, method });
    res.json({ held: 0 });
  });
}
