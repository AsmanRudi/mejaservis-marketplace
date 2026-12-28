import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { z } from 'zod';
import * as db from '../models.js';
const { Account, BusinessProfile, Device, ServiceRequest, ServiceQuote } = db;
import { audit, notify, findBusinessProfile, safe } from './shared.js';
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
    const canManage = String(profile.ownerId) === req.user.id;
    const { invites = [], ...business } = profile.toObject();
    // accountId tidak ikut dikirim, karena isinya menunjukkan email mana yang punya akun.
    res.json({ business, members, canManage, invites: canManage ? invites.map(({ id, email }) => ({ id, email })) : [] });
  });
  app.post('/api/business/members', requireAuth, allow('business'), async (req, res) => {
    const profile = await BusinessProfile.findOne({ ownerId: req.user.id });
    if (!profile) return res.status(403).json({ error: 'Hanya pemilik bisnis yang dapat menambahkan anggota.' });
    const { email } = z.object({ email: z.string().trim().toLowerCase().email().max(180) }).parse(req.body);
    const account = await Account.findOne({ email });
    if (account && (profile.members || []).some(id => String(id) === account.id)) return res.status(409).json({ error: 'Akun sudah menjadi anggota organisasi ini.' });
    // Jawabannya sama walau email belum punya akun. Undangan tanpa akun tidak bisa diterima siapa pun.
    const invite = { id: randomUUID(), email, accountId: account?.id || null };
    const added = await BusinessProfile.updateOne({ _id: profile.id, 'invites.email': { $ne: email }, 'invites.49': { $exists: false } }, { $push: { invites: invite } });
    if (!added.modifiedCount) return res.status(409).json({ error: 'Email ini sudah diundang, atau sudah ada 50 undangan yang menunggu.' });
    if (account) await notify(account.id, 'business.invited', `${profile.get('name')} mengundang Anda ke akun bisnisnya. Jawab lewat halaman Ringkasan.`);
    await audit(req.user.id, 'business.member.invited', 'BusinessProfile', profile.id);
    res.status(201).json({ id: invite.id, email });
  });
  app.delete('/api/business/invites/:id', requireAuth, allow('business'), async (req, res) => {
    await BusinessProfile.updateOne({ ownerId: req.user.id }, { $pull: { invites: { id: req.params.id } } });
    res.status(204).end();
  });
  // Dua rute berikut untuk akun yang diundang.
  app.get('/api/business/invitations', requireAuth, async (req, res) => {
    const profiles = await BusinessProfile.find({ 'invites.accountId': req.user.id });
    res.json(profiles.map(profile => ({ id: profile.get('invites').find(row => row.accountId === req.user.id).id, name: profile.get('name') })));
  });
  app.post('/api/business/invitations/:id', requireAuth, async (req, res) => {
    const { accept } = z.object({ accept: z.boolean() }).strict().parse(req.body);
    const mine = { id: req.params.id, accountId: req.user.id };
    let error = null;
    let profile = null;
    await mongoose.connection.transaction(async session => {
      error = null;
      profile = await BusinessProfile.findOneAndUpdate({ invites: { $elemMatch: mine } }, { $pull: { invites: mine }, ...(accept ? { $addToSet: { members: req.user.id } } : {}) }, { session });
      if (!profile || !accept) return;
      const joined = await Account.updateOne({ _id: req.user.id, businessId: null, roles: { $nin: ['business', 'admin', 'super_admin'] } }, { $set: { businessId: profile.id }, $addToSet: { roles: 'business' } }, { session });
      if (joined.modifiedCount) return;
      error = 'Akun ini sudah terhubung ke bisnis lain atau dipakai mengelola toko.';
      throw new Error(error);
    }).catch(reason => {
      if (!error) throw reason;
    });
    if (error) return res.status(409).json({ error });
    if (!profile) return res.status(404).json({ error: 'Undangan tidak ditemukan atau sudah dibatalkan.' });
    await notify(profile.ownerId, 'business.membership', accept ? 'Undangan bisnis Anda diterima.' : 'Undangan bisnis Anda ditolak.');
    await audit(req.user.id, accept ? 'business.member.added' : 'business.invite.declined', 'BusinessProfile', profile.id);
    res.json({ user: safe(await Account.findById(req.user.id)) });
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
