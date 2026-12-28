import { isPlatform, providerUrl, rentPrices, rentStatus, shopPlan } from './rent.js';
import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import * as db from '../models.js';
import { normalizeWhatsAppNumber } from './whatsapp.js';
import { emailEnabled, sendEmail } from '../email.js';
import { endSession, failuresByAccount, failuresByIp, registerByIp, resetByEmail, startSession } from '../security.js';
const { Account, PasswordResetToken } = db;
import {
  ROLES,
  serviceSteps,
  safe,
  audit,
  disconnectUserSockets,
  hasAnyRole,
  isDemo,
  publicStore,
  publicPolicies,
} from './shared.js';
// Hash acak agar email yang tidak terdaftar memakan waktu login yang sama.
const unknownUserHash = '$2a$12$yvxLm6zuL.FrDa.eYR3LF.pXaBYOyqB495bn8b5Frt/AJM1//EWk2';
function sendSession(res, user) {
  startSession(res, user);
  res.json({ user: safe(user) });
}
export function registerAuthRoutes(app, { requireAuth, allow }) {
  app.get('/api/health', (_req, res) =>
    res.json({
      ok: true,
      service: 'MejaServis Padang API',
      mode: isDemo() ? 'demo' : 'production',
      database: 'MongoDB',
      adapters: ['AI chat optional', 'payment sandbox', 'shipping mock', 'notifications mock'],
    })
  );
  app.post('/api/auth/register', registerByIp, async (req, res) => {
    const input = z
      .object({
        name: z.string().trim().min(2).max(80),
        email: z.string().email().max(180),
        password: z.string().min(8).max(72),
        phone: z.string().trim().max(30).optional(),
      })
      .parse(req.body);
    const email = input.email.toLowerCase();
    const bcrypt = await import('bcryptjs');
    const passwordHash = await bcrypt.default.hash(input.password, 12);
    const reserved = !isDemo() && email === process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
    // Jawaban dan waktunya sama untuk email lama dan baru, agar daftar pelanggan tidak bisa ditebak.
    // shortcut: mencoba masuk setelah mendaftar masih membedakannya, pakai tautan verifikasi setelah email aktif.
    if (!reserved && !(await Account.exists({ email }))) {
      const user = await Account.create({
        ...input,
        email,
        passwordHash,
        roles: ['customer'],
        activeRole: 'customer',
      }).catch((error) => {
        if (error.code !== 11000) throw error;
      });
      if (user) await audit(user.id, 'account.registered', 'Account', user.id);
    }
    res.status(201).json({ received: true });
  });
  app.post('/api/auth/login', failuresByIp, failuresByAccount, async (req, res) => {
    const input = z
      .object({ email: z.string().email(), password: z.string().min(1).max(72) })
      .parse(req.body);
    const user = await Account.findOne({ email: input.email.toLowerCase() });
    const bcrypt = await import('bcryptjs');
    const matches = await bcrypt.default.compare(
      input.password,
      user?.passwordHash || unknownUserHash
    );
    if (!user || !matches)
      return res.status(401).json({ error: 'Email atau kata sandi salah.' });
    if (user.status === 'suspended')
      return res
        .status(403)
        .json({ error: 'Akun dinonaktifkan. Hubungi dukungan untuk informasi lebih lanjut.' });
    sendSession(res, user);
  });
  app.post('/api/auth/demo-login', async (req, res) => {
    if (!isDemo()) return res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
    const { email } = z.object({ email: z.string().email().max(180) }).parse(req.body);
    const normalizedEmail = email.toLowerCase();
    if (!normalizedEmail.endsWith('@techcare.test'))
      return res.status(401).json({ error: 'Akun demo tidak ditemukan.' });
    const user = await Account.findOne({ email: normalizedEmail });
    if (!user || user.status === 'suspended')
      return res.status(401).json({ error: 'Akun demo tidak ditemukan.' });
    sendSession(res, user);
  });
  app.post('/api/auth/password-reset', resetByEmail, async (req, res) => {
    const { email } = z.object({ email: z.string().email().max(180) }).parse(req.body);
    const account = await Account.findOne({ email: email.toLowerCase() }).select('_id email');
    if (account) {
      const token = randomBytes(32).toString('hex');
      await PasswordResetToken.deleteMany({ userId: account.id, usedAt: null });
      await PasswordResetToken.create({
        userId: account.id,
        tokenHash: createHash('sha256').update(token).digest('hex'),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      });
      if (emailEnabled()) {
        const site = (process.env.CLIENT_URLS || process.env.CLIENT_URL || '').split(',')[0].trim();
        // Tidak ditunggu agar waktu respons sama dengan email yang tidak terdaftar.
        // shortcut: di Vercel pengiriman bisa terpotong, pakai waitUntil bila pindah ke sana.
        sendEmail({
          to: account.email,
          subject: 'Atur ulang kata sandi',
          text: `Buka tautan ini dalam 15 menit untuk membuat kata sandi baru:\n${site}/#reset=${token}\n\nAbaikan email ini bila Anda tidak memintanya.`,
        }).catch((error) => console.error(`[email] ${error.message}`));
      }
      if (process.env.PASSWORD_RESET_DEMO === 'true' && isDemo())
        console.info(`[email-mock] password reset token for ${account.email}: ${token}`);
    }
    res.json({ message: 'Jika alamat tersebut terdaftar, instruksi reset telah dikirim.' });
  });
  app.post('/api/auth/password-reset/confirm', failuresByIp, async (req, res) => {
    const input = z
      .object({
        email: z.string().email().max(180),
        token: z.string().length(64),
        password: z.string().min(8).max(72),
      })
      .parse(req.body);
    const account = await Account.findOne({ email: input.email.toLowerCase() }).select('_id');
    if (!account)
      return res.status(400).json({ error: 'Token reset tidak valid atau sudah kedaluwarsa.' });
    const tokenHash = createHash('sha256').update(input.token).digest('hex');
    const reset = await PasswordResetToken.findOneAndUpdate(
      { userId: account.id, tokenHash, usedAt: null, expiresAt: { $gt: new Date() } },
      { $set: { usedAt: new Date() } },
      { new: true }
    );
    if (!reset)
      return res.status(400).json({ error: 'Token reset tidak valid atau sudah kedaluwarsa.' });
    const bcrypt = await import('bcryptjs');
    await Account.updateOne(
      { _id: account.id },
      {
        $set: { passwordHash: await bcrypt.default.hash(input.password, 12) },
        $inc: { tokenVersion: 1 },
      }
    );
    await PasswordResetToken.deleteMany({ userId: account.id, _id: { $ne: reset.id } });
    disconnectUserSockets(account.id);
    res.json({ message: 'Kata sandi berhasil diperbarui. Silakan masuk kembali.' });
  });
  app.post('/api/auth/logout', requireAuth, async (req, res) => {
    await Account.updateOne({ _id: req.user.id }, { $inc: { tokenVersion: 1 } });
    disconnectUserSockets(req.user.id);
    endSession(res);
    res.status(204).end();
  });
  // Ganti email atau kata sandi sendiri. Semua perangkat lain langsung keluar.
  app.post('/api/auth/credentials', failuresByIp, requireAuth, async (req, res) => {
    const input = z
      .object({
        current: z.string().min(1).max(72),
        email: z.string().trim().toLowerCase().email().max(180).optional(),
        password: z.string().min(8).max(72).optional(),
      })
      .strict()
      .refine((value) => value.email || value.password)
      .parse(req.body);
    const bcrypt = await import('bcryptjs');
    const user = await Account.findById(req.user.id);
    if (!(await bcrypt.default.compare(input.current, user.passwordHash)))
      return res.status(400).json({ error: 'Kata sandi saat ini salah.' });
    if (
      input.email &&
      input.email !== user.email &&
      ((await Account.exists({ email: input.email })) ||
        (!isDemo() && input.email === process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase()))
    )
      return res.status(409).json({ error: 'Email sudah dipakai akun lain.' });
    if (input.email) user.email = input.email;
    if (input.password) user.passwordHash = await bcrypt.default.hash(input.password, 12);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();
    await PasswordResetToken.deleteMany({ userId: user.id });
    disconnectUserSockets(user.id);
    await audit(user.id, 'account.credentials.updated', 'Account', user.id);
    sendSession(res, user);
  });
  app.get('/api/auth/me', requireAuth, async (req, res) =>
    res.json({ user: safe(await Account.findById(req.user.id)) })
  );
  app.patch('/api/auth/profile', requireAuth, async (req, res) => {
    const input = z
      .object({
        name: z.string().trim().min(2).max(80).optional(),
        phone: z.string().trim().max(30).optional(),
        activeRole: z.enum(ROLES).optional(),
        whatsappNotifications: z.boolean().optional(),
      })
      .strict()
      .parse(req.body);
    const user = await Account.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'Akun tidak ditemukan.' });
    const patch = { ...input };
    delete patch.whatsappNotifications;
    if (patch.activeRole && !hasAnyRole(req.user.roles, [patch.activeRole]))
      return res.status(403).json({ error: 'Peran belum disetujui untuk akun ini.' });
    if (input.whatsappNotifications === true) {
      const phone = input.phone ?? user.phone;
      if (!normalizeWhatsAppNumber(phone))
        return res
          .status(400)
          .json({ error: 'Masukkan nomor WhatsApp aktif dengan kode negara yang benar.' });
      patch.whatsappNotifications = true;
      patch.whatsappOptInAt = new Date();
    } else if (
      input.whatsappNotifications === false ||
      (input.phone !== undefined && input.phone !== user.phone)
    ) {
      patch.whatsappNotifications = false;
      patch.whatsappOptInAt = null;
    }
    user.set(patch);
    await user.save();
    res.json({ user: safe(user) });
  });
  app.get('/api/meta', async (_req, res) =>
    res.json({
      mode: isDemo() ? 'demo' : 'production',
      store: await publicStore(),
      platform: isPlatform(),
      rentStatus: rentStatus(),
      plan: shopPlan(),
      rentPrices: await rentPrices(),
      providerUrl: providerUrl(),
      policies: await publicPolicies(),
      passwordReset: emailEnabled() || (isDemo() && process.env.PASSWORD_RESET_DEMO === 'true'),
      roles: ROLES,
      serviceStatuses: serviceSteps,
      serviceMethods: ['walk_in', 'technician_visit', 'pickup_delivery'],
      shipmentMethods: ['manual', 'automatic'],
      demoAccounts: !isDemo() ? [] : [
        { role: 'customer', email: 'customer@techcare.test' },
        { role: 'technician_partner', email: 'technician@techcare.test' },
        { role: 'technician_internal', email: 'internal@techcare.test' },
        { role: 'seller', email: 'seller@techcare.test' },
        { role: 'business', email: 'business@techcare.test' },
        { role: 'admin', email: 'admin@techcare.test' },
        { role: 'super_admin', email: 'superadmin@techcare.test' },
      ].map((account) => ({ ...account, password: 'demo1234' })),
    })
  );
}
