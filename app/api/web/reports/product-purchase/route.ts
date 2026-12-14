import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";

import Purchase from '@/models/Purchase';
import Companie from '@/models/Companie';
import Product from '@/models/Product';
import Supplier from '@/models/Supplier';
import Vendor from '@/models/Vendor';

type LeanItem = {
  productId?: { productName?: string };
  quantity?: number;
  finalPrice?: number;
};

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

    const purchases = await Purchase.find({
      companyId: company._id,
      purchaseType: 'product',
      date: { $gte: startDate, $lte: endDate },
    })
      .populate({ path: 'productId', model: Product, select: 'productName category' })
      .populate({ path: 'items.productId', model: Product, select: 'productName category' })
      .populate({ path: 'supplierId', model: Supplier, select: 'bussinessName name' })
      .populate({ path: 'vendorId', model: Vendor, select: 'name' })
      .sort({ date: -1 })
      .lean();

    const reportData: ReportRow[] = [];
    const summary: Record<string, { qty: number, subTotal: number }> = {};

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const purchase of purchases as any[]) {
      let partnerName = 'Unknown Supplier';
      if (purchase.supplierId?.bussinessName) {
        partnerName = purchase.supplierId.bussinessName;
      } else if (purchase.supplierId?.name) {
        partnerName = purchase.supplierId.name;
      } else if (purchase.vendorId?.name) {
        partnerName = purchase.vendorId.name;
      } else if (purchase.customSupplier) {
        partnerName = purchase.customSupplier;
      }

      const rowDate = purchase.date ? new Date(purchase.date) : new Date();
      const status = purchase.status || 'requested';

      // ── Satu baris per item; transaksi multi-item punya items[], transaksi
      //    lama hanya punya productId/quantity/finalPrice di level dokumen.
      const items = Array.isArray(purchase.items) && purchase.items.length > 0
        ? purchase.items.map((it: LeanItem) => ({
            productName: it.productId?.productName || 'Unknown Product',
            qty: Number(it.quantity) || 0,
            subTotal: Number(it.finalPrice) || 0,
          }))
        : [{
            productName: purchase.productId?.productName || 'Unknown Product',
            qty: Number(purchase.quantity) || 0,
            // finalPrice bisa kosong kalau belum ordered, pakai estimatedPrice
            subTotal: Number(
              purchase.finalPrice !== undefined && purchase.finalPrice !== null
                ? purchase.finalPrice
                : (purchase.estimatedPrice || 0)
            ),
          }];

      items.forEach((item: { productName: string, qty: number, subTotal: number }, index: number) => {
        if (!summary[item.productName]) summary[item.productName] = { qty: 0, subTotal: 0 };
        summary[item.productName].qty += item.qty;
        summary[item.productName].subTotal += item.subTotal;

        reportData.push({
          id: `${purchase._id.toString()}-${index}`,
          transactionNumber: purchase.purchaseOrderNumber || '—',
          date: rowDate,
          supplierName: partnerName,
          productName: item.productName,
          qty: item.qty,
          subTotal: item.subTotal,
          status,
        });
      });
    }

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
