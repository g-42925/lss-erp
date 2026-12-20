import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Companie from "@/models/Companie";

const VALID_SOURCES = ["cashflow", "api"] as const;

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();

    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    if (!id) {
      return NextResponse.json(
        { noResult: true, message: "Missing masterAccountId", result: null, error: true },
        { status: 400 },
      );
    }

    const company = await Companie.findOne({ masterAccountId: id })
      .select("payrollSource payrollErpId")
      .lean<any>();

    if (!company) {
      return NextResponse.json(
        { noResult: true, message: "Company not found", result: null, error: true },
        { status: 404 },
      );
    }

    return NextResponse.json({
      noResult: false,
      message: "success",
      result: {
        source: VALID_SOURCES.includes(company.payrollSource) ? company.payrollSource : "cashflow",
        erpId: company.payrollErpId || "",
      },
      error: false,
    });
  } catch (error: unknown) {
    console.error("Payroll Settings GET Error:", error);
    return NextResponse.json(
      {
        noResult: true,
        message: error instanceof Error ? error.message : "Something went wrong",
        result: null,
        error: true,
      },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    await connectToDatabase();

    const body = await request.json().catch(() => null);
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    const source = body?.source;
    const erpIdRaw = body?.erpId;
    const erpId = typeof erpIdRaw === "string" ? erpIdRaw.trim() : erpIdRaw == null ? "" : String(erpIdRaw).trim();

    if (!id) {
      return NextResponse.json(
        { noResult: true, message: "Missing masterAccountId", result: null, error: true },
        { status: 400 },
      );
    }
    if (!VALID_SOURCES.includes(source)) {
      return NextResponse.json(
        { noResult: true, message: "Sumber payroll harus 'cashflow' atau 'api'", result: null, error: true },
        { status: 400 },
      );
    }
    if (source === "api" && !erpId) {
      return NextResponse.json(
        { noResult: true, message: "erpId wajib diisi saat sumber payroll adalah API", result: null, error: true },
        { status: 400 },
      );
    }

    const update: Record<string, unknown> = { payrollSource: source };
    if (source === "api" || erpId) update.payrollErpId = erpId;

    const company = await Companie.findOneAndUpdate(
      { masterAccountId: id },
      { $set: update },
      { new: true },
    )
      .select("payrollSource payrollErpId")
      .lean<any>();

    if (!company) {
      return NextResponse.json(
        { noResult: true, message: "Company not found", result: null, error: true },
        { status: 404 },
      );
    }

    return NextResponse.json({
      noResult: false,
      message: "success",
      result: {
        source: company.payrollSource,
        erpId: company.payrollErpId || "",
      },
      error: false,
    });
  } catch (error: unknown) {
    console.error("Payroll Settings PUT Error:", error);
    return NextResponse.json(
      {
        noResult: true,
        message: error instanceof Error ? error.message : "Something went wrong",
        result: null,
        error: true,
      },
      { status: 500 },
    );
  }
}
