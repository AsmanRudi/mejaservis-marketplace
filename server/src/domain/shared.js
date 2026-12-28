import mongoose from 'mongoose';
import { z } from 'zod';
import * as db from '../models.js';
import { sendWhatsAppNotification } from './whatsapp.js';
const {
  Account,
  BusinessProfile,
  ServiceRequest,
  Product,
  Order,
  Shipment,
  Payment,
  LedgerEntry,
  AuditLog,
  Notification,
  PaymentWebhookEvent,
  Config,
} = db;
export { Config };

export const ROLES = [
  'customer',
  'technician_internal',
  'technician_partner',
  'seller',
  'business',
  'admin',
  'super_admin',
];
export const serviceSteps = [
  'requested',
  'confirmed',
  'diagnosing',
  'awaiting_approval',
  'approved',
  'in_progress',
  'quality_check',
  'completed',
  'delivered',
];
const serviceTransitions = {
  requested: ['confirmed'],
  confirmed: ['diagnosing', 'awaiting_approval'],
  diagnosing: ['awaiting_approval'],
  approved: ['in_progress'],
  in_progress: ['quality_check'],
  quality_check: ['completed'],
  completed: ['delivered'],
};
// Akun demo (kata sandi publik, termasuk super admin) hanya untuk database di komputer sendiri.
export const isDemo = (env = process.env) =>
  env.NODE_ENV !== 'production' &&
  /^mongodb:\/\/(127\.0\.0\.1|localhost|\[::1\])[:/]/.test(env.MONGO_URI || '');
export const statusLabels = {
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
};
export const shipmentLabels = {
  awaiting_seller: 'Menunggu seller',
  picked_up: 'Dijemput kurir',
  in_transit: 'Dalam perjalanan',
  delivered: 'Tiba',
  exception: 'Ada kendala',
};
export const decisionLabels = {
  approved: 'disetujui',
  rejected: 'ditolak',
  investigating: 'sedang diselidiki',
};
export const hasAnyRole = (userRoles = [], allowedRoles = []) =>
  userRoles.some((role) => allowedRoles.includes(role));
export const canTransitionService = (from, to) => Boolean(serviceTransitions[from]?.includes(to));
export const canStartPaidRepair = (request) =>
  Boolean(request?.quoteApproved && request?.approvedQuoteId);
export const canAssignTechnician = ({ actorId, targetId, isAdmin = false }) =>
  Boolean(targetId) && (isAdmin || String(actorId) === String(targetId));
export const schedulingWindowMs = 90 * 60 * 1000;
export const scheduleConflictFilter = (scheduledAt, windowMs = schedulingWindowMs) => {
  const time = new Date(scheduledAt).getTime();
  if (!Number.isFinite(time)) return null;
  const start = new Date(time - windowMs),
    end = new Date(time + windowMs);
  return {
    $or: [
      { scheduledAt: { $gte: start, $lte: end } },
      { scheduledAt: { $gte: start.toISOString(), $lte: end.toISOString() } },
    ],
  };
};
export const isAdmin = (user) => hasAnyRole(user.roles, ['admin', 'super_admin']);
export const safe = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  roles: user.roles,
  activeRole: user.activeRole,
  phone: user.phone,
  whatsappNotifications: user.whatsappNotifications === true,
});
export async function accountsById(ids, fields) {
  const rows = await Account.find({ _id: { $in: ids.filter(Boolean) } }).select(fields).lean();
  return new Map(rows.map((row) => [String(row._id), row]));
}
export async function serviceRows(rows, customerFields = 'name email') {
  const [customers, technicians] = await Promise.all([
    accountsById(rows.map((row) => row.customerId), customerFields),
    accountsById(rows.map((row) => row.technicianId), 'name'),
  ]);
  return rows.map((row) => ({
    ...row.toObject(),
    customer: customers.get(String(row.customerId)) || null,
    technician: technicians.get(String(row.technicianId)) || null,
  }));
}
// Tujuan transfer pelanggan, hanya boleh diganti pemilik toko.
export const bankFields = ['bankName', 'bankAccountNumber', 'bankAccountHolder'];
// Identitas toko yang boleh dilihat pengunjung. Diatur admin, berbeda untuk tiap toko.
export const storeFields = [
  'storeName',
  'contactPhone',
  'contactEmail',
  'contactAddress',
  'openHours',
  'storeIntro',
  ...bankFields,
];
// Kalimat pembuka halaman toko dan deskripsinya di Google selama pemilik belum menulis sendiri.
const defaultIntro = 'Ceritakan kerusakannya, setujui biayanya, lalu pantau perbaikannya dari HP Anda.';
export async function publicStore() {
  const value = (await Config.findOne({ key: 'platform' }).lean())?.value || {};
  return {
    ...Object.fromEntries(storeFields.map((key) => [key, value[key] || ''])),
    storeIntro: value.storeIntro || defaultIntro,
    logoVersion: value.logoVersion || null,
  };
}
export async function publicPolicies() {
  const value = (await Config.findOne({ key: 'platform' }).lean())?.value || {};
  return Object.fromEntries(
    ['cancellationPolicy', 'refundPolicy', 'returnPolicy', 'returnWindowDays'].map((key) => [
      key,
      value[key],
    ])
  );
}
export const money = z.number().finite().min(0).max(1000000000);
export function setFields(document, values) {
  document.set(values);
  // Properti di luar skema pada dokumen hasil query tidak ikut diperbarui oleh set().
  for (const key of Object.keys(values))
    if (!document.schema.path(key)) document[key] = document.get(key);
  return document;
}
export async function settlePayment({ orderId, paymentId, userId, eventId, actorId }) {
  const session = await mongoose.startSession();
  let result = null;
  try {
    await session.withTransaction(async () => {
      const orderFilter = { _id: orderId, ...(userId ? { userId } : {}) };
      const order = await Order.findOne(orderFilter).session(session);
      if (!order) return;
      const payment = await Payment.findOne({
        _id: paymentId || order.paymentId,
        orderId: order.id,
      }).session(session);
      if (!payment) return;
      if (eventId) {
        const seen = await PaymentWebhookEvent.findOne({ eventId }).session(session);
        if (seen) {
          result = { order, payment, duplicate: true };
          return;
        }
      }
      if (payment.status === 'paid' && order.paymentStatus === 'paid') {
        if (eventId)
          await PaymentWebhookEvent.create(
            [{ eventId, paymentId: payment.id, orderId: order.id, status: 'paid' }],
            { session }
          );
        result = { order, payment, duplicate: true };
        return;
      }
      if (payment.status !== 'pending' || order.paymentStatus !== 'pending') {
        result = { conflict: 'Transaksi bukan berstatus menunggu pembayaran.' };
        return;
      }
      if (eventId)
        await PaymentWebhookEvent.create(
          [{ eventId, paymentId: payment.id, orderId: order.id, status: 'paid' }],
          { session }
        );
      for (const item of order.items) {
        const product = await Product.findOneAndUpdate(
          { _id: item.productId, active: true, stock: { $gte: item.quantity } },
          { $inc: { stock: -item.quantity } },
          { new: true, session }
        );
        if (!product) {
          result = { conflict: 'Stok berubah sebelum pembayaran.' };
          throw Object.assign(new Error('ROLLBACK_STOCK'), { rollback: true });
        }
      }
      setFields(payment, { status: 'paid', paidAt: new Date(), ...(actorId ? { confirmedBy: actorId } : {}) });
      await payment.save({ session });
      setFields(order, { paymentStatus: 'paid', status: 'processing' });
      await order.save({ session });
      const shipment = await Shipment.findById(order.shipmentId).session(session);
      if (shipment.method === 'automatic')
        setFields(shipment, {
          trackingNumber: `MOCK-${Date.now().toString().slice(-10)}`,
          tracking: [
            ...shipment.tracking,
            { status: 'picked_up', note: 'Paket diproses oleh logistik simulasi.', at: new Date() },
          ],
          status: 'picked_up',
        });
      else setFields(shipment, { status: 'awaiting_seller' });
      await shipment.save({ session });
      for (const sellerId of [...new Set(order.items.map((i) => String(i.sellerId)))]) {
        // Barang milik toko sendiri tidak dipotong komisi dan tidak perlu dicairkan.
        if (await Account.exists({ _id: sellerId, roles: 'super_admin' }).session(session)) continue;
        const gross = order.items
          .filter((i) => String(i.sellerId) === sellerId)
          .reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
        await LedgerEntry.create(
          [
            {
              userId: sellerId,
              orderId: order.id,
              type: 'sale_pending',
              gross,
              commission: Math.round(gross * order.commissionRateSnapshot),
              net: gross - Math.round(gross * order.commissionRateSnapshot),
              simulation: payment.simulation === true,
            },
          ],
          { session }
        );
      }
      result = { order, payment, shipment };
    });
  } catch (error) {
    if (!error.rollback) throw error;
  } finally {
    await session.endSession();
  }
  if (result?.order && !result.duplicate) {
    result.order = await Order.findById(result.order.id);
    result.payment = await Payment.findById(result.payment.id);
    result.shipment = await Shipment.findById(result.order.shipmentId);
  }
  return result;
}
export async function findBusinessProfile(userId) {
  return BusinessProfile.findOne({ $or: [{ ownerId: userId }, { members: userId }] });
}
export function isValidServiceImage(value) {
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return false;
  const bytes = Buffer.from(match[2], 'base64');
  if (!bytes.length || bytes.length > 200 * 1024) return false;
  if (match[1] === 'jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (match[1] === 'png')
    return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return (
    bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
    bytes.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}
export function ownsService(user, row) {
  return (
    String(row.customerId) === user.id ||
    String(row.technicianId) === user.id ||
    user.roles.some((r) => ['admin', 'super_admin'].includes(r))
  );
}
let realtime = null;
export function setRealtime(io) {
  realtime = io;
}
export function disconnectUserSockets(userId) {
  realtime?.in(`user:${userId}`).disconnectSockets(true);
}
export function logActivity(row, actorId, event, note) {
  setFields(row, { activity: [...(row.activity || []), { event, actorId, note, at: new Date() }] });
}
export async function audit(actorId, action, entity, entityId, details = {}) {
  await AuditLog.create({
    actorId,
    action,
    entity,
    entityId: Array.isArray(entityId) ? entityId : String(entityId),
    ...details,
    at: new Date(),
  });
}
export async function notify(userId, type, text) {
  if (!userId) return;
  const notification = await Notification.create({
    userId,
    type,
    text,
    read: false,
    whatsappStatus: 'pending',
    whatsappAttempts: 1,
    whatsappStatusAt: new Date(),
  });
  realtime?.to(`user:${userId}`).emit('notification', notification);
  try {
    const account = await Account.findById(userId).select('phone whatsappNotifications');
    const result = await sendWhatsAppNotification({ account, text });
    await Notification.updateOne(
      { _id: notification._id },
      { $set: { ...result, whatsappStatusAt: new Date() } }
    );
  } catch (error) {
    console.warn(`[whatsapp] Notification dispatch failed (${error.name || 'Error'}).`);
    await Notification.updateOne(
      { _id: notification._id },
      { $set: { whatsappStatus: 'failed', whatsappErrorCode: 'dispatch_error' } }
    ).catch(() => {});
  }
}
export async function notifyAdmins(type, text) {
  const admins = await Account.find({ roles: { $in: ['admin', 'super_admin'] }, status: 'active' })
    .select('_id')
    .lean();
  await Promise.all(admins.map((admin) => notify(admin._id, type, text)));
}

export const shippingAdapter = {
  async quote({ products, quantities = [], address }) {
    const weight = products.reduce(
      (s, p, i) => s + (p.category.toLowerCase().includes('laptop') ? 2 : 0.4) * (quantities[i] || 1),
      0
    );
    const city = /padang/i.test(address) ? 0 : 9000;
    return {
      carrier: 'SiCepat REG (simulasi)',
      cost: 14000 + Math.ceil(weight) * 3500 + city,
      eta: '1–3 hari kerja',
      trackingNumber: null,
      quoteSource: 'mock-shipping-adapter',
      alternatives: [
        {
          carrier: 'JNE REG (simulasi)',
          cost: 18000 + Math.ceil(weight) * 3000 + city,
          eta: '2–4 hari kerja',
        },
        {
          carrier: 'AnterAja (simulasi)',
          cost: 12000 + Math.ceil(weight) * 4000 + city,
          eta: '2–5 hari kerja',
        },
      ],
    };
  },
};
export async function createPayment(order, method, session) {
  const [payment] = await Payment.create(
    [
      {
        orderId: order.id,
        userId: order.userId,
        amount: order.total,
        currency: 'IDR',
        provider: method === 'bank_transfer' ? 'manual' : 'sandbox',
        method,
        status: 'pending',
        simulation: method !== 'bank_transfer',
        idempotencyKey: `payment-${order.id}`,
      },
    ],
    { session }
  );
  return payment;
}
