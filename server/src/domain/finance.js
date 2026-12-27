import mongoose from 'mongoose';
import { z } from 'zod';
import { Account, Commission, Expense, Part, PartUse, Payment, ServiceRequest } from '../models.js';
import { fullPlan } from './rent.js';
import { accountsById, audit, isAdmin, setFields } from './shared.js';

// Kas dihitung per tanggal WIB, sama seperti tagihan sewa.
const dayOf = (at) => new Date(new Date(at).getTime() + 7 * 3600e3).toISOString().slice(0, 10);
const rupiah = z.number().int().min(0).max(1000000000);
const count = z.number().int().min(0).max(100000);
const method = z.enum(['cash', 'transfer', 'qris']);
const name = z.string().trim().min(2).max(120);
export const expenseCategories = ['parts', 'goods', 'salary', 'rent', 'utilities', 'transport', 'other'];

async function inTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
const usable = ['approved', 'in_progress', 'quality_check', 'completed', 'delivered'];
async function ticketFor(user, id) {
  const row = await ServiceRequest.findById(id).select('technicianId status device').lean();
  return row && (isAdmin(user) || String(row.technicianId) === user.id) ? row : null;
}

export async function cashReport(month) {
  const start = new Date(`${month}-01T00:00:00+07:00`);
  const [year, number] = month.split('-').map(Number);
  const end = new Date(Date.UTC(year, number, 1) - 7 * 3600e3);
  const range = { $gte: start, $lt: end };
  const [touched, sales, refunds, expenses] = await Promise.all([
    ServiceRequest.find({ $or: [{ 'payment.at': range }, { 'deposits.at': range }, { 'deposits.refundedAt': range }] })
      .select('payment deposits device category')
      .lean(),
    Payment.find({ status: { $in: ['paid', 'refunded'] }, paidAt: range }).select('amount method paidAt').lean(),
    // shortcut: retur bertahap dicatat pada tanggal retur terakhir, simpan per retur bila sering terjadi.
    Payment.find({ refundedAmount: { $gt: 0 }, refundedAt: range }).select('refundedAmount method refundedAt').lean(),
    Expense.find({ date: { $gte: `${month}-01`, $lte: `${month}-31` } }).sort({ date: -1, createdAt: -1 }).lean(),
  ]);
  const within = (at) => at >= start && at < end;
  // Uang muka masuk kas pada tanggal diterima, sedangkan untung dihitung saat servisnya lunas.
  const services = touched.filter((s) => s.payment && within(s.payment.at));
  const deposits = touched.flatMap((s) => s.deposits || []);
  const paidIds = services.map((s) => String(s._id));
  const [uses, commissions] = await Promise.all([
    PartUse.find({ requestId: { $in: paidIds } }).lean(),
    Commission.find({ requestId: { $in: paidIds } }).lean(),
  ]);
  const shares = new Map(commissions.map((c) => [c.requestId, c]));
  const names = await accountsById(commissions.map((c) => c.technicianId), 'name');
  const partsCost = new Map();
  for (const use of uses)
    partsCost.set(use.requestId, (partsCost.get(use.requestId) || 0) + use.cost * use.quantity);

  const days = new Map();
  const totals = { service: 0, goods: 0, cashIn: 0, bankIn: 0, cashOut: 0, bankOut: 0 };
  const add = (date, amount, way, source) => {
    const day = days.get(date) || { date, in: 0, out: 0 };
    const cash = way === 'cash';
    if (source) {
      day.in += amount;
      totals[source] += amount;
      totals[cash ? 'cashIn' : 'bankIn'] += amount;
    } else {
      day.out += amount;
      totals[cash ? 'cashOut' : 'bankOut'] += amount;
    }
    days.set(date, day);
  };
  for (const s of services) add(dayOf(s.payment.at), s.payment.amount, s.payment.method, 'service');
  for (const d of deposits) {
    if (within(d.at)) add(dayOf(d.at), d.amount, d.method, 'service');
    if (d.refundedAt && within(d.refundedAt)) add(dayOf(d.refundedAt), d.amount, d.refundMethod);
  }
  for (const p of sales) add(dayOf(p.paidAt), p.amount, p.method, 'goods');
  for (const p of refunds) add(dayOf(p.refundedAt), p.refundedAmount, p.method);
  for (const e of expenses) add(e.date, e.amount, e.method);
  const serviceRows = services
    .map((s) => {
      const cost = partsCost.get(String(s._id)) || 0;
      const amount = s.payment.amount + (s.payment.deposit || 0);
      const share = shares.get(String(s._id));
      return {
        _id: s._id,
        device: s.device,
        category: s.category,
        paidAt: s.payment.at,
        amount,
        cost,
        profit: amount - cost,
        technicianId: share?.technicianId,
        commission: share ? Math.max(0, Math.round(((amount - cost) * share.percent) / 100)) : 0,
      };
    })
    .sort((a, b) => b.paidAt - a.paidAt);
  const technicians = new Map();
  for (const s of serviceRows.filter((row) => row.technicianId)) {
    const row = technicians.get(s.technicianId) || { _id: s.technicianId, name: names.get(s.technicianId)?.name || 'Teknisi', services: 0, profit: 0, commission: 0 };
    row.services += 1;
    row.profit += s.profit;
    row.commission += s.commission;
    technicians.set(s.technicianId, row);
  }
  const sum = (key) => serviceRows.reduce((total, s) => total + s[key], 0);
  return {
    month,
    technicians: [...technicians.values()].sort((a, b) => b.commission - a.commission),
    totals: {
      ...totals,
      depositsIn: deposits.reduce((total, d) => total + (within(d.at) ? d.amount : 0), 0),
      depositsOut: deposits.reduce((total, d) => total + (d.refundedAt && within(d.refundedAt) ? d.amount : 0), 0),
      profit: sum('profit'),
      commission: sum('commission'),
      refunds: refunds.reduce((sum, p) => sum + p.refundedAmount, 0),
      partsCost: sum('cost'),
    },
    days: [...days.values()].sort((a, b) => b.date.localeCompare(a.date)),
    services: serviceRows,
    expenses,
  };
}

export function registerFinanceRoutes(app, { requireAuth, allow }) {
  const manager = [requireAuth, allow('admin', 'super_admin'), fullPlan];
  const staff = [requireAuth, allow('technician_internal', 'technician_partner', 'admin', 'super_admin'), fullPlan];

  app.get('/api/admin/cash', ...manager, async (req, res) => {
    const month = z
      .string()
      .regex(/^20\d{2}-(0[1-9]|1[0-2])$/)
      .parse(req.query.month || dayOf(Date.now()).slice(0, 7));
    res.json(await cashReport(month));
  });
  app.post('/api/admin/expenses', ...manager, async (req, res) => {
    const b = z
      .object({
        date: z
          .string()
          .regex(/^20\d{2}-\d{2}-\d{2}$/)
          .refine((v) => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v)),
        category: z.enum(expenseCategories),
        amount: rupiah.min(1),
        method,
        note: z.string().trim().max(200).default(''),
      })
      .strict()
      .parse(req.body);
    if (b.date > dayOf(Date.now())) return res.status(400).json({ error: 'Tanggal pengeluaran belum terjadi.' });
    const row = await Expense.create({ ...b, by: req.user.id });
    await audit(req.user.id, 'expense.created', 'Expense', row.id, { amount: b.amount, category: b.category });
    res.status(201).json(row);
  });
  app.delete('/api/admin/expenses/:id', ...manager, async (req, res) => {
    const row = await Expense.findByIdAndDelete(req.params.id).lean();
    if (!row) return res.status(404).json({ error: 'Pengeluaran tidak ditemukan.' });
    await audit(req.user.id, 'expense.deleted', 'Expense', String(row._id), {
      date: row.date,
      amount: row.amount,
      category: row.category,
      note: row.note,
    });
    res.status(204).end();
  });

  app.patch('/api/admin/users/:id/commission', requireAuth, allow('super_admin'), fullPlan, async (req, res) => {
    const { percent } = z.object({ percent: z.number().min(0).max(100) }).strict().parse(req.body);
    const account = await Account.findOneAndUpdate(
      { _id: req.params.id, roles: { $in: ['technician_internal', 'technician_partner', 'admin', 'super_admin'] } },
      { $set: { commissionPercent: percent } }
    );
    if (!account) return res.status(404).json({ error: 'Karyawan tidak ditemukan.' });
    await audit(req.user.id, 'commission.updated', 'Account', account.id, { percent });
    res.status(204).end();
  });

  // Harga modal hanya terlihat oleh pemilik dan admin toko.
  app.get('/api/parts', ...staff, async (req, res) =>
    res.json(
      await Part.find(isAdmin(req.user) ? {} : { active: true })
        .select(isAdmin(req.user) ? '' : 'name stock')
        .sort({ name: 1 })
        .lean()
    )
  );
  app.post('/api/parts', ...manager, async (req, res) => {
    const b = z.object({ name, stock: count, cost: rupiah, minStock: count }).strict().parse(req.body);
    const row = await Part.create({ ...b, active: true });
    await audit(req.user.id, 'part.created', 'Part', row.id, b);
    res.status(201).json(row);
  });
  app.patch('/api/parts/:id', ...manager, async (req, res) => {
    const b = z
      .object({ name, stock: count, cost: rupiah, minStock: count, active: z.boolean() })
      .partial()
      .strict()
      .parse(req.body);
    const row = await Part.findById(req.params.id);
    if (!row) return res.status(404).json({ error: 'Suku cadang tidak ditemukan.' });
    setFields(row, b);
    await row.save();
    await audit(req.user.id, 'part.updated', 'Part', row.id, b);
    res.json(row);
  });
  // Belanja stok: modal menjadi rata-rata, dan uang keluarnya langsung tercatat di kas.
  app.post('/api/parts/:id/restock', ...manager, async (req, res) => {
    const b = z
      .object({ quantity: count.min(1), unitCost: rupiah, method })
      .strict()
      .parse(req.body);
    const row = await inTransaction(async (session) => {
      const part = await Part.findById(req.params.id).session(session);
      if (!part) return null;
      const stock = part.stock + b.quantity;
      setFields(part, {
        stock,
        cost: Math.round((part.stock * part.cost + b.quantity * b.unitCost) / stock),
      });
      await part.save({ session });
      if (b.unitCost > 0)
        await Expense.create(
          [
            {
              date: dayOf(Date.now()),
              category: 'parts',
              amount: b.quantity * b.unitCost,
              method: b.method,
              note: `${b.quantity} ${part.name}`,
              by: req.user.id,
            },
          ],
          { session }
        );
      return part;
    });
    if (!row) return res.status(404).json({ error: 'Suku cadang tidak ditemukan.' });
    await audit(req.user.id, 'part.restocked', 'Part', row.id, b);
    res.json(row);
  });

  app.get('/api/services/:id/parts', ...staff, async (req, res) => {
    if (!(await ticketFor(req.user, req.params.id)))
      return res.status(404).json({ error: 'Tiket tidak ditemukan.' });
    res.json(
      await PartUse.find({ requestId: req.params.id })
        .select(isAdmin(req.user) ? '' : '-cost')
        .sort({ createdAt: 1 })
        .lean()
    );
  });
  app.post('/api/services/:id/parts', ...staff, async (req, res) => {
    const b = z
      .object({ partId: z.string().regex(/^[a-f0-9]{24}$/i), quantity: count.min(1).max(100) })
      .strict()
      .parse(req.body);
    const ticket = await ticketFor(req.user, req.params.id);
    if (!ticket) return res.status(404).json({ error: 'Tiket tidak ditemukan.' });
    if (!usable.includes(ticket.status))
      return res.status(409).json({ error: 'Suku cadang dicatat setelah biaya disetujui pelanggan.' });
    const use = await inTransaction(async (session) => {
      const part = await Part.findOneAndUpdate(
        { _id: b.partId, active: true, stock: { $gte: b.quantity } },
        { $inc: { stock: -b.quantity } },
        { new: true, session }
      );
      if (!part) return null;
      const [row] = await PartUse.create(
        [
          {
            requestId: String(ticket._id),
            partId: part.id,
            name: part.name,
            quantity: b.quantity,
            cost: part.cost,
            by: req.user.id,
          },
        ],
        { session }
      );
      return row;
    });
    if (!use) return res.status(409).json({ error: 'Stok suku cadang tidak mencukupi.' });
    await audit(req.user.id, 'part.used', 'ServiceRequest', String(ticket._id), { part: use.name, quantity: b.quantity });
    res.status(201).json({ _id: use._id, name: use.name, quantity: use.quantity });
  });
  app.delete('/api/services/:id/parts/:useId', ...staff, async (req, res) => {
    const ticket = await ticketFor(req.user, req.params.id);
    if (!ticket) return res.status(404).json({ error: 'Tiket tidak ditemukan.' });
    if (ticket.status === 'delivered' && !isAdmin(req.user))
      return res.status(403).json({ error: 'Servis sudah diserahkan. Minta admin toko mengubahnya.' });
    const use = await inTransaction(async (session) => {
      const row = await PartUse.findOneAndDelete(
        { _id: req.params.useId, requestId: String(ticket._id) },
        { session }
      );
      if (row) await Part.updateOne({ _id: row.partId }, { $inc: { stock: row.quantity } }, { session });
      return row;
    });
    if (!use) return res.status(404).json({ error: 'Catatan suku cadang tidak ditemukan.' });
    await audit(req.user.id, 'part.returned', 'ServiceRequest', String(ticket._id), {
      part: use.name,
      quantity: use.quantity,
    });
    res.status(204).end();
  });
}
