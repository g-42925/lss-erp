import mongoose from 'mongoose';

const ProductSchema = new mongoose.Schema({
  stockValue: { type: Number, required: false },
  unitCostStock: { type: Number, required: false },
  isUncertainCost: { type: Boolean, required: false, default: false },
  productName: { type: String, required: true },
  productId: { type: String, required: true },
  barcodeType: { type: String, required: false },
  category: { type: String, required: false, default: '' },
  subCategory: { type: String, required: false, default: '' },
  description: { type: String, required: false, default: '' },
  image: { type: String, required: false, default: '' },
  applicableTax: { type: String, required: true },
  sellingPriceTaxType: { type: String, required: false },
  productType: { type: String, required: true, enum: ["service", "good"] },
  sellingPrice: { type: Number, required: true },
  productOf: { type: mongoose.Schema.Types.ObjectId, required: true },
  haveExpiredDate: { type: Boolean, required: false },
  conversionRatioX: { type: String, required: false },
  conversionRatioY: { type: String, required: false },
  warehouseUnit: { type: String, required: false },
  saleUnit: { type: String, required: false },
  discountType: { type: String, required: false, enum: ["percent", "fixed", "none"] },
  discountValue: { type: Number, required: false },
  conversionType: { type: String, required: false, enum: ["value", "packaging"] },
  conversionValue: { type: Number, required: false },
  packagingId: { type: String, required: false },
  reorderPoint: { type: Number, required: false, default: 0 },
  safetyStock: { type: Number, required: false, default: 0 },
  // ─── Catalog-variant fields ────────────────────────────────────────────────
  // catalogId: reference ke SalesCatalog parent (hanya ada jika produk ini
  // adalah varian dari sebuah katalog sales)
  catalogId: { type: mongoose.Schema.Types.ObjectId, ref: 'SalesCatalog', required: false },
  variantName: { type: String, required: false, default: '' },
  isSalesItem: { type: Boolean, required: false, default: false },
  brand: { type: String, required: false, default: '' },
  alias: { type: String, required: false },
  unit: { type: mongoose.Schema.Types.ObjectId, ref: 'PredefinedUnit', required: false },
  ftb: { type: mongoose.Schema.Types.ObjectId, ref: 'PredefinedUnit', required: false },
  nonPerishable: { type: Boolean, required: false, default: false }
});

// Cek apakah model sudah ada (Next.js hot reload bisa bikin error)
export default mongoose.models.Product || mongoose.model('Product', ProductSchema);