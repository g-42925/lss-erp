import mongoose from 'mongoose';

const PurchaseItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, required: true },
  itemType: { type: String, enum: ['product', 'inventory', 'asset'], default: 'inventory' },
  quantity: { type: Number, required: true },
  finalPrice: { type: Number, required: false, default: 0 },
  note: { type: String, required: false },
  receivedQty: { type: Number, required: false, default: 0 },
  pricePerUnit: { type: Number, required: false }
}, { _id: false });

const PurchaseSchema = new mongoose.Schema({
  description: { type: String, required: false },
  purchaseOrderNumber: { type: String, required: true },
  // Kunci idempotensi untuk aksi yang dikirim ulang dari antrean offline.
  lastClientOpId: { type: String, required: false },
  tmpPurchaseOrderNumber: { type: String, required: false },
  measurementId: { type: mongoose.Schema.Types.ObjectId, required: false },
  createdBy: { type: mongoose.Schema.Types.ObjectId, required: true },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, required: false },
  approvedAt: { type: Date, required: false },
  voidedBy: { type: mongoose.Schema.Types.ObjectId, required: false },
  voidApproveBy: { type: mongoose.Schema.Types.ObjectId, required: false },
  voidedAt: { type: Date, required: false },
  companyId: { type: mongoose.Schema.Types.ObjectId, required: true },
  itemType: { type: String, enum: ['product', 'inventory', 'asset'], default: 'inventory' },
  // ── legacy single-item fields (backward compat) ──────────────────────────
  productId: { type: mongoose.Schema.Types.ObjectId, required: false },
  quantity: { type: Number, required: false },
  // ── multi-item support ────────────────────────────────────────────────────
  items: { type: [PurchaseItemSchema], required: false, default: undefined },
  // ─────────────────────────────────────────────────────────────────────────
  vendorId: { type: mongoose.Schema.Types.ObjectId, required: false },
  supplierId: { type: mongoose.Schema.Types.ObjectId, required: false },
  customSupplier: { type: String, required: false },
  purchaseType: { type: String, required: true, enum: ['product', 'payment', 'procurement', 'service'] },
  estimatedPrice: { type: Number, required: false },
  date: { type: Date, Default: Date.now },
  finalPrice: { type: Number },
  receivedQty: { type: Number, default: 0 },
  payAmount: { type: Number, Default: false },
  shippingCost: { type: Number, default: 0 },
  taxAmount: { type: Number, default: 0 },
  appliedTaxes: [{
    taxId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tax' },
    name: String,
    rate: Number,
    isPPh: Boolean,
    amount: Number
  }],
  grossFinalPrice: { type: Number, required: false },
  editable: { type: Boolean, required: true },
  unitCost: { type: Number, required: false },
  status: {
    type: String,
    enum: [
      'requested',
      'approved',
      'ordered',
      'completed',
      'rejected',
      'void'
    ]
  },
  priceAlert: {
    type: {
      previousPrice: { type: Number },
      currentPrice: { type: Number },
      priceDiff: { type: Number },
      priceDiffPct: { type: Number },
    },
    required: false,
    default: undefined,
  },
  nonCashDst: {
    accountNumber: String,
    description: String
  },
  pricePerUnit: {
    type: Number,
    required: false
  },
  link: {
    type: String,
    required: false
  },
  refundLog: [{
    refundAmount: { type: Number, required: true },
    refundMethod: {
      type: String,
      enum: ['Cash', 'Bank'],
      required: true
    },
    refundBankAccountId: {
      type: mongoose.Schema.Types.ObjectId,
      required: false
    },
    refundDate: { type: Date, default: Date.now },
    refundDescription: { type: String },
    refundNumber: { type: String },
    refundTime: { type: String },
  }]

});

// Cek apakah model sudah ada (Next.js hot reload bisa bikin error)
export default mongoose.models.Purchase || mongoose.model('Purchase', PurchaseSchema);