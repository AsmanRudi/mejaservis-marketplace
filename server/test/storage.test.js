import test from 'node:test';
import assert from 'node:assert/strict';
import { presign, r2Enabled } from '../src/storage.js';

// Contoh resmi AWS: "Authenticating Requests: Using Query Parameters (AWS Signature Version 4)".
test('tautan bertanda tangan sesuai contoh resmi AWS', () => {
  const url = presign({
    host: 'examplebucket.s3.amazonaws.com',
    path: '/test.txt',
    region: 'us-east-1',
    accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
    secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
    expires: 86400,
    now: new Date('2013-05-24T00:00:00Z'),
  });
  assert.match(url, /X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404$/);
});
test('R2 hanya aktif bila semua pengaturannya terisi', () => {
  assert.equal(r2Enabled({ R2_BUCKET: 'foto' }), false);
});
