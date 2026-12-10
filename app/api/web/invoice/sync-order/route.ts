import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";

import Invoice from "@/models/Invoice";
import Order from "@/models/Order";
import ServiceOrder from "@/models/ServiceOrder";
import Customer from "@/models/Customer";
import Tax from "@/models/Tax";

export async function POST(request: NextRequest) {
  try {
    await connectToDatabase();

    const params = await request.json();

    const invoice = await Invoice.findOne({
      _id: params.invoiceId
    });

    if (!invoice) throw new Error("Invoice not found");

    const isProductInvoice = invoice.invoiceType === "product";

    let orderDoc: any = null;
    if (isProductInvoice) {
      orderDoc = invoice.salesOrderId
        ? await Order.findById(invoice.salesOrderId)
        : await Order.findOne({ salesOrderNumber: invoice.salesOrderNumber });
      if (!orderDoc) throw new Error("Order not found");
    } else {
      orderDoc = invoice.salesOrderId
        ? await ServiceOrder.findById(invoice.salesOrderId)
        : await ServiceOrder.findOne({ salesOrderNumber: invoice.salesOrderNumber });
      if (!orderDoc) throw new Error("Service Order not found");
    }

    const orderSnapshot = orderDoc.toObject ? orderDoc.toObject() : { ...orderDoc };
    if (orderDoc.customerId) {
      const customerDoc = await Customer.findById(orderDoc.customerId).lean();
      if (customerDoc) {
        orderSnapshot.customer = customerDoc;
      }
    }

    const allTaxes = await Tax.find({});
    const newSnapshotTaxes = [];

    for (const tax of allTaxes) {
      const isApplied = orderDoc.taxes && orderDoc.taxes.some((t: any) => t.taxName === tax.name);

      newSnapshotTaxes.push({
        name: tax.name,
        percentage: isApplied ? tax.value : 0
      });
    }

    invoice.snapshot = {
      ...invoice.snapshot,
      tax: newSnapshotTaxes,
      order: orderSnapshot
    };

    await invoice.save();

    return NextResponse.json({
      noResult: false,
      message: "Order and Tax synchronized successfully",
      result: invoice,
      error: false
    });
  } catch (e: unknown) {
    return NextResponse.json({
      noResult: true,
      message: e instanceof Error ? e.message : "Unknown error",
      result: null,
      error: true
    });
  }
}
