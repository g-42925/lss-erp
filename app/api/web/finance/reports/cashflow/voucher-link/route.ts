/* eslint-disable @typescript-eslint/no-explicit-any */
import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import Companie from "@/models/Companie";
import Cashflow from "@/models/Cashflow";
import VoucherCash from "@/models/VoucherCash";
import VoucherBank from "@/models/VoucherBank";

const fail = (message: string, status = 400) =>
  NextResponse.json({ noResult: true, message, result: null, error: true }, { status });

// POST: kaitkan / lepas kaitan voucher pada satu entri cashflow
export async function POST(request: NextRequest) {
  try {
    await connectToDatabase();

    const body = await request.json();
    const { masterAccountId, cashflowId, voucherId } = body || {};

    if (!masterAccountId) return fail("Missing masterAccountId");
    if (!cashflowId || !mongoose.Types.ObjectId.isValid(cashflowId)) {
      return fail("ID entri cashflow tidak valid");
    }
    if (voucherId && !mongoose.Types.ObjectId.isValid(voucherId)) {
      return fail("ID voucher tidak valid");
    }

    const company = await Companie.findOne({ masterAccountId }).lean();
    if (!company) return fail("Company not found", 404);

    const cashflow: any = await Cashflow.findOne({
      _id: new mongoose.Types.ObjectId(cashflowId),
      companyId: (company as any)._id,
    });

    if (!cashflow) return fail("Entri cashflow tidak ditemukan", 404);
    if (cashflow.type !== "in" && cashflow.type !== "out") {
      return fail("Saldo awal tidak dapat dikaitkan dengan voucher");
    }

    const isCash = cashflow.accountType === "Cash";
    const VoucherModel: any = isCash ? VoucherCash : VoucherBank;

    // Voucher yang sebelumnya terkait (untuk dibersihkan saat ganti / lepas)
    const previousVoucherId =
      cashflow.cashVoucherId || cashflow.bankVoucherId || cashflow.voucherId || null;

    const removeItemRef = async (id: any) => {
      if (!id) return;
      await VoucherCash.updateOne(
        { _id: id },
        { $pull: { items: { refModel: "Cashflow", refId: cashflow._id } } } as any,
      );
      await VoucherBank.updateOne(
        { _id: id },
        { $pull: { items: { refModel: "Cashflow", refId: cashflow._id } } } as any,
      );
    };

    // ─── Lepas kaitan ────────────────────────────────────────────────────────
    if (!voucherId) {
      await removeItemRef(previousVoucherId);

      cashflow.voucherId = undefined;
      cashflow.cashVoucherId = undefined;
      cashflow.bankVoucherId = undefined;
      await cashflow.save();

      return NextResponse.json({
        noResult: false,
        result: { cashflowId: String(cashflow._id), voucherId: null },
        error: false,
      });
    }

    // ─── Kaitkan voucher ─────────────────────────────────────────────────────
    const voucher: any = await VoucherModel.findOne({
      _id: new mongoose.Types.ObjectId(voucherId),
      companyId: (company as any)._id,
    }).lean();

    if (!voucher) {
      return fail(
        isCash
          ? "Voucher kas tidak ditemukan"
          : "Voucher bank tidak ditemukan",
        404,
      );
    }

    if (voucher.type !== cashflow.type) {
      return fail(
        `Voucher ${voucher.voucherNumber} bertipe "${voucher.type}", tidak sesuai dengan cashflow bertipe "${cashflow.type}"`,
      );
    }

    if (String(previousVoucherId || "") !== String(voucher._id)) {
      await removeItemRef(previousVoucherId);
    }

    if (isCash) {
      cashflow.voucherId = voucher._id;
      cashflow.cashVoucherId = voucher._id;
      cashflow.bankVoucherId = undefined;
    } else {
      cashflow.bankVoucherId = voucher._id;
      cashflow.cashVoucherId = undefined;
      cashflow.voucherId = undefined;
    }
    await cashflow.save();

    // Catat entri ini di rincian voucher agar kedua halaman konsisten
    const alreadyListed = (voucher.items || []).some(
      (item: any) =>
        item.refModel === "Cashflow" &&
        String(item.refId || "") === String(cashflow._id),
    );

    if (!alreadyListed) {
      await VoucherModel.updateOne(
        { _id: voucher._id },
        {
          $push: {
            items: {
              description: cashflow.reference || "Cashflow",
              customerName: cashflow.type === "in" ? cashflow.from : cashflow.to,
              amount: cashflow.amount,
              refModel: "Cashflow",
              refId: cashflow._id,
            },
          },
        },
      );
    }

    return NextResponse.json({
      noResult: false,
      result: {
        cashflowId: String(cashflow._id),
        voucherId: String(voucher._id),
        voucherNumber: voucher.voucherNumber,
      },
      error: false,
    });
  } catch (e: unknown) {
    console.error("Cashflow voucher link error:", e);
    return NextResponse.json(
      {
        noResult: true,
        message: e instanceof Error ? e.message : "Something went wrong",
        result: null,
        error: true,
      },
      { status: 500 },
    );
  }
}
