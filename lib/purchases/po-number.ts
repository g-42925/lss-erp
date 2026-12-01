/**
 * Penomoran PR/PO: satu urutan per perusahaan per bulan, format "PO - YYMMnn".
 * Dipakai bersama oleh endpoint pembuatan manual dan endpoint sync offline
 * supaya nomor hasil sinkronisasi sama bentuknya dengan nomor yang dibuat
 * langsung di aplikasi.
 *
 * Urutan disimpan di koleksi counter dan dinaikkan secara atomik, jadi dua
 * permintaan bersamaan tidak mendapat nomor yang sama.
 */

const MAX_SEQUENCE = 99_999

export function purchaseOrderPrefix(date: Date): string {
	const year = String(date.getUTCFullYear()).slice(-2)
	const month = String(date.getUTCMonth() + 1).padStart(2, "0")
	return `PO - ${year}${month}`
}

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function format(prefix: string, seq: number): string {
	return `${prefix}${String(seq).padStart(2, "0")}`
}

/** Nomor tertinggi yang sudah ada, untuk data lama sebelum counter dibuat. */
async function highestExistingSequence(Purchase: any, companyId: any, prefix: string): Promise<number> {
	const rows = await Purchase.find({
		companyId,
		purchaseOrderNumber: { $regex: `^${escapeRegExp(prefix)}` },
	})
		.select("purchaseOrderNumber")
		.lean()

	let max = 0
	for (const row of rows || []) {
		const suffix = String(row?.purchaseOrderNumber || "").slice(prefix.length)
		const value = Number.parseInt(suffix, 10)
		if (Number.isFinite(value) && value > max) max = value
	}
	return max
}

export async function nextPurchaseOrderNumber(
	Purchase: any,
	PoSequence: any,
	companyId: any,
	date: Date = new Date(),
): Promise<string> {
	const prefix = purchaseOrderPrefix(date)

	for (let attempt = 0; attempt < 5; attempt++) {
		const counter = await PoSequence.findOne({ companyId, period: prefix })

		if (!counter) {
			const seed = await highestExistingSequence(Purchase, companyId, prefix)
			try {
				// $setOnInsert: hanya mengisi counter baru; counter yang sudah ada
				// tidak terpengaruh oleh data PR lama.
				await PoSequence.updateOne(
					{ companyId, period: prefix },
					{ $setOnInsert: { seq: seed } },
					{ upsert: true },
				)
			} catch (error: any) {
				if (error?.code !== 11000) throw error
			}
			continue
		}

		const updated = await PoSequence.findOneAndUpdate(
			{ companyId, period: prefix },
			{ $inc: { seq: 1 } },
			{ new: true },
		)
		const seq = Number(updated?.seq) || 0
		if (seq > MAX_SEQUENCE) {
			throw new Error(`Nomor urut PO untuk ${prefix} sudah penuh`)
		}
		return format(prefix, seq)
	}

	throw new Error(`Gagal membuat nomor PO untuk ${prefix}`)
}
