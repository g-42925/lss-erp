import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import Invoice from "@/models/Invoice";
import Cashflow from "@/models/Cashflow";
import Vendor from "@/models/Vendor";
import { getAvailableBalance } from "@/lib/finance/balance";

export async function PUT(request: NextRequest) {
  try {
    await connectToDatabase();
    const body = await request.json();
    const {
      invoiceId,
      enabled,
      taxName,
      taxValue,
      taxBase,
      taxAmount,
      taxDate,
      taxInvoiceNumber,
      alreadyRecordedInCashflow,
      cashflowMethod,
      cashflowBankAccountId,
      cashflowDate,
      cashflowTime,
      cashflowNote,
      userId,
    } = body;

    if (!invoiceId || !mongoose.Types.ObjectId.isValid(invoiceId)) {
      return NextResponse.json({
        noResult: true,
        message: "invoiceId tidak valid",
        result: null,
        error: true,
      });
    }

    const isEnabled = Boolean(enabled);
    const parsedAmount = Number(taxAmount) || 0;
    const parsedBase = Number(taxBase) || 0;
    const parsedValue = Number(taxValue) || 0;
    const isAlreadyRecorded = Boolean(alreadyRecordedInCashflow);

    if (isEnabled && parsedAmount <= 0) {
      return NextResponse.json({
        noResult: true,
        message: "Nominal selisih pengurangan PPh harus lebih dari 0",
        result: null,
        error: true,
      });
    }

    const filter = {
      _id: new mongoose.Types.ObjectId(invoiceId),
      invoiceType: "vendor_manual",
      void: { $ne: true },
    };

    const existingInvoice: any = await Invoice.collection.findOne(filter);
    if (!existingInvoice) {
      return NextResponse.json({
        noResult: true,
        message: "Invoice hutang vendor tidak ditemukan",
        result: null,
        error: true,
      });
    }

    const method = cashflowMethod === "Bank" ? "Bank" : "Cash";
    const isCash = method === "Cash";

    if (isEnabled && !isAlreadyRecorded && !isCash && !cashflowBankAccountId) {
      return NextResponse.json({
        noResult: true,
        message: "Pilih rekening bank untuk pencatatan cashflow",
        result: null,
        error: true,
      });
    }

    let cashflowId = existingInvoice.vendorPphReport?.cashflowId || null;
    const cleanTaxName = (taxName || "PPh").trim();
    const trimmedNote = (cashflowNote || "").trim();
    const defaultRef = `PPh ${cleanTaxName} | Inv ${existingInvoice.invoiceNumber || invoiceId}`;
    const finalReference = trimmedNote || defaultRef;
    const cfDate = cashflowDate ? new Date(cashflowDate) : new Date();
    const cfTime = cashflowTime && /^([01]\d|2[0-3]):[0-5]\d$/.test(cashflowTime)
      ? cashflowTime
      : new Date().toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Asia/Jakarta",
        });

    if (isEnabled && !isAlreadyRecorded) {
      const vendorDoc: any = existingInvoice.vendorId
        ? await Vendor.findById(existingInvoice.vendorId, { name: 1 }).lean()
        : null;
      const toLabel = vendorDoc?.name
        ? `PPh ${cleanTaxName} - Vendor ${vendorDoc.name}`
        : `PPh ${cleanTaxName}`;

      if (cashflowId) {
        await Cashflow.findByIdAndUpdate(cashflowId, {
          accountType: isCash ? "Cash" : "Bank",
          bankAccountId: isCash ? null : new mongoose.Types.ObjectId(cashflowBankAccountId),
          type: "out",
          amount: parsedAmount,
          reference: finalReference,
          date: cfDate,
          time: cfTime,
          to: toLabel,
        });
      } else {
        const balance = await getAvailableBalance(
          existingInvoice.companyId,
          method,
          isCash ? undefined : cashflowBankAccountId,
          cfDate.toISOString()
        );
        if (balance < parsedAmount) {
          return NextResponse.json({
            noResult: true,
            message: `Saldo tidak mencukupi untuk pencatatan cashflow. Saldo tersedia: Rp ${balance.toLocaleString("id-ID")}`,
            result: null,
            error: true,
          });
        }

        const createdCf = await Cashflow.create({
          companyId: existingInvoice.companyId,
          accountType: isCash ? "Cash" : "Bank",
          bankAccountId: isCash ? null : new mongoose.Types.ObjectId(cashflowBankAccountId),
          type: "out",
          amount: parsedAmount,
          reference: finalReference,
          date: cfDate,
          time: cfTime,
          recordedBy: userId && mongoose.Types.ObjectId.isValid(userId)
            ? new mongoose.Types.ObjectId(userId)
            : null,
          to: toLabel,
          source: "purchase_payment",
        });
        cashflowId = createdCf._id;
      }
    }

    const vendorPphReport = {
      enabled: isEnabled,
      taxName: cleanTaxName,
      taxValue: parsedValue,
      taxBase: parsedBase,
      taxAmount: parsedAmount,
      taxDate: taxDate ? new Date(taxDate) : new Date(),
      taxInvoiceNumber: (taxInvoiceNumber || "").trim(),
      alreadyRecordedInCashflow: isAlreadyRecorded,
      cashflowId: cashflowId || undefined,
      cashflowMethod: method,
      cashflowBankAccountId: !isCash && cashflowBankAccountId
        ? new mongoose.Types.ObjectId(cashflowBankAccountId)
        : undefined,
      cashflowDate: cfDate,
      cashflowTime: cfTime,
      cashflowNote: finalReference,
    };

    // Use native collection update so cached Mongoose schemas during hot-reload never strip vendorPphReport
    await Invoice.collection.updateOne(filter, {
      $set: { vendorPphReport },
    });

    const updated = await Invoice.collection.findOne(filter);

    return NextResponse.json({
      noResult: false,
      message: isEnabled
        ? (isAlreadyRecorded
            ? "Pengaturan PPh berhasil disimpan (tanpa mencatat ulang ke Cashflow)"
            : "Pengaturan PPh & pencatatan Cashflow berhasil disimpan")
        : "Pelaporan PPh untuk hutang vendor ini dinonaktifkan",
      result: updated,
      error: false,
    });
  } catch (e: unknown) {
    return NextResponse.json({
      noResult: true,
      message: e instanceof Error ? e.message : "Something went wrong",
      result: null,
      error: true,
    });
  }
}

