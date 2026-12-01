import mongoose from 'mongoose';

const PoSequenceSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, required: true },
  // Periode = prefix nomor, mis. "PO - 2601"
  period: { type: String, required: true },
  seq: { type: Number, required: true, default: 0 },
}, { timestamps: true });

// Satu counter per perusahaan per bulan; unique index membuat dua permintaan
// bersamaan tidak bisa membuat counter ganda.
PoSequenceSchema.index({ companyId: 1, period: 1 }, { unique: true });

export default mongoose.models.PoSequence || mongoose.model('PoSequence', PoSequenceSchema);
