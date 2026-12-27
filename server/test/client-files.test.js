import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { qrGrid } from '../../client/src/qr.js';
import { workbook } from '../../client/src/xlsx.js';

// Sidik diambil setelah semua ukuran dan pola dibandingkan dengan pustaka qrcode-terminal.
test('kode QR nota tidak berubah dari pola yang sudah dicocokkan', () => {
  const grid = qrGrid('https://toko.example.com/#status/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', 3);
  const print = createHash('sha256').update(grid.flat().map(Number).join('')).digest('hex').slice(0, 16);
  assert.deepEqual([grid.length, print], [37, '88b8b927da607a34']);
  assert.throws(() => qrGrid('x'.repeat(300)), /terlalu panjang/);
});
test('berkas Excel: angka tetap angka, rumus dan tag menjadi teks biasa', async () => {
  const text = await workbook([{ name: 'Kas', rows: [['Nama', 'Rupiah'], ['=1+1 <b>&', 5000]] }]).text();
  assert.ok(text.startsWith('PK'));
  assert.ok(text.includes('<t xml:space="preserve">=1+1 &lt;b&gt;&amp;</t>'));
  assert.ok(text.includes('<v>5000</v>'));
});
