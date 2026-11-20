import { z } from 'zod';
import * as db from '../models.js';
const { Account, RoleApplication, TechnicianProfile, SellerProfile, BusinessProfile, Device, ServiceCategory, ServiceRequest, DiagnosisReport, ServiceQuote, Warranty, WarrantyClaim, Product, Cart, Order, Shipment, Payment, LedgerEntry, PayoutRequest, Message, Notification, Dispute, AuditLog, PaymentWebhookEvent, PasswordResetToken, ProductReview, ReturnRequest, Config } = db;
import { ROLES, serviceSteps, safe, serviceRow, money, audit, notify, logActivity, ownsService, isValidServiceImage, findBusinessProfile, shippingAdapter, createSandboxPayment, settleSandboxPayment } from './shared.js';
export function registerBusinessRoutes(app, { requireAuth, allow }) {
  app.get('/api/business/devices', requireAuth, allow('business'), async (req, res) => {
    const profile = await findBusinessProfile(req.user.id);
    if (!profile) return res.status(404).json({ error: 'Profil bisnis tidak ditemukan.' });
    res.json(await Device.find({ $or: [{ businessId: profile.id }, { ownerId: profile.ownerId }] }).sort({ createdAt: -1 }));
  });
  app.post('/api/business/devices', requireAuth, allow('business'), async (req, res) => {
    const profile = await findBusinessProfile(req.user.id);
    if (!profile) return res.status(404).json({ error: 'Profil bisnis tidak ditemukan.' });
    const body = z.object({ brand: z.string().trim().min(1).max(50), model: z.string().trim().min(1).max(80), type: z.enum(['Phone', 'Laptop', 'Tablet', 'Other']), assetTag: z.string().trim().max(80).optional(), serialLast4: z.string().regex(/^\d{0,4}$/).optional() }).parse(req.body);
    const device = await Device.create({ ...body, ownerId: req.user.id, businessId: profile.id });
    res.status(201).json(device);
  });
  app.get('/api/business/members', requireAuth, allow('business'), async (req, res) => {
    const profile = await findBusinessProfile(req.user.id);
    if (!profile) return res.status(404).json({ error: 'Profil bisnis tidak ditemukan.' });
    const members = await Account.find({ _id: { $in: profile.members || [profile.ownerId] } }).select('name email roles');
    res.json({ business: profile, members, canManage: String(profile.ownerId) === req.user.id });
  });
  app.post('/api/business/members', requireAuth, allow('business'), async (req, res) => {
    const profile = await BusinessProfile.findOne({ ownerId: req.user.id });
    if (!profile) return res.status(403).json({ error: 'Hanya pemilik bisnis yang dapat menambahkan anggota.' });
    const { email } = z.object({ email: z.string().email().max(180) }).parse(req.body);
    const member = await Account.findOne({ email: email.toLowerCase() });
    if (!member || !member.roles.includes('customer') || member.roles.some(role => ['business', 'admin', 'super_admin'].includes(role))) return res.status(404).json({ error: 'Akun customer yang dapat diundang tidak ditemukan.' });
    if (String(member.id) === String(profile.ownerId)) return res.status(409).json({ error: 'Pemilik sudah menjadi anggota.' });
    if ((profile.members || []).some(id => String(id) === String(member.id))) return res.status(409).json({ error: 'Akun sudah menjadi anggota organisasi ini.' });
    const ownedBusiness = await BusinessProfile.findOne({ ownerId: member.id }).select('_id');
    if (ownedBusiness && String(ownedBusiness.id) !== String(profile.id)) return res.status(409).json({ error: 'Pemilik organisasi lain tidak dapat ditambahkan sebagai anggota.' });
    if (member.businessId && String(member.businessId) !== String(profile.id)) return res.status(409).json({ error: 'Akun sudah menjadi anggota organisasi lain.' });
    await BusinessProfile.updateOne({ _id: profile.id }, { $addToSet: { members: member.id } });
    member.businessId = profile.id;
    member.roles = [...new Set([...member.roles, 'business'])];
    await member.save();
    await notify(member.id, 'business.membership', 'Anda ditambahkan ke organisasi bisnis.');
    await audit(req.user.id, 'business.member.added', 'BusinessProfile', profile.id);
    res.status(201).json({ id: member.id, name: member.name, email: member.email, roles: member.roles });
  });
  app.delete('/api/business/members/:id', requireAuth, allow('business'), async (req, res) => {
    if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(400).json({ error: 'ID anggota tidak valid.' });
    const profile = await BusinessProfile.findOne({ ownerId: req.user.id });
    if (!profile) return res.status(403).json({ error: 'Hanya pemilik bisnis yang dapat menghapus anggota.' });
    if (String(profile.ownerId) === req.params.id) return res.status(409).json({ error: 'Pemilik tidak dapat dihapus dari organisasi.' });
    const member = await Account.findOne({ _id: req.params.id, businessId: profile.id });
    if (!member) return res.status(404).json({ error: 'Anggota tidak ditemukan.' });
    await BusinessProfile.updateOne({ _id: profile.id }, { $pull: { members: member.id } });
    member.businessId = null;
    member.roles = member.roles.filter(role => role !== 'business');
    if (member.activeRole === 'business') member.activeRole = 'customer';
    await member.save();
    await notify(member.id, 'business.membership', 'Akses organisasi bisnis Anda telah dihapus.');
    await audit(req.user.id, 'business.member.removed', 'BusinessProfile', profile.id);
    res.status(204).end();
  });
  app.get('/api/business/report', requireAuth, allow('business'), async (req, res) => {
    const profile = await findBusinessProfile(req.user.id);
    if (!profile) return res.status(404).json({ error: 'Profil bisnis tidak ditemukan.' });
    const requests = await ServiceRequest.find({ businessId: profile.id }).sort({ createdAt: -1 }).limit(500);
    const approvedQuotes = await Promise.all(requests.map(row => row.approvedQuoteId ? ServiceQuote.findOne({ _id: row.approvedQuoteId, status: 'approved' }).select('total') : Promise.resolve(null)));
    const statusCounts = requests.reduce((counts, row) => ({ ...counts, [row.status]: (counts[row.status] || 0) + 1 }), {});
    res.json({ deviceCount: await Device.countDocuments({ businessId: profile.id }), requestCount: requests.length, statusCounts, approvedSpend: approvedQuotes.reduce((sum, quote) => sum + (quote?.total || 0), 0), requests: requests.map((row, index) => ({ id: row.id, device: row.device, category: row.category, status: row.status, createdAt: row.createdAt, approvedQuoteTotal: approvedQuotes[index]?.total || 0 })) });
  });
}
