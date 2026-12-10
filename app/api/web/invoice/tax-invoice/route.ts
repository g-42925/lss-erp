import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import Invoice from "@/models/Invoice";

export async function PUT(request: NextRequest) {
  try {
    await connectToDatabase();

    const body = await request.json();
    const { invoiceId, taxInvoiceNumber } = body;

    if (!invoiceId || !mongoose.Types.ObjectId.isValid(invoiceId)) {
      return NextResponse.json(
        {
          noResult: true,
          message: "invoiceId tidak valid",
          result: null,
          error: true,
        },
        { status: 400 }
      );
    }

    const cleanedNumber = typeof taxInvoiceNumber === "string" ? taxInvoiceNumber.trim() : "";

    const updatedInvoice = await Invoice.findByIdAndUpdate(
      invoiceId,
      { taxInvoiceNumber: cleanedNumber },
      { new: true }
    );

    if (!updatedInvoice) {
      return NextResponse.json(
        {
          noResult: true,
          message: "Invoice tidak ditemukan",
          result: null,
          error: true,
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      noResult: false,
      message: "Nomor faktur pajak berhasil disimpan",
      result: updatedInvoice,
      error: false,
    });
  } catch (e: unknown) {
    return NextResponse.json(
      {
        noResult: true,
        message: e instanceof Error ? e.message : "Gagal menyimpan nomor faktur pajak",
        result: null,
        error: true,
      },
      { status: 500 }
    );
  }
}

