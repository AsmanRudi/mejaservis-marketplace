import { createHash } from 'node:crypto';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { Account, RateLimit } from './models.js';

const HOUR = 3600;
const MINUTES_15 = 15 * 60 * 1000;
// Batas waktu sesi dalam detik: idle = lama tidak dipakai, max = sejak masuk.
export const sessionLimits = {
  staff: { idle: 2 * HOUR, max: 12 * HOUR },
  customer: { idle: 72 * HOUR, max: 168 * HOUR },
};
const limitsOf = (user) =>
  user.roles.every((role) => ['customer', 'business'].includes(role))
    ? sessionLimits.customer
    : sessionLimits.staff;
const now = () => Math.floor(Date.now() / 1000);

const secure = () =>
  (process.env.CLIENT_URLS || process.env.CLIENT_URL || '').trim().startsWith('https://');
// Cookie localhost dipakai bersama oleh semua port, jadi port ikut menjadi nama.
const cookieName = (name) => `${secure() ? '__Host-' : ''}${name}_${process.env.PORT || 4000}`;
const cookieOptions = () => ({ httpOnly: true, sameSite: 'strict', secure: secure(), path: '/' });
const setCookie = (res, name, value, seconds) =>
  res.cookie(cookieName(name), value, { ...cookieOptions(), maxAge: seconds * 1000 });
function readToken(header, name) {
  const start = `${cookieName(name)}=`;
  const token = header?.split(/;\s*/).find((part) => part.startsWith(start))?.slice(start.length);
  if (!token) return null;
  try {
    return jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
}

function writeSession(res, user, at) {
  const { idle, max } = limitsOf(user);
  const token = jwt.sign({ sub: user.id, ver: user.tokenVersion || 0, at }, process.env.JWT_SECRET);
  setCookie(res, 'sesi', token, Math.max(1, Math.min(idle, at + max - now())));
}
export function startSession(res, user) {
  writeSession(res, user, now());
  setCookie(res, 'perangkat', jwt.sign({ device: user.email }, process.env.JWT_SECRET), 180 * 24 * HOUR);
}
export const endSession = (res) => res.clearCookie(cookieName('sesi'), cookieOptions());
export async function findSession(cookieHeader) {
  const payload = readToken(cookieHeader, 'sesi');
  if (!payload?.sub || !Number.isFinite(payload.at)) return null;
  const user = await Account.findById(payload.sub);
  if (
    !user ||
    user.status === 'suspended' ||
    Number(payload.ver || 0) !== Number(user.tokenVersion || 0)
  )
    return null;
  const { idle, max } = limitsOf(user);
  const secondsLeft = Math.min(payload.iat + idle, payload.at + max) - now();
  return secondsLeft > 0 ? { user, payload, secondsLeft } : null;
}
export async function requireAuth(req, res, next) {
  const session = await findSession(req.headers.cookie);
  if (!session) return res.status(401).json({ error: 'Sesi berakhir. Silakan masuk kembali.' });
  const { user, payload } = session;
  // Pemeriksaan notifikasi berjalan sendiri, jadi tidak dihitung sebagai pemakaian.
  const background = req.method === 'GET' && req.path === '/api/notifications';
  if (!background && now() - payload.iat > 300) writeSession(res, user, payload.at);
  req.user = {
    id: user.id,
    roles: user.roles,
    activeRole: user.activeRole,
    businessId: user.businessId || null,
  };
  next();
}

// SameSite tidak membedakan tokoa.contoh.id dari tokob.contoh.id, jadi asal permintaan diperiksa juga.
export const trustedOrigin = (origin, host, allowed) =>
  !origin || allowed.has(origin) || origin === `${secure() ? 'https' : 'http'}://${host}`;

// Satu pelanggan internet memegang satu blok /64 IPv6, jadi alamatnya dihitung per blok.
export const ipKey = ({ ip = '' }) =>
  ip.includes(':') && !ip.startsWith('::ffff:') ? ip.split('::')[0].split(':').slice(0, 4).join(':') : ip;
// Hitungan di database, agar tidak kembali nol saat server bangun ulang atau berjalan lebih dari satu.
export function sharedStore(name) {
  let windowMs;
  // Alamat dan email disimpan sebagai hash.
  const idOf = (key) => createHash('sha256').update(`${name}:${key}`).digest('hex');
  return {
    prefix: name,
    localKeys: false,
    init: (options) => {
      windowMs = options.windowMs;
    },
    async increment(key) {
      const running = { $gt: ['$expiresAt', '$$NOW'] };
      const row = await RateLimit.collection.findOneAndUpdate(
        { _id: idOf(key) },
        [
          {
            $set: {
              hits: { $cond: [running, { $add: ['$hits', 1] }, 1] },
              expiresAt: { $cond: [running, '$expiresAt', { $add: ['$$NOW', windowMs] }] },
            },
          },
        ],
        { upsert: true, returnDocument: 'after' }
      );
      return { totalHits: row.hits, resetTime: row.expiresAt };
    },
    async decrement(key) {
      await RateLimit.updateOne({ _id: idOf(key), hits: { $gt: 0 } }, { $inc: { hits: -1 } });
    },
    async resetKey(key) {
      await RateLimit.deleteOne({ _id: idOf(key) });
    },
  };
}
// shortcut: tanpa sharedStore hitungan ada di memori satu proses, cukup untuk menahan lonjakan permintaan.
export const limiter = (options, error) =>
  rateLimit({
    keyGenerator: ipKey,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error },
    ...options,
  });
const emailOf = (req) => String(req.body?.email || '').trim().toLowerCase().slice(0, 180);
const tooMany = 'Terlalu banyak percobaan yang salah. Coba lagi dalam 15 menit.';
// Hanya percobaan yang gagal yang dihitung.
export const failuresByIp = limiter(
  { windowMs: MINUTES_15, limit: 10, skipSuccessfulRequests: true, store: sharedStore('gagal-alamat') },
  tooMany
);
export const registerByIp = limiter(
  { windowMs: HOUR * 1000, limit: 20, store: sharedStore('daftar') },
  'Terlalu banyak pendaftaran. Coba lagi dalam satu jam.'
);
// Perangkat yang pernah berhasil masuk dihitung terpisah, agar orang lain tidak bisa mengunci pemilik toko.
const knownDevice = (req) => readToken(req.headers.cookie, 'perangkat')?.device === emailOf(req);
export const failuresByAccount = limiter(
  {
    windowMs: MINUTES_15,
    limit: (req) => (knownDevice(req) ? 10 : 20),
    skipSuccessfulRequests: true,
    store: sharedStore('gagal-akun'),
    keyGenerator: (req) => `${knownDevice(req) ? 'perangkat' : 'akun'}:${emailOf(req)}`,
  },
  tooMany
);
export const resetByEmail = limiter(
  { windowMs: HOUR * 1000, limit: 3, keyGenerator: emailOf, store: sharedStore('reset') },
  'Tautan sudah diminta 3 kali. Periksa email Anda atau coba lagi dalam satu jam.'
);
