import Dexie from "dexie"
import { type Table } from "dexie"
import useAuth from "@/store/auth"

type OfflineTable = "invItems" | "assets" | "employees"

class ERPDatabase extends Dexie {
	invItems!: Table<any>
	assets!: Table<any>
	purchases!: Table<any>
	workOrders!: Table<any>
	employees!: Table<any>
	purchaseOps!: Table<any>

	constructor() {
		super("lss-erp")

		this.version(1).stores({
			invItems: "_id",
			assets: "_id",
			purchases: "tmpPurchaseOrderNumber"
		})

		// v2: tabel lama tidak punya pemilik yang bisa dipastikan, jadi dihapus.
		this.version(2).stores({
			invItems: null,
			assets: null,
			purchases: null
		})

		// v3: setiap baris diberi _scope (perusahaan + user yang menyimpannya) dan
		// primary key menjadi [_scope + id] supaya data antar perusahaan tidak
		// saling menimpa dan bisa difilter per pemilik.
		this.version(3).stores({
			invItems: "[_scope+_id], _scope",
			assets: "[_scope+_id], _scope",
			purchases: "[_scope+tmpPurchaseOrderNumber], _scope"
		})

		// v4: work order yang dibuat saat offline (outbox, dengan clientRequestId
		// sebagai kunci idempotensi) dan cache daftar pegawai supaya form work order
		// tetap bisa diisi tanpa jaringan.
		this.version(4).stores({
			workOrders: "[_scope+clientRequestId], _scope",
			employees: "[_scope+_id], _scope"
		})

		// v5: antrean aksi PR (edit, approve, reject, void, order) yang dilakukan
		// saat offline. Dikirim ulang berurutan dengan clientOpId sebagai kunci
		// idempotensi di server.
		this.version(5).stores({
			purchaseOps: "[_scope+opId], _scope"
		})
	}
}

export const db = new ERPDatabase()

db.on("versionchange", () => {
	db.close()
	console.warn("Database closed because another connection wants to upgrade")
})

/**
 * Identitas pemilik data offline. Data satu perusahaan/user tidak boleh terlihat
 * atau tertimpa oleh perusahaan/user lain di perangkat yang sama.
 */
export function currentOfflineScope(): string {
	const { masterAccountId, companyId, userId } = useAuth.getState()
	return `${masterAccountId || companyId || "no-company"}::${userId || "no-user"}`
}

export async function listOfflinePurchases(): Promise<any[]> {
	return db.purchases.where("_scope").equals(currentOfflineScope()).toArray()
}

export async function putOfflinePurchase(purchase: any): Promise<unknown> {
	return db.purchases.put({ ...purchase, _scope: currentOfflineScope() })
}

export async function deleteOfflinePurchaseRecord(tmpPurchaseOrderNumber: string): Promise<void> {
	await db.purchases.delete([currentOfflineScope(), tmpPurchaseOrderNumber])
}

export async function listOfflineWorkOrders(): Promise<any[]> {
	return db.workOrders.where("_scope").equals(currentOfflineScope()).toArray()
}

export async function putOfflineWorkOrder(workOrder: any): Promise<unknown> {
	return db.workOrders.put({ ...workOrder, _scope: currentOfflineScope() })
}

export async function deleteOfflineWorkOrderRecord(clientRequestId: string): Promise<void> {
	await db.workOrders.delete([currentOfflineScope(), clientRequestId])
}

export async function listOfflineRows(table: OfflineTable): Promise<any[]> {
	const t = table === "invItems" ? db.invItems : table === "assets" ? db.assets : db.employees
	return t.where("_scope").equals(currentOfflineScope()).toArray()
}

export async function bulkPutOfflineRows(table: OfflineTable, rows: any[]): Promise<unknown> {
	const scope = currentOfflineScope()
	const t = table === "invItems" ? db.invItems : table === "assets" ? db.assets : db.employees
	return t.bulkPut(rows.map((row) => ({ ...row, _scope: scope })))
}

export async function listOfflinePurchaseOps(): Promise<any[]> {
	return db.purchaseOps.where("_scope").equals(currentOfflineScope()).sortBy("_queuedAt")
}

export async function putOfflinePurchaseOp(op: any): Promise<unknown> {
	return db.purchaseOps.put({ ...op, _scope: currentOfflineScope() })
}

export async function deleteOfflinePurchaseOp(opId: string): Promise<void> {
	await db.purchaseOps.delete([currentOfflineScope(), opId])
}

/** Hapus seluruh data offline di perangkat ini (dipanggil saat logout). */
export async function clearOfflineData(): Promise<void> {
	await db.transaction(
		"rw",
		[db.purchases, db.invItems, db.assets, db.workOrders, db.employees, db.purchaseOps],
		async () => {
			await db.purchases.clear()
			await db.invItems.clear()
			await db.assets.clear()
			await db.workOrders.clear()
			await db.employees.clear()
			await db.purchaseOps.clear()
		},
	)
}
