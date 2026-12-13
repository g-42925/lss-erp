"use client"

import React, { useState, useEffect } from "react"
import useAuth from "@/store/auth"
import { useRouter } from "next/navigation"

import * as XLSX from 'xlsx'

// ─── Types ────────────────────────────────────────────────────────────────────
type CoaItem = {
  coaId: string
  accountCode: string
  accountName: string
  category: 'Revenue' | 'Expense' | 'Asset' | 'Liability' | 'Equity'
  months: Record<string, number>
  total: number
}

type MonthlySelection = {
  month: string
  revenueCoaIds: string[]
  expenseCoaIds: string[]
}

type ProfitLossSummary = {
  year: number
  revenueTotal: number
  expenseTotal: number
  netProfit: number
  monthlyBreakdown: Array<{
    month: string
    labaKotor: number
    pengeluaran: number
    labaBersih: number
    revenueCoaNames: string[]
    expenseCoaNames: string[]
  }>

}

type MonthTotals = {
  revenue: Record<string, number>
  expense: Record<string, number>
}

// ─── Konstanta ────────────────────────────────────────────────────────────────
const MONTHS = [
  { value: '01', label: 'Januari', num: 1 },
  { value: '02', label: 'Februari', num: 2 },
  { value: '03', label: 'Maret', num: 3 },
  { value: '04', label: 'April', num: 4 },
  { value: '05', label: 'Mei', num: 5 },
  { value: '06', label: 'Juni', num: 6 },
  { value: '07', label: 'Juli', num: 7 },
  { value: '08', label: 'Agustus', num: 8 },
  { value: '09', label: 'September', num: 9 },
  { value: '10', label: 'Oktober', num: 10 },
  { value: '11', label: 'November', num: 11 },
  { value: '12', label: 'Desember', num: 12 },
]

function emptySelections(): MonthlySelection[] {
  return MONTHS.map((m) => ({ month: m.value, revenueCoaIds: [], expenseCoaIds: [] }))
}

function fmtMoney(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(amount)
}

export default function ProfitLossReportPage() {
  const router = useRouter()
  const hasHydrated = useAuth((s) => s._hasHydrated)
  const loggedIn = useAuth((s) => s.loggedIn)
  const masterAccountId = useAuth((s) => s.masterAccountId)

  const [targetYear, setTargetYear] = useState<string>(new Date().getFullYear().toString())
  const [coaData, setCoaData] = useState<CoaItem[]>([])
  const [selections, setSelections] = useState<MonthlySelection[]>(emptySelections)
  const [loading, setLoading] = useState(false)
  const [hasRun, setHasRun] = useState(false)
  const [summary, setSummary] = useState<ProfitLossSummary | null>(null)
  const [monthTotals, setMonthTotals] = useState<MonthTotals>({ revenue: {}, expense: {} })
  const [error, setError] = useState<string | null>(null)

  // ─── Auth guard (di effect, bukan saat render) ──────────────────────────────
  useEffect(() => {
    if (hasHydrated && !loggedIn) router.replace("/login")
  }, [hasHydrated, loggedIn, router])

  // ─── Fetch COA Data dari API Manual ─────────────────────────────────────────
  useEffect(() => {
    if (!hasHydrated || !loggedIn || !masterAccountId) return

    const controller = new AbortController()

    async function fetchCoaData() {
      setLoading(true)
      setError(null)
      try {
        const params = new URLSearchParams({
          id: masterAccountId as string,
          year: targetYear
        })
        const res = await fetch(`/api/web/reports/profit-loss/manual?${params}`, {
          signal: controller.signal,
        })
        const data = await res.json()
        if (controller.signal.aborted) return

        if (!data.error && Array.isArray(data.result)) {
          setCoaData(data.result)
          setMonthTotals({
            revenue: data.monthTotals?.revenue ?? {},
            expense: data.monthTotals?.expense ?? {},
          })
        } else {
          setCoaData([])
          setError(data.message || "Gagal memuat data COA")
        }
      } catch (e: unknown) {
        if (controller.signal.aborted) return
        setCoaData([])
        setError(e instanceof Error ? e.message : "Gagal memuat data COA")
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    fetchCoaData()

    return () => controller.abort()
  }, [targetYear, masterAccountId, hasHydrated, loggedIn])

  // ─── Bentuk laporan dari pilihan user ───────────────────────────────────────
  function calculateSummary() {
    // Bulan yang tidak dipilih COA-nya tidak ikut masuk laporan
    const filledMonths = MONTHS.filter((month) => {
      const selection = selections[month.num - 1]
      return selection.revenueCoaIds.length > 0 || selection.expenseCoaIds.length > 0
    })

    const monthlyBreakdown = filledMonths.map((month) => {
      const selection = selections[month.num - 1]
      const monthKey = `${targetYear}-${month.value}`

      const revenueCoas = coaData.filter((c) => selection.revenueCoaIds.includes(c.coaId))
      const expenseCoas = coaData.filter((c) => selection.expenseCoaIds.includes(c.coaId))

      const directRevenue = revenueCoas.reduce((sum, c) => sum + (c.months[monthKey] ?? 0), 0)
      const directExpense = expenseCoas.reduce((sum, c) => sum + (c.months[monthKey] ?? 0), 0)

      // Kalau transaksi tidak menyebut COA tertentu, pakai total transaksi bulan itu
      const revenueTotal = directRevenue !== 0
        ? directRevenue
        : (selection.revenueCoaIds.length > 0 ? monthTotals.revenue[monthKey] ?? 0 : 0)
      const expenseTotal = directExpense !== 0
        ? directExpense
        : (selection.expenseCoaIds.length > 0 ? monthTotals.expense[monthKey] ?? 0 : 0)

      return {
        month: `${month.label} ${targetYear}`,
        labaKotor: revenueTotal,
        pengeluaran: expenseTotal,
        labaBersih: revenueTotal - expenseTotal,
        revenueCoaNames: revenueCoas.map((c) => c.accountName),
        expenseCoaNames: expenseCoas.map((c) => c.accountName),
      }
    })

    const revenueTotal = monthlyBreakdown.reduce((sum, m) => sum + m.labaKotor, 0)
    const expenseTotal = monthlyBreakdown.reduce((sum, m) => sum + m.pengeluaran, 0)

    setSummary({
      year: Number(targetYear),
      revenueTotal,
      expenseTotal,
      netProfit: revenueTotal - expenseTotal,
      monthlyBreakdown,
    })
    setHasRun(true)
  }

  // ─── Export to Excel ────────────────────────────────────────────────────────
  function toExcel() {
    if (!summary || !summary.monthlyBreakdown.length) return alert('Tidak ada data untuk diexport')

    const data = summary.monthlyBreakdown.map((m) => ({
      'Bulan': m.month,
      'Laba Kotor (Revenue)': fmtMoney(m.labaKotor),
      'Pengeluaran (Expense)': fmtMoney(m.pengeluaran),
      'Laba Bersih': fmtMoney(m.labaBersih),
      'COA Revenue': m.revenueCoaNames.join(', ') || '-',
      'COA Expense': m.expenseCoaNames.join(', ') || '-',
    }))

    const worksheet = XLSX.utils.json_to_sheet(data)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Profit & Loss Interaktif")
    XLSX.writeFile(workbook, `profit-loss-interaktif-${summary.year}.xlsx`)
  }

  const availableRevenueCoa = coaData.filter((c) => c.category === 'Revenue')
  const availableExpenseCoa = coaData.filter((c) => c.category === 'Expense')
  const hasAnySelection = selections.some(
    (s) => s.revenueCoaIds.length > 0 || s.expenseCoaIds.length > 0
  )

  // ─── Render ───────────────────────────────────────────────────────────────────
  if (!hasHydrated) return null
  if (!loggedIn) return null

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-teal-50/30 to-blue-50/20 p-4 md:p-6">
      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <div className="rounded-xl bg-teal-600 p-2.5 shadow-lg shadow-teal-200">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="size-5 text-white">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-3-2.818.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-800 md:text-2xl">Profit &amp; Loss Interaktif</h1>
            <p className="text-sm text-slate-600">Pilih COA per Bulan untuk membentuk laporan laba rugi</p>
          </div>
        </div>
      </div>

      {/* ── Tahun Pilihan ─────────────────────────────────────────────────────── */}
      <div className="mb-6 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm md:p-5">
        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">Pilih Tahun</p>
        <div className="flex flex-wrap items-center gap-4">
          <select
            value={targetYear}
            onChange={(e) => {
              setTargetYear(e.target.value)
              setSelections(emptySelections())
              setSummary(null)
              setHasRun(false)
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-black focus:outline-none focus:ring-2 focus:ring-teal-300"
          >
            <option value={new Date().getFullYear() - 2}>{new Date().getFullYear() - 2}</option>
            <option value={new Date().getFullYear() - 1}>{new Date().getFullYear() - 1}</option>
            <option value={new Date().getFullYear()}>{new Date().getFullYear()}</option>
            <option value={new Date().getFullYear() + 1}>{new Date().getFullYear() + 1}</option>
          </select>

          {loading && (
            <span className="flex items-center gap-2 text-sm text-slate-600">
              <span className="loading loading-spinner loading-sm text-teal-600" />
              Memuat data COA…
            </span>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        )}
      </div>

      {/* ── Tahap 1: Formasi Pemilihan COA ────────────────────────────────────── */}
      {!hasRun && (
        <div className="mb-6 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm md:p-6">
          <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500">Tahap 1: Pilih COA per Bulan</p>
          <p className="mb-3 text-sm text-slate-600">
            Untuk setiap bulan, pilih COA bertipe <span className="text-teal-700 font-semibold">Revenue</span> sebagai laba kotor
            dan <span className="text-rose-700 font-semibold">Expense</span> sebagai pengeluaran.
            Bisa memilih COA berbeda untuk setiap bulan.
          </p>

          {!loading && coaData.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center">
              <p className="text-sm font-medium text-slate-700">Belum ada data COA untuk tahun {targetYear}</p>
              <p className="mt-1 text-xs text-slate-600">Tambahkan COA terlebih dahulu, lalu muat ulang halaman ini.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {MONTHS.map((month) => {
                const selection = selections[month.num - 1]
                const monthFilled = selection.revenueCoaIds.length > 0 || selection.expenseCoaIds.length > 0

                return (
                  <div key={month.value} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-medium text-slate-800">{month.label}</h4>
                      <span className={`rounded px-2 py-1 text-xs font-semibold ${monthFilled ? 'bg-teal-100 text-teal-800' : 'bg-slate-100 text-slate-600'}`}>
                        {monthFilled ? "Sudah Dipilih" : "Belum Dipilih"}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {/* Revenue Section */}
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-widest text-teal-700">Revenue (Laba Kotor)</p>
                        <div className="mt-2 space-y-2">
                          {availableRevenueCoa.map((coa) => {
                            const isSelected = selection.revenueCoaIds.includes(coa.coaId)
                            return (
                              <label key={coa.coaId} className="flex items-center gap-2 rounded border border-teal-200 bg-white px-3 py-2 transition-colors hover:border-teal-400">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => {
                                    const newRevenueIds = isSelected
                                      ? selection.revenueCoaIds.filter((id) => id !== coa.coaId)
                                      : [...selection.revenueCoaIds, coa.coaId]
                                    setSelections((prev) => {
                                      const newSel = [...prev]
                                      newSel[month.num - 1] = {
                                        month: month.value,
                                        revenueCoaIds: newRevenueIds,
                                        expenseCoaIds: selection.expenseCoaIds.filter((id) => id !== coa.coaId),
                                      }
                                      return newSel
                                    })
                                  }}
                                  className="size-4 shrink-0 rounded border-slate-300 accent-teal-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
                                />
                                <span className="min-w-0 flex-1 break-words text-sm text-slate-700">
                                  {coa.accountCode} - {coa.accountName}
                                  {coa.total !== 0 && ` (${fmtMoney(coa.total)})`}
                                </span>
                              </label>
                            )
                          })}
                          {availableRevenueCoa.length === 0 && <p className="text-xs text-slate-600">Tidak ada COA Revenue</p>}
                        </div>
                      </div>

                      {/* Expense Section */}
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-widest text-rose-700">Expense (Pengeluaran)</p>
                        <div className="mt-2 space-y-2">
                          {availableExpenseCoa.map((coa) => {
                            const isSelected = selection.expenseCoaIds.includes(coa.coaId)
                            return (
                              <label key={coa.coaId} className="flex items-center gap-2 rounded border border-rose-200 bg-white px-3 py-2 transition-colors hover:border-rose-400">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => {
                                    const newExpenseIds = isSelected
                                      ? selection.expenseCoaIds.filter((id) => id !== coa.coaId)
                                      : [...selection.expenseCoaIds, coa.coaId]
                                    setSelections((prev) => {
                                      const newSel = [...prev]
                                      newSel[month.num - 1] = {
                                        month: month.value,
                                        revenueCoaIds: selection.revenueCoaIds.filter((id) => id !== coa.coaId),
                                        expenseCoaIds: newExpenseIds,
                                      }
                                      return newSel
                                    })
                                  }}
                                  className="size-4 shrink-0 rounded border-slate-300 accent-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                                />
                                <span className="min-w-0 flex-1 break-words text-sm text-slate-700">
                                  {coa.accountCode} - {coa.accountName}
                                  {coa.total !== 0 && ` (${fmtMoney(coa.total)})`}
                                </span>
                              </label>
                            )
                          })}
                          {availableExpenseCoa.length === 0 && <p className="text-xs text-slate-600">Tidak ada COA Expense</p>}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          <div className="mt-6 border-t border-slate-200 pt-6">
            <button
              onClick={calculateSummary}
              disabled={loading || !hasAnySelection}
              className="flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-teal-200 transition-all hover:bg-teal-800 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? <span className="loading loading-spinner loading-xs" /> : null}
              Bentuk Laporan &amp; Hitung
            </button>
            {!hasAnySelection && !loading && (
              <p className="mt-2 text-xs text-slate-600">Pilih minimal satu COA untuk menghitung laporan.</p>
            )}
          </div>
        </div>
      )}

      {/* ── Tahap 2: Hasil Laporan ────────────────────────────────────────────── */}
      {hasRun && summary && (
        <>
          <div className="mb-6 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm md:p-6">
            <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500">Hasil Laporan Profit &amp; Loss {summary.year}</p>

            <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-slate-700">Total Laba Kotor</p>
                <p className="mt-1 text-xl font-bold text-blue-950 md:text-2xl">{fmtMoney(summary.revenueTotal)}</p>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-slate-700">Total Pengeluaran</p>
                <p className="mt-1 text-xl font-bold text-rose-950 md:text-2xl">{fmtMoney(summary.expenseTotal)}</p>
              </div>
            </div>

            <div className={`rounded-xl border p-4 ${summary.netProfit >= 0 ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'}`}>
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-700">Total Laba Bersih</p>
              <p className={`mt-1 text-2xl font-bold md:text-3xl ${summary.netProfit >= 0 ? 'text-emerald-950' : 'text-rose-950'}`}>
                {fmtMoney(summary.netProfit)}
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
            {/* Tampilan HP: kartu per bulan */}
            <div className="divide-y divide-slate-100 sm:hidden">
              {summary.monthlyBreakdown.map((m) => (
                <div key={m.month} className="p-4">
                  <p className="font-semibold text-slate-800">{m.month}</p>
                  <dl className="mt-2 space-y-1 text-xs">
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-slate-700">Laba Kotor</dt>
                      <dd className="font-mono text-slate-800">{fmtMoney(m.labaKotor)}</dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-slate-700">Pengeluaran</dt>
                      <dd className="font-mono text-slate-800">{fmtMoney(m.pengeluaran)}</dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-slate-700">Laba Bersih</dt>
                      <dd className={`font-mono font-bold ${m.labaBersih < 0 ? 'text-rose-700' : 'text-slate-800'}`}>{fmtMoney(m.labaBersih)}</dd>
                    </div>
                    <div className="pt-1">
                      <dt className="text-slate-700">COA Revenue</dt>
                      <dd className="break-words text-teal-700">{m.revenueCoaNames.join(', ') || "-"}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-700">COA Expense</dt>
                      <dd className="break-words text-rose-700">{m.expenseCoaNames.join(', ') || "-"}</dd>
                    </div>
                  </dl>
                </div>
              ))}
            </div>

            {/* Tampilan tablet/desktop: tabel */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-700">
                  <tr>
                    <th className="px-4 py-3 text-left">Bulan</th>
                    <th className="px-4 py-3 text-right">Laba Kotor</th>
                    <th className="px-4 py-3 text-right">Pengeluaran</th>
                    <th className="px-4 py-3 text-right">Laba Bersih</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {summary.monthlyBreakdown.map((m) => (
                    <tr key={m.month} className="transition-colors hover:bg-slate-50">
                      <td className="whitespace-nowrap px-4 py-3.5 font-medium text-slate-800">{m.month}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-xs text-slate-800">{fmtMoney(m.labaKotor)}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-xs text-slate-800">{fmtMoney(m.pengeluaran)}</td>
                      <td className={`whitespace-nowrap px-4 py-3.5 text-right font-mono text-xs font-bold ${m.labaBersih < 0 ? 'text-rose-700' : 'text-slate-800'}`}>
                        {fmtMoney(m.labaBersih)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tombol Export */}
          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-6">
            <button onClick={toExcel} disabled={loading} className="flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-teal-200 transition-all hover:bg-teal-800 active:scale-95 disabled:opacity-60">
              {loading ? <span className="loading loading-spinner loading-xs" /> : null}
              Export ke Excel
            </button>
            <button
              onClick={() => { setHasRun(false); setSummary(null) }}
              className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:text-slate-900"
            >
              Ubah Pilihan
            </button>
          </div>
        </>
      )}
    </div>
  )
}
