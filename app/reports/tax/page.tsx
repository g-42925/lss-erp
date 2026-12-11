"use client"

import { useEffect, useState } from "react"
import useAuth from "@/store/auth"
import { useRouter } from "next/navigation"
import * as SXLSX from 'xlsx-js-style'

// ─── Types ────────────────────────────────────────────────────────────────────
type PphDirection = 'incoming_reduced' | 'outgoing_reduced' | 'non_pph'

type TaxEntry = {
  id: string
  transactionNumber: string
  date: string
  customerName: string
  productName: string
  taxName: string
  taxValue: number // percentage
  taxAmount: number
  subTotal: number
  source: string
  taxInvoiceNumber: string
  isPPh?: boolean
  pphDirection?: PphDirection
  partyType?: string
  pphProofFile?: string
  pphProofFileName?: string
}

function getEntryDirection(item: TaxEntry): PphDirection {
  if (item.pphDirection) return item.pphDirection
  if (item.isPPh || item.taxName?.toLowerCase().includes('pph')) {
    return item.source === 'Hutang Vendor' ? 'outgoing_reduced' : 'incoming_reduced'
  }
  return 'non_pph'
}

function getDirectionLabel(dir: PphDirection) {
  switch (dir) {
    case 'incoming_reduced':
      return 'PPh Credit'
    case 'outgoing_reduced':
      return 'PPh Liability'
    default:
      return 'Non-PPh (PPN / Lainnya)'
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fmtDate(d: string | null | undefined) {
  if (!d) return "—"
  return new Date(d).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

function fmtMoney(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(amount)
}

function todayStr() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
}

function firstOfMonthStr() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function TaxReportPage() {
  const router = useRouter()
  const hasHydrated = useAuth((s) => s._hasHydrated)
  const loggedIn = useAuth((s) => s.loggedIn)
  const masterAccountId = useAuth((s) => s.masterAccountId)

  const [startDate, setStartDate] = useState(firstOfMonthStr())
  const [endDate, setEndDate] = useState(todayStr())
  const [search, setSearch] = useState("")
  const [taxTypeFilter, setTaxTypeFilter] = useState('all')
  const [pphDisplayMode, setPphDisplayMode] = useState<'all' | 'credit' | 'liability'>('all')
  const [items, setItems] = useState<TaxEntry[]>([])
  const [masterTaxes, setMasterTaxes] = useState<{ _id: string; name: string; isPPh?: boolean }[]>([])
  const [taxSummary, setTaxSummary] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(false)
  const [hasRun, setHasRun] = useState(false)

  useEffect(() => {
    if (!hasHydrated || !loggedIn || !masterAccountId) return
    let active = true
    fetch(`/api/web/tax?id=${encodeURIComponent(masterAccountId)}`)
      .then(res => res.json())
      .then(data => {
        if (active && !data.error && Array.isArray(data.result)) {
          setMasterTaxes(data.result)
        }
      })
      .catch(() => { })
    return () => { active = false }
  }, [hasHydrated, loggedIn, masterAccountId])

  // ─── Auth guard ─────────────────────────────────────────────────────────────
  if (!hasHydrated) return null
  if (!loggedIn) { router.push("/login"); return null }

  // ─── Fetch ───────────────────────────────────────────────────────────────────
  async function runReport() {
    setLoading(true)
    setItems([])
    setTaxSummary({})
    try {
      const params = new URLSearchParams({ id: masterAccountId })
      const res = await fetch(`/api/web/reports/tax?${params}`)
      const data = await res.json()
      if (!data.error && data.result) {

        const startTime = new Date(startDate).setHours(0, 0, 0, 0)
        const endTime = new Date(endDate).setHours(23, 59, 59, 999)

        // Filter and re-calculate summary for the date range internally
        const runtimeSummary: Record<string, number> = {}
        const filteredByDate = (data.result.data ?? []).filter((item: TaxEntry) => {
          const d = new Date(item.date).getTime()
          if (d >= startTime && d <= endTime) {
            const tn = item.taxName || 'Unknown'
            if (!runtimeSummary[tn]) runtimeSummary[tn] = 0
            runtimeSummary[tn] += item.taxAmount
            return true;
          }
          return false;
        })

        setItems(filteredByDate)
        setTaxSummary(runtimeSummary)
        setHasRun(true)
      } else {
        alert(data.message || "Gagal memuat laporan")
      }
    } catch (e: unknown) {
      alert((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  // ─── Derived ─────────────────────────────────────────────────────────────────
  const isSelectedTaxPPh =
    taxTypeFilter !== 'all' &&
    (masterTaxes.some(t => t.name === taxTypeFilter && Boolean(t.isPPh)) ||
      items.some(i => i.taxName === taxTypeFilter && getEntryDirection(i) !== 'non_pph') ||
      taxTypeFilter.toLowerCase().includes('pph'))

  const isSelectedTaxPPN =
    taxTypeFilter !== 'all' &&
    !isSelectedTaxPPh &&
    taxTypeFilter.toLowerCase().includes('ppn')

  let filtered = items

  if (taxTypeFilter !== 'all') {
    filtered = filtered.filter(i => i.taxName === taxTypeFilter)
  }

  if (isSelectedTaxPPh && pphDisplayMode !== 'all') {
    const targetDir: PphDirection = pphDisplayMode === 'credit' ? 'incoming_reduced' : 'outgoing_reduced'
    filtered = filtered.filter(i => getEntryDirection(i) === targetDir)
  }

  if (search.trim()) {
    const s = search.toLowerCase()
    filtered = filtered.filter(r =>
      r.productName.toLowerCase().includes(s) ||
      r.transactionNumber.toLowerCase().includes(s) ||
      r.customerName.toLowerCase().includes(s) ||
      r.taxName.toLowerCase().includes(s) ||
      (r.taxInvoiceNumber || '').toLowerCase().includes(s) ||
      (r.source || '').toLowerCase().includes(s)
    )
  }

  const incomingPphItems = filtered.filter(i => getEntryDirection(i) === 'incoming_reduced')
  const outgoingPphItems = filtered.filter(i => getEntryDirection(i) === 'outgoing_reduced')
  const nonPphItems = filtered.filter(i => getEntryDirection(i) === 'non_pph')

  const totalIncomingPph = incomingPphItems.reduce((acc, r) => acc + r.taxAmount, 0)
  const totalOutgoingPph = outgoingPphItems.reduce((acc, r) => acc + r.taxAmount, 0)
  const totalNonPph = nonPphItems.reduce((acc, r) => acc + r.taxAmount, 0)

  // Get distinct tax names (master taxes + any transaction taxes)
  const availableTaxes = Array.from(
    new Set([
      ...masterTaxes.map(t => t.name).filter(Boolean),
      ...items.map(i => i.taxName).filter(Boolean),
    ])
  )

  const totalCalculatedTax = Object.values(taxSummary).reduce((acc, curr) => acc + curr, 0)

  function toExcel() {
    if (filtered.length === 0) return alert('Tidak ada data untuk diexport')

    const thinBorder = {
      top: { style: 'thin', color: { rgb: '000000' } },
      bottom: { style: 'thin', color: { rgb: '000000' } },
      left: { style: 'thin', color: { rgb: '000000' } },
      right: { style: 'thin', color: { rgb: '000000' } },
    }

    const headers = [
      'Tanggal',
      'No. Invoice',
      'Nama Customer',
      'Produk / Layanan',
      'Tipe Pajak',
      'DPP',
      'Nilai Pajak (%)',
      'Nominal Pajak',
      'No Faktur Pajak',
    ]

    const aoa: (string | number)[][] = [headers]

    const getTaxPercentage = (item: TaxEntry) => {
      const subTotal = Number(item.subTotal) || 0
      const taxAmount = Number(item.taxAmount) || 0
      const rawPct = Number(item.taxValue) || 0
      if (rawPct > 0) return rawPct
      if (subTotal > 0 && taxAmount > 0) {
        return Math.round(((taxAmount / subTotal) * 100) * 100) / 100
      }
      return 0
    }

    filtered.forEach(item => {
      const subTotal = Number(item.subTotal) || 0
      const taxAmount = Number(item.taxAmount) || 0
      const taxPct = getTaxPercentage(item)

      aoa.push([
        fmtDate(item.date),
        item.transactionNumber || '',
        item.customerName || '',
        item.productName || '',
        item.taxName || '',
        subTotal,
        taxPct / 100,
        taxAmount,
        item.taxInvoiceNumber || '-',
      ])
    })

    const totalNominalPajak = filtered.reduce(
      (sum, item) => sum + (Number(item.taxAmount) || 0),
      0
    )

    // Total row: only G (Total =), H (sum), I (empty with border)
    const totalRowIndex = filtered.length + 1
    aoa.push(['', '', '', '', '', '', 'Total =', totalNominalPajak, ''])

    const worksheet = SXLSX.utils.aoa_to_sheet(aoa)

    // Style header row (row 0)
    for (let c = 0; c < headers.length; c++) {
      const addr = SXLSX.utils.encode_cell({ r: 0, c })
      if (!worksheet[addr]) continue
      worksheet[addr].s = {
        font: { bold: true, color: { rgb: '000000' } },
        alignment: { horizontal: 'center', vertical: 'center' },
        border: thinBorder,
      }
    }

    // Style data rows (rows 1..filtered.length)
    const colAlignments: ('left' | 'center' | 'right')[] = [
      'center', // Tanggal
      'center', // No. Invoice
      'left',   // Nama Customer
      'center', // Produk / Layanan
      'center', // Tipe Pajak
      'right',  // DPP
      'center', // Nilai Pajak (%)
      'right',  // Nominal Pajak
      'center', // No Faktur Pajak
    ]

    filtered.forEach((item, idx) => {
      const r = idx + 1
      for (let c = 0; c < headers.length; c++) {
        const addr = SXLSX.utils.encode_cell({ r, c })
        if (!worksheet[addr]) {
          worksheet[addr] = { t: 's', v: '' }
        }
        const style: Record<string, unknown> = {
          alignment: { horizontal: colAlignments[c], vertical: 'center' },
          border: thinBorder,
        }
        if (c === 5 || c === 7) {
          style.numFmt = '#,##0'
        } else if (c === 6) {
          const pct = getTaxPercentage(item)
          style.numFmt = Number.isInteger(pct)
            ? '0%'
            : Number.isInteger(pct * 10)
              ? '0.0%'
              : '0.00%'
        }
        worksheet[addr].s = style
      }
    })

    // Remove empty cells A..F on total row so they have no border/content, and style G..I
    for (let c = 0; c < 6; c++) {
      const addr = SXLSX.utils.encode_cell({ r: totalRowIndex, c })
      delete worksheet[addr]
    }

    const totalLabelAddr = SXLSX.utils.encode_cell({ r: totalRowIndex, c: 6 })
    worksheet[totalLabelAddr] = {
      t: 's',
      v: 'Total =',
      s: {
        font: { bold: true, color: { rgb: '000000' } },
        alignment: { horizontal: 'right', vertical: 'center' },
        border: thinBorder,
      },
    }

    const lastDataExcelRow = filtered.length + 1
    const totalValueAddr = SXLSX.utils.encode_cell({ r: totalRowIndex, c: 7 })
    worksheet[totalValueAddr] = {
      t: 'n',
      v: totalNominalPajak,
      f: `SUM(H2:H${lastDataExcelRow})`,
      s: {
        font: { bold: true, color: { rgb: '000000' } },
        alignment: { horizontal: 'right', vertical: 'center' },
        numFmt: '#,##0',
        border: thinBorder,
      },
    }

    const totalEndAddr = SXLSX.utils.encode_cell({ r: totalRowIndex, c: 8 })
    worksheet[totalEndAddr] = {
      t: 's',
      v: '',
      s: {
        border: thinBorder,
      },
    }

    worksheet['!cols'] = [
      { wch: 14 }, // Tanggal
      { wch: 18 }, // No. Invoice
      { wch: 48 }, // Nama Customer
      { wch: 20 }, // Produk / Layanan
      { wch: 14 }, // Tipe Pajak
      { wch: 18 }, // DPP
      { wch: 16 }, // Nilai Pajak (%)
      { wch: 18 }, // Nominal Pajak
      { wch: 20 }, // No Faktur Pajak
    ]

    const workbook = SXLSX.utils.book_new()
    SXLSX.utils.book_append_sheet(workbook, worksheet, 'Tax Report')
    SXLSX.writeFile(workbook, `tax-report-${new Date().toISOString().slice(0, 10)}.xlsx`)
  }

  // ─── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-teal-50/30 to-blue-50/20 p-6">
      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <div className="rounded-xl bg-orange-600 p-2.5 shadow-lg shadow-orange-200">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-5 text-white">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m3.75 9v6m3-3H9m1.5-12H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Tax Report</h1>
            <p className="text-sm text-slate-500">Laporan pajak yang diterima dari setiap transaksi.</p>
          </div>
        </div>
      </div>

      {/* ── Filters ─────────────────────────────────────────────────────────── */}
      <div className="mb-6 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-400">Filter Laporan</p>
        <div className="flex flex-wrap items-end gap-4">

          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-slate-600">Tanggal Mulai</label>
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-black focus:outline-none focus:ring-2 focus:ring-orange-300"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-slate-600">Tanggal Akhir</label>
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-black focus:outline-none focus:ring-2 focus:ring-orange-300"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-slate-600">Jenis Pajak</label>
            <select
              value={taxTypeFilter}
              onChange={e => {
                setTaxTypeFilter(e.target.value)
                setPphDisplayMode('all')
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-black focus:outline-none focus:ring-2 focus:ring-orange-300 min-w-[150px]"
            >
              <option value="all">Semua Jenis Pajak</option>
              {availableTaxes.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          {isSelectedTaxPPh && (
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-slate-600">Mode Tampilan PPh</label>
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={() => setPphDisplayMode('all')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${pphDisplayMode === 'all'
                    ? 'bg-orange-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  Semua
                </button>
                <button
                  type="button"
                  onClick={() => setPphDisplayMode('credit')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${pphDisplayMode === 'credit'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                  title="Pembayaran pihak lain ke kita berkurang"
                >
                  Credit
                </button>
                <button
                  type="button"
                  onClick={() => setPphDisplayMode('liability')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${pphDisplayMode === 'liability'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                  title="Pembayaran kita ke pihak lain berkurang"
                >
                  Liability
                </button>
              </div>
            </div>
          )}

          <button
            onClick={runReport}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-orange-200 transition-all hover:bg-orange-700 active:scale-95 disabled:opacity-60"
          >
            {loading ? <span className="loading loading-spinner loading-xs" /> : null}
            Tampilkan Laporan
          </button>
          <button
            onClick={toExcel}
            disabled={loading || !hasRun}
            className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-200 transition-all hover:bg-emerald-700 active:scale-95 disabled:opacity-60"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="size-4"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>
            Export Excel
          </button>
        </div>
      </div>

      {/* ── Summary Cards ────────────────────────────────────────────────────── */}
      {hasRun && !loading && (
        <div className="mb-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryCard label="Total Keseluruhan Pajak" value={fmtMoney(totalCalculatedTax)} color="amber" icon="💵" />
            <SummaryCard label="PPh Credit" value={fmtMoney(totalIncomingPph)} color="blue" icon="📥" />
            <SummaryCard label="PPh Liability" value={fmtMoney(totalOutgoingPph)} color="rose" icon="📤" />
            <SummaryCard label="Non-PPh (PPN / Lainnya)" value={fmtMoney(totalNonPph)} color="teal" icon="🧾" />
          </div>

          {Object.keys(taxSummary).length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {Object.entries(taxSummary).map(([taxName, amt], idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">{taxName}</p>
                  <p className="text-base font-bold text-slate-700 mt-0.5 truncate">{fmtMoney(amt as number)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Search Bar ───────────────────────────────────────────────────────── */}
      {hasRun && !loading && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-slate-500">
            {filtered.length} detail pajak ditemukan
            {isSelectedTaxPPh && (
              <span className="ml-2 text-xs font-semibold text-slate-700">
                (Mode: {pphDisplayMode === 'all' ? 'Credit & Liability' : pphDisplayMode === 'credit' ? 'Credit' : 'Liability'})
              </span>
            )}
          </span>
          <input
            type="search"
            placeholder="Cari transaksi, pelanggan/vendor, tipe…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-72 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-black focus:outline-none focus:ring-2 focus:ring-orange-300"
          />
        </div>
      )}

      {/* ── Table Card ───────────────────────────────────────────────────────── */}
      <div className="space-y-6">
        {loading ? (
          <div className="rounded-2xl border border-slate-100 bg-white shadow-sm flex flex-col items-center justify-center py-28 gap-3">
            <span className="loading loading-spinner loading-lg text-orange-600" />
            <p className="text-sm text-slate-400">Menghitung penerimaan pajak…</p>
          </div>
        ) : !hasRun ? (
          <div className="rounded-2xl border border-slate-100 bg-white shadow-sm flex flex-col items-center justify-center py-28 text-slate-400 gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1" stroke="currentColor" className="size-16 text-slate-200 mb-2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m5.231 13.481L15 17.25m-4.5-15H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9ZM9.75 14.25l1.039 1.039" />
            </svg>
            <p className="font-semibold">Pilih periode lalu klik <span className="text-orange-600">Tampilkan Laporan</span></p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-100 bg-white shadow-sm py-20 text-center text-slate-400 text-sm">
            Tidak ada data pajak pada periode ini.
          </div>
        ) : (
          <>
            {(!isSelectedTaxPPh || pphDisplayMode === 'all' || pphDisplayMode === 'credit') && (incomingPphItems.length > 0 || isSelectedTaxPPh) && (
              <TaxSectionTable
                title="PPh Credit"
                subtitle=""
                badgeColor="blue"
                rows={incomingPphItems}
                totalAmount={totalIncomingPph}
                partyLabel="Pelanggan"
                amountPrefix="-"
                amountColor="text-blue-600"
                showPphProof
              />
            )}

            {(!isSelectedTaxPPh || pphDisplayMode === 'all' || pphDisplayMode === 'liability') && (outgoingPphItems.length > 0 || isSelectedTaxPPh) && (
              <TaxSectionTable
                title="PPh Liability"
                subtitle=""
                badgeColor="rose"
                rows={outgoingPphItems}
                totalAmount={totalOutgoingPph}
                partyLabel="Vendor"
                amountPrefix="-"
                amountColor="text-rose-600"
                showPphProof
              />
            )}

            {!isSelectedTaxPPh && nonPphItems.length > 0 && (
              <TaxSectionTable
                title="Pajak Non-PPh (PPN / Lainnya)"
                subtitle="Pajak pertambahan nilai atau pajak non-PPh lainnya dari transaksi penjualan & jasa"
                badgeColor="emerald"
                rows={nonPphItems}
                totalAmount={totalNonPph}
                partyLabel="Pelanggan"
                amountPrefix="+"
                amountColor="text-emerald-600"
                showTaxInvoiceNumber={isSelectedTaxPPN}
              />
            )}
          </>
        )}
      </div>
    </div>
  )
}

// ─── Tax Section Table Component ──────────────────────────────────────────────
function TaxSectionTable({
  title,
  subtitle,
  badgeColor,
  rows,
  totalAmount,
  partyLabel,
  amountPrefix,
  amountColor,
  showPphProof = false,
  showTaxInvoiceNumber = false,
}: {
  title: string
  subtitle: string
  badgeColor: 'blue' | 'rose' | 'emerald'
  rows: TaxEntry[]
  totalAmount: number
  partyLabel: string
  amountPrefix: string
  amountColor: string
  showPphProof?: boolean
  showTaxInvoiceNumber?: boolean
}) {
  const headerBadgeMap = {
    blue: 'bg-blue-50 text-blue-700 border-blue-200',
    rose: 'bg-rose-50 text-rose-700 border-rose-200',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  }

  return (
    <div className="rounded-2xl border border-slate-100 bg-white shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4 bg-slate-50/60">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-800">{title}</h2>
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${headerBadgeMap[badgeColor]}`}>
              {rows.length} transaksi
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Subtotal Bagian Ini</p>
          <p className={`text-lg font-bold font-mono ${amountColor}`}>{fmtMoney(totalAmount)}</p>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="py-10 text-center text-slate-400 text-sm">
          Tidak ada data pada bagian ini untuk periode & filter yang dipilih.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left">Tanggal</th>
                <th className="px-4 py-3 text-left">Nomor Transaksi</th>
                <th className="px-4 py-3 text-left">{partyLabel}</th>
                <th className="px-4 py-3 text-left">Produk / Layanan</th>
                <th className="px-4 py-3 text-left">Tipe Pajak</th>
                <th className="px-4 py-3 text-right">Tax Base (Subtotal)</th>
                <th className="px-4 py-3 text-right">Nominal Pajak</th>
                {showTaxInvoiceNumber && (
                  <th className="px-4 py-3 text-left">No. Faktur Pajak</th>
                )}
                {showPphProof && (
                  <th className="px-4 py-3 text-center">Bukti Potong PPh</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3.5 text-slate-500 text-xs whitespace-nowrap">{fmtDate(row.date)}</td>
                  <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                    <span className="bg-slate-100 rounded px-1.5 py-0.5 border border-slate-200">{row.transactionNumber}</span>
                    <span className="ml-1.5 text-[10px] text-slate-400">{row.source}</span>
                  </td>
                  <td className="px-4 py-3.5 text-slate-800 font-medium truncate max-w-[160px]">{row.customerName}</td>
                  <td className="px-4 py-3.5 text-slate-700 truncate max-w-[200px] text-xs">{row.productName}</td>
                  <td className="px-4 py-3.5 font-semibold text-slate-700 text-xs">{row.taxName}</td>
                  <td className="px-4 py-3.5 text-right font-mono text-slate-600 text-xs">{fmtMoney(row.subTotal)}</td>
                  <td className={`px-4 py-3.5 text-right font-mono font-bold text-xs ${amountColor}`}>
                    {amountPrefix}{fmtMoney(row.taxAmount)}
                  </td>
                  {showTaxInvoiceNumber && (
                    <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap">
                      {row.taxInvoiceNumber ? (
                        <span className="inline-flex items-center rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 border border-emerald-200">
                          {row.taxInvoiceNumber}
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                  )}
                  {showPphProof && (
                    <td className="px-4 py-3.5 text-center text-xs whitespace-nowrap">
                      {row.pphProofFile ? (
                        <a
                          href={row.pphProofFile}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-100 border border-teal-200"
                          title={row.pphProofFileName || 'Lihat Bukti Potong PPh'}
                        >
                          Lihat File
                        </a>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ─── Summary Card Component ───────────────────────────────────────────────────
function SummaryCard({ label, value, color, icon }: {
  label: string
  value: string | number
  color: 'emerald' | 'rose' | 'amber' | 'violet' | 'blue' | 'teal'
  icon?: string
}) {
  const colorMap = {
    emerald: "border-emerald-100 bg-emerald-50 text-emerald-700",
    rose: "border-rose-100 bg-rose-50 text-rose-700",
    amber: "border-amber-100 bg-amber-50 text-amber-700",
    violet: "border-violet-100 bg-violet-50 text-violet-700",
    blue: "border-blue-100 bg-blue-50 text-blue-700",
    teal: "border-teal-100 bg-teal-50 text-teal-700",
  }

  return (
    <div className={`rounded-2xl border p-5 shadow-sm ${colorMap[color]}`}>
      <p className="mb-1 text-[11px] font-semibold uppercase tracking-widest opacity-70">
        {icon && <span className="mr-1">{icon}</span>}{label}
      </p>
      <p className="text-xl sm:text-2xl font-bold truncate" title={String(value)}>{value}</p>
    </div>
  )
}
