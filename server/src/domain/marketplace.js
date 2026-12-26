import { createHmac, timingSafeEqual } from 'node:crypto';
import mongoose from 'mongoose';
import { z } from 'zod';
import * as db from '../models.js';
const { Account, SellerProfile, Product, Cart, Order, Shipment, ProductReview, ReturnRequest, Config, Payment } = db;
import { decodePhoto, photoUrl, savePhoto } from '../storage.js';
import {
  money,
  audit,
  notify,
  shippingAdapter,
  createPayment,
  settlePayment,
  isAdmin,
  isDemo,
  isValidServiceImage,
  notifyAdmins,
  publicStore,
  setFields,
  shipmentLabels,
  decisionLabels,
} from './shared.js';
const photoInput = z
  .string()
  .max(280000)
  .refine(isValidServiceImage, 'Foto tidak valid atau lebih dari 200 KB')
  .optional();
const withoutPhoto = (product) => {
  const { photo: _photo, ...rest } = product.toObject();
  return rest;
};
// Barang yang dikelola pemilik atau admin selalu tercatat atas nama pemilik toko.
async function sellerIdOf(user) {
  if (!isAdmin(user)) return user.id;
  const owner = await Account.findOne({ roles: 'super_admin' }).sort({ createdAt: 1 }).select('_id');
  return owner?.id || user.id;
}
async function announcePaid(order, text) {
  await notify(order.userId, 'order.paid', text);
  await Promise.all(
    [...new Set(order.items.map((item) => String(item.sellerId)))].map((sellerId) =>
      notify(
        sellerId,
        'order.paid.seller',
        'Pesanan baru telah dibayar. Siapkan barang untuk diproses.'
      )
    )
  );
}
const sellers = ['seller', 'admin', 'super_admin'];
export function registerMarketplaceRoutes(app, { requireAuth, allow }) {
  app.post('/api/shipping/quote', async (req, res) => {
    if (!isDemo())
      return res.status(409).json({ error: 'Toko memakai kurir dan ongkir yang diatur sendiri.' });
    const b = z
      .object({
        productIds: z.array(z.string()).min(1).max(30),
        quantities: z.array(z.number().int().min(1).max(30)).max(30).optional(),
        address: z.string().min(5).max(240),
      })
      .parse(req.body);
    const found = await Product.find({ _id: { $in: b.productIds }, active: true }).select('-photo');
    const products = b.productIds.map((id) => found.find((p) => p.id === id)).filter(Boolean);
    if (products.length !== b.productIds.length)
      return res.status(400).json({ error: 'Ada produk yang tidak tersedia.' });
    res.json(await shippingAdapter.quote({ products, quantities: b.quantities, address: b.address }));
  });
  app.get('/api/products', async (req, res) => {
    const q = String(req.query.q || '').slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const filter = {
      active: true,
      ...(req.query.category ? { category: String(req.query.category) } : {}),
      ...(q
        ? { $or: [{ name: new RegExp(q, 'i') }, { description: new RegExp(q, 'i') }] }
        : {}),
    };
    // shortcut: 200 produk terbaru, tambah halaman bila katalog satu toko melewatinya.
    res.json(await Product.find(filter).select('-photo').sort({ createdAt: -1 }).limit(200));
  });
  app.get('/api/products/:id/photo', async (req, res) => {
    const product = await Product.findById(req.params.id).select('photo');
    if (!product?.photo) return res.status(404).json({ error: 'Foto tidak ditemukan.' });
    if (product.photo.startsWith('r2:')) {
      res.set('Cache-Control', 'public, max-age=1800');
      return res.redirect(photoUrl(product.photo));
    }
    const { type, bytes } = decodePhoto(product.photo);
    // Alamat foto memuat versi, jadi aman disimpan lama oleh browser.
    res.set('Cache-Control', 'public, max-age=31536000, immutable').type(type).send(bytes);
  });
  app.post('/api/products', requireAuth, allow(...sellers), async (req, res) => {
    const b = z
      .object({
        name: z.string().min(3).max(120),
        category: z.string().min(2).max(60),
        price: money,
        stock: z.number().int().min(0).max(100000),
        condition: z.enum(['new', 'used']),
        shippingType: z.enum(['manual', 'automatic']),
        manualCourier: z.string().max(80).optional(),
        manualShippingCost: money.optional(),
        description: z.string().min(10).max(1600),
        image: z.string().max(20).default('📦'),
        conditionChecklist: z.array(z.string().min(2).max(100)).max(20).optional(),
        damageNotes: z.string().max(500).optional(),
        photo: photoInput,
      })
      .parse(req.body);
    if (!isDemo() && b.shippingType !== 'manual')
      return res.status(400).json({ error: 'Isi kurir dan ongkir untuk pengiriman produk ini.' });
    if (b.condition === 'used' && (!b.conditionChecklist?.length || !b.damageNotes?.trim()))
      return res
        .status(400)
        .json({ error: 'Produk bekas wajib menyertakan checklist kondisi dan catatan kerusakan.' });
    if (
      b.shippingType === 'manual' &&
      (b.manualShippingCost === undefined || !b.manualCourier?.trim())
    )
      return res
        .status(400)
        .json({ error: 'Pengiriman manual membutuhkan kurir dan ongkir yang ditampilkan.' });
    if (!isAdmin(req.user) && !(await SellerProfile.exists({ userId: req.user.id, verified: true })))
      return res.status(403).json({ error: 'Toko terverifikasi diperlukan.' });
    const product = await Product.create({
      ...b,
      ...(b.photo ? { photo: await savePhoto(b.photo, 'produk'), photoVersion: Date.now() } : {}),
      sku: `SKU-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
      sellerId: await sellerIdOf(req.user),
      active: true,
    });
    await audit(req.user.id, 'product.created', 'Product', product.id);
    res.status(201).json(withoutPhoto(product));
  });
  app.get('/api/seller/products', requireAuth, allow(...sellers), async (req, res) =>
    res.json(await Product.find({ sellerId: await sellerIdOf(req.user) }).select('-photo').sort({ createdAt: -1 }))
  );
  app.get('/api/seller/profile', requireAuth, allow('seller'), async (req, res) => {
    const profile = await SellerProfile.findOne({ userId: req.user.id });
    if (!profile) return res.status(404).json({ error: 'Profil seller tidak ditemukan.' });
    res.json(profile);
  });
  app.patch('/api/products/:id', requireAuth, allow(...sellers), async (req, res) => {
    const p = await Product.findOne({ _id: req.params.id, sellerId: await sellerIdOf(req.user) });
    if (!p) return res.status(404).json({ error: 'Produk tidak ditemukan di toko Anda.' });
    const b = z
      .object({
        name: z.string().trim().min(3).max(120).optional(),
        description: z.string().trim().min(10).max(1600).optional(),
        photo: photoInput,
        price: money.optional(),
        stock: z.number().int().min(0).max(100000).optional(),
        active: z.boolean().optional(),
        manualCourier: z.string().max(80).optional(),
        manualShippingCost: money.optional(),
      })
      .strict()
      .parse(req.body);
    if (b.photo) Object.assign(b, { photo: await savePhoto(b.photo, 'produk'), photoVersion: Date.now() });
    if (b.manualCourier?.trim() && b.manualShippingCost !== undefined) b.shippingType = 'manual';
    setFields(p, b);
    await p.save();
    await audit(req.user.id, 'product.updated', 'Product', p.id);
    res.json(withoutPhoto(p));
  });
  app.delete('/api/products/:id', requireAuth, allow('seller'), async (req, res) => {
    const p = await Product.findOne({ _id: req.params.id, sellerId: req.user.id });
    if (!p) return res.status(404).json({ error: 'Produk tidak ditemukan di toko Anda.' });
    setFields(p, { active: false });
    await p.save();
    await audit(req.user.id, 'product.archived', 'Product', p.id);
    res.status(204).end();
  });
  // Barang dibeli langsung di toko: stok berkurang dan uangnya masuk laporan.
  app.post('/api/products/:id/sale', requireAuth, allow('admin', 'super_admin'), async (req, res) => {
    const b = z
      .object({
        quantity: z.number().int().min(1).max(1000),
        method: z.enum(['cash', 'transfer', 'qris']),
        buyerName: z.string().trim().max(80).default(''),
      })
      .strict()
      .parse(req.body);
    const sellerId = await sellerIdOf(req.user);
    const session = await mongoose.startSession();
    let order;
    try {
      await session.withTransaction(async () => {
        order = null;
        const p = await Product.findOneAndUpdate(
          { _id: req.params.id, sellerId, stock: { $gte: b.quantity } },
          { $inc: { stock: -b.quantity } },
          { new: true, session }
        ).select('-photo');
        if (!p) return;
        const total = p.price * b.quantity;
        [order] = await Order.create(
          [
            {
              userId: null,
              buyerName: b.buyerName,
              items: [
                { productId: p.id, sellerId, name: p.name, unitPrice: p.price, quantity: b.quantity },
              ],
              subtotal: total,
              total,
              shippingCostSnapshot: 0,
              shippingChoice: 'in_store',
              paymentStatus: 'paid',
              status: 'completed',
              commissionRateSnapshot: 0,
              paymentMethod: b.method,
            },
          ],
          { session }
        );
        const [payment] = await Payment.create(
          [
            {
              orderId: order.id,
              userId: null,
              amount: total,
              currency: 'IDR',
              provider: 'manual',
              method: b.method,
              status: 'paid',
              paidAt: new Date(),
              confirmedBy: req.user.id,
              simulation: false,
              idempotencyKey: `payment-${order.id}`,
            },
          ],
          { session }
        );
        setFields(order, { paymentId: payment.id });
        await order.save({ session });
      });
    } finally {
      await session.endSession();
    }
    if (!order) return res.status(409).json({ error: 'Stok tidak mencukupi.' });
    await audit(req.user.id, 'order.sale.recorded', 'Order', order.id);
    res.status(201).json(order);
  });
  app.get('/api/cart', requireAuth, async (req, res) =>
    res.json(await Cart.find({ userId: req.user.id }))
  );
  app.post('/api/cart', requireAuth, allow('customer', 'business'), async (req, res) => {
    const b = z
      .object({ productId: z.string(), quantity: z.number().int().min(1).max(30) })
      .parse(req.body);
    const p = await Product.findOne({ _id: b.productId, active: true });
    if (!p) return res.status(404).json({ error: 'Produk tidak ditemukan.' });
    const current = await Cart.findOne({ userId: req.user.id, productId: p.id });
    const quantity = b.quantity + (current?.quantity || 0);
    if (quantity > p.stock)
      return res.status(409).json({ error: 'Jumlah melebihi stok tersedia.' });
    const cart = await Cart.findOneAndUpdate(
      { userId: req.user.id, productId: p.id },
      { $set: { quantity } },
      { upsert: true, new: true }
    );
    res.json(cart);
  });
  app.delete('/api/cart/:id', requireAuth, async (req, res) => {
    await Cart.deleteOne({ _id: req.params.id, userId: req.user.id });
    res.status(204).end();
  });
  app.post('/api/checkout', requireAuth, allow('customer', 'business'), async (req, res) => {
    const b = z
      .object({
        address: z.string().min(5).max(240),
        shippingChoice: z.enum(['manual', 'automatic']),
        paymentMethod: z
          .enum(['sandbox_card', 'sandbox_transfer', 'bank_transfer'])
          .default(isDemo() ? 'sandbox_transfer' : 'bank_transfer'),
      })
      .parse(req.body);
    // Pembayaran dan ongkir simulasi tidak boleh dipakai pada toko sungguhan.
    if (!isDemo() && (b.paymentMethod !== 'bank_transfer' || b.shippingChoice !== 'manual'))
      return res
        .status(400)
        .json({ error: 'Toko ini memakai transfer bank dan pengiriman yang diatur seller.' });
    if (b.paymentMethod === 'bank_transfer' && !(await publicStore()).bankAccountNumber)
      return res
        .status(409)
        .json({ error: 'Toko belum mengatur rekening pembayaran. Hubungi toko untuk memesan.' });
    const rows = await Cart.find({ userId: req.user.id });
    if (!rows.length) return res.status(400).json({ error: 'Keranjang masih kosong.' });
    const products = await Promise.all(rows.map((r) => Product.findById(r.productId).select('-photo')));
    if (products.some((p, i) => !p?.active || p.stock < rows[i].quantity))
      return res
        .status(409)
        .json({ error: 'Stok berubah atau tidak mencukupi. Tinjau kembali keranjang.' });
    const sellers = [...new Set(products.map((p) => String(p.sellerId)))];
    if (sellers.length !== 1)
      return res.status(400).json({
        error: 'Satu pesanan hanya dapat memuat produk dari satu toko. Pisahkan pesanan Anda.',
      });
    if (b.shippingChoice === 'manual' && products.some((p) => p.shippingType !== 'manual'))
      return res
        .status(400)
        .json({ error: 'Produk seller ini tidak menyediakan pengiriman manual.' });
    // Satu paket per pesanan: dipakai ongkir tertinggi dari semua produk, bukan produk pertama.
    const manual = products.reduce((a, p) =>
      (p.manualShippingCost ?? -1) > (a.manualShippingCost ?? -1) ? p : a
    );
    const shipping =
      b.shippingChoice === 'automatic'
        ? await shippingAdapter.quote({
            products,
            quantities: rows.map((row) => row.quantity),
            address: b.address,
          })
        : {
            carrier: manual.manualCourier,
            cost: manual.manualShippingCost,
            eta: 'Sesuai estimasi seller',
            trackingNumber: null,
          };
    if (b.shippingChoice === 'manual' && (!shipping.carrier || !Number.isFinite(shipping.cost)))
      return res.status(409).json({ error: 'Seller belum mengatur kurir dan ongkir manual.' });
    const items = rows.map((r, i) => ({
      productId: products[i].id,
      sellerId: products[i].sellerId,
      name: products[i].name,
      unitPrice: products[i].price,
      quantity: r.quantity,
      shippingType: products[i].shippingType,
    }));
    const total = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0) + shipping.cost;
    const settings = await Config.findOne({ key: 'platform' });
    const commissionRate = settings?.value?.commissionRate ?? 0.1;
    const session = await mongoose.startSession();
    let order, shipment, payment;
    try {
      await session.withTransaction(async () => {
        // Menghapus keranjang lebih dulu membuat klik ganda hanya menghasilkan satu pesanan.
        const claimed = await Cart.deleteMany(
          { _id: { $in: rows.map((row) => row._id) } },
          { session }
        );
        if (claimed.deletedCount !== rows.length)
          throw Object.assign(new Error('Keranjang ini sudah diproses.'), { status: 409 });
        [order] = await Order.create(
          [
            {
              userId: req.user.id,
              items,
              subtotal: total - shipping.cost,
              shipping,
              address: b.address,
              shippingChoice: b.shippingChoice,
              paymentStatus: 'pending',
              status: 'awaiting_payment',
              total,
              shippingCostSnapshot: shipping.cost,
              commissionRateSnapshot: commissionRate,
              paymentMethod: b.paymentMethod,
            },
          ],
          { session }
        );
        [shipment] = await Shipment.create(
          [
            {
              orderId: order.id,
              userId: req.user.id,
              ...shipping,
              method: b.shippingChoice,
              status: 'label_created',
              tracking: [
                { status: 'label_created', note: 'Pengiriman disiapkan.', at: new Date() },
              ],
            },
          ],
          { session }
        );
        payment = await createPayment(order, b.paymentMethod, session);
        setFields(order, { shipmentId: shipment.id, paymentId: payment.id });
        await order.save({ session });
      });
    } catch (error) {
      if (!error.status) throw error;
      return res.status(error.status).json({ error: error.message });
    } finally {
      await session.endSession();
    }
    await audit(req.user.id, 'order.created', 'Order', order.id);
    res.status(201).json({ order, shipment, payment });
  });
  app.get('/api/orders', requireAuth, async (req, res) => {
    const filter =
      req.user.roles.includes('admin') || req.user.roles.includes('super_admin')
        ? {}
        : { $or: [{ userId: req.user.id }, { 'items.sellerId': req.user.id }] };
    res.json(await Order.find(filter).sort({ createdAt: -1 }).limit(100));
  });
  app.get('/api/products/:id/reviews', async (req, res) => {
    if (!/^[a-f0-9]{24}$/i.test(req.params.id))
      return res.status(400).json({ error: 'ID produk tidak valid.' });
    const rows = await ProductReview.find({ productId: req.params.id })
      .select('rating review createdAt')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json(rows.map((row) => ({ ...row, customerName: 'Pembeli terverifikasi' })));
  });
  app.post('/api/orders/:id/reviews', requireAuth, async (req, res) => {
    const order = await Order.findOne({ _id: req.params.id, userId: req.user.id });
    if (!order || order.paymentStatus !== 'paid')
      return res.status(404).json({ error: 'Pesanan berbayar tidak ditemukan.' });
    const shipment = await Shipment.findById(order.shipmentId);
    if (shipment?.status !== 'delivered')
      return res.status(409).json({ error: 'Ulasan dapat dikirim setelah barang diterima.' });
    const body = z
      .object({
        productId: z.string().regex(/^[a-f0-9]{24}$/i),
        rating: z.number().int().min(1).max(5),
        review: z.string().trim().min(5).max(1000),
      })
      .parse(req.body);
    if (!order.items.some((item) => String(item.productId) === body.productId))
      return res.status(403).json({ error: 'Produk tidak termasuk dalam pesanan ini.' });
    if (
      await ProductReview.exists({
        orderId: order.id,
        productId: body.productId,
        userId: req.user.id,
      })
    )
      return res.status(409).json({ error: 'Ulasan untuk produk ini sudah dikirim.' });
    const review = await ProductReview.create({ ...body, orderId: order.id, userId: req.user.id });
    await audit(req.user.id, 'product.review.created', 'ProductReview', review.id);
    res.status(201).json(review);
  });
  app.post('/api/orders/:id/returns', requireAuth, async (req, res) => {
    const order = await Order.findOne({
      _id: req.params.id,
      userId: req.user.id,
      paymentStatus: 'paid',
    });
    if (!order) return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    const shipment = await Shipment.findById(order.shipmentId);
    if (shipment?.status !== 'delivered' || !shipment.deliveredAt)
      return res.status(409).json({ error: 'Retur hanya dapat diminta setelah pesanan diterima.' });
    const settings = await Config.findOne({ key: 'platform' });
    const returnWindowDays = settings?.value?.returnWindowDays ?? 7;
    if (Date.now() - new Date(shipment.deliveredAt).getTime() > returnWindowDays * 86400000)
      return res.status(409).json({ error: 'Masa pengajuan retur telah berakhir.' });
    const body = z
      .object({
        productId: z.string().regex(/^[a-f0-9]{24}$/i),
        quantity: z.number().int().min(1).max(30),
        reason: z.string().trim().min(10).max(1000),
      })
      .parse(req.body);
    const item = order.items.find((row) => String(row.productId) === body.productId);
    if (!item || body.quantity > item.quantity)
      return res.status(400).json({ error: 'Produk atau jumlah retur tidak sesuai pesanan.' });
    if (
      await ReturnRequest.exists({
        orderId: order.id,
        productId: body.productId,
        userId: req.user.id,
      })
    )
      return res.status(409).json({ error: 'Permintaan retur produk ini sudah dikirim.' });
    const request = await ReturnRequest.create({
      ...body,
      orderId: order.id,
      userId: req.user.id,
      sellerId: item.sellerId,
      status: 'requested',
    });
    await notify(item.sellerId, 'order.return.requested', 'Pembeli mengajukan retur pesanan.');
    await audit(req.user.id, 'order.return.requested', 'ReturnRequest', request.id);
    res.status(201).json(request);
  });
  app.get('/api/returns', requireAuth, async (req, res) => {
    const admin = req.user.roles.some((role) => ['admin', 'super_admin'].includes(role));
    const filter = admin ? {} : { $or: [{ userId: req.user.id }, { sellerId: req.user.id }] };
    res.json(await ReturnRequest.find(filter).sort({ createdAt: -1 }).limit(200));
  });
  app.patch('/api/returns/:id', requireAuth, async (req, res) => {
    const row = await ReturnRequest.findById(req.params.id);
    if (!row) return res.status(404).json({ error: 'Permintaan retur tidak ditemukan.' });
    const admin = req.user.roles.some((role) => ['admin', 'super_admin'].includes(role));
    if (!admin && String(row.sellerId) !== req.user.id)
      return res
        .status(403)
        .json({ error: 'Hanya seller terkait atau admin dapat meninjau retur.' });
    if (row.status !== 'requested')
      return res.status(409).json({ error: 'Permintaan retur sudah ditangani.' });
    const body = z
      .object({
        decision: z.enum(['approved', 'rejected']),
        reason: z.string().trim().min(5).max(500),
      })
      .parse(req.body);
    setFields(row, {
      status: body.decision,
      decisionReason: body.reason,
      reviewedBy: req.user.id,
      reviewedAt: new Date(),
    });
    await row.save();
    if (row.status === 'approved')
      await notifyAdmins('order.return.approved', 'Retur disetujui. Dana pembeli perlu dikembalikan.');
    await notify(row.userId, 'order.return.updated', `Retur ${decisionLabels[row.status]}. ${body.reason}`);
    await audit(req.user.id, `order.return.${row.status}`, 'ReturnRequest', row.id);
    res.json(row);
  });
  app.post('/api/orders/:id/transfer', requireAuth, async (req, res) => {
    const payment = await Payment.findOneAndUpdate(
      {
        orderId: req.params.id,
        userId: req.user.id,
        method: 'bank_transfer',
        status: 'pending',
        transferReportedAt: null,
      },
      {
        $set: {
          transferReportedAt: new Date(),
          senderName: z.string().trim().min(2).max(100).parse(req.body.senderName),
        },
      },
      { new: true }
    );
    if (!payment)
      return res.status(409).json({ error: 'Transfer sudah dilaporkan atau pesanan tidak menunggu.' });
    await Order.updateOne(
      { _id: payment.orderId },
      { $set: { transferReportedAt: payment.transferReportedAt } }
    );
    await notifyAdmins('payment.reported', 'Pembeli melaporkan transfer. Periksa mutasi rekening.');
    await audit(req.user.id, 'payment.transfer.reported', 'Payment', payment.id);
    res.json(payment);
  });
  app.post(
    '/api/admin/payments/:id/confirm',
    requireAuth,
    allow('admin', 'super_admin'),
    async (req, res) => {
      const payment = await Payment.findOne({ _id: req.params.id, method: 'bank_transfer' });
      if (!payment) return res.status(404).json({ error: 'Transfer tidak ditemukan.' });
      const result = await settlePayment({
        orderId: payment.orderId,
        paymentId: payment.id,
        actorId: req.user.id,
      });
      if (!result) return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      if (result.conflict) return res.status(409).json({ error: result.conflict });
      if (!result.duplicate) {
        await announcePaid(result.order, 'Transfer Anda sudah diterima. Pesanan diproses.');
        await audit(req.user.id, 'payment.transfer.confirmed', 'Payment', payment.id);
      }
      res.json(result);
    }
  );
  app.post('/api/orders/:id/cancel', requireAuth, async (req, res) => {
    const session = await mongoose.startSession();
    let order;
    try {
      await session.withTransaction(async () => {
        order = await Order.findOneAndUpdate(
          {
            _id: req.params.id,
            paymentStatus: 'pending',
            ...(isAdmin(req.user) ? {} : { userId: req.user.id, transferReportedAt: null }),
          },
          { $set: { status: 'cancelled', paymentStatus: 'cancelled', cancelledAt: new Date() } },
          { new: true, session }
        );
        if (order)
          await Payment.updateOne(
            { _id: order.paymentId },
            { $set: { status: 'cancelled' } },
            { session }
          );
      });
    } finally {
      await session.endSession();
    }
    if (!order)
      return res.status(409).json({ error: 'Pesanan ini sudah tidak dapat dibatalkan.' });
    if (String(order.userId) !== req.user.id)
      await notify(order.userId, 'order.cancelled', 'Pesanan Anda dibatalkan oleh toko.');
    await audit(req.user.id, 'order.cancelled', 'Order', order.id);
    res.json(order);
  });
  app.post('/api/orders/:id/pay', requireAuth, async (req, res) => {
    if (!isDemo())
      return res.status(403).json({ error: 'Pembayaran simulasi hanya tersedia pada mode demo.' });
    if (await Payment.exists({ orderId: req.params.id, provider: 'manual' }))
      return res.status(409).json({ error: 'Pesanan ini dibayar lewat transfer bank.' });
    const result = await settlePayment({ orderId: req.params.id, userId: req.user.id });
    if (!result) return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    if (result.conflict) return res.status(409).json({ error: result.conflict });
    if (!result.duplicate) {
      await announcePaid(result.order, 'Pembayaran simulasi berhasil. Pesanan diproses.');
      await audit(req.user.id, 'payment.sandbox.paid', 'Order', result.order.id);
    }
    res.json(result);
  });
  app.post('/api/payments/webhook/sandbox', async (req, res) => {
    if (!isDemo()) return res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
    const secret = process.env.PAYMENT_WEBHOOK_SECRET;
    if (!secret || secret.length < 32)
      return res
        .status(503)
        .json({ error: 'PAYMENT_WEBHOOK_SECRET minimal 32 karakter dan wajib dikonfigurasi.' });
    const supplied = String(req.get('x-payment-signature') || '').toLowerCase();
    const expected = createHmac('sha256', secret)
      .update(req.rawBody || Buffer.alloc(0))
      .digest('hex');
    const suppliedBuffer = Buffer.from(supplied, 'utf8'),
      expectedBuffer = Buffer.from(expected, 'utf8');
    if (
      suppliedBuffer.length !== expectedBuffer.length ||
      !timingSafeEqual(suppliedBuffer, expectedBuffer)
    )
      return res.status(401).json({ error: 'Tanda tangan webhook tidak valid.' });
    const event = z
      .object({
        eventId: z.string().min(8).max(120),
        paymentId: z.string().regex(/^[a-f0-9]{24}$/i),
        orderId: z.string().regex(/^[a-f0-9]{24}$/i),
        status: z.literal('paid'),
      })
      .parse(req.body);
    const result = await settlePayment({
      orderId: event.orderId,
      paymentId: event.paymentId,
      eventId: event.eventId,
    });
    if (!result) return res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
    if (result.conflict) return res.status(409).json({ error: result.conflict });
    if (result.order.paymentStatus === 'paid' && !result.duplicate) {
      await announcePaid(result.order, 'Pembayaran simulasi terverifikasi. Pesanan diproses.');
      await audit('sandbox-webhook', 'payment.webhook.paid', 'Payment', result.payment.id);
    }
    res.json({
      received: true,
      duplicate: Boolean(result.duplicate),
      order: result.order,
      payment: result.payment,
    });
  });
  app.get('/api/shipments', requireAuth, async (req, res) => {
    const orders = await Order.find({
      $or: [{ userId: req.user.id }, { 'items.sellerId': req.user.id }],
    }).select('_id');
    const filter = req.user.roles.some((r) => ['admin', 'super_admin'].includes(r))
      ? {}
      : { orderId: { $in: orders.map((o) => o.id) } };
    res.json(await Shipment.find(filter).sort({ createdAt: -1 }));
  });
  app.patch('/api/shipments/:id', requireAuth, async (req, res) => {
    const row = await Shipment.findById(req.params.id),
      order = row && (await Order.findById(row.orderId));
    if (!row || !order) return res.status(404).json({ error: 'Pengiriman tidak ditemukan.' });
    const sellerCan = order.items.some((i) => String(i.sellerId) === req.user.id);
    if (!sellerCan && !req.user.roles.some((r) => ['admin', 'super_admin'].includes(r)))
      return res
        .status(403)
        .json({ error: 'Hanya seller pesanan atau admin dapat mengubah pengiriman.' });
    const b = z
      .object({
        status: z.enum(['awaiting_seller', 'picked_up', 'in_transit', 'delivered', 'exception']),
        trackingNumber: z.string().max(100).optional(),
        note: z.string().max(300).optional(),
      })
      .parse(req.body);
    if (order.paymentStatus !== 'paid')
      return res.status(409).json({ error: 'Pengiriman menunggu pembayaran pesanan.' });
    if (row.method !== 'manual' && !req.user.roles.some((r) => ['admin', 'super_admin'].includes(r)))
      return res
        .status(409)
        .json({ error: 'Pembaruan status logistik otomatis dikelola adapter logistik.' });
    setFields(row, {
      status: b.status,
      ...(b.trackingNumber !== undefined ? { trackingNumber: b.trackingNumber } : {}),
      ...(b.status === 'delivered' ? { deliveredAt: new Date() } : {}),
      tracking: [...row.tracking, { status: b.status, note: b.note || '', at: new Date() }],
    });
    await row.save();
    await notify(order.userId, 'shipment.updated', `Status pengiriman: ${shipmentLabels[b.status]}.`);
    await audit(req.user.id, 'shipment.updated', 'Shipment', row.id);
    res.json(row);
  });
  app.post('/api/shipments/:id/sync', requireAuth, allow('seller'), async (req, res) => {
    const shipment = await Shipment.findById(req.params.id);
    const order = shipment && (await Order.findById(shipment.orderId));
    if (!shipment || !order) return res.status(404).json({ error: 'Pengiriman tidak ditemukan.' });
    if (!order.items.some((item) => String(item.sellerId) === req.user.id))
      return res
        .status(403)
        .json({ error: 'Hanya seller pesanan yang dapat meminta sinkronisasi mock.' });
    if (shipment.method !== 'automatic')
      return res
        .status(409)
        .json({ error: 'Sinkronisasi hanya berlaku untuk pengiriman otomatis.' });
    const nextStatus = { picked_up: 'in_transit', in_transit: 'delivered' }[shipment.status];
    if (!nextStatus)
      return res.status(409).json({ error: 'Tidak ada pembaruan simulasi berikutnya.' });
    setFields(shipment, {
      status: nextStatus,
      ...(nextStatus === 'delivered' ? { deliveredAt: new Date() } : {}),
      tracking: [
        ...shipment.tracking,
        {
          status: nextStatus,
          note: `Pembaruan logistik otomatis simulasi: ${shipmentLabels[nextStatus]}.`,
          at: new Date(),
        },
      ],
    });
    await shipment.save();
    await notify(order.userId, 'shipment.updated', `Status pengiriman: ${shipmentLabels[nextStatus]}.`);
    await audit(req.user.id, 'shipment.mock.synced', 'Shipment', shipment.id);
    res.json(shipment);
  });
}
