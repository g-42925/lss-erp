/*
 * Custom service worker next-pwa (customWorkerSrc default: "worker").
 * Menangani Background Sync: draft pembelian yang tersimpan di IndexedDB
 * dikirim ke server walaupun tab aplikasi sudah ditutup.
 */
const ctx: any = self

const SYNC_TAG = "lss-erp-purchases-sync"
const WORK_ORDER_SYNC_TAG = "lss-erp-work-orders-sync"
const DB_NAME = "lss-erp"
const STORE = "purchases"
const WORK_ORDER_STORE = "workOrders"
const PURCHASE_OP_STORE = "purchaseOps"
const ENDPOINT = "/api/web/purchases/sync"
const WORK_ORDER_ENDPOINT = "/api/web/work-orders"
const PURCHASE_OP_ENDPOINT = "/api/web/purchases"

function openDatabase(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		// Versi dan skema disamakan dengan lib/offline/db.ts supaya DB yang belum
		// pernah dibuka halaman tetap kompatibel saat dibuat dari service worker.
		const request = indexedDB.open(DB_NAME, 5)
		request.onupgradeneeded = () => {
			const db = request.result
			if (!db.objectStoreNames.contains("invItems")) {
				db.createObjectStore("invItems", { keyPath: ["_scope", "_id"] })
			}
			if (!db.objectStoreNames.contains("assets")) {
				db.createObjectStore("assets", { keyPath: ["_scope", "_id"] })
			}
			if (!db.objectStoreNames.contains(STORE)) {
				db.createObjectStore(STORE, { keyPath: ["_scope", "tmpPurchaseOrderNumber"] })
			}
			if (!db.objectStoreNames.contains(WORK_ORDER_STORE)) {
				db.createObjectStore(WORK_ORDER_STORE, { keyPath: ["_scope", "clientRequestId"] })
			}
			if (!db.objectStoreNames.contains("employees")) {
				db.createObjectStore("employees", { keyPath: ["_scope", "_id"] })
			}
			if (!db.objectStoreNames.contains("purchaseOps")) {
				db.createObjectStore("purchaseOps", { keyPath: ["_scope", "opId"] })
			}
		}
		request.onsuccess = () => resolve(request.result)
		request.onerror = () => reject(request.error)
	})
}

function readDrafts(db: IDBDatabase): Promise<any[]> {
	return new Promise((resolve, reject) => {
		const request = db.transaction(STORE, "readonly").objectStore(STORE).getAll()
		request.onsuccess = () => resolve((request.result as any[]) || [])
		request.onerror = () => reject(request.error)
	})
}

function applyResults(
	db: IDBDatabase,
	drafts: any[],
	results: any[],
	fallbackError?: string,
): Promise<void> {
	return new Promise((resolve, reject) => {
		const tx = db.transaction(STORE, "readwrite")
		const store = tx.objectStore(STORE)
		const byNumber = new Map(drafts.map((draft) => [draft.tmpPurchaseOrderNumber, draft]))

		for (const result of results) {
			const draft = byNumber.get(result?.tmpPurchaseOrderNumber)
			if (!draft) continue
			const key = [draft._scope, draft.tmpPurchaseOrderNumber]
			if (result.success) {
				store.delete(key)
			} else {
				store.put({
					...draft,
					_syncAttempts: (draft._syncAttempts || 0) + 1,
					_lastSyncError: String(result.error || fallbackError || "Gagal sinkronisasi").slice(0, 300),
					_lastSyncAt: Date.now(),
				})
			}
		}

		tx.oncomplete = () => resolve()
		tx.onerror = () => reject(tx.error)
		tx.onabort = () => reject(tx.error)
	})
}

function toPayload(draft: any) {
	const { _scope, _syncAttempts, _lastSyncError, _lastSyncAt, ...payload } = draft
	return payload
}

async function syncAllDrafts(): Promise<void> {
	const db = await openDatabase()
	try {
		const drafts = (await readDrafts(db)).filter(
			(draft) => draft && draft.tmpPurchaseOrderNumber,
		)
		if (drafts.length === 0) return

		// Draft dikelompokkan per _scope (perusahaan::user) supaya satu sesi cookie
		// hanya menyinkronkan draft milik perusahaannya sendiri.
		const groups = new Map<string, any[]>()
		for (const draft of drafts) {
			const scope = String(draft._scope || "")
			const rows = groups.get(scope)
			if (rows) rows.push(draft)
			else groups.set(scope, [draft])
		}

		for (const [scope, rows] of groups) {
			const masterAccountId = scope.split("::")[0]
			const res = await fetch(ENDPOINT, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				credentials: "include",
				body: JSON.stringify({
					purchases: rows.map(toPayload),
					...(masterAccountId && masterAccountId !== "no-company" ? { masterAccountId } : {}),
				}),
			})

			const body = await res.json().catch(() => null)

			// Sesi habis: draft tetap disimpan, pengguna diminta login lalu sync ulang.
			if (res.status === 401 || res.status === 403) continue

			if (!res.ok || !body) {
				// Gangguan server/jaringan: lemparkan agar browser menjadwalkan ulang
				// event sync (retry otomatis milik Background Sync).
				await applyResults(db, rows, rows.map((row) => ({
					tmpPurchaseOrderNumber: row.tmpPurchaseOrderNumber,
					success: false,
					error: body?.message || `Server membalas ${res.status}`,
				})))
				throw new Error(body?.message || `Sync gagal: ${res.status}`)
			}

			await applyResults(db, rows, Array.isArray(body.results) ? body.results : [])
		}
	} finally {
		db.close()
	}
}

function buildWorkOrderFormData(record: any): FormData {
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

function updateWorkOrderRecord(db: IDBDatabase, record: any, error?: string): Promise<void> {
	return new Promise((resolve, reject) => {
		const tx = db.transaction(WORK_ORDER_STORE, "readwrite")
		const store = tx.objectStore(WORK_ORDER_STORE)
		const key = [record._scope, record.clientRequestId]
		if (error === undefined) {
			store.delete(key)
		} else {
			store.put({
				...record,
				_syncAttempts: (record._syncAttempts || 0) + 1,
				_lastSyncError: String(error).slice(0, 300),
				_lastSyncAt: Date.now(),
			})
		}
		tx.oncomplete = () => resolve()
		tx.onerror = () => reject(tx.error)
		tx.onabort = () => reject(tx.error)
	})
}

async function syncWorkOrders(): Promise<void> {
	const db = await openDatabase()
	try {
		const queued = await new Promise<any[]>((resolve, reject) => {
			const request = db.transaction(WORK_ORDER_STORE, "readonly").objectStore(WORK_ORDER_STORE).getAll()
			request.onsuccess = () => resolve((request.result as any[]) || [])
			request.onerror = () => reject(request.error)
		})
		for (const record of queued) {
			if (!record?.clientRequestId) continue
			try {
				const res = await fetch(WORK_ORDER_ENDPOINT, {
					method: "POST",
					credentials: "include",
					body: buildWorkOrderFormData(record),
				})
				const body = await res.json().catch(() => null)

				// Sesi habis: antrean tetap utuh, pengguna login lalu sync ulang.
				if (res.status === 401 || res.status === 403) continue

				if (!res.ok || !body || body.error) {
					const message = body?.message || `Server membalas ${res.status}`
					await updateWorkOrderRecord(db, record, message)
					throw new Error(message)
				}

				await updateWorkOrderRecord(db, record)
			} catch (error: any) {
				// Gangguan jaringan/server: event sync ditolak agar browser
				// menjadwalkan percobaan berikutnya.
				throw error
			}
		}
	} finally {
		db.close()
	}
}

function updatePurchaseOp(db: IDBDatabase, op: any, error?: string): Promise<void> {
	return new Promise((resolve, reject) => {
		const tx = db.transaction(PURCHASE_OP_STORE, "readwrite")
		const store = tx.objectStore(PURCHASE_OP_STORE)
		const key = [op._scope, op.opId]
		if (error === undefined) {
			store.delete(key)
		} else {
			store.put({
				...op,
				_syncAttempts: (op._syncAttempts || 0) + 1,
				_lastSyncError: String(error).slice(0, 300),
				_lastSyncAt: Date.now(),
			})
		}
		tx.oncomplete = () => resolve()
		tx.onerror = () => reject(tx.error)
		tx.onabort = () => reject(tx.error)
	})
}

/**
 * Kirim ulang aksi PR (edit/approve/reject/void/order) berurutan dengan
 * clientOpId, sehingga server mengabaikan aksi yang sudah diterapkan.
 */
async function syncPurchaseOps(): Promise<void> {
	const db = await openDatabase()
	try {
		const queued = await new Promise<any[]>((resolve, reject) => {
			const request = db.transaction(PURCHASE_OP_STORE, "readonly").objectStore(PURCHASE_OP_STORE).getAll()
			request.onsuccess = () => resolve((request.result as any[]) || [])
			request.onerror = () => reject(request.error)
		})
		const ordered = queued.sort((a, b) => (a._queuedAt || 0) - (b._queuedAt || 0))
		const blocked = new Set<string>()

		for (const op of ordered) {
			if (!op?.opId || blocked.has(String(op.purchaseId))) continue
			const res = await fetch(PURCHASE_OP_ENDPOINT, {
				method: "PUT",
				credentials: "include",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ ...(op.payload || {}), clientOpId: op.opId }),
			})
			const body = await res.json().catch(() => null)

			if (res.status === 401 || res.status === 403) return
			if (res.status >= 500) throw new Error(body?.message || `Server membalas ${res.status}`)

			if (!res.ok || body?.error) {
				const message = body?.message || `Server membalas ${res.status}`
				await updatePurchaseOp(db, op, message)
				blocked.add(String(op.purchaseId))
				continue
			}
			await updatePurchaseOp(db, op)
		}
	} finally {
		db.close()
	}
}

async function syncEverything(): Promise<void> {
	await syncPurchaseOps()
	await syncAllDrafts()
	await syncWorkOrders()
}

ctx.addEventListener("sync", (event: any) => {
	if (event.tag === SYNC_TAG || event.tag === WORK_ORDER_SYNC_TAG) {
		event.waitUntil(syncEverything())
	}
})

ctx.addEventListener("message", (event: any) => {
	if (event.data?.type !== "LSS_ERP_SYNC_NOW") return
	event.waitUntil(syncEverything())
})
