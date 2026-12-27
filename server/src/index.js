import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server as SocketServer } from 'socket.io';
import { ZodError } from 'zod';
import { registerRoutes, seedBase, setRealtime } from './domain.js';
import { hasAnyRole, publicStore } from './domain/shared.js';
import { findSession, limiter, requireAuth, trustedOrigin } from './security.js';
import { startRentJobs } from './domain/rent.js';
import { storePage } from './store-page.js';

const app = express();
const isVercel = process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);
// Tanpa ini semua pengunjung berbagi IP proxy Vercel, sehingga batas login terkunci bersama.
// Di VPS, nginx meneruskan dari komputer yang sama; tanpa ini semua pengunjung berbagi satu batas login.
app.set('trust proxy', isVercel ? 1 : 'loopback');
const server = isVercel ? null : createServer(app);
const allowedOrigins = new Set(
  (process.env.CLIENT_URLS || process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
);
const corsOptions = {
  origin(origin, callback) {
    callback(null, !origin || allowedOrigins.has(origin));
  },
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
  credentials: true,
};
export const io = server ? new SocketServer(server, {
  cors: corsOptions,
  allowRequest: (req, callback) =>
    callback(null, trustedOrigin(req.headers.origin, req.headers.host, allowedOrigins)),
}) : null;
if (io) setRealtime(io);
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    // Foto dari R2 dimuat lewat alamat https bertanda tangan.
    contentSecurityPolicy: { directives: { 'img-src': ["'self'", 'data:', 'blob:', 'https:'] } },
  })
);
app.use(cors(corsOptions));
app.use('/api', (req, res, next) => {
  req.requestId = randomUUID();
  req.startedAt = Date.now();
  res.setHeader('X-Request-Id', req.requestId);
  res.on('finish', () =>
    console.info(
      JSON.stringify({
        level: 'info',
        requestId: req.requestId,
        method: req.method,
        path: req.path,
        status: res.statusCode,
        durationMs: Date.now() - req.startedAt,
      })
    )
  );
  // Jawaban API memuat data pelanggan, jadi tidak disimpan browser. Foto dan logo mengatur sendiri.
  res.setHeader('Cache-Control', 'no-store');
  if (
    !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
    !trustedOrigin(req.headers.origin, req.headers.host, allowedOrigins)
  )
    return res.status(403).json({ error: 'Permintaan dari situs lain ditolak.' });
  next();
});
app.use('/api', limiter({ windowMs: 60 * 1000, limit: 600 }, 'Terlalu banyak permintaan. Coba lagi sebentar.'));
app.use(
  express.json({
    limit: '1mb',
    verify: (req, _res, buffer) => {
      req.rawBody = Buffer.from(buffer);
    },
  })
);
app.use(
  '/api/auth',
  limiter(
    {
      windowMs: 15 * 60 * 1000,
      limit: 40,
      skip: (req) => req.method !== 'POST' || req.path === '/logout',
    },
    'Terlalu banyak percobaan. Coba lagi dalam 15 menit.'
  )
);

let databaseInitialization;
async function ensureDatabase() {
  if (mongoose.connection.readyState === 1) return;
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI belum dikonfigurasi.');
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)
    throw new Error('JWT_SECRET harus berisi sedikitnya 32 karakter.');
  if (!databaseInitialization) {
    databaseInitialization = mongoose
      .connect(process.env.MONGO_URI)
      .then(seedBase)
      // Di Vercel tidak ada proses yang terus hidup, jadi tagihan sewa diperiksa tiap server bangun.
      .then(startRentJobs)
      .catch((error) => {
        databaseInitialization = null;
        throw error;
      });
  }
  try {
    await databaseInitialization;
  } finally {
    databaseInitialization = null;
  }
}
app.use('/api', (_req, _res, next) => ensureDatabase().then(() => next()).catch(next));

const allow =
  (...roles) =>
  (req, res, next) =>
    hasAnyRole(req.user.roles, roles)
      ? next()
      : res.status(403).json({ error: 'Peran akun tidak memiliki akses.' });
if (io) {
  io.use(async (socket, next) => {
    const session = await findSession(socket.handshake.headers.cookie).catch(() => null);
    if (!session) return next(new Error('unauthorized'));
    socket.userId = session.user.id;
    socket.secondsLeft = session.secondsLeft;
    next();
  });
  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);
    // Browser menyambung lagi dengan cookie terbaru selama sesinya masih berlaku.
    const timer = setTimeout(() => socket.disconnect(true), socket.secondsLeft * 1000);
    socket.on('disconnect', () => clearTimeout(timer));
  });
}
for (const method of ['get', 'post', 'patch', 'put', 'delete']) {
  const register = app[method].bind(app);
  app[method] = (path, ...handlers) =>
    register(
      path,
      ...handlers.map(
        (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)
      )
    );
}
registerRoutes(app, { requireAuth, allow });
app.use('/api', (req, res) =>
  res.status(404).json({ error: 'Endpoint API tidak ditemukan.', requestId: req.requestId })
);
// Satu proses per toko dapat sekaligus menyajikan situsnya: isi CLIENT_DIST dengan folder client/dist.
// Di Vercel, buildCommand di vercel.json menaruh hasil build web di server/public.
const clientDist =
  process.env.CLIENT_DIST || (isVercel && fileURLToPath(new URL('../public', import.meta.url)));
if (clientDist) {
  const dist = path.resolve(clientDist);
  app.get(['/', '/index.html'], async (_req, res) => {
    // Database putus: kirim halaman bawaan agar pengunjung tetap melihat pesan gangguan.
    const html = await readFile(path.join(dist, 'index.html'), 'utf8');
    const page = mongoose.connection.readyState === 1 ? storePage(html, await publicStore(), [...allowedOrigins][0]) : html;
    res.set('Cache-Control', 'no-cache').type('html').send(page);
  });
  app.use(express.static(dist));
}
app.use((err, req, res, _next) => {
  const inputError =
    err instanceof ZodError || err.type === 'entity.parse.failed' || err.name === 'CastError';
  const status = inputError
    ? 400
    : err.type === 'entity.too.large'
      ? 413
      : err.code === 11000 || err.name === 'VersionError'
        ? 409
        : 500;
  const payload = {
    error: inputError
      ? 'Input tidak valid.'
      : status === 413
        ? 'Ukuran data melebihi batas 1 MB.'
        : status === 409
          ? err.name === 'VersionError'
            ? 'Data baru saja berubah. Muat ulang lalu coba kembali.'
            : 'Data tersebut sudah tersedia.'
          : 'Terjadi kesalahan pada server.',
    requestId: req.requestId,
  };
  if (err instanceof ZodError)
    payload.details = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
  if (status >= 500)
    console.error(
      JSON.stringify({
        level: 'error',
        requestId: req.requestId,
        method: req.method,
        path: req.path,
        name: err.name,
        message: err.message,
        stack: err.stack,
      })
    );
  res.status(status).json(payload);
});

if (!isVercel) {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)
    throw new Error(
      'JWT_SECRET harus berisi sedikitnya 32 karakter. Salin server/.env.example ke server/.env dan atur secret acak.'
    );
  if (!process.env.MONGO_URI)
    throw new Error('MONGO_URI belum diatur. Salin server/.env.example ke server/.env.');
  await mongoose.connect(process.env.MONGO_URI);
  await seedBase();
  await startRentJobs();
  const port = Number(process.env.PORT || 4000);
  server.listen(port, () => console.log(`MejaServis API listening at http://localhost:${port}`));
}

export default app;
