import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";

import Purchase from '@/models/Purchase';
import Companie from '@/models/Companie';

type ReportRow = {
  id: string;
  transactionNumber: string;
  date: Date;
  supplierName: string;
  productName: string;
  qty: number;
  subTotal: number;
  status: string;
};

type AggRow = {
  _id: { toString(): string };
  purchaseOrderNumber?: string;
  date?: Date;
  status?: string;
  customSupplier?: string;
  productName?: string;
  qty?: number;
  subTotal?: number;
  supplier?: { bussinessName?: string; name?: string };
  vendor?: { name?: string };
};

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();

    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    const startDateParam = url.searchParams.get("startDate");
    const endDateParam = url.searchParams.get("endDate");

    if (!id) {
      return NextResponse.json({ error: true, message: "Company Master Account ID is required", noResult: true, result: null });
    }

    const company = await Companie.findOne({ masterAccountId: id });
    if (!company) {
      return NextResponse.json({ error: true, message: "Company not found", noResult: true, result: null });
    }

    // ── Rentang tanggal (default: awal bulan s/d hari ini) ──
    const now = new Date();
    const startDate = startDateParam ? new Date(startDateParam) : new Date(now.getFullYear(), now.getMonth(), 1);
    const endDate = endDateParam ? new Date(endDateParam) : now;
    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(23, 59, 59, 999);

    // ── Satu baris per item pembelian ──
    // Pembelian di aplikasi ini tersimpan sebagai purchaseType 'procurement'
    // (barang inventory) maupun 'product' (data lama), jadi keduanya diambil.
    // Nama produk bisa berasal dari koleksi products (barang jual) atau
    // invitems (barang inventory), tergantung item yang dibeli.
    const rows = await Purchase.aggregate<AggRow>([
      {
        $match: {
          companyId: company._id,
          purchaseType: { $in: ['product', 'procurement'] },
          date: { $gte: startDate, $lte: endDate },
        },
      },
      { $sort: { date: -1, _id: -1 } },
      {
        // Transaksi multi-item punya items[]; transaksi lama hanya punya
        // productId/quantity/finalPrice di level dokumen.
        $addFields: {
          _rows: {
            $cond: [
              { $gt: [{ $size: { $ifNull: ['$items', []] } }, 0] },
              '$items',
              [{
                productId: '$productId',
                quantity: '$quantity',
                finalPrice: '$finalPrice',
                pricePerUnit: '$pricePerUnit',
                estimatedPrice: '$estimatedPrice',
              }],
            ],
          },
        },
      },
      { $unwind: '$_rows' },
      {
        $lookup: {
          from: 'products',
          let: { pid: { $ifNull: ['$_rows.productId', null] } },
          pipeline: [
            { $match: { $expr: { $eq: ['$_id', '$$pid'] } } },
            { $project: { _id: 0, name: '$productName' } },
          ],
          as: '_product',
        },
      },
      {
        $lookup: {
          from: 'invitems',
          let: { pid: { $ifNull: ['$_rows.productId', null] } },
          pipeline: [
            { $match: { $expr: { $eq: ['$_id', '$$pid'] } } },
            { $project: { _id: 0, name: 1 } },
          ],
          as: '_invitem',
        },
      },
      {
        $lookup: {
          from: 'suppliers',
          let: { sid: { $ifNull: ['$supplierId', null] } },
          pipeline: [
            { $match: { $expr: { $eq: ['$_id', '$$sid'] } } },
            { $project: { _id: 0, bussinessName: 1, name: 1 } },
          ],
          as: '_supplier',
        },
      },
      {
        $lookup: {
          from: 'vendors',
          let: { vid: { $ifNull: ['$vendorId', null] } },
          pipeline: [
            { $match: { $expr: { $eq: ['$_id', '$$vid'] } } },
            { $project: { _id: 0, name: 1 } },
          ],
          as: '_vendor',
        },
      },
      {
        $project: {
          _id: 1,
          purchaseOrderNumber: 1,
          date: 1,
          status: { $ifNull: ['$status', 'requested'] },
          customSupplier: 1,
          productName: {
            $ifNull: [
              { $arrayElemAt: ['$_product.name', 0] },
              { $arrayElemAt: ['$_invitem.name', 0] },
            ],
          },
          qty: { $ifNull: ['$_rows.quantity', 0] },
          // finalPrice bisa 0/kosong kalau transaksi belum difinalisasi;
          // pakai harga satuan × qty, lalu estimatedPrice untuk transaksi lama.
          subTotal: {
            $let: {
              vars: {
                fp: { $ifNull: ['$_rows.finalPrice', 0] },
                qty: { $ifNull: ['$_rows.quantity', 0] },
                unit: { $ifNull: ['$_rows.pricePerUnit', 0] },
                est: { $ifNull: ['$_rows.estimatedPrice', 0] },
              },
              in: {
                $cond: [
                  { $gt: ['$$fp', 0] },
                  '$$fp',
                  {
                    $cond: [
                      { $gt: [{ $multiply: ['$$unit', '$$qty'] }, 0] },
                      { $multiply: ['$$unit', '$$qty'] },
                      '$$est',
                    ],
                  },
                ],
              },
            },
          },
          supplier: { $arrayElemAt: ['$_supplier', 0] },
          vendor: { $arrayElemAt: ['$_vendor', 0] },
        },
      },
    ]);

    const reportData: ReportRow[] = [];
    const summary: Record<string, { qty: number, subTotal: number }> = {};

    rows.forEach((row, index) => {
      let partnerName = 'Unknown Supplier';
      if (row.supplier?.bussinessName) {
        partnerName = row.supplier.bussinessName;
      } else if (row.supplier?.name) {
        partnerName = row.supplier.name;
      } else if (row.vendor?.name) {
        partnerName = row.vendor.name;
      } else if (row.customSupplier) {
        partnerName = row.customSupplier;
      }

      const productName = row.productName || 'Unknown Product';
      const qty = Number(row.qty) || 0;
      const subTotal = Number(row.subTotal) || 0;

      if (!summary[productName]) summary[productName] = { qty: 0, subTotal: 0 };
      summary[productName].qty += qty;
      summary[productName].subTotal += subTotal;

      reportData.push({
        id: `${row._id.toString()}-${index}`,
        transactionNumber: row.purchaseOrderNumber || '—',
        date: row.date ? new Date(row.date) : new Date(),
        supplierName: partnerName,
        productName,
        qty,
        subTotal,
        status: row.status || 'requested',
      });
    });

    return NextResponse.json({
      noResult: false,
      message: "Success",
      result: {
        summary: summary,
        data: reportData
      },
      error: false
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (e: any) {
    return NextResponse.json({
      noResult: true,
      message: e instanceof Error ? e.message : "Something went wrong",
      result: null,
      error: true
    });
  }
}
