import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";

import RefundLog from '@/models/RefundLog';
import Order from '@/models/Order';
import Deliverie from '@/models/Deliverie';
import Batches from '@/models/Batche';
import Product from '@/models/Product';
import Warehouse from '@/models/Warehouse';
import Companie from '@/models/Companie';
import InboundLog from '@/models/InboundLog';
import ExitLog from '@/models/ExitLog';
import OutboundLog from '@/models/OutboundLog';
import User from '@/models/User';
import Cashflow from '@/models/Cashflow';
import BankAccount from '@/models/BankAccount';
import mongoose from "mongoose";

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();

    const url = new URL(request.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: true, message: "Company ID is required", noResult: true, result: null });
    }

    const company = await Companie.findOne({ masterAccountId: id });
    if (!company) {
      return NextResponse.json({ error: true, message: "Company not found", noResult: true, result: null });
    }

    // Default to populate if needed
    const refunds = await RefundLog.find({ companyId: company._id })
      .populate('salesOrderId')
      .populate('productId')
      .populate('warehouseId')
      .sort({ createdAt: -1 });

    return NextResponse.json({
      noResult: false,
      message: "",
      result: refunds,
      error: false
    });
  } catch (e: unknown) {
    return NextResponse.json({
      noResult: true,
      message: (e as Error).message,
      result: null,
      error: true
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectToDatabase();
    const params = await request.json();

    if (!params.approvalCode) {
      return NextResponse.json({ error: true, message: "Kode approval diperlukan untuk melakukan refund" });
    }

    const approver = await User.findOne({ approvalCode: params.approvalCode });
    if (!approver) {
      return NextResponse.json({ error: true, message: "Kode approval tidak valid" });
    }

    // We expect companyId, orderId, productId, warehouseId, qty, refundAmount
    const order = await Order.findById(params.orderId);
    if (!order) {
      return NextResponse.json({ error: true, message: "Order not found" });
    }

    const product = await Product.findById(params.productId);
    if (!product) {
      return NextResponse.json({ error: true, message: "Product not found" });
    }

    const returnQty = Number(params.qty);
    if (!Number.isFinite(returnQty) || returnQty <= 0) {
      return NextResponse.json({ error: true, message: "Jumlah retur tidak valid" });
    }

    // Sold/delivered qty for this product on this order (aggregate all non-void deliveries)
    const deliveries = await Deliverie.find({
      companyId: order.companyId,
      salesOrderNumber: order.salesOrderNumber,
      void: { $ne: true }
    });
    const deliveredQty = deliveries.reduce((sum, d) => {
      const item = (d.items || []).find(
        (i: any) => i.productId?.toString() === params.productId?.toString()
      );
      return sum + (item ? Number(item.qty) || 0 : 0);
    }, 0);

    // Qty already returned/refunded for this order + product
    const previousReturns = await RefundLog.find({
      salesOrderId: order._id,
      productId: params.productId
    });
    const alreadyReturnedQty = previousReturns.reduce((sum, r) => sum + (r.qty || 0), 0);

    const availableQty = deliveredQty - alreadyReturnedQty;
    if (deliveredQty <= 0) {
      return NextResponse.json({ error: true, message: "Produk ini tidak ada di pengiriman order" });
    }
    if (returnQty > availableQty) {
      return NextResponse.json({
        error: true,
        message: `Jumlah retur melebihi sisa yang bisa diretur. Dikirim: ${deliveredQty}, sudah diretur: ${alreadyReturnedQty}, sisa: ${availableQty}`
      });
    }

    if (params.refundAmount === undefined || Number(params.refundAmount) <= 0) {
      return NextResponse.json({ error: true, message: "Nilai refund tidak valid" });
    }

    const REASONS = ['defective', 'wrong_item', 'damaged', 'expired', 'changed_mind', 'other'];
    if (!params.reason || !REASONS.includes(params.reason)) {
      return NextResponse.json({ error: true, message: "Alasan retur wajib dipilih" });
    }

    let calculatedUnitCost = 0;
    const [_productAgg] = await Product.aggregate([
      { $match: { _id: product._id } },
      {
        $lookup: {
          from: "batches",
          localField: "_id",
          foreignField: "productId",
          as: "batches",
          pipeline: [{ $match: { $expr: { $and: [{ $eq: ["$status", "ACTIVE"] }] } } }]
        }
      },
      { $unwind: { path: "$batches", preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: "$_id",
          doc: { $first: "$$ROOT" },
          accumulative: { $sum: "$batches.accumulative" },
          out: { $sum: "$batches.outQty" }
        }
      },
      { $addFields: { remain: { $subtract: ["$accumulative", "$out"] } } },
      {
        $lookup: {
          from: "allocations",
          localField: "_id",
          foreignField: "productId",
          as: "allocations"
        }
      },
      {
        $addFields: {
          allocated: { $sum: { $map: { input: "$allocations", as: "a", in: "$$a.qty" } } }
        }
      }
    ]);

    if (_productAgg) {
      const totalQty = Math.max(1, (_productAgg.remain || 0) + (_productAgg.allocated || 0));
      calculatedUnitCost = Math.round((_productAgg.doc?.stockValue || 0) / totalQty);
    }

    const paymentMethod = params.paymentMethod === 'Bank' ? 'Bank' : 'Cash';
    let bankAccountId: mongoose.Types.ObjectId | undefined;
    if (paymentMethod === 'Bank') {
      if (!params.bankAccountId || !mongoose.isValidObjectId(params.bankAccountId)) {
        return NextResponse.json({ error: true, message: "Rekening bank wajib dipilih untuk refund via bank" });
      }
      const bankAccount = await BankAccount.findOne({ _id: params.bankAccountId, companyId: order.companyId });
      if (!bankAccount) {
        return NextResponse.json({ error: true, message: "Rekening bank tidak ditemukan" });
      }
      bankAccountId = bankAccount._id;
    }

    const refundAmount = Number(params.refundAmount);

    const refund = await RefundLog.create({
      companyId: order.companyId,
      salesOrderId: order._id,
      salesOrderNumber: order.salesOrderNumber,
      productId: params.productId,
      warehouseId: params.warehouseId,
      qty: params.qty,
      refundAmount: params.refundAmount,
      reason: params.reason,
      reasonNote: params.reasonNote || '',
      status: 'refunded',
      unitCost: calculatedUnitCost,
      createdAt: new Date(),
      createdByUserId: params.creatorId ? new mongoose.Types.ObjectId(params.creatorId) : undefined,
      createdByName: params.creatorName || undefined,
      approvedByUserId: approver._id,
      approvedByName: approver.name,
    });

    // Refund happens after the invoice was issued and paid, so the invoice is left untouched.

    // Record the money returned to the customer as an outgoing cashflow
    const company = await Companie.findById(order.companyId).select('name').lean() as { name?: string } | null;
    const customer = order.customerId
      ? await mongoose.model('Customer').findById(order.customerId).select('name bussinessName').lean() as { name?: string; bussinessName?: string } | null
      : null;
    const customerName = order.customCustomer?.name || customer?.name || customer?.bussinessName || 'Customer';
    const cashflow = await Cashflow.create({
      companyId: order.companyId,
      bankAccountId,
      accountType: paymentMethod,
      type: 'out',
      amount: refundAmount,
      reference: `Refund ${order.salesOrderNumber}${params.reasonNote ? ` - ${params.reasonNote}` : ''}`,
      date: new Date(),
      recordedBy: approver._id,
      from: company?.name || 'Company',
      to: customerName,
      source: 'Refund',
    });
    await RefundLog.findByIdAndUpdate(refund._id, { cashflowId: cashflow._id });

    return NextResponse.json({
      noResult: false,
      message: "succesfully returned product",
      result: refund,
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

export async function PUT(request: NextRequest) {
  try {
    await connectToDatabase();
    const params = await request.json();

    if (!params.id) {
      return NextResponse.json({ error: true, message: "RefundLog ID is required" });
    }

    const refund = await RefundLog.findById(params.id);
    if (!refund) {
      return NextResponse.json({ error: true, message: "Refund record not found" });
    }

    if (refund.status === 'stored_back' || refund.status === 'resolved') {
      return NextResponse.json({ error: true, message: "Already fully processed" });
    }

    // Determine how many have already been processed
    const alreadyStored = refund.storedBackQty || 0;
    const alreadyExited = refund.exitedQty || 0;
    const remaining = refund.qty - alreadyStored - alreadyExited;

    if (remaining <= 0) {
      return NextResponse.json({ error: true, message: "No remaining quantity to process" });
    }

    // Qty to process this time
    const qtyToProcess = params.qty ? Number(params.qty) : remaining;

    if (isNaN(qtyToProcess) || qtyToProcess <= 0) {
      return NextResponse.json({ error: true, message: "Invalid quantity" });
    }

    if (qtyToProcess > remaining) {
      return NextResponse.json({
        error: true,
        message: `Cannot process ${qtyToProcess}. Only ${remaining} remaining.`
      });
    }

    const product = await Product.findById(refund.productId);
    let effectiveQty = qtyToProcess;
    if (product && product.conversionType === 'value' && product.conversionValue) {
      effectiveQty = qtyToProcess * product.conversionValue;
    }

    if (params.action === 'exit') {
      if (!params.reason) {
        return NextResponse.json({ error: true, message: "Reason is required for exit" });
      }

      if (!params.approvalCode) {
        return NextResponse.json({ error: true, message: "Kode approval diperlukan untuk exit" });
      }

      const approver = await User.findOne({ approvalCode: params.approvalCode });
      if (!approver) {
        return NextResponse.json({ error: true, message: "Kode approval tidak valid" });
      }

      await ExitLog.create({
        companyId: refund.companyId,
        warehouseId: refund.warehouseId,
        productId: refund.productId,
        qty: effectiveQty,
        reason: params.reason,
        note: params.note || `Refund exit from Order: ${refund.salesOrderNumber}`,
        createdByUserId: params.userId ? new mongoose.Types.ObjectId(params.userId) : undefined,
        createdByName: params.userName || undefined,
        approvedByUserId: approver._id,
        approvedByName: approver.name,
      });

      await OutboundLog.create({
        warehouseId: refund.warehouseId,
        productId: refund.productId,
        quantity: effectiveQty,
        date: new Date()
      });

      const newExited = alreadyExited + qtyToProcess;
      refund.exitedQty = newExited;

      if (alreadyStored + newExited >= refund.qty) {
        refund.status = 'resolved';
      }

      await refund.save();

      return NextResponse.json({
        noResult: false,
        message: alreadyStored + newExited >= refund.qty
          ? "Fully processed"
          : `Exited ${qtyToProcess} unit(s). ${refund.qty - alreadyStored - newExited} remaining.`,
        result: refund,
        error: false
      });
    }

    if (!refund.warehouseId) {
      return NextResponse.json({ error: true, message: "No warehouse associated with this refund. Please adjust stock manually." });
    }

    const warehouse = await Warehouse.findById(refund.warehouseId);

    // Build batch data — only include locationId if it is actually present
    const batchData: Record<string, unknown> = {
      warehouseId: refund.warehouseId,
      productId: refund.productId,
      qty: effectiveQty,
      accumulative: effectiveQty,
      outQty: 0,
      reserved: 0,
      batchNumber: `RFND-${String(Date.now()).slice(-5)}`,
      status: 'ACTIVE',
      createdAt: new Date(),
      note: `Refund store-back from Order: ${refund.salesOrderNumber} (${qtyToProcess} of ${refund.qty})`
    };


    // Only attach locationId when the warehouse provides one
    const locationId = warehouse?.locationId ?? null;
    if (locationId) {
      batchData.locationId = locationId;
    }

    // Store back into warehouse (create a new batch)
    await Batches.create(batchData);

    await InboundLog.create({
      warehouseId: refund.warehouseId,
      productId: refund.productId,
      quantity: effectiveQty,
      date: new Date(),
    });

    if (refund.unitCost && !isNaN(refund.unitCost)) {
      await Product.findByIdAndUpdate(
        refund.productId,
        { $inc: { stockValue: Math.round(refund.unitCost * effectiveQty) } }
      );
    }

    // Update the refund log
    const newStored = alreadyStored + qtyToProcess;
    refund.storedBackQty = newStored;
    refund.storedBackAt = new Date();
    // Only mark fully done when all qty is stored back
    if (newStored + alreadyExited >= refund.qty) {
      refund.status = 'resolved';
    }

    await refund.save();

    return NextResponse.json({
      noResult: false,
      message: newStored + alreadyExited >= refund.qty
        ? "Fully stored back to warehouse"
        : `Stored back ${qtyToProcess} unit(s). ${refund.qty - newStored - alreadyExited} remaining.`,
      result: refund,
      error: false
    });
  }
  catch (e: unknown) {
    return NextResponse.json({
      noResult: true,
      message: (e as Error).message,
      result: null,
      error: true
    });
  }
}
