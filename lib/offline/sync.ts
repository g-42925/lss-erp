import {
	deleteOfflinePurchaseRecord,
	listOfflinePurchases,
	putOfflinePurchase,
} from "./db"

/** Tag Background Sync yang dipakai service worker (lihat worker/index.ts). */
export const SYNC_TAG = "lss-erp-purchases-sync"
export const SYNC_ENDPOINT = "/api/web/purchases/sync"

const MAX_ATTEMPTS = 3
const BASE_RETRY_DELAY_MS = 800
const REQUEST_TIMEOUT_MS = 20_000

export type SyncedPurchaseResult = {
	tmpPurchaseOrderNumber?: string
	success: boolean
	alreadySynced?: boolean
	error?: string
	data?: any
}

export type SyncOutcome = {
	syncedCount: number
	failedCount: number
	results: SyncedPurchaseResult[]
	retryable: boolean
	message?: string
}

function wait(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms))
}

/** 408/425/429 dan 5xx boleh dicoba ulang; 4xx lain adalah kesalahan data. */
export function isRetryableStatus(status: number): boolean {
	return status === 408 || status === 425 || status === 429 || status >= 500
}

/** Buang metadata lokal sebelum draft dikirim ke server. */
function toPayload(purchase: any) {
	const { _scope, _syncAttempts, _lastSyncError, _lastSyncAt, ...payload } = purchase
	return payload
}

/** Parse JSON secara aman; tolak halaman error HTML / respons non-JSON. */
export async function parseJsonResponse(
	res: Response,
): Promise<{ body: any; nonJsonError?: string }> {
	const contentType = res.headers.get("content-type") || ""
	if (!contentType.toLowerCase().includes("application/json")) {
		return {
			body: null,
			nonJsonError: `Server mengembalikan respons non-JSON (HTTP ${res.status})`,
		}
	}
	try {
		const body = await res.json()
		return { body }
	} catch {
		return {
			body: null,
			nonJsonError: `Respons JSON dari server tidak valid (HTTP ${res.status})`,
		}
	}
}

function generateFallbackTmpPoNumber(): string {
	const rand = Math.random().toString(36).slice(2, 8).toUpperCase()
	return `TMP-PO-${Date.now()}-${rand}`
}

async function ensureDraftIdempotencyKey(purchase: any): Promise<any> {
	if (purchase?.tmpPurchaseOrderNumber) return purchase
	const withKey = {
		...purchase,
		tmpPurchaseOrderNumber: generateFallbackTmpPoNumber(),
	}
	try {
		await putOfflinePurchase(withKey)
	} catch {
		// Tetap kirim dengan key yang sudah dibuat agar retry tetap idempoten.
	}
	return withKey
}

async function postDrafts(
	purchases: any[],
	masterAccountId: string | undefined,
): Promise<{ ok: boolean; status: number; body: any; nonJsonError?: string }> {
	const controller = new AbortController()
	const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
	try {
		const res = await fetch(SYNC_ENDPOINT, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			credentials: "same-origin",
			signal: controller.signal,
			body: JSON.stringify({
				purchases: purchases.map(toPayload),
				...(masterAccountId ? { masterAccountId } : {}),
			}),
		})

		const { body, nonJsonError } = await parseJsonResponse(res)
		return { ok: res.ok, status: res.status, body, nonJsonError }
	} finally {
		clearTimeout(timer)
	}
}

async function markFailure(purchase: any, error: string): Promise<void> {
	try {
		await putOfflinePurchase({
			...purchase,
			_syncAttempts: (purchase._syncAttempts || 0) + 1,
			_lastSyncError: error.slice(0, 300),
			_lastSyncAt: Date.now(),
		})
	} catch {
		// Metadata percobaan hanya untuk diagnostik; kegagalan menandai tidak
		// boleh menghentikan antrean sinkronisasi.
	}
}

let inFlightPurchasesSync: Promise<SyncOutcome> | null = null

/**
 * Kirim draft offline ke server dengan retry + backoff untuk gangguan jaringan
 * sementara. Draft yang berhasil dihapus dari IndexedDB; yang gagal diberi
 * catatan percobaan terakhir supaya bisa dicoba lagi otomatis.
 */
export async function syncPendingPurchases(options: {
	purchases?: any[]
	masterAccountId?: string
	maxAttempts?: number
} = {}): Promise<SyncOutcome> {
	if (inFlightPurchasesSync) {
		return inFlightPurchasesSync
	}

	const run = (async (): Promise<SyncOutcome> => {
		const rawDrafts = options.purchases ?? (await listOfflinePurchases())
		if (rawDrafts.length === 0) {
			return { syncedCount: 0, failedCount: 0, results: [], retryable: false }
		}

		const drafts = await Promise.all(rawDrafts.map(ensureDraftIdempotencyKey))
		const maxAttempts = Math.max(1, options.maxAttempts ?? MAX_ATTEMPTS)
		let lastStatus = 0
		let lastMessage: string | undefined

		for (let attempt = 1; attempt <= maxAttempts; attempt++) {
			try {
				const { ok, status, body, nonJsonError } = await postDrafts(
					drafts,
					options.masterAccountId,
				)
				lastStatus = status

				// Jaringan bermasalah / server sedang sibuk: tunggu lalu ulangi.
				if (isRetryableStatus(status)) {
					lastMessage = body?.message || nonJsonError || `Server membalas ${status}`
					if (attempt < maxAttempts) {
						await wait(BASE_RETRY_DELAY_MS * 2 ** (attempt - 1))
						continue
					}
					break
				}

				// 401/403/400 atau respons non-JSON/error: draft tidak boleh hilang, biarkan
				// pengguna login ulang atau memperbaiki datanya.
				if (!ok || status >= 400 || !body || body.error === true || !Array.isArray(body.results)) {
					const message =
						body?.message || nonJsonError || `Server membalas ${status}`
					for (const draft of drafts) {
						await markFailure(draft, message)
					}
					return {
						syncedCount: 0,
						failedCount: drafts.length,
						results: [],
						retryable: false,
						message,
					}
				}

				const results: SyncedPurchaseResult[] = Array.isArray(body.results)
					? body.results
					: []
				const successful = results.filter((r) => r.success)
				const failed = results.filter((r) => !r.success)

				for (const item of successful) {
					if (item.tmpPurchaseOrderNumber) {
						await deleteOfflinePurchaseRecord(item.tmpPurchaseOrderNumber)
					}
				}

				const draftByNumber = new Map(
					drafts.map((draft) => [draft.tmpPurchaseOrderNumber, draft]),
				)
				for (const item of failed) {
					const draft = item.tmpPurchaseOrderNumber
						? draftByNumber.get(item.tmpPurchaseOrderNumber)
						: undefined
					if (draft) await markFailure(draft, item.error || "Gagal menyimpan ke server")
				}

				return {
					syncedCount: successful.length,
					failedCount: failed.length,
					results,
					retryable: false,
					message: body.message,
				}
			} catch (error: any) {
				// fetch gagal (offline/timeout): coba lagi selama masih ada jatah.
				lastMessage =
					error?.name === "AbortError"
						? "Waktu tunggu server habis"
						: error?.message || "Tidak dapat menghubungi server"
				if (attempt < maxAttempts) {
					await wait(BASE_RETRY_DELAY_MS * 2 ** (attempt - 1))
					continue
				}
			}
		}

		const message = lastMessage || `Server membalas ${lastStatus || "tanpa status"}`
		for (const draft of drafts) {
			await markFailure(draft, message)
		}
		return {
			syncedCount: 0,
			failedCount: drafts.length,
			results: [],
			retryable: true,
			message,
		}
	})()

	inFlightPurchasesSync = run
	try {
		return await run
	} finally {
		if (inFlightPurchasesSync === run) {
			inFlightPurchasesSync = null
		}
	}
}

/**
 * Minta browser menjalankan sinkronisasi di latar belakang (tetap jalan saat
 * tab ditutup). Butuh service worker aktif + dukungan Background Sync.
 */
export async function registerBackgroundSync(): Promise<boolean> {
	if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return false
	try {
		const registration = await Promise.race([
			navigator.serviceWorker.ready,
			wait(3000).then(() => null),
		])
		const syncManager = (registration as any)?.sync
		if (!syncManager) return false
		await syncManager.register(SYNC_TAG)
		return true
	} catch {
		return false
	}
}
