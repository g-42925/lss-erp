import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";

import Batches from '@/models/Batche'
import Invoice from '@/models/Invoice'

import Order from "@/models/Order"
import Deliverie from '@/models/Deliverie'
import Companie from '@/models/Companie'
import Product from '@/models/Product'
import Reservation from '@/models/Reservation'
import Warehouse from '@/models/Warehouse'
import Purchase from '@/models/Purchase'
import { generateInvoiceNumber } from '@/lib/invoice'
import { generateSalesOrderNumber } from '@/lib/salesOrder'
import mongoose from "mongoose";

export async function GET(request: NextRequest) {
	try {
		await connectToDatabase()
		const url = new URL(request.url)
		const prod = url.searchParams.get("prod")
		if (!prod || !mongoose.Types.ObjectId.isValid(prod)) {
			return NextResponse.json({ noResult: false, message: "invalid product", result: [], error: false })
		}
		const pr = await Product.findById(prod)
		if (!pr) {
			return NextResponse.json({ noResult: false, message: "product not found", result: [], error: false })
		}

		const rawLocId = url.searchParams.get("locationId")
		const locId = rawLocId && rawLocId !== "null" && rawLocId !== "undefined" && mongoose.Types.ObjectId.isValid(rawLocId)
			? rawLocId
			: null

		const inactiveStatuses = new Set(['DEPLETED', 'EXPIRED', 'INACTIVE', 'QUARANTINE', 'REJECTED'])
		const allBatches = await Batches.collection
			.find({ $or: [{ productId: pr._id }, { productId: String(pr._id) }] })
			.sort({ createdAt: 1 })
			.toArray()
		const activeBatches = allBatches
			.map((b: any) => {
				const accumulative = Number(b.accumulative ?? b.qty) || 0
				const outQty = Number(b.outQty) || 0
				const reserved = Number(b.reserved) || 0
				const freeQty = accumulative - outQty - reserved
				return { ...b, accumulative, outQty, reserved, freeQty }
			})
			.filter((b: any) => !inactiveStatuses.has(String(b.status || '').toUpperCase()) && b.freeQty > 0)

		const buildWarehouseResult = (warehouses: any[]) => {
			return warehouses
				.map((w: any) => {
					const whIdStr = String(w._id)
					const whLocStr = String(w.locationId || '')
					const whBatches = activeBatches.filter((b: any) => {
						if (b.warehouseId) return String(b.warehouseId) === whIdStr
						return whLocStr !== '' && String(b.locationId || '') === whLocStr
					})
					const available = whBatches.reduce((sum: number, b: any) => sum + b.freeQty, 0)
					return {
						...w,
						batches: whBatches,
						available,
					}
				})
				.filter((w: any) => w.available > 0)
		}

		const scopedWarehouses = await Warehouse.find(
			locId ? { locationId: new mongoose.Types.ObjectId(locId) } : {}
		).lean() as any[]

		let result = buildWarehouseResult(scopedWarehouses)
		if (locId && result.length === 0) {
			const allWarehouses = await Warehouse.find({}).lean() as any[]
			result = buildWarehouseResult(allWarehouses)
		}

		// Backfill unitCost from Purchase for legacy batches without unitCost
		const poNumbers = Array.from(
			new Set(
				result.flatMap((w: any) =>
					(w.batches || [])
						.filter((b: any) => b.unitCost === undefined || b.unitCost === null)
						.map((b: any) => b.purchaseOrderNumber)
						.filter(Boolean)
				)
			)
		)

		if (poNumbers.length > 0 && pr) {
			const purchases = await Purchase.find({ purchaseOrderNumber: { $in: poNumbers } }).lean() as any[]
			const poMap = new Map(purchases.map((p: any) => [p.purchaseOrderNumber, p]))
			const factor = Number(pr.conversionValue) || 1

			for (const w of result) {
				for (const b of (w.batches || [])) {
					if ((b.unitCost === undefined || b.unitCost === null) && b.purchaseOrderNumber) {
						const po = poMap.get(b.purchaseOrderNumber)
						if (po) {
							let poUnitCost = 0
							if (Array.isArray(po.items) && po.items.length > 0) {
								const itm = po.items.find((i: any) => String(i.productId) === String(pr._id))
								if (itm) {
									const qty = Number(itm.quantity) || 0
									const baseTotal = Number(itm.finalPrice) || (Number(itm.pricePerUnit || 0) * qty)
									poUnitCost = qty > 0 ? baseTotal / qty : (Number(itm.pricePerUnit) || 0)
								}
							} else if ((po.quantity || 0) > 0) {
								const landed = (po.finalPrice || 0) + (po.shippingCost || 0) + (po.taxAmount || 0)
								poUnitCost = landed / po.quantity
							}
							b.unitCost = Math.round(poUnitCost / factor)
						}
					}
				}
			}
		}

		return NextResponse.json({
			noResult: false,
			message: "success",
			result: result,
			error: false
		})
	}
	catch (e: unknown) {
		return NextResponse.json({
			noResult: true,
			message: e instanceof Error ? e.message : String(e),
			result: null,
			error: true
		})
	}
}


export async function POST(request: NextRequest) {

	try {
		await connectToDatabase()
		const now = new Date()
		const params = await request.json()
		const firstProductId = params.cart?.[0]?.productId
		const salesOrderNumber = await generateSalesOrderNumber(
			Order,
			"good",
			"saleDate",
			new Date(),
			firstProductId ? { "cart.productId": firstProductId } : {}
		)
		const company = await Companie.findOne({
			masterAccountId: params.id
		})

		const pickup = new Date(params.pickupDate)

		const normalizedCart = await Promise.all(
			(params.cart || []).map(async (item: any) => {
				const qtyNum = Number(item.qty) || 0
				let unitCost = Number(item.unitCost)
				let isCostOverridden = Boolean(item.isCostOverridden)

				if (!isCostOverridden || Number.isNaN(unitCost)) {
					const prod = await Product.findById(item.productId).lean() as any
					if (prod?.isUncertainCost && !Number.isNaN(unitCost) && item.unitCost !== undefined) {
						isCostOverridden = true
					} else if (prod) {
						const activeBatches = await Batches.find({ productId: prod._id, status: 'ACTIVE' }).lean()
						const remain = activeBatches.reduce((sum: number, b: any) => sum + ((b.accumulative || 0) - (b.outQty || 0)), 0)
						unitCost = remain > 0 && prod.stockValue
							? Math.round(prod.stockValue / remain)
							: Math.round(prod.unitCostStock || 0)
						isCostOverridden = false
					} else {
						unitCost = Number.isNaN(unitCost) ? 0 : unitCost
					}
				}

				return {
					...item,
					unitCost,
					totalCost: unitCost * qtyNum,
					isCostOverridden,
				}
			})
		)

		const result = await Order.create({
			companyId: company._id,
			salesOrderNumber: salesOrderNumber,
			cart: normalizedCart, // product id, qty, price, unitCost, totalCost, isCostOverridden
			customCustomer: params.customCustomer,
			productType: 'good',
			type: 'direct',
			discountType: params.discountType,
			discountValue: params.discountValue,
			taxValue: params.tax,
			taxes: params.taxes,
			saleDate: new Date(),
			payTerm: new Date(params.payTerm),
			pickupDate: new Date(params.pickupDate),
			total: params.total,
			createdBy: params.userId
		})

		const paid = params.debt === 'yes' ? false : true

		const invoiceDate = Number.isNaN(pickup.getTime()) ? now : pickup
		const invoiceNumber = await generateInvoiceNumber(
			company._id,
			company.invoiceCode,
			invoiceDate,
			"product"
		)

		const status = pickup.toLocaleDateString() === now.toLocaleDateString() ? 'active' : 'draft'

		await Invoice.create({
			status: status,
			companyId: company._id,
			invoiceNumber: invoiceNumber,
			invoiceType: 'product',
			salesOrderId: result._id,
			salesOrderNumber: result.salesOrderNumber,
			payAmount: params.payAmount,
			date: invoiceDate,
			paid: paid,
			paymentHistory: [
				{
					amount: params.payAmount,
					method: params.paymentMethod,
					date: new Date()
				}
			],
			snapshot: {
				order: result.toObject()
			}
		})

		// ─── Kelola stock berdasarkan pickup date ────────────────────────
		// Bandingkan tanggal saja (strip waktu) agar pickup "hari ini" = deduct langsung
		const pickupDay = new Date(pickup.getFullYear(), pickup.getMonth(), pickup.getDate())
		const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())

		if (pickupDay > today) {
			// Pickup di masa depan → reservasi (tahan stock, jangan potong outQty)
			for (const item of params.cart) {
				const productObjId = new mongoose.Types.ObjectId(item.productId)
				const warehouseObjId = item.warehouseId
					? new mongoose.Types.ObjectId(item.warehouseId)
					: null

				const batchQuery: Record<string, unknown> = {
					productId: productObjId,
					status: 'ACTIVE',
				}
				if (warehouseObjId) batchQuery.warehouseId = warehouseObjId
				if (Array.isArray(item.batchIds) && item.batchIds.length > 0) {
					batchQuery._id = { $in: item.batchIds.map((bid: any) => new mongoose.Types.ObjectId(bid.toString())) }
				} else if (item.batchId) {
					batchQuery._id = new mongoose.Types.ObjectId(item.batchId.toString())
				}

				const batchList = await Batches.find(batchQuery).sort({ createdAt: 1 })

				let remainingToReserve = Number(item.qty)
				for (const batch of batchList) {
					if (remainingToReserve <= 0) break
					const freeQty = batch.accumulative - batch.outQty - (batch.reserved || 0)
					if (freeQty <= 0) continue
					const toReserve = Math.min(freeQty, remainingToReserve)

					await Batches.findByIdAndUpdate(batch._id, { $inc: { reserved: toReserve } })
					await Reservation.create({
						batchId: batch._id,
						salesOrderNumber: salesOrderNumber,
						salesOrderId: result._id,
						productId: productObjId,
						warehouseId: warehouseObjId,
						qty: toReserve,
						pickupDate: pickup,
						status: 'ACTIVE',
					})
					remainingToReserve -= toReserve
				}
			}
		}
		else {
			// Pickup hari ini atau sudah lewat → langsung potong stock (deduct outQty)
			const deliveryItems: Array<{ productId: mongoose.Types.ObjectId; qty: number; batchNumber: string; locationId: mongoose.Types.ObjectId }> = []
			for (const item of params.cart) {
				const productObjId = new mongoose.Types.ObjectId(item.productId)
				const warehouseObjId = item.warehouseId
					? new mongoose.Types.ObjectId(item.warehouseId)
					: null

				const batchQuery: Record<string, unknown> = {
					productId: productObjId,
					status: 'ACTIVE',
				}
				if (warehouseObjId) batchQuery.warehouseId = warehouseObjId
				if (Array.isArray(item.batchIds) && item.batchIds.length > 0) {
					batchQuery._id = { $in: item.batchIds.map((bid: any) => new mongoose.Types.ObjectId(bid.toString())) }
				} else if (item.batchId) {
					batchQuery._id = new mongoose.Types.ObjectId(item.batchId.toString())
				}

				const batchList = await Batches.find(batchQuery).sort({ createdAt: 1 })

				let remainingToDeduct = Number(item.qty)
				for (const batch of batchList) {
					if (remainingToDeduct <= 0) break
					const freeQty = batch.accumulative - batch.outQty - (batch.reserved || 0)
					if (freeQty <= 0) continue
					const toDeduct = Math.min(freeQty, remainingToDeduct)

					// Potong outQty langsung
					await Batches.findByIdAndUpdate(batch._id, { $inc: { outQty: toDeduct } })

					// Tandai sebagai IMMEDIATE agar delivery tidak double-deduct
					await Reservation.create({
						batchId: batch._id,
						salesOrderNumber: salesOrderNumber,
						salesOrderId: result._id,
						productId: productObjId,
						warehouseId: warehouseObjId,
						qty: toDeduct,
						pickupDate: null,
						status: 'IMMEDIATE',
					})

					// Kumpulkan item ke delivery log
					deliveryItems.push({
						productId: productObjId,
						qty: toDeduct,
						batchNumber: batch.batchNumber,
						locationId: batch.locationId || warehouseObjId || batch.warehouseId,
					})

					remainingToDeduct -= toDeduct
				}
			}

			// Buat satu Deliverie document sebagai shipping log
			if (deliveryItems.length > 0) {
				await Deliverie.create({
					companyId: company._id,
					salesOrderNumber,
					deliveryNumber: `D-${String(Date.now()).slice(-5)}`,
					items: deliveryItems,
					date: new Date(),
					createdBy: params.userId ? new mongoose.Types.ObjectId(params.userId.toString()) : null,
					editable: false
				})
			}
		}
		// ─────────────────────────────────────────────────────────────

		return NextResponse.json({
			noResult: false,
			message: "success",
			result: result,
			error: false
		})
	}
	catch (e: unknown) {
		return NextResponse.json({
			noResult: true,
			message: e instanceof Error ? e.message : String(e),
			result: null,
			error: true
		})
	}
}