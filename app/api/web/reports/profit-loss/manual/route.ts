import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";
import Invoice from "@/models/Invoice";
import Companie from "@/models/Companie";
import Cashflow from "@/models/Cashflow";
import Coa from "@/models/Coa";

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();

    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    const year = url.searchParams.get("year"); // YYYY, wajib

    if (!id) {
      return NextResponse.json({ error: true, message: "Company Master Account ID is required", noResult: true });
    }

    const company = await Companie.findOne({ masterAccountId: id });
    if (!company) {
      return NextResponse.json({ error: true, message: "Company not found", noResult: true });
    }

    if (!year) {
      return NextResponse.json({ error: true, message: "Target year is required (e.g. 2026)", noResult: true });
    }

    const targetYear = Number(year);

    // ── 1. Ambil semua COA beserta category-nya ──────────────────────────────
    // COA adalah master data per perusahaan (tidak terikat tahun)
    const coas = await Coa.find({ companyId: company._id })
      .lean()
      .sort({ accountCode: 1 });

    // Inisialisasi mapping COA -> nominal per bulan (0 default) untuk tahun target
    const emptyMonths = () => {
      const months: Record<string, number> = {};
      for (let m = 1; m <= 12; m++) {
        months[`${targetYear}-${String(m).padStart(2, '0')}`] = 0;
      }
      return months;
    };

    // "Income" pada master COA diperlakukan sebagai Revenue di laporan ini
    const normalizeCategory = (category: string) =>
      category === "Income" ? "Revenue" : (category || "Revenue");

    const coaData: any[] = coas.map((c: any) => ({
      coaId: c._id,
      accountCode: c.accountCode,
      accountName: c.accountName,
      category: normalizeCategory(c.category),
      months: emptyMonths(),
      total: 0,
    }));

    // ── 2. Nominal transaksi per bulan untuk tahun target ────────────────────
    // Catatan: invoice dan cashflow di aplikasi ini tidak menyimpan referensi COA
    // (field coaId opsional dan hampir selalu kosong), jadi nominal bulanan
    // dihitung dari total transaksi bulan tersebut. Nominal per COA hanya diisi
    // kalau transaksinya memang menyebut COA tertentu.
    const monthKeyOf = (date: any) => {
      const d = new Date(date);
      if (Number.isNaN(d.getTime()) || d.getFullYear() !== targetYear) return null;
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    };

    const revenueByMonth: Record<string, number> = {};
    const expenseByMonth: Record<string, number> = {};
    const directByCoa: Record<string, number> = {};

    const addDirect = (monthKey: string, coaId: any, amount: number) => {
      if (!coaId) return;
      const key = `${monthKey}|${String(coaId)}`;
      directByCoa[key] = (directByCoa[key] || 0) + amount;
    };

    // Revenue dari invoice aktif
    const invoices = await Invoice.find({
      companyId: company._id,
      void: { $ne: true },
      status: "active",
    }).lean();

    for (const inv of invoices) {
      const monthKey = monthKeyOf(inv.date);
      if (!monthKey) continue;

      const price = Number(inv.price) || 0;
      const qty = Number(inv.qty) || 1;
      const missing = Number(inv.missing) || 0;
      const nilaiInvoice = price - missing * (price / qty);

      revenueByMonth[monthKey] = (revenueByMonth[monthKey] || 0) + nilaiInvoice;

      for (const payment of (inv.payments || [])) {
        if (payment?.coaId) addDirect(monthKey, payment.coaId, Number(payment.amount) || 0);
      }
    }

    // Expense dari cashflow keluar (kas/bank)
    const cashflows = await Cashflow.find({
      companyId: company._id,
      type: "out",
    }).lean();

    for (const cf of cashflows) {
      const monthKey = monthKeyOf(cf.date);
      if (!monthKey) continue;

      const amount = Number(cf.amount) || 0;
      expenseByMonth[monthKey] = (expenseByMonth[monthKey] || 0) + amount;
      if (cf.coaId) addDirect(monthKey, cf.coaId, amount);
    }

    // ── 3. Nominal per COA (hanya untuk transaksi yang menyebut COA-nya) ─────
    for (const [key, amount] of Object.entries(directByCoa)) {
      const [monthKey, coaId] = key.split("|");
      const target = coaData.find((c: any) => String(c.coaId) === coaId);
      if (target && target.months[monthKey] !== undefined) {
        target.months[monthKey] += amount;
      }
    }

    // ── 4. Format hasil untuk UI ─────────────────────────────────────────────
    const result = coaData.map((c: any) => ({
      coaId: c.coaId,
      accountCode: c.accountCode,
      accountName: c.accountName,
      category: c.category,
      total: (Object.values(c.months) as number[]).reduce((a, b) => a + b, 0),
      months: c.months,
    })).sort((a: any, b: any) => a.accountCode.localeCompare(b.accountCode));

    return NextResponse.json({
      noResult: result.length === 0,
      message: "Success",
      result,
      monthTotals: {
        revenue: revenueByMonth,
        expense: expenseByMonth,
      },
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