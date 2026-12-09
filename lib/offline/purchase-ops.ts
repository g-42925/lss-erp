import {
	deleteOfflinePurchaseOp,
	listOfflinePurchaseOps,
	putOfflinePurchaseOp,
} from "./db"
import { isRetryableStatus, parseJsonResponse } from "./sync"

/** Endpoint PUT yang menangani edit/approve/reject/void/order PR. */
export const PURCHASE_OP_ENDPOINT = "/api/web/purchases"

const MAX_ATTEMPTS = 3
const BASE_RETRY_DELAY_MS = 800
const REQUEST_TIMEOUT_MS = 20_000

export type PurchaseOpType = "edit" | "approve" | "reject" | "void" | "order"

export type PurchaseOpOutcome = {
	syncedCount: number
	failedCount: number
	retryable: boolean
	message?: string
}

const OP_LABEL: Record<PurchaseOpType, string> = {
	edit: "Edit PR",
	approve: "Approve PR",
	reject: "Reject PR",
	void: "Void PR",
	order: "Order (PO)",
}

export function purchaseOpLabel(type: string): string {
	return OP_LABEL[type as PurchaseOpType] || type
}

function wait(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms))
}

function newOpId(): string {
	const cryptoApi = typeof crypto !== "undefined" ? crypto : undefined
	if (cryptoApi?.randomUUID) return cryptoApi.randomUUID()
	return `op-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export type PurchaseOpInput = {
	type: PurchaseOpType
	purchaseId: string
	/** Body PUT apa adanya (berisi action/status dan field yang diubah). */
	payload: Record<string, any>
	label?: string
}

/**
 * Simpan aksi PR yang dilakukan saat offline. Urutan antrean dipertahankan
 * supaya approve/order tidak mendahului edit.
 */
export async function queuePurchaseOperation(input: PurchaseOpInput): Promise<string> {
	const opId = newOpId()
	await putOfflinePurchaseOp({
		opId,
		type: input.type,
		purchaseId: input.purchaseId,
		label: input.label || purchaseOpLabel(input.type),
		payload: input.payload,
		_queuedAt: Date.now(),
	})
	return opId
}

async function postOperation(op: any): Promise<{ ok: boolean; status: number; body: any; nonJsonError?: string }> {
	const controller = new AbortController()
	const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
	try {
		const res = await fetch(PURCHASE_OP_ENDPOINT, {
			method: "PUT",
			credentials: "same-origin",
			headers: { "Content-Type": "application/json" },
			signal: controller.signal,
			body: JSON.stringify({ ...op.payload, clientOpId: op.opId }),
		})
		const { body, nonJsonError } = await parseJsonResponse(res)
		return { ok: res.ok, status: res.status, body, nonJsonError }
	} finally {
		clearTimeout(timer)
	}
}

async function markFailure(op: any, error: string): Promise<void> {
	try {
		await putOfflinePurchaseOp({
			...op,
			_syncAttempts: (op._syncAttempts || 0) + 1,
			_lastSyncError: String(error || "Gagal menerapkan aksi").slice(0, 300),
			_lastSyncAt: Date.now(),
		})
	} catch {
		// Diagnostik saja; jangan hentikan antrean.
	}
}

let inFlightOpsSync: Promise<PurchaseOpOutcome> | null = null

/**
 * Kirim ulang aksi offline sesuai urutan antrean. Kalau satu aksi gagal
 * permanen (4xx), aksi berikutnya untuk PR yang sama ditahan agar urutan
 * edit → approve → order tidak rusak; PR lain tetap diproses.
 */
export async function syncPendingPurchaseOperations(options: {
	operations?: any[]
	maxAttempts?: number
} = {}): Promise<PurchaseOpOutcome> {
	if (inFlightOpsSync) {
		return inFlightOpsSync
	}

	const run = (async (): Promise<PurchaseOpOutcome> => {
		const queued = options.operations ?? (await listOfflinePurchaseOps())
		if (queued.length === 0) {
			return { syncedCount: 0, failedCount: 0, retryable: false }
		}

		const maxAttempts = Math.max(1, options.maxAttempts ?? MAX_ATTEMPTS)
		const blockedPurchases = new Set<string>()
		let syncedCount = 0
		let failedCount = 0
		let lastMessage: string | undefined
		let sawRetryableFailure = false
		let networkFailure = false

		for (const op of queued) {
			if (blockedPurchases.has(String(op.purchaseId))) {
				failedCount++
				continue
			}

			let applied = false
			for (let attempt = 1; attempt <= maxAttempts; attempt++) {
				try {
					const { ok, status, body, nonJsonError } = await postOperation(op)

					if (isRetryableStatus(status)) {
						lastMessage = body?.message || nonJsonError || `Server membalas ${status}`
						if (attempt < maxAttempts) {
							await wait(BASE_RETRY_DELAY_MS * 2 ** (attempt - 1))
							continue
						}
						networkFailure = true
						break
					}

					if (!ok || status >= 400 || body?.error || nonJsonError) {
						const message =
							body?.message || nonJsonError || `Server membalas ${status}`
						await markFailure(op, message)
						lastMessage = message
						blockedPurchases.add(String(op.purchaseId))
						failedCount++
						applied = true
						break
					}

					await deleteOfflinePurchaseOp(op.opId)
					syncedCount++
					applied = true
					break
				} catch (error: any) {
					lastMessage =
						error?.name === "AbortError"
							? "Waktu tunggu server habis"
							: error?.message || "Tidak dapat menghubungi server"
					if (attempt < maxAttempts) {
						await wait(BASE_RETRY_DELAY_MS * 2 ** (attempt - 1))
						continue
					}
					networkFailure = true
					break
				}
			}

			if (!applied) break
		}

		if (networkFailure) sawRetryableFailure = true

		const remaining = await listOfflinePurchaseOps().catch(() => [])
		const unsentNetwork = networkFailure ? remaining.filter((op: any) => !op._syncAttempts) : []

		return {
			syncedCount,
			failedCount: Math.max(failedCount, 0) + unsentNetwork.length,
			retryable: sawRetryableFailure,
			message: lastMessage,
		}
	})()

	inFlightOpsSync = run
	try {
		return await run
	} finally {
		if (inFlightOpsSync === run) {
			inFlightOpsSync = null
		}
	}
}
