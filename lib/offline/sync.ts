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

async function postDrafts(
	purchases: any[],
	masterAccountId: string | undefined,
): Promise<{ status: number; body: any }> {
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

		let body: any = null
		try {
			body = await res.json()
		} catch {
			body = null
		}
		return { status: res.status, body }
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
	const drafts = options.purchases ?? (await listOfflinePurchases())
	if (drafts.length === 0) {
		return { syncedCount: 0, failedCount: 0, results: [], retryable: false }
	}

	const maxAttempts = Math.max(1, options.maxAttempts ?? MAX_ATTEMPTS)
	let lastStatus = 0
	let lastMessage: string | undefined

	for (let attempt = 1; attempt <= maxAttempts; attempt++) {
		try {
			const { status, body } = await postDrafts(drafts, options.masterAccountId)
			lastStatus = status

			// Jaringan bermasalah / server sedang sibuk: tunggu lalu ulangi.
			if (isRetryableStatus(status)) {
				lastMessage = body?.message || `Server membalas ${status}`
				if (attempt < maxAttempts) {
					await wait(BASE_RETRY_DELAY_MS * 2 ** (attempt - 1))
					continue
				}
				break
			}

			// 401/403/400: draft tidak boleh hilang, biarkan pengguna login ulang
			// atau memperbaiki datanya.
			if (status >= 400 || !body) {
				const message = body?.message || `Server membalas ${status}`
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

			const results: SyncedPurchaseResult[] = Array.isArray(body.results) ? body.results : []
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
