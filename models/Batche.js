import mongoose from 'mongoose';

const batcheSchema = new mongoose.Schema({
  warehouseId: { type: mongoose.Schema.Types.ObjectId, required: true },
  productId: { type: mongoose.Schema.Types.ObjectId, required: true },
  reserved: { type: Number, required: true, default: 0 },
  qty: { type: Number, required: true },
  accumulative: { type: Number, required: true },
  outQty: { type: Number, required: true },
  expiryDate: { type: Date, required: false },
  batchNumber: { type: String, required: true },
  locationId: { type: mongoose.Schema.Types.ObjectId, required: false },
  purchaseOrderNumber: { type: String, required: false },
  unitCost: { type: Number, required: false },
  status: { type: String, required: true, enum: ['ACTIVE', 'DEPLETED', 'EXPIRED', 'INACTIVE', 'QUARANTINE', 'REJECTED'] },
  isOpening: { type: Boolean, required: false },
  createdAt: { type: Date, default: Date.now },
  supplierId: {
    type: mongoose.Schema.Types.ObjectId,
    required: false
  },
  note: {
    type: String,
    required: false
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false
  },
  lastEditedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false
  },
  lastApprovedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false
  },
  editedAt: {
    type: Date,
    required: false
  }
});

batcheSchema.index(
  {
    productId: 1,
    locationId: 1
  },
  {
    unique: true,
    partialFilterExpression: {
      isOpening: true
    }
  }
);

// Cek apakah model sudah ada (Next.js hot reload bisa bikin error)
export default mongoose.models.Batche || mongoose.model('Batche', batcheSchema)