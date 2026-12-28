import mongoose from 'mongoose';

const { Schema, model } = mongoose;
// optimisticConcurrency: dua perubahan bersamaan pada dokumen yang sama tidak saling menimpa.
const loose = { strict: false, timestamps: true, minimize: false, optimisticConcurrency: true };
const modelOf = (name, ...indexes) => {
  if (mongoose.models[name]) return mongoose.models[name];
  const schema = new Schema({}, loose);
  for (const index of indexes) schema.index(...[index].flat());
  return model(name, schema);
};

// Explicit schemas keep authorization and ownership fields queryable and indexed.
const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, index: true },
    passwordHash: { type: String, required: true },
    roles: { type: [String], default: ['customer'] },
    activeRole: { type: String, default: 'customer' },
    status: { type: String, enum: ['active', 'suspended'], default: 'active', index: true },
    phone: String,
    whatsappNotifications: { type: Boolean, default: false },
    whatsappOptInAt: Date,
    businessId: { type: Schema.Types.ObjectId, default: null, index: true },
    tokenVersion: { type: Number, default: 0 },
    // Pelanggan yang dicatat toko saat datang langsung. Akun ini tidak dapat dipakai masuk.
    walkIn: { type: Boolean, default: false },
    // Bagian teknisi dari biaya servis setelah dikurangi modal suku cadang.
    commissionPercent: { type: Number, min: 0, max: 100, default: 0 },
  },
  { timestamps: true }
);
export const Account = mongoose.models.Account || model('Account', userSchema);
// Hitungan percobaan, terhapus sendiri setelah masanya lewat.
const rateLimitSchema = new Schema({ _id: String, hits: Number, expiresAt: Date });
rateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const RateLimit = mongoose.models.RateLimit || model('RateLimit', rateLimitSchema);
export const RoleApplication = modelOf('RoleApplication', { userId: 1, status: 1 });
export const TechnicianProfile = modelOf('TechnicianProfile', { userId: 1 });
export const SellerProfile = modelOf('SellerProfile', { userId: 1 });
export const BusinessProfile = modelOf('BusinessProfile', { ownerId: 1 }, { members: 1 });
export const Device = modelOf('Device', { businessId: 1 });
export const ServiceCategory = modelOf('ServiceCategory');
export const ServiceRequest = modelOf(
  'ServiceRequest',
  { customerId: 1, createdAt: -1 },
  { technicianId: 1, status: 1 },
  { businessId: 1, createdAt: -1 },
  { status: 1 },
  { 'payment.at': 1 },
  { 'deposits.at': 1 },
  { 'deposits.refundedAt': 1 }
);
export const DiagnosisReport = modelOf('DiagnosisReport', { requestId: 1 });
export const ServiceQuote = modelOf('ServiceQuote', { requestId: 1, revision: -1 });
export const Warranty = modelOf('Warranty', [{ requestId: 1 }, { unique: true }]);
export const WarrantyClaim = modelOf('WarrantyClaim', { requestId: 1 });
export const Product = modelOf('Product', { active: 1, createdAt: -1 }, { sellerId: 1 });
export const Cart = modelOf('Cart', [{ userId: 1, productId: 1 }, { unique: true }]);
export const Order = modelOf(
  'Order',
  { userId: 1, createdAt: -1 },
  { 'items.sellerId': 1, createdAt: -1 }
);
export const Shipment = modelOf('Shipment', { orderId: 1 });
export const Payment = modelOf('Payment', { orderId: 1 });
export const LedgerEntry = modelOf('LedgerEntry', { userId: 1, payoutId: 1 }, { orderId: 1 });
export const PayoutRequest = modelOf('PayoutRequest', { userId: 1 });
export const Message = modelOf('Message', { contextType: 1, contextId: 1, createdAt: 1 });
const notificationSchema = new Schema({}, loose);
notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ whatsappMessageId: 1 }, { unique: true, sparse: true });
export const Notification =
  mongoose.models.Notification || model('Notification', notificationSchema);
export const Dispute = modelOf('Dispute', { status: 1 });
export const AuditLog = modelOf('AuditLog', { createdAt: -1 });

const paymentWebhookEventSchema = new Schema(
  {
    eventId: { type: String, required: true, unique: true },
    paymentId: { type: Schema.Types.ObjectId, required: true, index: true },
    orderId: { type: Schema.Types.ObjectId, required: true, index: true },
    status: { type: String, required: true },
  },
  { timestamps: true }
);
export const PaymentWebhookEvent =
  mongoose.models.PaymentWebhookEvent || model('PaymentWebhookEvent', paymentWebhookEventSchema);

const passwordResetTokenSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, expires: 0 },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true }
);
export const PasswordResetToken =
  mongoose.models.PasswordResetToken || model('PasswordResetToken', passwordResetTokenSchema);

const productReviewSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, required: true },
    productId: { type: Schema.Types.ObjectId, required: true },
    userId: { type: Schema.Types.ObjectId, required: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    review: { type: String, required: true, maxlength: 1000 },
  },
  { timestamps: true }
);
productReviewSchema.index({ orderId: 1, productId: 1, userId: 1 }, { unique: true });
export const ProductReview =
  mongoose.models.ProductReview || model('ProductReview', productReviewSchema);

const serviceReviewSchema = new Schema(
  {
    requestId: { type: String, required: true },
    customerId: { type: String, required: true },
    technicianId: { type: String, required: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    review: { type: String, required: true, maxlength: 1000 },
  },
  { timestamps: true }
);
serviceReviewSchema.index({ requestId: 1, customerId: 1 }, { unique: true });
serviceReviewSchema.index({ technicianId: 1, createdAt: -1 });
export const ServiceReview =
  mongoose.models.ServiceReview || model('ServiceReview', serviceReviewSchema);

const returnRequestSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, required: true },
    productId: { type: Schema.Types.ObjectId, required: true },
    sellerId: { type: Schema.Types.ObjectId, required: true },
    userId: { type: Schema.Types.ObjectId, required: true },
    quantity: { type: Number, min: 1, required: true },
    reason: { type: String, required: true, maxlength: 1000 },
    status: { type: String, enum: ['requested', 'approved', 'rejected', 'refunded'], default: 'requested' },
    decisionReason: { type: String, maxlength: 500 },
    reviewedBy: { type: Schema.Types.ObjectId, default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true, optimisticConcurrency: true }
);
returnRequestSchema.index({ orderId: 1, productId: 1, userId: 1 }, { unique: true });
export const ReturnRequest =
  mongoose.models.ReturnRequest || model('ReturnRequest', returnRequestSchema);

export const Part = modelOf('Part', { name: 1 });
export const PartUse = modelOf('PartUse', { requestId: 1 });
// Kondisi perangkat dan tanda tangan pelanggan saat diterima toko.
export const Handover = modelOf('Handover', [{ requestId: 1 }, { unique: true }]);
export const Commission = modelOf('Commission', [{ requestId: 1 }, { unique: true }]);
export const Expense = modelOf('Expense', { date: -1 });
export const Config = modelOf('Config');
// Hanya terisi di situs MejaServis: toko penyewa dan tagihan sewanya.
export const Tenant = modelOf('Tenant', { keyHash: 1 }, { status: 1, nextStart: 1 });
export const RentInvoice = modelOf(
  'RentInvoice',
  [{ tenantId: 1, periodStart: 1 }, { unique: true }],
  { status: 1 }
);
