import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Coa from "@/models/Coa";
import Companie from "@/models/Companie";
import Cashflow from "@/models/Cashflow";
import Invoice from "@/models/Invoice";

async function getCoasWithCashflowCount(companyId: any) {
  const [coas, cashflowCounts, invoicePaymentCounts] = await Promise.all([
    Coa.find({ companyId }).sort({ accountCode: 1 }).lean(),
    Cashflow.aggregate([
      { $match: { companyId, coaId: { $ne: null } } },
      {
        $group: {
          _id: "$coaId",
          count: { $sum: 1 },
          totalAmount: { $sum: "$amount" },
        },
      },
    ]),
    Invoice.aggregate([
      { $match: { companyId, "paymentHistory.coaId": { $ne: null } } },
      { $unwind: "$paymentHistory" },
      {
        $match: {
          "paymentHistory.coaId": { $ne: null },
          "paymentHistory.reverted": { $ne: true },
        },
      },
      {
        $group: {
          _id: "$paymentHistory.coaId",
          count: { $sum: 1 },
          totalAmount: { $sum: "$paymentHistory.amount" },
        },
      },
    ]),
  ]);

  const statsMap = new Map<string, { count: number; totalAmount: number }>();
  for (const c of [...cashflowCounts, ...invoicePaymentCounts]) {
    if (!c._id) continue;
    const key = c._id.toString();
    const prev = statsMap.get(key) || { count: 0, totalAmount: 0 };
    statsMap.set(key, {
      count: prev.count + (c.count || 0),
      totalAmount: prev.totalAmount + (c.totalAmount || 0),
    });
  }

  return coas.map((coa: any) => {
    const stats = statsMap.get(coa._id.toString());
    return {
      ...coa,
      cashflowCount: stats?.count || 0,
      totalAmount: stats?.totalAmount || 0,
    };
  });
}

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();
    const url = new URL(request.url);
    const id = url.searchParams.get("id"); // masterAccountId

    if (!id) {
      return NextResponse.json({
        noResult: true,
        message: "Missing masterAccountId",
        result: null,
        error: true,
      });
    }

    const company = await Companie.findOne({ masterAccountId: id });
    if (!company) {
      return NextResponse.json({
        noResult: true,
        message: "Company not found",
        result: null,
        error: true,
      });
    }

    const coas = await getCoasWithCashflowCount(company._id);

    return NextResponse.json({
      noResult: false,
      message: "success",
      result: coas,
      error: false,
    });
  } catch (e: any) {
    console.error("GET COA Error:", e);
    return NextResponse.json({
      noResult: true,
      message: e.message || "Something went wrong",
      result: null,
      error: true,
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectToDatabase();
    
    let masterAccountId = "";
    let accountCode = "";
    let accountName = "";
    let category = "";

    try {
      const data = await request.json();
      masterAccountId = data.id;
      accountCode = data.accountCode;
      accountName = data.accountName;
      category = data.category;
    } catch (err) {
      // Fallback for form-data if needed
      const formData = await request.formData();
      masterAccountId = formData.get("id") as string;
      accountCode = formData.get("accountCode") as string;
      accountName = formData.get("accountName") as string;
      category = formData.get("category") as string;
    }

    if (!masterAccountId || !accountName || !category) {
      return NextResponse.json({
        noResult: true,
        message: "Missing required fields",
        result: null,
        error: true,
      });
    }

    const company = await Companie.findOne({ masterAccountId });
    if (!company) {
      return NextResponse.json({
        noResult: true,
        message: "Company not found",
        result: null,
        error: true,
      });
    }

    if (!accountCode || !accountCode.trim()) {
      const existingCoas = await Coa.find({ companyId: company._id })
        .select("accountCode")
        .lean();
      const hundredCodes = existingCoas
        .map((c: { accountCode?: string }) => Number(String(c?.accountCode || "").trim()))
        .filter((n: number) => Number.isInteger(n) && n >= 100 && n < 1000);
      accountCode =
        hundredCodes.length === 0
          ? "100"
          : String(Math.max(...hundredCodes) + 1);
    } else {
      accountCode = accountCode.trim();
    }

    // Check for duplicate accountCode
    const existing = await Coa.findOne({ companyId: company._id, accountCode });
    if (existing) {
      return NextResponse.json({
        noResult: true,
        message: `Account Code ${accountCode} already exists`,
        result: null,
        error: true,
      });
    }

    const coa = await Coa.create({
      accountCode,
      accountName,
      category,
      companyId: company._id
    });

    const coas = await getCoasWithCashflowCount(company._id);

    return NextResponse.json({
      noResult: false,
      message: "COA created successfully",
      result: coas,
      error: false,
    });

  } catch (e: any) {
    console.error("POST COA Error:", e);
    return NextResponse.json({
      noResult: true,
      message: e.message || "Something went wrong",
      result: null,
      error: true,
    });
  }
}

export async function PUT(request: NextRequest) {
  try {
    await connectToDatabase();
    const data = await request.json();
    const { id: masterAccountId, coaId, accountCode, accountName, category } = data;

    if (!masterAccountId || !coaId || !accountCode || !accountName || !category) {
      return NextResponse.json({
        noResult: true,
        message: "Missing required fields",
        result: null,
        error: true,
      });
    }

    const company = await Companie.findOne({ masterAccountId });
    if (!company) {
      return NextResponse.json({
        noResult: true,
        message: "Company not found",
        result: null,
        error: true,
      });
    }

    const existingCoa = await Coa.findOne({ _id: coaId, companyId: company._id });
    if (!existingCoa) {
      return NextResponse.json({
        noResult: true,
        message: "COA not found",
        result: null,
        error: true,
      });
    }

    const duplicate = await Coa.findOne({
      companyId: company._id,
      accountCode,
      _id: { $ne: coaId },
    });
    if (duplicate) {
      return NextResponse.json({
        noResult: true,
        message: `Account Code ${accountCode} already exists`,
        result: null,
        error: true,
      });
    }

    existingCoa.accountCode = accountCode;
    existingCoa.accountName = accountName;
    existingCoa.category = category;
    existingCoa.updatedAt = new Date();
    await existingCoa.save();

    const coas = await getCoasWithCashflowCount(company._id);

    return NextResponse.json({
      noResult: false,
      message: "COA updated successfully",
      result: coas,
      error: false,
    });
  } catch (e: any) {
    console.error("PUT COA Error:", e);
    return NextResponse.json({
      noResult: true,
      message: e.message || "Something went wrong",
      result: null,
      error: true,
    });
  }
}
