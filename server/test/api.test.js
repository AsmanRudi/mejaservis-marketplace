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
      ...(as ? { Authorization: `Bearer ${tokens[as]}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
}
const ticket = (extra = {}) => ({
  device: { brand: 'Samsung', model: 'A54', type: 'Phone' },
  category: 'Ganti layar',
  complaint: 'Layar retak setelah jatuh kemarin',
  method: 'walk_in',
  ...extra,
});
const ids = {};

before(async () => {
  if (!base) return;
  const uri = new URL(base);
  uri.pathname = `/mejaservis_test_${process.pid}`;
  Object.assign(process.env, {
    VERCEL: '1', // ekspor app tanpa membuka port sendiri
    MONGO_URI: uri.href,
    JWT_SECRET: 'uji-'.repeat(12),
    SUPER_ADMIN_EMAIL: '',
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
    const { body } = await call('/auth/demo-login', {
      method: 'POST',
      body: { email: `${email}@techcare.test` },
      headers: { 'X-Forwarded-For': '10.0.0.1' },
    });
    tokens[key] = body.token;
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
  assert.deepEqual(accepts.map((r) => r.status).sort(), [200, 409]);
  const winner = accepts[0].status === 200 ? 'tech' : 'tech2';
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
  const claim = await call(`/services/${id}/warranty-claims`, {
    as: 'customer',
    method: 'POST',
    body: { description: 'Baterai kembali cepat habis' },
  });
  await call(`/warranty-claims/${claim.body._id}`, {
    as: 'tech',
    method: 'PATCH',
    body: { decision: 'approved', reason: 'Masih dalam masa garansi' },
  });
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
  await call('/business/members', {
    as: 'business',
    method: 'POST',
    body: { email: 'customer@techcare.test' },
  });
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
  await patch('/admin/settings', 'admin', { bankAccountNumber: '1234567890', commissionRate: 0.1 });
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
  ).body.token;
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
