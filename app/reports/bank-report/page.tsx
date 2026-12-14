"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import useAuth from "@/store/auth"

type BankAccount = {
	_id: string
	bank: string
	accountNumber: string
	accountName: string
}

type CashflowTransaction = {
	_id: string
	date: string
	amount: number
	type: "in" | "out" | "initial"
}

type DailyRow = {
	key: string
	label: string
	totalIn: number
	totalOut: number
}

const idr = new Intl.NumberFormat("id-ID", {
	style: "currency",
	currency: "IDR",
	maximumFractionDigits: 0,
})

const formatIDR = (value: number) => idr.format(value)

const formatSigned = (value: number) => {
	if (value === 0) return formatIDR(0)
	return `${value > 0 ? "+" : "-"}${formatIDR(Math.abs(value))}`
}

const wibDateKey = (date: Date) =>
	date.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" })

const todayKey = () => wibDateKey(new Date())

const monthStartKey = () => `${todayKey().slice(0, 8)}01`

const shiftKey = (key: string, days: number) => {
	const date = new Date(`${key}T00:00:00Z`)
	date.setUTCDate(date.getUTCDate() + days)
	return date.toISOString().slice(0, 10)
}

const labelForKey = (key: string) =>
	new Date(`${key}T12:00:00+07:00`).toLocaleDateString("id-ID", {
		day: "numeric",
		month: "short",
		timeZone: "Asia/Jakarta",
	})

function buildDailyRows(
	transactions: CashflowTransaction[],
	startKey: string,
	endKey: string,
): DailyRow[] {
	const buckets = new Map<string, { totalIn: number; totalOut: number }>()

	for (const transaction of transactions) {
		if (transaction.type !== "in" && transaction.type !== "out") continue
		const key = wibDateKey(new Date(transaction.date))
		if (key < startKey || key > endKey) continue
		const bucket = buckets.get(key) ?? { totalIn: 0, totalOut: 0 }
		if (transaction.type === "in") bucket.totalIn += transaction.amount
		else bucket.totalOut += transaction.amount
		buckets.set(key, bucket)
	}

	return [...buckets.entries()]
		.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
		.map(([key, bucket]) => ({
			key,
			label: labelForKey(key),
			totalIn: bucket.totalIn,
			totalOut: bucket.totalOut,
		}))
}

export default function BankReportPage() {
	const hasHydrated = useAuth((s) => s._hasHydrated)
	const loggedIn = useAuth((s) => s.loggedIn)
	const masterAccountId = useAuth((s) => s.masterAccountId)

	const [accounts, setAccounts] = useState<BankAccount[]>([])
	const [perAccount, setPerAccount] = useState<Record<string, CashflowTransaction[]>>({})
	const [activeKey, setActiveKey] = useState<string>("all")
	const [startDate, setStartDate] = useState<string>(monthStartKey)
	const [endDate, setEndDate] = useState<string>(todayKey)
	const [loading, setLoading] = useState(true)
	const [error, setError] = useState<string | null>(null)
	const [reloadToken, setReloadToken] = useState(0)

	const fetchCashflow = useCallback(
		async (accountId?: string) => {
			const params = new URLSearchParams({
				id: String(masterAccountId),
				mode: "bank",
				startDate: shiftKey(startDate, -1),
				endDate: shiftKey(endDate, 1),
			})
			if (accountId) params.append("bankAccountId", accountId)

			const response = await fetch(`/api/web/finance/reports/cashflow?${params.toString()}`)
			const json = await response.json()
			if (json.error) throw new Error(json.message || "Gagal memuat transaksi bank")
			return (json.result?.transactions ?? []) as CashflowTransaction[]
		},
		[masterAccountId, startDate, endDate],
	)

	useEffect(() => {
		if (!hasHydrated || !loggedIn || !masterAccountId) return
		let cancelled = false

		const load = async () => {
			setLoading(true)
			setError(null)
			try {
				const accountResponse = await fetch(`/api/web/bank-accounts?id=${masterAccountId}`)
				const accountJson = await accountResponse.json()
				if (accountJson.error) throw new Error(accountJson.message || "Gagal memuat rekening bank")
				const bankAccounts: BankAccount[] = Array.isArray(accountJson.result)
					? accountJson.result
					: []

				const keys = bankAccounts.length > 0
					? bankAccounts.map((account) => account._id)
					: [""]
				const results = await Promise.all(
					keys.map((accountId) => fetchCashflow(accountId || undefined)),
				)

				if (cancelled) return
				const next: Record<string, CashflowTransaction[]> = {}
				keys.forEach((accountId, index) => {
					next[accountId] = results[index]
				})
				setAccounts(bankAccounts)
				setPerAccount(next)
				setActiveKey((previous) =>
					previous === "all" || keys.includes(previous) ? previous : "all",
				)
			} catch (loadError) {
				if (cancelled) return
				setError(loadError instanceof Error ? loadError.message : "Terjadi kesalahan")
				setPerAccount({})
			} finally {
				if (!cancelled) setLoading(false)
			}
		}

		load()
		return () => {
			cancelled = true
		}
	}, [hasHydrated, loggedIn, masterAccountId, fetchCashflow, reloadToken])

	const activeTransactions = useMemo(() => {
		if (activeKey === "all") {
			const seen = new Set<string>()
			return Object.values(perAccount)
				.flat()
				.filter((transaction) => {
					if (seen.has(transaction._id)) return false
					seen.add(transaction._id)
					return true
				})
		}
		return perAccount[activeKey] ?? []
	}, [perAccount, activeKey])

	const rows = useMemo(
		() => buildDailyRows(activeTransactions, startDate, endDate),
		[activeTransactions, startDate, endDate],
	)

	const totals = useMemo(
		() =>
			rows.reduce(
				(sum, row) => ({
					totalIn: sum.totalIn + row.totalIn,
					totalOut: sum.totalOut + row.totalOut,
				}),
				{ totalIn: 0, totalOut: 0 },
			),
		[rows],
	)

	const netTotal = totals.totalIn - totals.totalOut
	const activeAccount =
		activeKey === "all" ? null : accounts.find((account) => account._id === activeKey) ?? null
	const activeLabel =
		accounts.length === 0
			? "Rekening bank perusahaan"
			: activeAccount
				? `${activeAccount.bank} · ${activeAccount.accountNumber}`
				: "Semua rekening"
	const periodLabel = `${labelForKey(startDate)} – ${labelForKey(endDate)}`

	if (!hasHydrated || !loggedIn) return null

	return (
		<div className="min-h-screen bg-slate-50/50 text-slate-800 p-4 md:p-6 font-sans">
			<div className="max-w-[1200px] mx-auto space-y-5">
				<div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
					<div>
						<h1 className="text-2xl font-bold text-slate-900 tracking-tight">Bank Report</h1>
						<p className="text-xs text-slate-500 mt-0.5">
							Rekap harian uang masuk, uang keluar dan net cash flow tiap rekening bank perusahaan
						</p>
					</div>

					<div className="flex flex-wrap items-end gap-2.5">
						<label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
							Dari
							<input
								type="date"
								value={startDate}
								max={endDate}
								onChange={(event) => setStartDate(event.target.value)}
								className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-700 shadow-sm transition focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
							/>
						</label>
						<label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
							Sampai
							<input
								type="date"
								value={endDate}
								min={startDate}
								onChange={(event) => setEndDate(event.target.value)}
								className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-700 shadow-sm transition focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
							/>
						</label>
						<button
							type="button"
							onClick={() => setReloadToken((token) => token + 1)}
							disabled={loading}
							className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 active:scale-95 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
						>
							Muat ulang
						</button>
					</div>
				</div>

				{accounts.length > 1 && (
					<div className="bg-white rounded-2xl p-3 shadow-sm border border-slate-200/80">
						<div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Pilih rekening bank">
							<button
								type="button"
								role="tab"
								aria-selected={activeKey === "all"}
								onClick={() => setActiveKey("all")}
								className={`px-3.5 py-2 rounded-xl text-sm font-semibold border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 ${
									activeKey === "all"
										? "bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm"
										: "bg-slate-50/70 border-slate-200/70 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
								}`}
							>
								Semua Rekening
							</button>
							{accounts.map((account) => (
								<button
									key={account._id}
									type="button"
									role="tab"
									aria-selected={activeKey === account._id}
									title={account.accountName}
									onClick={() => setActiveKey(account._id)}
									className={`px-3.5 py-2 rounded-xl text-sm font-semibold border transition-all max-w-[240px] truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 ${
										activeKey === account._id
											? "bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm"
											: "bg-slate-50/70 border-slate-200/70 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
									}`}
								>
									{account.bank} · {account.accountNumber}
								</button>
							))}
						</div>
					</div>
				)}

				<div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
					<div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4">
						<p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Uang Masuk</p>
						<p className="mt-1 text-lg font-bold text-emerald-600 tabular-nums">{formatIDR(totals.totalIn)}</p>
					</div>
					<div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4">
						<p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Uang Keluar</p>
						<p className="mt-1 text-lg font-bold text-rose-600 tabular-nums">{formatIDR(totals.totalOut)}</p>
					</div>
					<div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4">
						<p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Net Cash Flow</p>
						<p
							className={`mt-1 text-lg font-bold tabular-nums ${
								netTotal > 0 ? "text-emerald-600" : netTotal < 0 ? "text-rose-600" : "text-slate-700"
							}`}
						>
							{formatSigned(netTotal)}
						</p>
					</div>
				</div>

				<div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
					<div className="flex flex-wrap items-center justify-between gap-2 px-4 py-4 sm:px-5 border-b border-slate-100">
						<div>
							<h2 className="text-sm font-semibold text-slate-900">Rincian Harian</h2>
							<p className="text-xs text-slate-500 mt-0.5">
								{periodLabel} · {activeLabel}
							</p>
						</div>
						{!loading && !error && (
							<span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
								{rows.length} hari transaksi
							</span>
						)}
					</div>

					{loading ? (
						<div className="divide-y divide-slate-100" aria-busy="true" aria-label="Memuat laporan">
							{[0, 1, 2, 3, 4].map((row) => (
								<div key={row} className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5">
									<div className="h-3 w-16 animate-pulse rounded bg-slate-200" />
									<div className="h-3 w-24 animate-pulse rounded bg-slate-200" />
									<div className="h-3 w-24 animate-pulse rounded bg-slate-200" />
									<div className="h-3 w-24 animate-pulse rounded bg-slate-200" />
								</div>
							))}
						</div>
					) : error ? (
						<div className="flex flex-col items-center gap-3 px-5 py-12 text-center">
							<div className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-600">
								<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="h-6 w-6" aria-hidden="true">
									<path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m0 3.75h.008v.008H12v-.008ZM21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
								</svg>
							</div>
							<div>
								<p className="text-sm font-semibold text-slate-900">Laporan gagal dimuat</p>
								<p className="mt-1 text-xs text-slate-500">{error}</p>
							</div>
							<button
								type="button"
								onClick={() => setReloadToken((token) => token + 1)}
								className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-700 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 focus-visible:ring-offset-2"
							>
								Coba lagi
							</button>
						</div>
					) : rows.length === 0 ? (
						<div className="flex flex-col items-center gap-2 px-5 py-12 text-center">
							<div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
								<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="h-6 w-6" aria-hidden="true">
									<path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
								</svg>
							</div>
							<p className="text-sm font-semibold text-slate-900">Belum ada transaksi</p>
							<p className="max-w-sm text-xs text-slate-500">
								Tidak ada uang masuk atau keluar pada rentang {periodLabel}. Ubah periode atau pilih rekening lain.
							</p>
						</div>
					) : (
						<div className="overflow-x-auto">
							<table className="w-full text-xs sm:text-sm">
								<thead>
									<tr className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
										<th scope="col" className="px-4 py-3 text-left font-semibold sm:px-5">Tanggal</th>
										<th scope="col" className="px-3 py-3 text-right font-semibold sm:px-5">Uang Masuk</th>
										<th scope="col" className="px-3 py-3 text-right font-semibold sm:px-5">Uang Keluar</th>
										<th scope="col" className="px-4 py-3 text-right font-semibold sm:px-5">Net Cash Flow</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-slate-100">
									{rows.map((row) => {
										const net = row.totalIn - row.totalOut
										return (
											<tr key={row.key} className="transition-colors hover:bg-slate-50/70">
												<td className="whitespace-nowrap px-4 py-3 font-medium text-slate-700 sm:px-5">{row.label}</td>
												<td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-slate-700 sm:px-5">
													{formatIDR(row.totalIn)}
												</td>
												<td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-slate-700 sm:px-5">
													{formatIDR(row.totalOut)}
												</td>
												<td
													className={`whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums sm:px-5 ${
														net > 0 ? "text-emerald-600" : net < 0 ? "text-rose-600" : "text-slate-500"
													}`}
												>
													{formatSigned(net)}
												</td>
											</tr>
										)
									})}
								</tbody>
								<tfoot>
									<tr className="border-t-2 border-slate-200 bg-slate-50/80 text-slate-900">
										<th scope="row" className="px-4 py-3.5 text-left font-bold sm:px-5">Total</th>
										<td className="whitespace-nowrap px-3 py-3.5 text-right font-bold tabular-nums sm:px-5">
											{formatIDR(totals.totalIn)}
										</td>
										<td className="whitespace-nowrap px-3 py-3.5 text-right font-bold tabular-nums sm:px-5">
											{formatIDR(totals.totalOut)}
										</td>
										<td
											className={`whitespace-nowrap px-4 py-3.5 text-right font-bold tabular-nums sm:px-5 ${
												netTotal > 0 ? "text-emerald-600" : netTotal < 0 ? "text-rose-600" : "text-slate-700"
											}`}
										>
											{formatSigned(netTotal)}
										</td>
									</tr>
								</tfoot>
							</table>
						</div>
					)}
				</div>
			</div>
		</div>
	)
}
