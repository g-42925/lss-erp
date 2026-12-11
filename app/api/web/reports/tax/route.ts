import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";

import Order from '@/models/Order';
import ServiceOrder from '@/models/ServiceOrder';
import Invoice from '@/models/Invoice';
import Companie from '@/models/Companie';
import Tax from '@/models/Tax';
import Vendor from '@/models/Vendor';
import '@/models/Customer';
import '@/models/Product';

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();

    const url = new URL(request.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: true, message: "Company Master Account ID is required", noResult: true, result: null });
    }

    const company = await Companie.findOne({ masterAccountId: id });
    if (!company) {
      return NextResponse.json({ error: true, message: "Company not found", noResult: true, result: null });
    }

    // 1. Fetch non-void Orders with populated fields
    const orders = await Order.find({ companyId: company._id, void: { $ne: true } })
      .populate('customerId', 'customerName')
      .populate('cart.productId', 'productName')
      .sort({ saleDate: -1 });

    // 2. Fetch non-void ServiceOrders to build a map for customerName and productName
    const serviceOrders = await ServiceOrder.find({ companyId: company._id })
      .populate('customerId', 'customerName')
      .populate('productId', 'productName')
      .lean();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const serviceOrderMap = new Map<string, any>();
    for (const sOrder of serviceOrders) {
      serviceOrderMap.set(sOrder._id.toString(), sOrder);
    }

    // 3. Fetch all active invoices of type 'service'
    const serviceInvoices = await Invoice.find({
      companyId: company._id,
      void: { $ne: true },
      invoiceType: 'service'
    }).lean();

    // 3b. Fetch active product/sales invoices to resolve invoiceNumber, taxInvoiceNumber & pphProofFile for Sales Orders
    const productInvoices = await Invoice.find(
      {
        companyId: company._id,
        void: { $ne: true },
        invoiceType: { $nin: ['service', 'vendor_manual'] },
      },
      { salesOrderId: 1, salesOrderNumber: 1, invoiceNumber: 1, taxInvoiceNumber: 1, pphProofFile: 1, pphProofFileName: 1 }
    ).lean();

    const orderInvoiceById = new Map<string, string>();
    const orderInvoiceBySoNumber = new Map<string, string>();
    const orderTaxInvoiceById = new Map<string, string>();
    const orderTaxInvoiceBySoNumber = new Map<string, string>();
    const orderPphProofById = new Map<string, { url: string; fileName: string }>();
    const orderPphProofBySoNumber = new Map<string, { url: string; fileName: string }>();
    for (const pInv of productInvoices as any[]) {
      if (pInv.taxInvoiceNumber) {
        if (pInv.salesOrderId) {
          orderTaxInvoiceById.set(pInv.salesOrderId.toString(), pInv.taxInvoiceNumber);
        }
        if (pInv.salesOrderNumber) {
          orderTaxInvoiceBySoNumber.set(pInv.salesOrderNumber, pInv.taxInvoiceNumber);
        }
      }
      if (pInv.pphProofFile) {
        const proof = {
          url: pInv.pphProofFile,
          fileName: pInv.pphProofFileName || '',
        };
        if (pInv.salesOrderId) {
          orderPphProofById.set(pInv.salesOrderId.toString(), proof);
        }
        if (pInv.salesOrderNumber) {
          orderPphProofBySoNumber.set(pInv.salesOrderNumber, proof);
        }
      }
      if (!pInv.invoiceNumber || pInv.invoiceNumber === 'xxx') continue;
      if (pInv.salesOrderId) {
        orderInvoiceById.set(pInv.salesOrderId.toString(), pInv.invoiceNumber);
      }
      if (pInv.salesOrderNumber) {
        orderInvoiceBySoNumber.set(pInv.salesOrderNumber, pInv.invoiceNumber);
      }
    }

    // 4. Fetch Tax definitions to identify PPh taxes reliably
    const taxDefs = await Tax.find({ addedBy: company._id }).lean();
    const taxIsPPhMap = new Map<string, boolean>();
    for (const td of taxDefs) {
      if (td.name) {
        taxIsPPhMap.set(String(td.name).trim().toLowerCase(), Boolean(td.isPPh));
      }
    }

    const resolveIsPPh = (taxName: string, explicitIsPPh?: boolean | null) => {
      if (typeof explicitIsPPh === 'boolean') return explicitIsPPh;
      const mapped = taxIsPPhMap.get(taxName.trim().toLowerCase());
      if (typeof mapped === 'boolean') return mapped;
      return taxName.toLowerCase().includes('pph');
    };

    // 5. Fetch Vendor Manual Invoices with PPh report enabled (native collection query avoids cached schema strictQuery issues)
    const vendorPphInvoices = await Invoice.collection
      .find({
        companyId: company._id,
        void: { $ne: true },
        invoiceType: 'vendor_manual',
        'vendorPphReport.enabled': true,
      })
      .toArray();

    const vendorIds = Array.from(
      new Set(
        vendorPphInvoices
          .map((v: any) => v.vendorId)
          .filter(Boolean)
          .map((vid: any) => vid.toString())
      )
    );
    const vendorDocs = vendorIds.length > 0
      ? await Vendor.find({ _id: { $in: vendorIds } }, { name: 1 }).lean()
      : [];
    const vendorNameMap = new Map<string, string>();
    for (const v of vendorDocs as any[]) {
      vendorNameMap.set(v._id.toString(), v.name || 'Vendor');
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const reportData: any[] = [];
    const taxSummary: Record<string, number> = {};

    // ── Process Sales Orders (Barang) ──────────────────────────────────────────
    for (const order of orders) {
      if (!order.cart || order.cart.length === 0) continue;

      for (let i = 0; i < order.cart.length; i++) {
        const item = order.cart[i];
        if (!item.productId) continue;

        if (item.taxes && item.taxes.length > 0) {
          for (const t of item.taxes) {
            // tax base = item subTotal (already stored per cart item)
            const taxBase = item.subTotal ?? 0;
            const taxVal = t.taxValue ?? 0;
            // taxAmount is stored directly; fall back to calculating from base
            const taxAmount = (t.taxAmount != null && t.taxAmount > 0)
              ? t.taxAmount
              : Math.round((taxBase * taxVal) / 100);

            if (taxAmount <= 0) continue;

            const tn = t.taxName || 'Unknown Tax';
            const isPPh = resolveIsPPh(tn, (t as any).isPPh);
            if (!taxSummary[tn]) taxSummary[tn] = 0;
            taxSummary[tn] += taxAmount;


            const salesOrderInvoiceNumber =
              orderInvoiceById.get(order._id.toString()) ||
              (order.salesOrderNumber ? orderInvoiceBySoNumber.get(order.salesOrderNumber) : undefined);

            const invTaxInvoiceNumber =
              orderTaxInvoiceById.get(order._id.toString()) ||
              (order.salesOrderNumber ? orderTaxInvoiceBySoNumber.get(order.salesOrderNumber) : undefined);

            const pphProof = isPPh
              ? (orderPphProofById.get(order._id.toString()) ||
                (order.salesOrderNumber ? orderPphProofBySoNumber.get(order.salesOrderNumber) : undefined))
              : undefined;

            reportData.push({
              id: `${order._id.toString()}-${i}-${tn}`,
              transactionNumber: salesOrderInvoiceNumber || order.salesOrderNumber,
              date: order.saleDate,
              customerName: order.customerId?.customerName || order.customCustomer?.name || 'Walk-in Customer',
              productName: item.productId.productName || 'Unknown Product',
              taxName: tn,
              taxValue: taxVal,
              taxAmount,
              subTotal: taxBase,
              source: 'Sales Order',
              taxInvoiceNumber: invTaxInvoiceNumber || order.taxInvoiceNumber || '',
              isPPh,
              pphDirection: isPPh ? 'incoming_reduced' : 'non_pph',
              partyType: 'Pelanggan',
              pphProofFile: pphProof?.url || '',
              pphProofFileName: pphProof?.fileName || '',
            });
          }
        }
      }
    }

    // ── Process Service Invoices (Jasa) ────────────────────────────────────────
    for (const inv of serviceInvoices) {
      if (!inv.taxes || inv.taxes.length === 0) continue;

      const sOrderId = inv.salesOrderId ? inv.salesOrderId.toString() : null;
      const sOrder = sOrderId ? serviceOrderMap.get(sOrderId) : null;

      const customerName = sOrder?.customerId?.customerName || sOrder?.customCustomer?.name || 'Walk-in Customer';
      const productName = sOrder?.productId?.productName || 'Service';

      // tax base calculation: literally just invoice.price
      const taxBase = inv.price ?? 0;

      for (let i = 0; i < inv.taxes.length; i++) {
        const t = inv.taxes[i];

        // nominal pajak literally based on t.taxValue
        const taxAmount = t.taxValue ?? 0;
        if (taxAmount <= 0) continue;

        const tn = t.taxName || 'Unknown Tax';
        const isPPh = resolveIsPPh(tn, t.isPPh);
        if (!taxSummary[tn]) taxSummary[tn] = 0;
        taxSummary[tn] += taxAmount;

        function recalculateBase(invoice: any, taxBase: number) {
          if (invoice.missing < 1) return taxBase;
          return (invoice.price / invoice.qty) * (invoice.qty - invoice.missing)
        }

        function recalculateTax(base: any, invoice: any, taxValue: number) {
          if (invoice.missing < 1) return taxValue

          const taxPercentage = taxValue / invoice.price

          return base * taxPercentage
        }

        const computedTaxPct = taxBase > 0
          ? Math.round(((taxAmount / taxBase) * 100) * 100) / 100
          : 0;

        reportData.push({
          id: `${inv._id.toString()}-${i}-${tn}`,
          transactionNumber: inv.invoiceNumber || inv.salesOrderNumber,
          date: inv.date,
          customerName,
          productName,
          taxName: tn,
          taxValue: computedTaxPct,
          source: 'Service Order',
          taxInvoiceNumber: inv.taxInvoiceNumber || '',
          taxAmount: recalculateTax(recalculateBase(inv, taxBase), inv, taxAmount),
          subTotal: recalculateBase(inv, taxBase),
          isPPh,
          pphDirection: isPPh ? 'incoming_reduced' : 'non_pph',
          partyType: 'Pelanggan',
          pphProofFile: isPPh ? (inv.pphProofFile || '') : '',
          pphProofFileName: isPPh ? (inv.pphProofFileName || '') : '',
        });
      }
    }

    // ── Process Vendor Debt PPh (Hutang Vendor — Pembayaran Kita Berkurang) ──
    for (const vInv of vendorPphInvoices as any[]) {
      const pph = vInv.vendorPphReport;
      if (!pph || !pph.enabled || (pph.taxAmount ?? 0) <= 0) continue;

      const tn = pph.taxName || 'PPh';
      const taxAmount = Number(pph.taxAmount) || 0;
      if (!taxSummary[tn]) taxSummary[tn] = 0;
      taxSummary[tn] += taxAmount;

      const vendorName = vInv.vendorId
        ? (vendorNameMap.get(vInv.vendorId.toString()) || 'Vendor')
        : 'Vendor';

      reportData.push({
        id: `${vInv._id.toString()}-vendor-pph`,
        transactionNumber: vInv.invoiceNumber,
        date: pph.taxDate || vInv.date,
        customerName: vendorName,
        productName: vInv.description || 'Hutang Vendor',
        taxName: tn,
        taxValue: Number(pph.taxValue) || 0,
        taxAmount,
        subTotal: Number(pph.taxBase ?? vInv.debt ?? 0),
        source: 'Hutang Vendor',
        taxInvoiceNumber: pph.taxInvoiceNumber || '',
        isPPh: true,
        pphDirection: 'outgoing_reduced',
        partyType: 'Vendor',
        pphProofFile: vInv.pphProofFile || '',
        pphProofFileName: vInv.pphProofFileName || '',
      });
    }

    // Sort combined records by date descending
    reportData.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return NextResponse.json({
      noResult: false,
      message: "Success",
      result: {
        summary: taxSummary,
        data: reportData,
      },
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
