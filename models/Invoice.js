import mongoose from "mongoose";

const invoiceSchema = new mongoose.Schema({
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },

  serviceDiscount: {
    discountType: String,
    discountValue: Number
  },

  invoiceType: {
    type: String,
    required: true
  },

  invoiceNumber: {
    type: String,
    required: true
  },

  salesOrderId: {
    type: mongoose.Schema.Types.ObjectId
  },

  salesOrderNumber: String,

  payAmount: {
    type: Number,
    required: true,
    min: 0
  },

  missing: {
    type: Number,
    min: 0
  },

  refundCredit: {
    type: Number,
    default: 0
  },

  paid: {
    type: Boolean,
    default: false,
    required: true
  },

  date: {
    type: Date,
    required: true
  },

  paymentHistory: {
    type: [{
      amount: {
        type: Number,
        required: true
      },
      method: {
        type: String,
        required: true
      },
      date: {
        type: Date,
        required: true
      },
      reverted: {
        type: Boolean,
        default: false
      },
      voucherId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'VoucherCash'
      },
      bankVoucherId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'VoucherBank'
      },
      coaId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Coa',
        required: false
      }
    }],
    default: []
  },

  status: {
    type: String,
    enum: ["active", "draft"],
    default: "draft"
  },

  unavailableList: [{
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },
    qty: {
      type: Number,
      required: true
    }
  }],

  pphDeduction: {
    type: Number,
    default: 0
  },

  pphProofFile: {
    type: String,
    default: ''
  },

  pphProofFileName: {
    type: String,
    default: ''
  },

  pphProofUploadedAt: {
    type: Date
  },

  taxInvoiceNumber: {
    type: String,
    default: ''
  },

  vendorPphReport: {
    enabled: { type: Boolean, default: false },
    taxName: { type: String, default: '' },
    taxValue: { type: Number, default: 0 },
    taxBase: { type: Number, default: 0 },
    taxAmount: { type: Number, default: 0 },
    taxDate: { type: Date },
    taxInvoiceNumber: { type: String, default: '' },
    alreadyRecordedInCashflow: { type: Boolean, default: false },
    cashflowId: { type: mongoose.Schema.Types.ObjectId, ref: 'Cashflow' },
    cashflowMethod: { type: String, default: 'Cash' },
    cashflowBankAccountId: { type: mongoose.Schema.Types.ObjectId },
    cashflowDate: { type: Date },
    cashflowTime: { type: String, default: '' },
    cashflowNote: { type: String, default: '' },
  },

  unavailable: {
    type: Number,
    min: 0
  },

  void: {
    type: Boolean,
    default: false
  },

  vendorPaid: {
    type: Number,
    default: 0
  },


  price: Number,

  qty: Number,

  taxes: {
    type: Array,
    default: []
  },
  debt: {
    type: Number,
    default: 0
  },
  handledBy: {
    type: String,
    enum: ["internal", "vendor"],
  },
  vendorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vendor',
  },
  description: {
    type: String
  },
  vendorInvoiceNumber: {
    type: String,
    required: false
  },
  snapshot: {
    tax: [{
      name: String,
      percentage: Number
    }],
    order: {
      type: Object
    },
  },
});

// prevent Next.js HMR reload issues
if (mongoose.models.Invoice) {
  delete mongoose.models.Invoice;
}

export default mongoose.models.Invoice || mongoose.model("Invoice", invoiceSchema);