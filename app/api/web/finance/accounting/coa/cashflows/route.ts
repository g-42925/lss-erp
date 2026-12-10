import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import Cashflow from "@/models/Cashflow";
import Coa from "@/models/Coa";
import Companie from "@/models/Companie";
import BankAccount from "@/models/BankAccount";
import Invoice from "@/models/Invoice";
import Order from "@/models/Order";
import ServiceOrder from "@/models/ServiceOrder";
import Customer from "@/models/Customer";

const isCashMethod = (method: string) => {
  if (!method) return false;
  const m = method.toLowerCase();
  return m.includes("cash") || m === "tunai";
};

const extractAccountNumberFromMethod = (method: string): string => {
  if (!method) return "";
  const parts = method.split(" - ");
  return parts.length > 1 ? parts[1].trim() : "";
};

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

    const company = await Companie.findOne({ masterAccountId: id }).lean() as any;
    if (!company) {
      return NextResponse.json({
        noResult: true,
        message: "Company not found",
        result: null,
        error: true,
      });
    }

    const [cashflows, bankAccounts, invoices, coas] = await Promise.all([
      Cashflow.find({ companyId: company._id })
        .populate({ path: "bankAccountId", model: BankAccount, select: "bank accountNumber" })
        .populate({ path: "coaId", model: Coa, select: "accountCode accountName category" })
        .sort({ date: -1, createdAt: -1 })
        .lean(),
      BankAccount.find({ addedBy: company._id })
        .select("bank accountNumber holderName")
        .sort({ bank: 1 })
        .lean(),
      Invoice.find({
        companyId: company._id,
        paymentHistory: { $exists: true, $not: { $size: 0 } },
      })
        .select("invoiceNumber salesOrderNumber paymentHistory")
        .lean(),
      Coa.find({ companyId: company._id })
        .select("accountCode accountName category")
        .lean(),
    ]);

    const coaMap = new Map(
      coas.map((c: any) => [
        c._id.toString(),
        {
          _id: c._id.toString(),
          accountCode: c.accountCode,
          accountName: c.accountName,
          category: c.category,
        },
      ])
    );

    const bankByAccountNumber = new Map(
      bankAccounts
        .filter((b: any) => b.accountNumber)
        .map((b: any) => [String(b.accountNumber).trim(), b])
    );

    const salesOrderNumbers = Array.from(
      new Set(invoices.map((i: any) => i.salesOrderNumber).filter(Boolean))
    );

    const [orders, serviceOrders] = salesOrderNumbers.length
      ? await Promise.all([
          Order.find({ salesOrderNumber: { $in: salesOrderNumbers } })
            .select("salesOrderNumber customerId customCustomer")
            .lean(),
          ServiceOrder.find({ salesOrderNumber: { $in: salesOrderNumbers } })
            .select("salesOrderNumber customerId customCustomer")
            .lean(),
        ])
      : [[], []];

    const customerIds = Array.from(
      new Set(
        [...orders, ...serviceOrders]
          .map((o: any) => o.customerId)
          .filter(Boolean)
      )
    );

    const customers = customerIds.length
      ? await Customer.find({ _id: { $in: customerIds } })
          .select("bussinessName name")
          .lean()
      : [];

    const orderMap = new Map(
      [...orders, ...serviceOrders].map((o: any) => [o.salesOrderNumber, o])
    );
    const customerMap = new Map(
      customers.map((c: any) => [c._id.toString(), c.bussinessName || c.name])
    );

    const formattedCashflows = cashflows.map((entry: any) => {
      const bankAccount = entry.bankAccountId;
      const coa = entry.coaId;
      const entryId = entry._id.toString();
      return {
        _id: entryId,
        selectionKey: `cashflow:${entryId}`,
        entityType: "cashflow",
        date: entry.date,
        time: entry.time || null,
        type: entry.type,
        accountType: entry.accountType,
        bankAccountId: bankAccount?._id?.toString() || null,
        bankName: bankAccount?.bank || null,
        bankAccountNumber: bankAccount?.accountNumber || null,
        amount: entry.amount,
        reference: entry.reference || "",
        from: entry.from || "",
        to: entry.to || "",
        source:
          entry.source === "purchase_payment"
            ? "Purchase Payment"
            : entry.source === "Refund"
            ? "Refund"
            : "Manual Entry",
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

    const formattedInvoicePayments: any[] = [];
    for (const invoice of invoices as any[]) {
      if (!invoice.paymentHistory) continue;

      const order: any = orderMap.get(invoice.salesOrderNumber);
      let fromName = "Customer";
      if (order) {
        if (order.customCustomer?.name) {
          fromName = order.customCustomer.name;
        } else if (order.customerId) {
          fromName = customerMap.get(order.customerId.toString()) || fromName;
        }
      }

      for (const payment of invoice.paymentHistory) {
        if (payment.reverted || !payment._id) continue;

        const paymentId = payment._id.toString();
        const method = payment.method || "";
        const isCash = isCashMethod(method);
        const accNumber = extractAccountNumberFromMethod(method);
        const matchedBank: any = !isCash && accNumber ? bankByAccountNumber.get(accNumber) : null;
        const coaIdStr = payment.coaId ? payment.coaId.toString() : null;
        const coaObj = coaIdStr ? coaMap.get(coaIdStr) || null : null;

        formattedInvoicePayments.push({
          _id: paymentId,
          selectionKey: `invoice_payment:${paymentId}`,
          entityType: "invoice_payment",
          invoiceId: invoice._id.toString(),
          date: payment.date,
          time: null,
          type: "in",
          accountType: isCash ? "Cash" : "Bank",
          bankAccountId: matchedBank?._id?.toString() || null,
          bankName: matchedBank?.bank || (!isCash ? method.split(" - ")[0]?.trim() || "Bank" : null),
          bankAccountNumber: matchedBank?.accountNumber || accNumber || null,
          amount: payment.amount,
          reference: invoice.invoiceNumber || "",
          from: fromName,
          to: "",
          source: "Sales Invoice",
          coaId: coaIdStr,
          coa: coaObj,
        });
      }
    }

    const combined = [...formattedCashflows, ...formattedInvoicePayments].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );

    const formattedBankAccounts = bankAccounts.map((b: any) => ({
      _id: b._id.toString(),
      bank: b.bank || "",
      accountNumber: b.accountNumber || "",
      holderName: b.holderName || "",
    }));

    return NextResponse.json({
      noResult: false,
      message: "success",
      result: {
        cashflows: combined,
        bankAccounts: formattedBankAccounts,
      },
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
    const { id: masterAccountId, coaId, selectedItems, cashflowIds } = body;

    if (!masterAccountId || !coaId || (!Array.isArray(selectedItems) && !Array.isArray(cashflowIds))) {
      return NextResponse.json({
        noResult: true,
        message: "Missing required fields (id, coaId, selectedItems)",
        result: null,
        error: true,
      });
    }

    const company = await Companie.findOne({ masterAccountId }).lean() as any;
    if (!company) {
      return NextResponse.json({
        noResult: true,
        message: "Company not found",
        result: null,
        error: true,
      });
    }

    const coa = await Coa.findOne({ _id: coaId, companyId: company._id }).lean() as any;
    if (!coa) {
      return NextResponse.json({
        noResult: true,
        message: "COA not found",
        result: null,
        error: true,
      });
    }

    const items: Array<{ entityType: string; id: string }> = Array.isArray(selectedItems)
      ? selectedItems
      : (cashflowIds as string[]).map((cid) => ({ entityType: "cashflow", id: cid }));

    const selectedCashflowObjectIds = items
      .filter((item) => item.entityType === "cashflow" && mongoose.Types.ObjectId.isValid(item.id))
      .map((item) => new mongoose.Types.ObjectId(item.id));

    const selectedPaymentObjectIds = items
      .filter((item) => item.entityType === "invoice_payment" && mongoose.Types.ObjectId.isValid(item.id))
      .map((item) => new mongoose.Types.ObjectId(item.id));

    // 1. Update Cashflow documents
    await Cashflow.updateMany(
      {
        companyId: company._id,
        coaId: coa._id,
        _id: { $nin: selectedCashflowObjectIds },
      },
      { $set: { coaId: null } }
    );

    if (selectedCashflowObjectIds.length > 0) {
      await Cashflow.updateMany(
        {
          companyId: company._id,
          _id: { $in: selectedCashflowObjectIds },
        },
        { $set: { coaId: coa._id } }
      );
    }

    // 2. Update Invoice paymentHistory subdocuments
    const companyObjectId = new mongoose.Types.ObjectId(company._id);
    const coaObjectId = new mongoose.Types.ObjectId(coa._id);

    await Invoice.collection.updateMany(
      { companyId: companyObjectId, "paymentHistory.coaId": coaObjectId },
      { $set: { "paymentHistory.$[elem].coaId": null } },
      {
        arrayFilters: [
          {
            "elem.coaId": coaObjectId,
            "elem._id": { $nin: selectedPaymentObjectIds },
          },
        ],
      }
    );

    if (selectedPaymentObjectIds.length > 0) {
      await Invoice.collection.updateMany(
        { companyId: companyObjectId, "paymentHistory._id": { $in: selectedPaymentObjectIds } },
        { $set: { "paymentHistory.$[elem].coaId": coaObjectId } },
        {
          arrayFilters: [{ "elem._id": { $in: selectedPaymentObjectIds } }],
        }
      );
    }

    return NextResponse.json({
      noResult: false,
      message: "Cashflow entities updated successfully",
      result: {
        coaId: coa._id.toString(),
        assignedCount: selectedCashflowObjectIds.length + selectedPaymentObjectIds.length,
      },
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
