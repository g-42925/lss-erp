import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import Cashflow from "@/models/Cashflow";
import Coa from "@/models/Coa";
import Companie from "@/models/Companie";
import BankAccount from "@/models/BankAccount";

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

    const company = await Companie.findOne({ masterAccountId: id }).lean();
    if (!company) {
      return NextResponse.json({
        noResult: true,
        message: "Company not found",
        result: null,
        error: true,
      });
    }

    const cashflows = await Cashflow.find({ companyId: company._id })
      .populate({ path: "bankAccountId", model: BankAccount, select: "bank accountNumber" })
      .populate({ path: "coaId", model: Coa, select: "accountCode accountName category" })
      .sort({ date: -1, createdAt: -1 })
      .lean();

    const formatted = cashflows.map((entry: any) => {
      const bankAccount = entry.bankAccountId;
      const coa = entry.coaId;
      return {
        _id: entry._id.toString(),
        date: entry.date,
        time: entry.time || null,
        type: entry.type,
        accountType: entry.accountType,
        bankName: bankAccount?.bank || null,
        bankAccountNumber: bankAccount?.accountNumber || null,
        amount: entry.amount,
        reference: entry.reference || "",
        from: entry.from || "",
        to: entry.to || "",
        source: entry.source || "manual",
        coaId: coa?._id?.toString() || null,
        coa: coa
          ? {
              _id: coa._id.toString(),
              accountCode: coa.accountCode,
              accountName: coa.accountName,
              category: coa.category,
            }
          : null,
      };
    });

    return NextResponse.json({
      noResult: false,
      message: "success",
      result: formatted,
      error: false,
    });
  } catch (e: any) {
    console.error("GET COA Cashflows Error:", e);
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
    const body = await request.json();
    const { id: masterAccountId, coaId, cashflowIds } = body;

    if (!masterAccountId || !coaId || !Array.isArray(cashflowIds)) {
      return NextResponse.json({
        noResult: true,
        message: "Missing required fields (id, coaId, cashflowIds)",
        result: null,
        error: true,
      });
    }

    const company = await Companie.findOne({ masterAccountId }).lean();
    if (!company) {
      return NextResponse.json({
        noResult: true,
        message: "Company not found",
        result: null,
        error: true,
      });
    }

    const coa = await Coa.findOne({ _id: coaId, companyId: company._id }).lean();
    if (!coa) {
      return NextResponse.json({
        noResult: true,
        message: "COA not found",
        result: null,
        error: true,
      });
    }

    const selectedObjectIds = cashflowIds
      .filter((cid: string) => mongoose.Types.ObjectId.isValid(cid))
      .map((cid: string) => new mongoose.Types.ObjectId(cid));

    // Unassign cashflows that were previously linked to this COA but are no longer selected
    await Cashflow.updateMany(
      {
        companyId: company._id,
        coaId: coa._id,
        _id: { $nin: selectedObjectIds },
      },
      { $set: { coaId: null } }
    );

    // Assign selected cashflows to this COA
    if (selectedObjectIds.length > 0) {
      await Cashflow.updateMany(
        {
          companyId: company._id,
          _id: { $in: selectedObjectIds },
        },
        { $set: { coaId: coa._id } }
      );
    }

    return NextResponse.json({
      noResult: false,
      message: "Cashflow entities updated successfully",
      result: { coaId: coa._id.toString(), assignedCount: selectedObjectIds.length },
      error: false,
    });
  } catch (e: any) {
    console.error("PUT COA Cashflows Error:", e);
    return NextResponse.json({
      noResult: true,
      message: e.message || "Something went wrong",
      result: null,
      error: true,
    });
  }
}

