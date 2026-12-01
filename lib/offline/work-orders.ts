import {
	deleteOfflineWorkOrderRecord,
	listOfflineWorkOrders,
	putOfflineWorkOrder,
} from "./db"
import { isRetryableStatus } from "./sync"

/** Endpoint work order yang sudah ada (multipart, satu work order per request). */
export const WORK_ORDER_ENDPOINT = "/api/web/work-orders"
/** Tag Background Sync untuk antrean work order (lihat worker/index.ts). */
export const WORK_ORDER_SYNC_TAG = "lss-erp-work-orders-sync"

const MAX_ATTEMPTS = 3
const BASE_RETRY_DELAY_MS = 800
const REQUEST_TIMEOUT_MS = 20_000

export type WorkOrderSyncOutcome = {
	syncedCount: number
	failedCount: number
	retryable: boolean
	message?: string
}

function wait(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms))
}

function newClientRequestId(): string {
	const cryptoApi = typeof crypto !== "undefined" ? crypto : undefined
	if (cryptoApi?.randomUUID) return cryptoApi.randomUUID()
	return `wo-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export type OfflineWorkOrderInput = {
	taskName: string
	description: string
	startTime: string
	endTime: string
	assignedTo: string
	email?: string
	masterAccountId?: string
	attachment?: { name: string; type: string; blob: Blob } | null
}

/**
 * Simpan work order yang dibuat saat offline ke IndexedDB. `clientRequestId`
 * ikut dikirim ke server supaya percobaan ulang tidak membuat duplikat.
 */
export async function queueOfflineWorkOrder(input: OfflineWorkOrderInput): Promise<string> {
	const clientRequestId = newClientRequestId()
	await putOfflineWorkOrder({
		clientRequestId,
		taskName: input.taskName,
		description: input.description,
		startTime: input.startTime,
		endTime: input.endTime,
		assignedTo: input.assignedTo,
		email: input.email || "",
		masterAccountId: input.masterAccountId || "",
		attachment: input.attachment || null,
		_queuedAt: Date.now(),
	})
	return clientRequestId
}

function buildFormData(record: any): FormData {
	const formData = new FormData()
	formData.append("taskName", record.taskName || "")
	formData.append("description", record.description || "")
	formData.append("startTime", record.startTime || "")
	formData.append("endTime", record.endTime || "")
	formData.append("assignedTo", record.assignedTo || "")
	formData.append("email", record.email || "")
	formData.append("masterAccountId", record.masterAccountId || "")
	formData.append("clientRequestId", record.clientRequestId || "")
	if (record.attachment?.blob) {
		formData.append("attachment", record.attachment.blob, record.attachment.name || "attachment")
		formData.append("attachmentName", record.attachment.name || "attachment")
	}
	return formData
}

async function postWorkOrder(
	record: any,
): Promise<{ status: number; body: any }> {
	const controller = new AbortController()
	const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
	try {
		const res = await fetch(WORK_ORDER_ENDPOINT, {
			method: "POST",
			credentials: "same-origin",
			signal: controller.signal,
			body: buildFormData(record),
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

async function markFailure(record: any, error: string): Promise<void> {
	try {
		await putOfflineWorkOrder({
			...record,
			_syncAttempts: (record._syncAttempts || 0) + 1,
			_lastSyncError: String(error || "Gagal menyinkronkan work order").slice(0, 300),
			_lastSyncAt: Date.now(),
		})
	} catch {
		// Catatan percobaan hanya untuk diagnostik; jangan hentikan antrean.
	}
}

/**
 * Kirim antrean work order offline. Gangguan jaringan/5xx dicoba ulang dengan
 * backoff yang sama seperti draft pembelian; 4xx tidak diulang dan antrean
 * dipertahankan supaya bisa diperbaiki manual.
 */
export async function syncPendingWorkOrders(options: {
	workOrders?: any[]
	maxAttempts?: number
} = {}): Promise<WorkOrderSyncOutcome> {
	const pending = options.workOrders ?? (await listOfflineWorkOrders())
	if (pending.length === 0) {
		return { syncedCount: 0, failedCount: 0, retryable: false }
	}

	const maxAttempts = Math.max(1, options.maxAttempts ?? MAX_ATTEMPTS)
	let syncedCount = 0
	let failedCount = 0
	let lastMessage: string | undefined
	let sawRetryableFailure = false

	for (let attempt = 1; attempt <= maxAttempts; attempt++) {
		let networkFailure = false

		for (const record of pending) {
			try {
				const { status, body } = await postWorkOrder(record)

				if (isRetryableStatus(status)) {
					networkFailure = true
					lastMessage = body?.message || `Server membalas ${status}`
					continue
				}

				// Route mengembalikan 200 dengan error:true kalau penyimpanan gagal.
				if (status >= 400 || !body || body.error) {
					const message = body?.message || `Server membalas ${status}`
					await markFailure(record, message)
					failedCount++
					lastMessage = message
					continue
				}

				await deleteOfflineWorkOrderRecord(record.clientRequestId)
				syncedCount++
			} catch (error: any) {
				networkFailure = true
				lastMessage =
					error?.name === "AbortError"
						? "Waktu tunggu server habis"
						: error?.message || "Tidak dapat menghubungi server"
			}
		}

		if (!networkFailure) {
			return { syncedCount, failedCount, retryable: false, message: lastMessage }
		}

		sawRetryableFailure = true
		if (attempt < maxAttempts) {
			await wait(BASE_RETRY_DELAY_MS * 2 ** (attempt - 1))
		}
	}

	const unsent = await listOfflineWorkOrders().catch(() => [])
	for (const record of unsent) {
		await markFailure(record, lastMessage || "Server tidak merespons")
	}

	return {
		syncedCount,
		failedCount: failedCount + unsent.length,
		retryable: sawRetryableFailure,
		message: lastMessage,
	}
}

/** Minta browser menyinkronkan antrean work order di latar belakang. */
export async function registerWorkOrderBackgroundSync(): Promise<boolean> {
	if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return false
	try {
		const registration = await Promise.race([
			navigator.serviceWorker.ready,
			wait(3000).then(() => null),
		])
		const syncManager = (registration as any)?.sync
		if (!syncManager) return false
		await syncManager.register(WORK_ORDER_SYNC_TAG)
		return true
	} catch {
		return false
	}
}
