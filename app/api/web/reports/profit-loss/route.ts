import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";
import Invoice from "@/models/Invoice";
import Companie from "@/models/Companie";
import Cashflow from "@/models/Cashflow";
import Log from "@/models/Log";
import Purchase from "@/models/Purchase";

type CoaCategory = 'Revenue' | 'Expense' | 'Asset' | 'Liability' | 'Equity';

function getCoaCategoryFromInvoice(inv: any): CoaCategory {
  // Try to determine category from invoice snapshot or metadata
  // Default to Revenue if can't determine
  if (inv.category) {
    const cat = inv.category as string;
    if (cat === 'Revenue' || cat === 'Expense') return cat as CoaCategory;
  }
  // Check snapshot for hints
  if (inv.snapshot?.order?.type) {
    const type = inv.snapshot.order.type as string;
    if (type === 'service') return 'Revenue';
  }
  return 'Revenue'; // default assumption
}

function getCoaCategoryFromCashflow(cf: any): CoaCategory {
  if (cf.category) {
    const cat = cf.category as string;
    if (cat === 'Revenue' || cat === 'Expense') return cat as CoaCategory;
  }
  // Default: cash outflow is expense
  return 'Expense';
}

function getCoaCategoryFromLog(log: any): CoaCategory {
  if (log.category) {
    const cat = log.category as string;
    if (cat === 'Revenue' || cat === 'Expense') return cat as CoaCategory;
  }
  return 'Expense';
}

function getCoaCategoryFromVendorInv(vInv: any): CoaCategory {
  if (vInv.category) {
    const cat = vInv.category as string;
    if (cat === 'Revenue' || cat === 'Expense') return cat as CoaCategory;
  }
  return 'Expense';
}

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();

    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    const year = url.searchParams.get("year"); // YYYY, wajib

    if (!id) {
      return NextResponse.json({ error: true, message: "Company Master Account ID is required", noResult: true, result: null });
    }

    const company = await Companie.findOne({ masterAccountId: id });
    if (!company) {
      return NextResponse.json({ error: true, message: "Company not found", noResult: true, result: null });
    }

    if (!year) {
      return NextResponse.json({ error: true, message: "Target year is required (e.g. 2026)", noResult: true, result: null });
    }

    const targetYear = Number(year);

    // ── 1. Ambil semua COA beserta category-nya (dari DB atau default) ───────
    // Untuk sementara, kita akan menggunakan inferensi dari data yang sudah ada
    // di masa mendatang bisa ditambahkan field category di model COA

    // Buat mapping category -> total per bulan
    type MonthlyTotals = { total: number; months: Record<string, number> };
    const categoryTotals: Record<'Revenue' | 'Expense', MonthlyTotals> = {
      Revenue: { total: 0, months: {} },
      Expense: { total: 0, months: {} },
    };

    // Inisialisasi semua bulan di tahun target
    for (let m = 1; m <= 12; m++) {
      const key = `${targetYear}-${String(m).padStart(2, '0')}`;
      categoryTotals.Revenue.months[key] = 0;
      categoryTotals.Expense.months[key] = 0;
    }

    // ── 2. LABA KOTAR (Revenue) dari Invoice ────────────────────────────────
    // Ambil semua invoice dalam tahun target (tanpa filter bulan)
    const invoices = await Invoice.find({
      companyId: company._id,
      void: { $ne: true }
    }).lean();

    for (const inv of invoices) {
      const invDate = new Date(inv.date);
      if (invDate.getFullYear() !== targetYear) continue;

      const coaCategory = getCoaCategoryFromInvoice(inv);
      if (coaCategory === 'Revenue') {
        const price: number = (inv.snapshot?.order?.price) || 0;
        const qty: number = inv.snapshot?.order?.qty || 1;
        const PPI = price / qty;
        const missing: number = inv.missing || 0;
        const x = missing * PPI;
        const nilaiInvoice = price - x;

        const monthKey = `${invDate.getFullYear()}-${String(invDate.getMonth() + 1).padStart(2, '0')}`;
        categoryTotals.Revenue.total += nilaiInvoice;
        categoryTotals.Revenue.months[monthKey] = (categoryTotals.Revenue.months[monthKey] || 0) + nilaiInvoice;
      }
    }

    // ── 3. PENGELUARAN (Expense) dari Cashflow ──────────────────────────────
    const cashflows = await Cashflow.find({
      companyId: company._id,
      type: 'out',
      accountType: { $in: ['Cash', 'Bank'] }
    }).lean();

    for (const cf of cashflows) {
      const cfDate = new Date(cf.date);
      if (cfDate.getFullYear() !== targetYear) continue;

      const coaCategory = getCoaCategoryFromCashflow(cf);
      if (coaCategory === 'Expense') {
        const amount = cf.amount || 0;
        const monthKey = `${cfDate.getFullYear()}-${String(cfDate.getMonth() + 1).padStart(2, '0')}`;
        categoryTotals.Expense.total += amount;
        categoryTotals.Expense.months[monthKey] = (categoryTotals.Expense.months[monthKey] || 0) + amount;
      }
    }

    // ── 4. PENGELUARAN (Expense) dari Log pembayaran pembelian (Purchase) ───
    const purchases = await Purchase.find({ companyId: company._id }).select('_id').lean();
    const purchaseIds = purchases.map((p: any) => p._id);

    if (purchaseIds.length > 0) {
      const logs = await Log.find({
        purchaseId: { $in: purchaseIds },
        amount: { $gt: 0 }
      }).lean();

      for (const log of logs) {
        const logDate = new Date(log.date);
        if (logDate.getFullYear() !== targetYear) continue;

        const coaCategory = getCoaCategoryFromLog(log);
        if (coaCategory === 'Expense') {
          const amount = Math.abs(log.amount || 0);
          const monthKey = `${logDate.getFullYear()}-${String(logDate.getMonth() + 1).padStart(2, '0')}`;
          categoryTotals.Expense.total += amount;
          categoryTotals.Expense.months[monthKey] = (categoryTotals.Expense.months[monthKey] || 0) + amount;
        }
      }
    }

    // ── 5. PENGELUARAN (Expense) dari Hutang ke Vendor (vendor_manual) ───────
    const vendorInvoices = await Invoice.find({
      companyId: company._id,
      invoiceType: 'vendor_manual',
      void: { $ne: true }
    }).lean();

    for (const vInv of vendorInvoices) {
      const vDate = new Date(vInv.date);
      if (vDate.getFullYear() !== targetYear) continue;

      const coaCategory = getCoaCategoryFromVendorInv(vInv);
      if (coaCategory === 'Expense') {
        const amount = vInv.debt || 0;
        const monthKey = `${vDate.getFullYear()}-${String(vDate.getMonth() + 1).padStart(2, '0')}`;
        categoryTotals.Expense.total += amount;
        categoryTotals.Expense.months[monthKey] = (categoryTotals.Expense.months[monthKey] || 0) + amount;
      }
    }

    // ── 6. Bangun hasil per bulan ────────────────────────────────────────────
    const reportData = Object.entries(categoryTotals.Revenue.months).map(([monthKey, revenue]) => {
      const expense = categoryTotals.Expense.months[monthKey] || 0;
      const profit = revenue - expense;
      return {
        month: monthKey,
        labaKotor: revenue,
        pengeluaran: expense,
        labaBersih: profit,
      };
    }).sort((a, b) => a.month.localeCompare(b.month));

    return NextResponse.json({
      noResult: reportData.length === 0,
      message: "Success",
      result: reportData,
      error: false
    });

  } catch (e: unknown) {
    return NextResponse.json({
      noResult: true,
      message: e instanceof Error ? e.message : "Something went wrong",
      result: null,
      error: true
    });
  }
}