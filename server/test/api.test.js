// Uji alur API lengkap terhadap MongoDB replica set lokal yang boleh dihapus.
// Jalankan: TEST_MONGO_URI=mongodb://127.0.0.1:27099/?replicaSet=... npm test
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

const base = process.env.TEST_MONGO_URI;
const skip = base ? false : 'TEST_MONGO_URI belum diatur';
let server, origin;
const tokens = {};

async function call(path, { as, method = 'GET', body, headers = {} } = {}) {
  const response = await fetch(`${origin}/api${path}`, {
    method,
    headers: {
      ...(as ? { Cookie: tokens[as] } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  const cookie = response.headers
    .getSetCookie()
    .map((row) => row.split(';')[0])
    .find((row) => row.startsWith('sesi_'));
  return { cookie, status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
}
const ticket = (extra = {}) => ({
  device: { brand: 'Samsung', model: 'A54', type: 'Phone' },
  category: 'Ganti layar',
  complaint: 'Layar retak setelah jatuh kemarin',
  method: 'walk_in',
  ...extra,
});
const ids = {};
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

before(async () => {
  if (!base) return;
  const uri = new URL(base);
  uri.pathname = `/mejaservis_test_${process.pid}`;
  Object.assign(process.env, {
    VERCEL: '1', // ekspor app tanpa membuka port sendiri
    MONGO_URI: uri.href,
    JWT_SECRET: 'uji-'.repeat(12),
    SUPER_ADMIN_EMAIL: '',
    PLATFORM: '1',
    WHATSAPP_ACCESS_TOKEN: '',
    OPENAI_API_KEY: '',
  });
  delete process.env.NODE_ENV;
  const { default: app } = await import('../src/index.js');
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
  for (const [key, email] of Object.entries({
    customer: 'customer',
    tech: 'technician',
    tech2: 'internal',
    seller: 'seller',
    business: 'business',
    admin: 'admin',
    root: 'superadmin',
  })) {
    const { body, cookie } = await call('/auth/demo-login', {
      method: 'POST',
      body: { email: `${email}@techcare.test` },
      headers: { 'X-Forwarded-For': '10.0.0.1' },
    });
    tokens[key] = cookie;
    ids[key] = body.user.id;
  }
});
after(async () => {
  if (!base) return;
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  server.close();
});

test('pencarian produk aman terhadap karakter regex dan operator query', { skip }, async () => {
  assert.equal((await call('/products?q=(')).status, 200);
  assert.equal((await call('/products?q=USB-C')).body.length, 1);
  assert.equal((await call('/products?category[$ne]=x')).body.length, 0);
});

test('daftar teknisi publik tidak membocorkan catatan admin', { skip }, async () => {
  const list = (await call('/admin/technicians', { as: 'admin' })).body;
  const profile = list.find((row) => row.userId === ids.tech);
  await call(`/admin/technicians/${profile._id}`, {
    as: 'admin',
    method: 'PATCH',
    body: { verified: true, note: 'catatan internal admin' },
  });
  const listed = (await call('/services/technicians')).body.find((row) => row.userId === ids.tech);
  assert.equal(listed.user.name, 'Dimas Teknisi');
  assert.equal(listed.reviewNote, undefined);
  assert.equal(listed.reviewedBy, undefined);
});

test('daftar servis ringan, detail lengkap, dan foto hanya di detail', { skip }, async () => {
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(1000)]);
  const made = await call('/services', {
    as: 'customer',
    method: 'POST',
    body: ticket({
      preferredTechnicianId: ids.tech,
      media: [`data:image/png;base64,${png.toString('base64')}`],
    }),
  });
  assert.equal(made.status, 201);
  const id = made.body.request._id;
  const row = (await call('/services', { as: 'customer' })).body.find((item) => item._id === id);
  assert.equal(row.media, undefined);
  assert.equal(row.technician.name, 'Dimas Teknisi');
  assert.equal(row.customer.name, 'Rani Putri');
  const detail = (await call(`/services/${id}`, { as: 'customer' })).body;
  assert.equal(detail.request.media.length, 1);
  assert.equal(detail.request.technician.name, 'Dimas Teknisi');
});

test('alur servis: hanya satu penerimaan dan satu keputusan yang menang', { skip }, async () => {
  const made = await call('/services', {
    as: 'customer',
    method: 'POST',
    body: ticket({ preferredTechnicianId: ids.tech }),
  });
  const id = made.body.request._id;
  const accepts = await Promise.all(
    ['tech', 'tech2'].map((as) => call(`/services/${id}/assign`, { as, method: 'POST', body: {} }))
  );
  assert.equal(accepts[0].status, 200);
  assert.ok([403, 409].includes(accepts[1].status));
  const winner = 'tech';
  const quote = await call(`/services/${id}/quotes`, {
    as: winner,
    method: 'POST',
    body: { diagnosis: 'Panel layar rusak', items: [{ description: 'Panel baru', amount: 500000 }] },
  });
  assert.equal(quote.status, 201);
  const decide = (decision) =>
    call(`/services/${id}/quotes/${quote.body._id}/decision`, {
      as: 'customer',
      method: 'POST',
      body: { decision },
    });
  const decisions = await Promise.all([decide('approve'), decide('reject')]);
  assert.deepEqual(decisions.map((r) => r.status).sort(), [200, 409]);
  const detail = (await call(`/services/${id}`, { as: 'customer' })).body;
  const approved = decisions[0].status === 200;
  assert.equal(detail.request.status, approved ? 'approved' : 'confirmed');
  assert.equal(detail.quotes[0].status, approved ? 'approved' : 'rejected');
});

test('jadwal teknisi yang sama tidak bisa dipesan dua kali', { skip }, async () => {
  const body = ticket({
    preferredTechnicianId: ids.tech2,
    scheduledAt: new Date(Date.now() + 86400000).toISOString(),
  });
  assert.equal((await call('/services', { as: 'customer', method: 'POST', body })).status, 201);
  assert.equal((await call('/services', { as: 'customer', method: 'POST', body })).status, 409);
});

test('servis berjalan sampai diserahkan, bergaransi, dan bisa diklaim', { skip }, async () => {
  const made = await call('/services', {
    as: 'customer',
    method: 'POST',
    body: ticket({ preferredTechnicianId: ids.tech }),
  });
  const id = made.body.request._id;
  await call(`/services/${id}/assign`, { as: 'tech', method: 'POST', body: {} });
  const quote = await call(`/services/${id}/quotes`, {
    as: 'tech',
    method: 'POST',
    body: { diagnosis: 'Baterai menurun', items: [{ description: 'Baterai', amount: 250000 }] },
  });
  await call(`/services/${id}/quotes/${quote.body._id}/decision`, {
    as: 'customer',
    method: 'POST',
    body: { decision: 'approve' },
  });
  const move = (status) =>
    call(`/services/${id}/status`, { as: 'tech', method: 'PATCH', body: { status } });
  for (const status of ['in_progress', 'quality_check', 'completed'])
    assert.equal((await move(status)).status, 200, status);
  const pay = (as, body) => call(`/services/${id}/payment`, { as, method: 'POST', body });
  assert.equal((await move('delivered')).status, 409, 'belum dibayar');
  assert.equal((await pay('customer', { method: 'cash', amount: 250000 })).status, 403);
  assert.equal((await pay('tech2', { method: 'cash', amount: 250000 })).status, 404);
  assert.equal((await pay('tech', { method: 'cash', amount: 1 })).status, 400);
  assert.equal((await pay('tech', { method: 'cash', amount: 250000 })).status, 201);
  assert.equal((await pay('tech', { method: 'cash', amount: 250000 })).status, 409);
  assert.equal((await move('delivered')).status, 200);
  const detail = (await call(`/services/${id}`, { as: 'customer' })).body;
  assert.equal(detail.warranty.daysSnapshot, 30);
  const file = () =>
    call(`/services/${id}/warranty-claims`, {
      as: 'customer',
      method: 'POST',
      body: { description: 'Baterai kembali cepat habis' },
    });
  const claims = await Promise.all([file(), file(), file()]);
  assert.deepEqual(claims.map((r) => r.status).sort(), [201, 409, 409]);
  const claim = claims.find((r) => r.status === 201);
  const answer = (decision) =>
    call(`/warranty-claims/${claim.body._id}`, {
      as: 'tech',
      method: 'PATCH',
      body: { decision, reason: 'Masih dalam masa garansi' },
    });
  await answer('investigating');
  assert.equal((await file()).status, 409);
  await answer('approved');
  const latest = (await call('/notifications', { as: 'customer' })).body[0];
  assert.match(latest.text, /Klaim garansi disetujui/);
});

test('anggota bisnis dapat membuka tiket perusahaannya, orang lain tidak', { skip }, async () => {
  const made = await call('/services', {
    as: 'business',
    method: 'POST',
    body: ticket({ businessRequest: true }),
  });
  const id = made.body.request._id;
  const invite = (email) => call('/business/members', { as: 'business', method: 'POST', body: { email } });
  const team = async () => (await call('/business/members', { as: 'business' })).body;
  const reply = (inviteId, accept, as = 'customer') =>
    call(`/business/invitations/${inviteId}`, { as, method: 'POST', body: { accept } });
  const known = await invite('customer@techcare.test');
  const unknown = await invite('belum-ada@example.test');
  assert.deepEqual([known.status, unknown.status], [201, 201]);
  assert.deepEqual(Object.keys(known.body), Object.keys(unknown.body));
  assert.equal((await invite('customer@techcare.test')).status, 409);
  // Sebelum diterima: nama pelanggan tidak terlihat dan tiket perusahaan tertutup baginya.
  assert.equal((await team()).members.length, 1);
  assert.equal(JSON.stringify(await team()).includes('accountId'), false);
  assert.equal((await call(`/services/${id}`, { as: 'customer' })).status, 403);
  assert.equal((await reply(known.body.id, true, 'seller')).status, 404);
  assert.equal((await reply(unknown.body.id, true)).status, 404);
  assert.equal((await reply(known.body.id, false)).status, 200);
  assert.equal((await team()).members.length, 1);
  await call(`/business/invites/${unknown.body.id}`, { as: 'business', method: 'DELETE' });
  await invite('customer@techcare.test');
  const [waiting] = (await call('/business/invitations', { as: 'customer' })).body;
  assert.ok((await reply(waiting.id, true)).body.user.roles.includes('business'));
  assert.equal((await team()).members.length, 2);
  assert.deepEqual((await team()).invites, []);
  assert.equal((await call(`/services/${id}`, { as: 'customer' })).status, 200);
  assert.equal((await call(`/services/${id}`, { as: 'seller' })).status, 403);
  await call(`/business/members/${ids.customer}`, { as: 'business', method: 'DELETE' });
  assert.equal((await call(`/services/${id}`, { as: 'customer' })).status, 403);
});

test('checkout ganda hanya membuat satu pesanan; pengiriman menunggu pembayaran', { skip }, async () => {
  const products = (await call('/products')).body;
  const laptop = products.find((p) => p.sku === 'TP-X1-G8');
  await call('/cart', { as: 'customer', method: 'POST', body: { productId: laptop._id, quantity: 1 } });
  const checkout = () =>
    call('/checkout', {
      as: 'customer',
      method: 'POST',
      body: { address: 'Jl. Sudirman 1, Padang', shippingChoice: 'manual' },
    });
  const results = await Promise.all([checkout(), checkout()]);
  assert.equal(results.filter((r) => r.status === 201).length, 1);
  const orders = (await call('/orders', { as: 'customer' })).body;
  assert.equal(orders.length, 1);
  const shipment = results.find((r) => r.status === 201).body.shipment;
  const deliver = () =>
    call(`/shipments/${shipment._id}`, {
      as: 'seller',
      method: 'PATCH',
      body: { status: 'delivered' },
    });
  assert.equal((await deliver()).status, 409);
  const paid = await call(`/orders/${orders[0]._id}/pay`, { as: 'customer', method: 'POST', body: {} });
  assert.equal(paid.body.order.paymentStatus, 'paid');
  assert.equal((await deliver()).status, 200);
  const balance = (await call('/payouts/balance', { as: 'seller' })).body;
  assert.equal(balance.available, laptop.price * 0.9);
  const payment = paid.body.payment._id;
  const refund = await call(`/admin/payments/${payment}/refund`, {
    as: 'admin',
    method: 'POST',
    body: { reason: 'Barang tidak sesuai' },
  });
  assert.equal(refund.body.order.paymentStatus, 'refunded');
  assert.equal((await call('/payouts/balance', { as: 'seller' })).body.available, 0);
  const restocked = (await call('/products')).body.find((p) => p.sku === 'TP-X1-G8');
  assert.equal(restocked.stock, laptop.stock);
});

test('transfer bank: dikonfirmasi admin, retur direfund sebagian, saldo dicairkan', { skip }, async () => {
  const post = (path, as, body = {}) => call(path, { as, method: 'POST', body });
  const patch = (path, as, body) => call(path, { as, method: 'PATCH', body });
  const battery = (await call('/products')).body.find((p) => p.sku === 'BAT-IP12');
  await post('/cart', 'customer', { productId: battery._id, quantity: 2 });
  const order = {
    address: 'Jl. Sudirman 1, Padang',
    shippingChoice: 'manual',
    paymentMethod: 'bank_transfer',
  };
  assert.equal((await post('/checkout', 'customer', order)).status, 409, 'rekening belum diatur');
  await patch('/admin/settings', 'root', { bankAccountNumber: '1234567890', commissionRate: 0.1 });
  const { order: made, payment, shipment } = (await post('/checkout', 'customer', order)).body;
  assert.equal(payment.simulation, false);
  assert.equal((await post(`/orders/${made._id}/pay`, 'customer')).status, 409);
  assert.equal((await post(`/admin/payments/${payment._id}/confirm`, 'customer')).status, 403);
  assert.equal(
    (await post(`/orders/${made._id}/transfer`, 'customer', { senderName: 'Rani' })).status,
    200
  );
  assert.equal((await post(`/orders/${made._id}/cancel`, 'customer')).status, 409);
  const paid = await Promise.all(
    [1, 2].map(() => post(`/admin/payments/${payment._id}/confirm`, 'admin'))
  );
  assert.ok(paid.some((r) => r.body.order?.paymentStatus === 'paid'));
  const available = async () => (await call('/payouts/balance', { as: 'seller' })).body.available;
  assert.equal(await available(), battery.price * 2 * 0.9);

  await patch(`/shipments/${shipment._id}`, 'seller', { status: 'delivered' });
  const wanted = await post(`/orders/${made._id}/returns`, 'customer', {
    productId: battery._id,
    quantity: 1,
    reason: 'Satu baterai cepat panas',
  });
  const refund = () =>
    post(`/admin/payments/${payment._id}/refund`, 'admin', {
      reason: 'Retur disetujui',
      returnId: wanted.body._id,
    });
  assert.equal((await refund()).status, 409, 'retur belum disetujui');
  await patch(`/returns/${wanted.body._id}`, 'seller', {
    decision: 'approved',
    reason: 'Barang cacat',
  });
  assert.equal((await refund()).body.amount, battery.price);
  assert.equal((await refund()).status, 409, 'tidak bisa dua kali');
  assert.equal(await available(), battery.price * 0.9);
  const stock = (await call('/products')).body.find((p) => p.sku === 'BAT-IP12').stock;
  assert.equal(stock, battery.stock - 1);

  const payout = await post('/payouts', 'seller', {
    amount: await available(),
    destination: 'BCA 111 a.n. Toko',
  });
  assert.equal(payout.body.status, 'requested');
  assert.equal(await available(), 0);
  await patch(`/admin/payouts/${payout.body._id}`, 'admin', { status: 'rejected', note: 'Salah rekening' });
  assert.equal(await available(), battery.price * 0.9);
});

test('pesanan yang belum dibayar dapat dibatalkan pembelinya', { skip }, async () => {
  const product = (await call('/products')).body.find((p) => p.sku === 'BAT-IP12');
  await call('/cart', { as: 'customer', method: 'POST', body: { productId: product._id, quantity: 1 } });
  const { order } = (
    await call('/checkout', {
      as: 'customer',
      method: 'POST',
      body: { address: 'Jl. Sudirman 1, Padang', shippingChoice: 'manual' },
    })
  ).body;
  const cancel = (as) => call(`/orders/${order._id}/cancel`, { as, method: 'POST', body: {} });
  assert.equal((await cancel('seller')).status, 409);
  assert.equal((await cancel('customer')).body.status, 'cancelled');
  assert.equal(
    (await call(`/orders/${order._id}/pay`, { as: 'customer', method: 'POST', body: {} })).status,
    409
  );
});

test('toko sungguhan menolak pembayaran, webhook, dan ongkir simulasi', { skip }, async () => {
  const product = (await call('/products')).body.find((p) => p.sku === 'BAT-IP12');
  await call('/cart', { as: 'customer', method: 'POST', body: { productId: product._id, quantity: 1 } });
  process.env.NODE_ENV = 'production';
  try {
    const checkout = (extra) =>
      call('/checkout', {
        as: 'customer',
        method: 'POST',
        body: { address: 'Jl. Sudirman 1, Padang', shippingChoice: 'manual', ...extra },
      });
    assert.equal((await checkout({ paymentMethod: 'sandbox_card' })).status, 400);
    assert.equal((await checkout({ shippingChoice: 'automatic' })).status, 400);
    const { order } = (await checkout()).body;
    assert.equal(
      (await call(`/orders/${order._id}/pay`, { as: 'customer', method: 'POST', body: {} })).status,
      403
    );
    assert.equal(
      (await call('/payments/webhook/sandbox', { method: 'POST', body: {} })).status,
      404
    );
    assert.equal((await call('/meta')).body.mode, 'production');
  } finally {
    delete process.env.NODE_ENV;
  }
});

test('foto produk disajikan terpisah dari daftar dan ditolak bila palsu', { skip }, async () => {
  const product = (await call('/seller/products', { as: 'seller' })).body[0];
  const save = (photo) =>
    call(`/products/${product._id}`, { as: 'seller', method: 'PATCH', body: { photo } });
  assert.equal((await save('data:image/png;base64,AAAA')).status, 400);
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(500)]);
  const saved = await save(`data:image/png;base64,${png.toString('base64')}`);
  assert.ok(saved.body.photoVersion);
  assert.equal(saved.body.photo, undefined);
  const photo = await fetch(`${origin}/api/products/${product._id}/photo`);
  assert.equal(photo.headers.get('content-type'), 'image/png');
  assert.equal((await photo.arrayBuffer()).byteLength, png.length);
});

test('sengketa yang ditutup mengembalikan tiket ke tahap sebelumnya', { skip }, async () => {
  const made = await call('/services', {
    as: 'customer',
    method: 'POST',
    body: ticket({ preferredTechnicianId: ids.tech }),
  });
  const id = made.body.request._id;
  await call(`/services/${id}/assign`, { as: 'tech', method: 'POST', body: {} });
  await call(`/services/${id}/status`, {
    as: 'customer',
    method: 'PATCH',
    body: { status: 'disputed', note: 'Teknisi tidak merespons' },
  });
  const dispute = (await call('/admin/disputes', { as: 'admin' })).body.find((d) => d.contextId === id);
  await call(`/admin/disputes/${dispute._id}`, {
    as: 'admin',
    method: 'PATCH',
    body: { status: 'resolved', resolution: 'Teknisi sudah menghubungi pelanggan' },
  });
  assert.equal((await call(`/services/${id}`, { as: 'customer' })).body.request.status, 'confirmed');
});

test('produk yang diarsipkan tidak bisa di-checkout', { skip }, async () => {
  const product = (await call('/products')).body.find((p) => p.sku === 'ACC-TG-01');
  await call('/cart', { as: 'customer', method: 'POST', body: { productId: product._id, quantity: 1 } });
  await call(`/products/${product._id}`, { as: 'seller', method: 'DELETE' });
  const result = await call('/checkout', {
    as: 'customer',
    method: 'POST',
    body: { address: 'Jl. Sudirman 1, Padang', shippingChoice: 'automatic' },
  });
  assert.equal(result.status, 409);
});

test('menyimpan sebagian pengaturan admin tidak menghapus yang lain', { skip }, async () => {
  const save = (body) => call('/admin/settings', { as: 'admin', method: 'PATCH', body });
  await save({ returnWindowDays: 14, commissionRate: 0.05 });
  const { body } = await save({ commissionRate: 0 });
  assert.equal(body.returnWindowDays, 14);
  assert.equal(body.commissionRate, 0);
});

test('rekening toko hanya bisa diganti pemilik', { skip }, async () => {
  const save = (as, body) => call('/admin/settings', { as, method: 'PATCH', body });
  assert.equal((await save('root', { bankAccountNumber: '111' })).status, 200);
  for (const key of ['bankName', 'bankAccountNumber', 'bankAccountHolder'])
    assert.equal((await save('admin', { openHours: '09.00', [key]: '999' })).status, 403);
  assert.equal((await save('admin', { openHours: '09.00' })).status, 200);
  assert.equal((await call('/meta')).body.store.bankAccountNumber, '111');
  await save('root', { bankAccountNumber: '' });
});

test('pendaftaran tidak membocorkan email dan dibatasi walau server bangun ulang', { skip }, async () => {
  const register = (email, ip = '203.0.113.40') =>
    call('/auth/register', {
      method: 'POST',
      body: { name: 'Uji Coba', email, password: 'sandi-uji-123' },
      headers: { 'X-Forwarded-For': ip },
    });
  const known = await register('customer@techcare.test');
  const fresh = await register('email-baru@example.test');
  assert.deepEqual([known.status, known.body], [fresh.status, fresh.body]);
  const login = (email, password) =>
    call('/auth/login', { method: 'POST', body: { email, password }, headers: { 'X-Forwarded-For': '203.0.113.41' } });
  assert.equal((await login('email-baru@example.test', 'sandi-uji-123')).status, 200);
  assert.equal((await login('customer@techcare.test', 'demo1234')).status, 200);
  assert.equal((await login('customer@techcare.test', 'sandi-uji-123')).status, 401);
  for (let i = 0; i < 18; i++) assert.equal((await register('customer@techcare.test')).status, 201);
  assert.equal((await register('customer@techcare.test')).status, 429);
  assert.equal((await register('customer@techcare.test', '203.0.113.42')).status, 201);

  // Dua penyimpanan baru meniru dua proses server: hitungannya tetap satu.
  const { sharedStore } = await import('../src/security.js');
  const [a, b] = [sharedStore('uji'), sharedStore('uji')];
  for (const store of [a, b]) store.init({ windowMs: 300 });
  const hits = await Promise.all([a, b, a, b].map((store) => store.increment('x')));
  assert.deepEqual(hits.map((row) => row.totalHits).sort(), [1, 2, 3, 4]);
  await a.decrement('x');
  assert.equal((await b.increment('x')).totalHits, 4);
  await new Promise((resolve) => setTimeout(resolve, 400));
  assert.equal((await b.increment('x')).totalHits, 1);
});

test('logo toko diganti, disajikan, dan dihapus pemiliknya', { skip }, async () => {
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2]);
  const save = (logo, as = 'admin') => call('/admin/settings', { as, method: 'PATCH', body: { logo } });
  const url = `data:image/png;base64,${png.toString('base64')}`;
  assert.equal((await save(url, 'customer')).status, 403);
  for (const bad of ['data:image/svg+xml;base64,PHN2Zz4=', 'https://contoh.id/logo.png', `data:image/png;base64,${Buffer.from('<script>').toString('base64')}`])
    assert.equal((await save(bad)).status, 400);
  const saved = await save(url);
  assert.equal(saved.status, 200);
  assert.equal(saved.body.logo, undefined);
  assert.ok((await call('/meta')).body.store.logoVersion);
  const served = await fetch(`${origin}/api/store/logo`);
  assert.equal(served.headers.get('content-type'), 'image/png');
  assert.equal(served.headers.get('x-content-type-options'), 'nosniff');
  assert.deepEqual(Buffer.from(await served.arrayBuffer()), png);
  assert.equal((await save(null)).status, 200);
  assert.equal((await call('/meta')).body.store.logoVersion, null);
  assert.equal((await call('/store/logo')).status, 404);
});

test('notifikasi dapat ditandai dibaca dan memakai label Indonesia', { skip }, async () => {
  const before = (await call('/notifications', { as: 'customer' })).body;
  assert.ok(before.some((n) => !n.read));
  assert.equal((await call('/notifications/read', { as: 'customer', method: 'POST' })).status, 204);
  assert.ok((await call('/notifications', { as: 'customer' })).body.every((n) => n.read));
  const made = await call('/services', { as: 'customer', method: 'POST', body: ticket() });
  await call(`/services/${made.body.request._id}/status`, {
    as: 'customer',
    method: 'PATCH',
    body: { status: 'cancelled' },
  });
  const latest = (await call('/notifications', { as: 'customer' })).body[0];
  assert.match(latest.text, /Dibatalkan/);
});

test('pengajuan peran yang disetujui dikabarkan dengan status terbaru', { skip }, async () => {
  const made = await call('/role-applications', {
    as: 'customer',
    method: 'POST',
    body: { role: 'seller' },
  });
  await call(`/role-applications/${made.body._id}`, {
    as: 'admin',
    method: 'PATCH',
    body: { decision: 'approve' },
  });
  const latest = (await call('/notifications', { as: 'customer' })).body[0];
  assert.match(latest.text, /disetujui/);
});

test('teknisi baru aktif setelah diverifikasi dan dapat mengatur profilnya', { skip }, async () => {
  const account = await call('/auth/register', {
    method: 'POST',
    body: { name: 'Teknisi Baru', email: 'teknisi-baru@example.test', password: 'sandi-uji-123' },
    headers: { 'X-Forwarded-For': '203.0.113.20' },
  });
  assert.equal(account.status, 201);
  tokens.baru = (
    await call('/auth/login', {
      method: 'POST',
      body: { email: 'teknisi-baru@example.test', password: 'sandi-uji-123' },
      headers: { 'X-Forwarded-For': '203.0.113.20' },
    })
  ).cookie;
  const profile = (options) => call('/technician/profile', { as: 'baru', ...options });
  assert.equal((await profile()).status, 403);
  const made = await call('/role-applications', {
    method: 'POST',
    as: 'baru',
    body: { role: 'technician_partner' },
  });
  await call(`/role-applications/${made.body._id}`, {
    as: 'admin',
    method: 'PATCH',
    body: { decision: 'approve' },
  });
  const listed = async () =>
    (await call('/services/technicians')).body.some((t) => t.user?.name === 'Teknisi Baru');
  assert.equal(await listed(), false);
  const row = (await call('/admin/technicians', { as: 'admin' })).body.find(
    (t) => t.user?.name === 'Teknisi Baru'
  );
  const verified = await call(`/admin/technicians/${row._id}`, {
    as: 'admin',
    method: 'PATCH',
    body: { verified: true },
  });
  assert.equal(verified.status, 200);
  assert.equal(await listed(), true);
  const saved = await profile({ method: 'PATCH', body: { available: false, areas: ['Padang'] } });
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.body.areas, ['Padang']);
  assert.equal(await listed(), false);
  assert.equal((await profile({ method: 'PATCH', body: { verified: true } })).status, 400);
});

test('reset sandi: tautan sekali pakai dan sesi lama berakhir', { skip }, async (t) => {
  const email = 'teknisi-baru@example.test';
  const headers = { 'X-Forwarded-For': '203.0.113.21' };
  const post = (path, body) => call(path, { method: 'POST', body, headers });
  process.env.PASSWORD_RESET_DEMO = 'true';
  const log = t.mock.method(console, 'info', () => {});
  await post('/auth/password-reset', { email });
  const line = log.mock.calls.map((c) => String(c.arguments[0])).find((x) => x.includes('email-mock'));
  delete process.env.PASSWORD_RESET_DEMO;
  const token = line.match(/[0-9a-f]{64}/)[0];
  const confirm = () => post('/auth/password-reset/confirm', { email, token, password: 'sandi-baru-456' });
  assert.equal((await confirm()).status, 200);
  assert.equal((await confirm()).status, 400);
  assert.equal((await call('/auth/me', { as: 'baru' })).status, 401);
  assert.equal((await post('/auth/login', { email, password: 'sandi-uji-123' })).status, 401);
  assert.equal((await post('/auth/login', { email, password: 'sandi-baru-456' })).status, 200);
});

test('kebijakan toko terbaca tanpa masuk', { skip }, async () => {
  await call('/admin/settings', { as: 'admin', method: 'PATCH', body: { returnPolicy: 'Retur tujuh hari.' } });
  assert.equal((await call('/meta')).body.policies.returnPolicy, 'Retur tujuh hari.');
  const intro = async (storeIntro) => {
    await call('/admin/settings', { as: 'admin', method: 'PATCH', body: { storeIntro } });
    return (await call('/meta')).body.store.storeIntro;
  };
  assert.equal(await intro('Servis cepat untuk mahasiswa.'), 'Servis cepat untuk mahasiswa.');
  assert.match(await intro(''), /setujui biayanya/);
});

test('batas percobaan login dihitung per pengunjung, bukan bersama', { skip }, async () => {
  const attempt = (ip) =>
    call('/auth/login', {
      method: 'POST',
      body: { email: 'customer@techcare.test', password: 'salah-sekali' },
      headers: { 'X-Forwarded-For': ip },
    });
  let last;
  for (let i = 0; i < 41; i++) last = await attempt('203.0.113.5');
  assert.equal(last.status, 429);
  assert.equal((await attempt('203.0.113.6')).status, 401);
  assert.equal((await call('/auth/me', { as: 'customer', headers: { 'X-Forwarded-For': '203.0.113.5' } })).status, 200);
});

test('sesi berakhir bila lama tidak dipakai atau sudah terlalu lama', { skip }, async () => {
  const { sessionLimits } = await import('../src/security.js');
  const { default: jwt } = await import('jsonwebtoken');
  const name = tokens.root.split('=')[0];
  const { ver } = jwt.decode(tokens.root.slice(name.length + 1));
  const open = async (key, { used = 0, since = used }, path = '/auth/me') => {
    const now = Math.floor(Date.now() / 1000);
    const claims = { sub: ids[key], ver, at: now - since, iat: now - used };
    tokens.lama = `${name}=${jwt.sign(claims, process.env.JWT_SECRET)}`;
    const { status, headers } = await call(path, { as: 'lama' });
    return { status, renewed: headers.getSetCookie()[0] };
  };
  const { staff, customer } = sessionLimits;
  for (const key of ['root', 'admin', 'tech', 'tech2', 'seller']) {
    assert.equal((await open(key, { used: staff.idle - 5 })).status, 200, key);
    assert.equal((await open(key, { used: staff.idle + 5 })).status, 401, key);
    assert.equal((await open(key, { since: staff.max + 5 })).status, 401, key);
  }
  assert.equal((await open('business', { used: staff.idle + 5 })).status, 200);
  assert.equal((await open('business', { used: customer.idle + 5 })).status, 401);
  assert.equal((await open('business', { since: customer.max + 5 })).status, 401);
  // Dipakai: diperpanjang, tetapi jam masuknya tetap. Pemeriksaan notifikasi tidak memperpanjang.
  const { renewed } = await open('root', { used: 600, since: 7200 });
  const next = jwt.decode(renewed.split(';')[0].slice(name.length + 1));
  assert.ok(Math.abs(next.iat - next.at - 7200) <= 2);
  assert.match(renewed, /HttpOnly/);
  assert.match(renewed, /SameSite=Strict/);
  assert.equal((await open('root', { used: 600 }, '/notifications')).renewed, undefined);
  assert.equal((await open('root', { used: 10 })).renewed, undefined);
});

test('perintah dari situs lain ditolak dan sandi tidak bisa ditebak dari banyak alamat', { skip }, async () => {
  const send = (origin) =>
    call('/notifications/read', { as: 'root', method: 'POST', headers: { Origin: origin } });
  assert.equal((await send('https://jahat.contoh')).status, 403);
  assert.equal((await send('null')).status, 403);
  assert.equal((await send(origin)).status, 204);

  const login = (password, n, headers = {}) =>
    call('/auth/login', {
      method: 'POST',
      body: { email: 'seller@techcare.test', password },
      headers: { 'X-Forwarded-For': `198.51.100.${n}`, ...headers },
    });
  const first = await login('demo1234', 200);
  assert.equal(first.status, 200);
  assert.equal(first.body.token, undefined);
  const device = first.headers.getSetCookie().find((row) => row.startsWith('perangkat_')).split(';')[0];
  for (let i = 0; i < 20; i++) assert.equal((await login('salah', i)).status, 401);
  assert.equal((await login('demo1234', 100)).status, 429);
  // Pemilik akun di perangkatnya sendiri tidak ikut terkunci.
  assert.equal((await login('demo1234', 101, { Cookie: device })).status, 200);
  tokens.perangkat = device.replace('perangkat_', 'sesi_');
  assert.equal((await call('/auth/me', { as: 'perangkat' })).status, 401);
  const injected = await call(`/services/${ids.root}/assign`, {
    as: 'root',
    method: 'POST',
    body: { technicianId: { $ne: null } },
  });
  assert.equal(injected.status, 404);
});

test('login tidak membedakan waktu untuk email yang tidak terdaftar', { skip }, async () => {
  const time = async (email) => {
    const start = performance.now();
    await call('/auth/login', {
      method: 'POST',
      body: { email, password: 'salah-sekali' },
      headers: { 'X-Forwarded-For': '203.0.113.7' },
    });
    return performance.now() - start;
  };
  await time('customer@techcare.test');
  const known = await time('customer@techcare.test');
  const unknown = await time('tidak-ada@example.test');
  assert.ok(unknown > known / 3, `terdaftar ${known} ms, tidak terdaftar ${unknown} ms`);
});

test('mode demo mati bila database bukan lokal atau NODE_ENV production', async () => {
  const { isDemo } = await import('../src/domain/shared.js');
  assert.equal(isDemo({ MONGO_URI: 'mongodb://127.0.0.1:27018/x' }), true);
  assert.equal(isDemo({ MONGO_URI: 'mongodb+srv://u:p@c.mongodb.net/x' }), false);
  assert.equal(isDemo({ MONGO_URI: 'mongodb://127.0.0.1/x', NODE_ENV: 'production' }), false);
  assert.equal(isDemo({}), false);
});

test('pemilik mencatat pelanggan datang langsung dan mengerjakannya sendiri', { skip }, async () => {
  const body = {
    customerName: 'Bu Yanti',
    customerPhone: '+62 812-0000-1111',
    device: { brand: 'Oppo', model: 'A17', type: 'Phone' },
    category: 'Ganti layar',
    complaint: 'Layar retak',
    accessories: 'Casing',
    technicianId: ids.root,
  };
  const walkIn = (as, extra) => call('/services/walk-in', { as, method: 'POST', body: { ...body, ...extra } });
  assert.equal((await walkIn('customer')).status, 403);
  assert.equal((await walkIn('tech')).status, 403);
  assert.equal((await walkIn('root', { technicianId: ids.customer })).status, 400);
  const made = await walkIn('root');
  assert.equal(made.status, 201);
  assert.equal(made.body.status, 'confirmed');
  assert.equal((await walkIn('root')).body.customerId, made.body.customerId);
  const id = made.body._id;
  const act = (path, options, as = 'root') => call(`/services/${id}${path}`, { as, ...options });
  const post = (path, value, as) => act(path, { method: 'POST', body: value }, as);
  const move = (status) => act('/status', { method: 'PATCH', body: { status } });
  const detail = (await act('')).body.request;
  assert.equal(detail.customer.phone, '081200001111');
  assert.equal((await act('', {}, 'customer')).status, 403);
  const quote = await post('/quotes', {
    diagnosis: 'Panel layar rusak',
    items: [{ description: 'Panel', amount: 300000 }],
  });
  assert.equal(quote.status, 201);
  const decide = (as) => post(`/quotes/${quote.body._id}/decision`, { decision: 'approve' }, as);
  assert.equal((await decide('tech2')).status, 404);
  assert.equal((await decide('root')).status, 200);
  assert.equal((await move('in_progress')).status, 200);
  assert.equal((await post('/payment', { method: 'cash', amount: 300000 })).status, 201);
  for (const status of ['quality_check', 'completed', 'delivered'])
    assert.equal((await move(status)).status, 200);
  assert.equal((await post('/warranty-claims', { description: 'Layar bergaris lagi' })).status, 201);
  const find = async (query, as = 'root') =>
    (await call(`/services?${query}`, { as })).body.some((row) => row._id === id);
  assert.equal(await find('q=yanti&state=done'), true);
  assert.equal(await find('q=yanti&state=open'), false);
  assert.equal(await find(`q=${id.slice(-6)}`), true);
  assert.equal(await find('q=yanti', 'customer'), false);
});

test('petugas tidak dapat menyetujui biaya milik pelanggan yang punya akun', { skip }, async () => {
  const made = await call('/services', { as: 'customer', method: 'POST', body: ticket({ preferredTechnicianId: ids.tech }) });
  const id = made.body.request._id;
  await call(`/services/${id}/assign`, { as: 'root', method: 'POST', body: {} });
  const quote = await call(`/services/${id}/quotes`, {
    as: 'root',
    method: 'POST',
    body: { diagnosis: 'Panel layar rusak', items: [{ description: 'Panel', amount: 1000 }] },
  });
  assert.equal(quote.status, 201);
  const decided = await call(`/services/${id}/quotes/${quote.body._id}/decision`, {
    as: 'root',
    method: 'POST',
    body: { decision: 'approve' },
  });
  assert.equal(decided.status, 404);
});

test('pemilik dan admin menjual barang toko tanpa peran penjual', { skip }, async () => {
  const product = await call('/products', {
    as: 'admin',
    method: 'POST',
    body: {
      name: 'Kabel uji toko',
      category: 'Aksesori',
      price: 50000,
      stock: 3,
      condition: 'new',
      shippingType: 'manual',
      manualCourier: 'JNE',
      manualShippingCost: 10000,
      description: 'Kabel untuk pengujian',
    },
  });
  assert.equal(product.status, 201);
  assert.equal(product.body.sellerId, ids.root);
  const mine = (await call('/seller/products', { as: 'root' })).body;
  assert.ok(mine.some((row) => row._id === product.body._id));
  const patch = (as) => call(`/products/${product.body._id}`, { as, method: 'PATCH', body: { price: 60000 } });
  assert.equal((await patch('seller')).status, 404);
  assert.equal((await patch('root')).status, 200);
  const sale = (as, quantity) =>
    call(`/products/${product.body._id}/sale`, { as, method: 'POST', body: { quantity, method: 'cash' } });
  assert.equal((await sale('seller', 1)).status, 403);
  assert.equal((await sale('root', 4)).status, 409);
  const sold = await Promise.all([sale('root', 2), sale('admin', 2)]);
  assert.deepEqual(sold.map((r) => r.status).sort(), [201, 409]);
  const order = sold.find((r) => r.status === 201).body;
  assert.equal(order.total, 120000);
  const payment = (await call('/admin/payments', { as: 'root' })).body.find((row) => row.orderId === order._id);
  const refund = await call(`/admin/payments/${payment._id}/refund`, { as: 'root', method: 'POST', body: { reason: 'Barang dikembalikan' } });
  assert.equal(refund.status, 200);
  assert.equal(await mongoose.model('LedgerEntry').countDocuments({ orderId: order._id }), 0);
  const stock = (await call('/seller/products', { as: 'root' })).body.find((row) => row._id === product.body._id).stock;
  assert.equal(stock, 3);
});

test('hanya pemilik yang menambah karyawan dan mengatur ulang kata sandi', { skip }, async () => {
  const staff = { name: 'Andi Teknisi', email: 'andi@toko.test', password: 'awal-12345', role: 'technician_internal' };
  const add = (as, body = staff) => call('/admin/staff', { as, method: 'POST', body });
  assert.equal((await add('admin')).status, 403);
  assert.equal((await add('root', { ...staff, role: 'super_admin' })).status, 400);
  const made = await add('root');
  assert.equal(made.status, 201);
  assert.equal(made.body.passwordHash, undefined);
  assert.equal((await add('root')).status, 409);
  assert.ok((await call('/services/technicians')).body.some((row) => row.userId === made.body.id));
  const login = (email, password) =>
    call('/auth/login', { method: 'POST', body: { email, password }, headers: { 'X-Forwarded-For': '10.0.0.8' } });
  tokens.andi = (await login(staff.email, staff.password)).cookie;
  const reset = (as, id) => call(`/admin/users/${id}/password`, { as, method: 'POST', body: { password: 'baru-12345' } });
  assert.equal((await reset('admin', made.body.id)).status, 403);
  assert.equal((await reset('root', ids.root)).status, 409);
  assert.equal((await reset('root', made.body.id)).status, 204);
  assert.equal((await call('/auth/me', { as: 'andi' })).status, 401);
  tokens.andi = (await login(staff.email, 'baru-12345')).cookie;

  const change = (body) =>
    call('/auth/credentials', { as: 'andi', method: 'POST', body, headers: { 'X-Forwarded-For': '10.0.0.8' } });
  assert.equal((await change({ current: 'salah', password: 'milik-sendiri' })).status, 400);
  assert.equal((await change({ current: 'baru-12345' })).status, 400);
  assert.equal((await change({ current: 'baru-12345', email: 'customer@techcare.test' })).status, 409);
  const changed = await change({ current: 'baru-12345', email: 'Andi.Baru@toko.test', password: 'milik-sendiri' });
  assert.equal(changed.status, 200);
  assert.equal((await call('/auth/me', { as: 'andi' })).status, 401);
  tokens.andi = changed.cookie;
  assert.equal((await call('/auth/me', { as: 'andi' })).body.user.email, 'andi.baru@toko.test');
  assert.equal((await login('andi.baru@toko.test', 'milik-sendiri')).status, 200);
  await call(`/admin/users/${made.body.id}/status`, { as: 'root', method: 'PATCH', body: { status: 'suspended', reason: 'Sudah berhenti' } });
  assert.ok(!(await call('/services/technicians')).body.some((row) => row.userId === made.body.id));
});

test('sewa: daftar, aktifkan, tagih, bayar, dan hentikan toko', { skip }, async () => {
  const { createDueInvoices, nextMonth } = await import('../src/domain/rent.js');
  assert.equal(nextMonth('2027-01-31', 31), '2027-02-28');
  assert.equal(nextMonth('2027-02-28', 31), '2027-03-31');
  assert.equal(nextMonth('2026-12-26', 26), '2027-01-26');
  assert.equal(nextMonth('2028-02-29', 29, 12), '2029-02-28');

  const form = { storeName: 'Servis Uji', ownerName: 'Budi', phone: '0812 3456 7890', email: 'budi@uji.test', city: 'Padang' };
  assert.equal((await call('/platform/signup', { method: 'POST', body: { ...form, status: 'active' } })).status, 400);
  assert.equal((await call('/platform/signup', { method: 'POST', body: form })).status, 201);
  assert.equal((await call('/platform/tenants', { as: 'admin' })).status, 403);
  const panel = async () => (await call('/platform/tenants', { as: 'root' })).body;
  const tenant = (await panel()).tenants[0];
  assert.equal(tenant.status, 'new');

  const activate = () =>
    call(`/platform/tenants/${tenant._id}/activate`, { as: 'root', method: 'POST', body: { address: 'https://uji.test' } });
  const { key } = (await activate()).body;
  assert.equal((await activate()).status, 409);
  await Promise.all([createDueInvoices(), createDueInvoices()]);
  let { invoices, tenants } = await panel();
  assert.equal(invoices.length, 1);
  assert.equal(invoices[0].amount, 249000);
  assert.ok(invoices[0].dueDate > invoices[0].periodStart);
  assert.equal(tenants[0].keyHash, undefined);
  // Tagihan bulan kedua terbit tujuh hari sebelum masa sewanya mulai.
  await createDueInvoices(new Date(Date.parse(tenants[0].nextStart) - 8 * 864e5).toISOString().slice(0, 10));
  assert.equal((await panel()).invoices.length, 1);
  await createDueInvoices(new Date(Date.parse(tenants[0].nextStart) - 7 * 864e5).toISOString().slice(0, 10));
  ({ invoices } = await panel());
  assert.equal(invoices.length, 2);
  assert.equal(invoices[0].dueDate, invoices[0].periodStart);

  assert.equal((await call('/rent', { as: 'root' })).body.linked, false);
  const { PLATFORM } = process.env;
  delete process.env.PLATFORM;
  for (const [url, shown] of [['', null], ['javascript:alert(1)', null], ['https://contoh.id/', 'https://contoh.id']]) {
    process.env.RENT_URL = url;
    assert.equal((await call('/meta')).body.providerUrl, shown);
  }
  process.env.PLATFORM = PLATFORM;
  Object.assign(process.env, { RENT_URL: origin, RENT_KEY: 'salah' });
  assert.equal((await call('/meta')).body.providerUrl, null);
  assert.equal((await call('/rent', { as: 'root' })).body.stale, true);
  process.env.RENT_KEY = key;
  try {
    const first = (await call('/rent', { as: 'root' })).body.invoices.at(-1);
    assert.equal((await call(`/rent/invoices/${first._id}/report`, { as: 'root', method: 'POST' })).body.invoices.at(-1).status, 'reported');
    const settle = () => call(`/platform/invoices/${first._id}/status`, { as: 'root', method: 'POST', body: { status: 'paid' } });
    assert.equal((await settle()).status, 204);
    assert.equal((await settle()).status, 409);
    assert.ok((await panel()).tenants[0].stats.staff > 0);

    const setStatus = (status) => call(`/platform/tenants/${tenant._id}/status`, { as: 'root', method: 'POST', body: { status } });
    await setStatus('suspended');
    await call('/rent', { as: 'root' });
    assert.equal((await call('/services', { as: 'customer', method: 'POST', body: ticket() })).status, 402);
    assert.equal((await call('/services', { as: 'admin' })).status, 200);
    await setStatus('active');
    await call('/rent', { as: 'root' });
    assert.equal((await call('/services', { as: 'customer', method: 'POST', body: ticket() })).status, 201);
  } finally {
    delete process.env.RENT_URL;
    delete process.env.RENT_KEY;
  }
});

test('paket: coba gratis sehari, tahunan seharga sepuluh bulan, dan batas Dasar', { skip }, async () => {
  const { createDueInvoices } = await import('../src/domain/rent.js');
  const { Tenant } = await import('../src/models.js');
  const root = (path, method, body) => call(path, { as: 'root', method, body });
  assert.deepEqual((await call('/meta')).body.rentPrices, { basic: 199000, full: 249000 });
  const form = { storeName: 'Servis Dasar', ownerName: 'Sari', phone: '081234567890', email: 'sari@uji.test', city: 'Padang' };
  assert.equal((await call('/platform/signup', { method: 'POST', body: { ...form, plan: 'gratis' } })).status, 400);
  assert.equal((await call('/platform/signup', { method: 'POST', body: { ...form, plan: 'basic', billing: 'half' } })).status, 201);
  const mine = async () => {
    const { tenants, invoices } = (await root('/platform/tenants')).body;
    const tenant = tenants.find((t) => t.storeName === form.storeName);
    return { tenant, invoices: invoices.filter((i) => i.tenantId === tenant._id) };
  };
  const { _id: id } = (await mine()).tenant;
  const { key } = (await root(`/platform/tenants/${id}/activate`, 'POST', { address: 'https://dasar.test', trial: true })).body;
  // Bayar enam bulan: harga lima bulan, masa sewa enam bulan.
  const half = { ...form, storeName: 'Servis Setengah', plan: 'full', billing: 'half' };
  const { _id: halfId } = (await root('/platform/tenants', 'POST', half)).body;
  await root(`/platform/tenants/${halfId}/activate`, 'POST', { address: 'https://setengah.test' });
  const bill = (await root('/platform/tenants')).body.invoices.find((i) => i.tenantId === halfId);
  assert.equal(bill.amount, 1245000);
  const months = (day) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7));
  const after = new Date(Date.parse(bill.periodEnd) + 864e5).toISOString();
  assert.equal(months(after) - months(bill.periodStart), 6);
  await root(`/platform/tenants/${id}/plan`, 'POST', { plan: 'basic', billing: 'year' });
  await createDueInvoices();
  assert.equal((await mine()).invoices.length, 0);

  Object.assign(process.env, { RENT_URL: origin, RENT_KEY: key });
  const plan = async () => {
    await root('/rent');
    return (await call('/meta')).body.plan;
  };
  const staff = (n) => root('/admin/staff', 'POST', { name: `Pegawai ${n}`, email: `paket${n}@uji.test`, password: 'rahasia-uji', role: 'technician_internal' });
  try {
    assert.equal(await plan(), 'full');
    assert.equal((await root('/admin/cash')).status, 200);
    const extra = [await staff(1), await staff(2), await staff(3)];
    assert.deepEqual(extra.map((r) => r.status), [201, 201, 201]);

    // Sehari kemudian coba gratis habis: tagihan setahun terbit dan batas Dasar berlaku.
    await Tenant.updateOne({ _id: id }, { $set: { trialEndsAt: new Date(Date.now() - 1000) } });
    await createDueInvoices();
    const { tenant, invoices } = await mine();
    assert.deepEqual([invoices.length, invoices[0].amount, invoices[0].plan], [1, 1990000, 'basic']);
    assert.equal(tenant.nextStart.slice(0, 4) - invoices[0].periodStart.slice(0, 4), 1);
    assert.equal(await plan(), 'basic');
    for (const [path, method] of [['/admin/cash'], ['/parts'], ['/parts', 'POST'], ['/admin/expenses', 'POST'], [`/services/${id}/parts`], [`/services/${id}/deposits`, 'POST'], [`/admin/users/${id}/commission`, 'PATCH']])
      assert.equal((await root(path, method, method && {})).status, 402);
    assert.equal((await call('/parts')).status, 401);
    assert.equal((await staff(4)).status, 402);
    const walkIn = (extra) => root('/services/walk-in', 'POST', { customerName: 'Bu Nur', customerPhone: '081277778888', device: { brand: 'Vivo', model: 'Y20', type: 'Phone' }, category: 'Ganti layar', complaint: 'Layar mati', ...extra });
    assert.equal((await walkIn({ media: [PNG] })).status, 402);
    assert.equal((await walkIn({ condition: { faults: ['screen'], signature: PNG } })).status, 201);
    const status = (user, value) => root(`/admin/users/${user}/status`, 'PATCH', { status: value, reason: 'Uji batas paket' });
    const last = extra[2].body.id;
    assert.equal((await status(last, 'suspended')).status, 200);
    assert.equal((await status(last, 'active')).status, 402);

    assert.equal((await call(`/platform/tenants/${id}/plan`, { as: 'admin', method: 'POST', body: { plan: 'full', billing: 'month' } })).status, 403);
    assert.equal((await root(`/platform/tenants/${id}/plan`, 'POST', { plan: 'full', billing: 'month' })).status, 204);
    assert.equal(await plan(), 'full');
    assert.equal((await status(last, 'active')).status, 200);
    assert.equal((await mine()).invoices[0].amount, 1990000);
  } finally {
    delete process.env.RENT_URL;
    delete process.env.RENT_KEY;
  }
});

test('suku cadang dan kas: stok terpotong, modal tersembunyi, untung terhitung', { skip }, async () => {
  const api = (path, method, body, as = 'root') => call(path, { as, method, body });
  assert.equal((await api('/admin/cash', 'GET', undefined, 'tech2')).status, 403);
  assert.equal((await api('/admin/cash?month[$gt]=', 'GET')).status, 400);
  assert.equal((await api('/parts', 'GET', undefined, 'customer')).status, 403);
  const before = (await api('/admin/cash', 'GET')).body.totals;
  const part = { name: 'LCD Oppo A17', stock: 1, cost: 100000, minStock: 1 };
  assert.equal((await api('/parts', 'POST', part, 'tech2')).status, 403);
  const { _id: partId } = (await api('/parts', 'POST', part)).body;
  assert.ok((await api('/admin/overview', 'GET')).body.lowParts >= 1);
  const restocked = await api(`/parts/${partId}/restock`, 'POST', { quantity: 1, unitCost: 200000, method: 'cash' });
  assert.deepEqual([restocked.body.stock, restocked.body.cost], [2, 150000]);

  const made = await api('/services/walk-in', 'POST', {
    customerName: 'Pak Deri',
    customerPhone: '081200002222',
    device: { brand: 'Oppo', model: 'A17', type: 'Phone' },
    category: 'Ganti layar',
    complaint: 'Layar retak',
    technicianId: ids.tech2,
  });
  const at = `/services/${made.body._id}`;
  const use = (quantity, as = 'tech2') => api(`${at}/parts`, 'POST', { partId, quantity }, as);
  assert.equal((await use(1)).status, 409);
  const quote = await api(`${at}/quotes`, 'POST', { diagnosis: 'Panel rusak', items: [{ description: 'Panel', amount: 400000 }] });
  await api(`${at}/quotes/${quote.body._id}/decision`, 'POST', { decision: 'approve' });
  assert.equal((await use(1, 'tech')).status, 404);
  assert.equal((await use(1, 'customer')).status, 403);
  // Dua teknisi menekan bersamaan: stok dua hanya cukup untuk satu permintaan dua buah.
  const race = await Promise.all([use(2), use(2)]);
  assert.deepEqual(race.map((r) => r.status).sort(), [201, 409]);
  const list = await api(`${at}/parts`, 'GET', undefined, 'tech2');
  assert.equal(list.body[0].cost, undefined);
  assert.equal((await api('/parts', 'GET', undefined, 'tech2')).body.some((p) => 'cost' in p), false);
  assert.equal((await api(`${at}/parts/${list.body[0]._id}`, 'DELETE', undefined, 'tech2')).status, 204);
  assert.equal((await api(`${at}/parts/${list.body[0]._id}`, 'DELETE', undefined, 'tech2')).status, 404);
  assert.equal((await use(1)).status, 201);
  assert.equal((await api('/parts', 'GET')).body.find((p) => p._id === partId).stock, 1);

  await api(`${at}/status`, 'PATCH', { status: 'in_progress' });
  assert.equal((await api(`${at}/payment`, 'POST', { method: 'transfer', amount: 400000 })).status, 201);
  const expense = { date: '2020-02-30', category: 'utilities', amount: 50000, method: 'cash' };
  assert.equal((await api('/admin/expenses', 'POST', expense)).status, 400);
  const date = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const spent = await api('/admin/expenses', 'POST', { ...expense, date });
  assert.equal(spent.status, 201);
  const report = (await api('/admin/cash', 'GET')).body;
  const row = report.services.find((s) => s._id === made.body._id);
  assert.deepEqual([row.amount, row.cost, row.profit], [400000, 150000, 250000]);
  assert.equal(report.totals.bankIn - before.bankIn, 400000);
  assert.equal(report.totals.cashOut - before.cashOut, 250000);
  assert.equal((await api(`/admin/expenses/${spent.body._id}`, 'DELETE')).status, 204);
  assert.equal((await api('/admin/cash', 'GET')).body.totals.cashOut - before.cashOut, 200000);
});

test('kondisi, tautan status, uang muka, dan komisi', { skip }, async () => {
  const api = (path, method, body, as = 'root') => call(path, { as, method, body });
  assert.equal((await api(`/admin/users/${ids.tech2}/commission`, 'PATCH', { percent: 40 }, 'admin')).status, 403);
  assert.equal((await api(`/admin/users/${ids.customer}/commission`, 'PATCH', { percent: 40 })).status, 404);
  assert.equal((await api(`/admin/users/${ids.tech2}/commission`, 'PATCH', { percent: 40 })).status, 204);
  const before = (await api('/admin/cash', 'GET')).body.totals;
  const made = await api('/services/walk-in', 'POST', {
    customerName: 'Pak Anto',
    customerPhone: '081233334444',
    device: { brand: 'Realme', model: 'C15', type: 'Phone' },
    category: 'Ganti layar',
    complaint: 'Layar bergaris',
    technicianId: ids.tech2,
    media: [PNG],
    condition: { faults: ['screen', 'camera'], note: 'Bodi lecet', signature: PNG },
  });
  assert.equal(made.status, 201);
  const at = `/services/${made.body._id}`;
  const detail = (await api(at, 'GET', undefined, 'tech2')).body;
  assert.deepEqual([detail.condition.faults, detail.condition.signature], [['screen', 'camera'], PNG]);
  assert.equal((await api(`${at}/condition`, 'POST', { faults: [] })).status, 409);
  assert.equal(JSON.stringify((await api('/services', 'GET')).body).includes('base64'), false);

  // Tautan status: tanpa masuk, tanpa data pribadi, dan tidak bisa ditebak dari id tiket.
  const link = await call(`/status?key=${detail.statusKey}`);
  assert.deepEqual([link.status, link.body.status, link.body.device.model], [200, 'confirmed', 'C15']);
  assert.deepEqual(Object.keys(link.body).sort(), ['device', 'receivedAt', 'status', 'ticket', 'times', 'updatedAt', 'warrantyUntil']);
  const flipped = detail.statusKey.slice(0, -1) + (detail.statusKey.endsWith('A') ? 'B' : 'A');
  for (const key of ['', made.body._id, flipped, `${detail.statusKey}x`])
    assert.equal((await call(`/status?key=${key}`)).status, 404);
  assert.equal((await call('/status?key[$ne]=x')).status, 404);

  // Pelanggan yang memesan online melihat catatan kondisi tanpa gambar tanda tangan.
  const online = (await api('/services', 'POST', ticket(), 'customer')).body.request._id;
  assert.equal((await api(`/services/${online}/condition`, 'POST', { signature: PNG }, 'customer')).status, 403);
  assert.equal((await api(`/services/${online}/condition`, 'POST', { signature: 'data:image/jpeg;base64,/9j/' })).status, 400);
  assert.equal((await api(`/services/${online}/condition`, 'POST', { untested: true, signature: PNG })).status, 201);
  const own = (await api(`/services/${online}`, 'GET', undefined, 'customer')).body;
  assert.deepEqual([own.condition.signed, own.condition.signature, own.statusKey], [true, undefined, undefined]);

  const deposit = (amount, as = 'tech2') => api(`${at}/deposits`, 'POST', { amount, method: 'cash' }, as);
  assert.equal((await deposit(50000, 'customer')).status, 403);
  assert.equal((await deposit(50000, 'tech')).status, 404);
  assert.equal((await deposit(500000)).status, 201);
  const quote = await api(`${at}/quotes`, 'POST', { diagnosis: 'Panel rusak', items: [{ description: 'Panel', amount: 300000 }] });
  await api(`${at}/quotes/${quote.body._id}/decision`, 'POST', { decision: 'approve' });
  await api(`${at}/status`, 'PATCH', { status: 'in_progress' });
  const pay = (amount) => api(`${at}/payment`, 'POST', { method: 'transfer', amount });
  assert.equal((await pay(0)).status, 409);
  assert.equal((await api(`${at}/deposits/refund`, 'POST', { method: 'cash' })).status, 200);
  assert.equal((await api(`${at}/deposits/refund`, 'POST', { method: 'cash' })).status, 409);
  assert.equal((await deposit(100000)).status, 201);
  assert.equal((await pay(300000)).status, 400);
  assert.equal((await pay(200000)).status, 201);
  assert.equal((await deposit(1000)).status, 409);
  // Persen yang diganti kemudian tidak mengubah komisi servis yang sudah dibayar.
  await api(`/admin/users/${ids.tech2}/commission`, 'PATCH', { percent: 10 });
  const { totals, services, technicians } = (await api('/admin/cash', 'GET')).body;
  const row = services.find((s) => s._id === made.body._id);
  assert.deepEqual([row.amount, row.profit, row.commission], [300000, 300000, 120000]);
  assert.ok(technicians.find((t) => t._id === ids.tech2).commission >= 120000);
  assert.deepEqual(
    ['cashIn', 'cashOut', 'bankIn', 'service', 'profit'].map((key) => totals[key] - before[key]),
    [600000, 500000, 200000, 800000, 300000]
  );
  await api(`/admin/users/${ids.tech2}/commission`, 'PATCH', { percent: 0 });
});
