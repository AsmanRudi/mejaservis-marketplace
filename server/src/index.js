import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { Server as SocketServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { ZodError } from 'zod';
import { registerRoutes, seedBase, setRealtime } from './domain.js';
import { hasAnyRole, publicStore } from './domain/shared.js';
import { Account } from './models.js';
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
};
export const io = server ? new SocketServer(server, { cors: corsOptions }) : null;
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
  next();
});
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
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 40,
    skip: (req) => req.method !== 'POST' || req.path === '/logout',
    message: { error: 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.' },
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  })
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

const requireAuth = async (req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Silakan masuk terlebih dahulu.' });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    const user = await Account.findById(payload.sub);
    if (
      !user ||
      user.status === 'suspended' ||
      Number(payload.ver || 0) !== Number(user.tokenVersion || 0)
    )
      return res.status(401).json({ error: 'Sesi tidak valid.' });
    req.user = {
      id: user.id,
      roles: user.roles,
      activeRole: user.activeRole,
      businessId: user.businessId || null,
    };
    next();
  } catch {
    return res.status(401).json({ error: 'Sesi berakhir, silakan masuk kembali.' });
  }
};
const allow =
  (...roles) =>
  (req, res, next) =>
    hasAnyRole(req.user.roles, roles)
      ? next()
      : res.status(403).json({ error: 'Peran akun tidak memiliki akses.' });
if (io) {
  io.use(async (socket, next) => {
    try {
      const p = jwt.verify(socket.handshake.auth?.token || '', process.env.JWT_SECRET, {
        algorithms: ['HS256'],
      });
      const user = await Account.findById(p.sub).select('tokenVersion status');
      if (
        !user ||
        user.status === 'suspended' ||
        Number(p.ver || 0) !== Number(user.tokenVersion || 0)
      )
        return next(new Error('unauthorized'));
      socket.userId = p.sub;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });
  io.on('connection', (socket) => socket.join(`user:${socket.userId}`));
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
if (process.env.CLIENT_DIST) {
  const dist = path.resolve(process.env.CLIENT_DIST);
  app.get(['/', '/index.html'], async (_req, res, next) => {
    // Database putus: kirim halaman bawaan agar pengunjung tetap melihat pesan gangguan.
    if (mongoose.connection.readyState !== 1) return next();
    const html = await readFile(path.join(dist, 'index.html'), 'utf8');
    res.set('Cache-Control', 'no-cache').type('html').send(storePage(html, await publicStore()));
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
