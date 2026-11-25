import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const loose = { strict: false, timestamps: true, minimize: false };
const modelOf = (name, schema = loose) =>
  mongoose.models[name] || model(name, new Schema({}, schema));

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
  },
  { timestamps: true }
);
export const Account = mongoose.models.Account || model('Account', userSchema);
export const RoleApplication = modelOf('RoleApplication', { ...loose, strict: false });
export const TechnicianProfile = modelOf('TechnicianProfile', { ...loose, strict: false });
export const SellerProfile = modelOf('SellerProfile', { ...loose, strict: false });
export const BusinessProfile = modelOf('BusinessProfile', { ...loose, strict: false });
export const Device = modelOf('Device', { ...loose, strict: false });
export const ServiceCategory = modelOf('ServiceCategory', { ...loose, strict: false });
export const ServiceRequest = modelOf('ServiceRequest', { ...loose, strict: false });
export const DiagnosisReport = modelOf('DiagnosisReport', { ...loose, strict: false });
export const ServiceQuote = modelOf('ServiceQuote', { ...loose, strict: false });
export const Warranty = modelOf('Warranty', { ...loose, strict: false });
export const WarrantyClaim = modelOf('WarrantyClaim', { ...loose, strict: false });
export const Product = modelOf('Product', { ...loose, strict: false });
export const Cart = modelOf('Cart', { ...loose, strict: false });
export const Order = modelOf('Order', { ...loose, strict: false });
export const Shipment = modelOf('Shipment', { ...loose, strict: false });
export const Payment = modelOf('Payment', { ...loose, strict: false });
export const LedgerEntry = modelOf('LedgerEntry', { ...loose, strict: false });
export const PayoutRequest = modelOf('PayoutRequest', { ...loose, strict: false });
export const Message = modelOf('Message', { ...loose, strict: false });
const notificationSchema = new Schema({}, { ...loose, strict: false });
notificationSchema.index({ whatsappMessageId: 1 }, { unique: true, sparse: true });
export const Notification =
  mongoose.models.Notification || model('Notification', notificationSchema);
export const Dispute = modelOf('Dispute', { ...loose, strict: false });
export const AuditLog = modelOf('AuditLog', { ...loose, strict: false });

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
    status: { type: String, enum: ['requested', 'approved', 'rejected'], default: 'requested' },
    decisionReason: { type: String, maxlength: 500 },
    reviewedBy: { type: Schema.Types.ObjectId, default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);
returnRequestSchema.index({ orderId: 1, productId: 1, userId: 1 }, { unique: true });
export const ReturnRequest =
  mongoose.models.ReturnRequest || model('ReturnRequest', returnRequestSchema);

export const Config = modelOf('Config');
