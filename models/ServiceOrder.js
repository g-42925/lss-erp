import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema({
  billed: { type: Number, default: 0 },
  vendorPrice: { type: Number, default: 0 },
  taxNumber: { type: String, default: '' },
  cardIdNumber: { type: String, default: '' },
  frequency: { type: String, enum: ['Week', 'Month', 'Once'] },
  productId: { type: mongoose.Schema.Types.ObjectId, required: true },
  contractType: { type: String, enum: ['Monthly', 'One Time', 'Full', 'Trial'] },
  companyId: { type: mongoose.Schema.Types.ObjectId, required: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
  handledBy: { type: String, enum: ['internal', 'vendor'], default: 'internal' },
  vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor' },
  salesOrderNumber: { type: String, required: true },
  price: { type: Number, required: true },
  range: { type: Number },
  contract: { type: String },
  payTerm: { type: Date },
  date: { type: Date, required: true },
  productType: { type: String, enum: ['service'] },
  qty: { type: Number, required: true },
  dueDate: { type: Number },
  periodStart: { type: Date },
  periodEnd: { type: Date },
  taxes: [
    {
      taxName: { type: String },
      taxValue: { type: Number },
      isPPh: { type: Boolean }
    }
  ],
  status: { type: String, enum: ['active', 'closed'], default: 'active' },
  customCustomer: {
    name: { type: String, required: true },
    address: { type: String, required: true },
    taxNumber: { type: String, required: false },
  }
});

export default mongoose.models.ServiceOrder || mongoose.model('ServiceOrder', orderSchema)