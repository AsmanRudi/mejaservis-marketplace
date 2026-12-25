import { createHash, createHmac, randomUUID } from 'node:crypto';
import mongoose from 'mongoose';

// Tanpa pengaturan R2, foto tetap disimpan di MongoDB seperti sebelumnya.
export const r2Enabled = (env = process.env) =>
  Boolean(env.R2_ACCOUNT_ID && env.R2_BUCKET && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY);

const hmac = (key, value) => createHmac('sha256', key).update(value).digest();
const encode = (value) =>
  encodeURIComponent(value).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

// Tautan bertanda tangan AWS Signature V4, format yang diterima R2.
export function presign({ method = 'GET', host, path, region = 'auto', accessKeyId, secretAccessKey, expires = 3600, now = new Date() }) {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const scope = `${stamp.slice(0, 8)}/${region}/s3/aws4_request`;
  const query = Object.entries({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${accessKeyId}/${scope}`,
    'X-Amz-Date': stamp,
    'X-Amz-Expires': String(expires),
    'X-Amz-SignedHeaders': 'host',
  })
    .map(([key, value]) => `${key}=${encode(value)}`)
    .join('&');
  const canonicalPath = path.split('/').map(encode).join('/');
  const request = [method, canonicalPath, query, `host:${host}`, '', 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const toSign = ['AWS4-HMAC-SHA256', stamp, scope, createHash('sha256').update(request).digest('hex')].join('\n');
  const key = [region, 's3', 'aws4_request'].reduce(
    hmac,
    hmac(`AWS4${secretAccessKey}`, stamp.slice(0, 8))
  );
  return `https://${host}${canonicalPath}?${query}&X-Amz-Signature=${hmac(key, toSign).toString('hex')}`;
}
const signedUrl = (key, method) =>
  presign({
    method,
    host: `${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    path: `/${process.env.R2_BUCKET}/${key}`,
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  });

export function decodePhoto(dataUrl) {
  const [, type, data] = /^data:(image\/[a-z]+);base64,(.+)$/.exec(dataUrl);
  return { type, bytes: Buffer.from(data, 'base64') };
}
// Mengembalikan nilai yang disimpan di database: kunci "r2:..." atau data foto itu sendiri.
export async function savePhoto(dataUrl, folder) {
  if (!r2Enabled()) return dataUrl;
  const { type, bytes } = decodePhoto(dataUrl);
  // Nama database menjadi awalan, sehingga foto tiap toko berada di folder sendiri.
  const key = `${mongoose.connection.name}/${folder}/${randomUUID()}.${type.split('/')[1]}`;
  const response = await fetch(signedUrl(key, 'PUT'), {
    method: 'PUT',
    headers: { 'Content-Type': type },
    body: bytes,
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`R2 menolak unggahan foto (${response.status}).`);
  return `r2:${key}`;
}
export const photoUrl = (stored) =>
  stored?.startsWith('r2:') ? signedUrl(stored.slice(3), 'GET') : stored;
