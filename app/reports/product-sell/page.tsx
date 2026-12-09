"use client"

import { useState, useEffect } from "react"
import useAuth from "@/store/auth"
import { useRouter } from "next/navigation"
import * as SXLSX from 'xlsx-js-style'

// ─── Types ────────────────────────────────────────────────────────────────────
type ProductSellEntry = {
  id: string
  transactionNumber: string
  invoiceNumber?: string
  date: string
  customerName: string
  productName: string
  productType: string
  qty: number
  subTotal: number
  source: string,
  dpp: number,
  taxes: { name: string, percentage: number, isPPh?: boolean }[],
  npwp?: string,
  void: boolean,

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
export default function ProductSellReportPage() {
  const router = useRouter()
  const hasHydrated = useAuth((s) => s._hasHydrated)
  const loggedIn = useAuth((s) => s.loggedIn)
  const masterAccountId = useAuth((s) => s.masterAccountId)

  const [startDate, setStartDate] = useState(firstOfMonthStr())
  const [endDate, setEndDate] = useState(todayStr())
  const [search, setSearch] = useState("")
  const [productTypeFilter, setProductTypeFilter] = useState('all')
  const [selectedProduct, setSelectedProduct] = useState('all')
  const [items, setItems] = useState<ProductSellEntry[]>([])
  const [summary, setSummary] = useState<Record<string, { qty: number, subTotal: number }>>({})
  const [loading, setLoading] = useState(false)
  const [hasRun, setHasRun] = useState(false)
  const [allProducts, setAllProducts] = useState<any[]>([])
  // Total dari API (konsisten dengan perhitungan dashboard)
  const [apiTotalRevenue, setApiTotalRevenue] = useState<number>(0)
  const [apiTotalTransactions, setApiTotalTransactions] = useState<number>(0)

  const [totalMinus, setTotalMinus] = useState<number>(0)
  const [totalVoid, setTotalVoid] = useState<number>(0)

  // ─── Fetch Products for Dropdown ─────────────────────────────────────────────
  useEffect(() => {
    if (masterAccountId) {
      fetch(`/api/web/products?id=${masterAccountId}&type=all`)
        .then(res => res.json())
        .then(data => {
          if (data && data.result) {
            setAllProducts(data.result)
          }
        })
        .catch(console.error)
    }
  }, [masterAccountId])

  // ─── Auth guard ─────────────────────────────────────────────────────────────
  if (!hasHydrated) return null
  if (!loggedIn) { router.push("/login"); return null }



  // ─── Fetch ───────────────────────────────────────────────────────────────────
  async function runReport() {
    setLoading(true)
    setItems([])
    setSummary({})
    setApiTotalRevenue(0)
    setApiTotalTransactions(0)
    try {
      // Kirim startDate & endDate ke API agar filtering dilakukan server-side
      const params = new URLSearchParams({
        id: masterAccountId,
        startDate: startDate,
        endDate: endDate
      })
      const res = await fetch(`/api/web/reports/product-sell?${params}`)
      const data = await res.json()



      if (!data.error && data.result) {

        if (Array.isArray(data.result.data)) {
          data.result.data.forEach((d: any, idx: number) => {
            const taxes = Array.isArray(d.taxes) ? d.taxes : []
            taxes.forEach((t: any, tIdx: number) => {
              taxes[tIdx].percentage = d.dpp ? (t.taxValue / d.dpp) * 100 : 0
            })

            data.result.data[idx].taxes = taxes
          })
        }

        console.log("--------------------")
        console.log(data.result.data)
        console.log("--------------------")
        // Data sudah difilter tanggal oleh API — langsung set tanpa filter ulang
        setItems(data.result.data ?? [])
        setSummary(data.result.summary ?? {})

        // Total dari API: dihitung dengan pipeline identik dengan dashboard
        setApiTotalRevenue(data.result.totalRevenue ?? 0)
        setApiTotalTransactions(data.result.totalTransactions ?? 0)
        setTotalMinus(data.result.totalMinus)
        setTotalVoid(data.result.totalVoid)

        setHasRun(true)
      }
      else {
        alert(data.message || "Gagal memuat laporan")
      }
    }
    catch (e: unknown) {
      alert((e as Error).message)
    }
    finally {
      setLoading(false)
    }
  }

  // ─── Derived ─────────────────────────────────────────────────────────────────
  let filtered = items

  if (productTypeFilter !== 'all') {
    filtered = filtered.filter(i => i.productType === productTypeFilter)
  }

  const uniqueProducts = Array.from(new Set(
    (allProducts || [])
      .filter(p => p && typeof p === 'object' && p.productName)
      .filter(p => productTypeFilter === 'all' || (p.productType && p.productType.toLowerCase() === productTypeFilter.toLowerCase()))
      .map(p => p.productName)
  )).filter(Boolean).sort()

  if (selectedProduct !== 'all') {
    filtered = filtered.filter(i => i.productName === selectedProduct)
  }

  if (search.trim()) {
    const s = search.toLowerCase()
    filtered = filtered.filter(r =>
      r.productName.toLowerCase().includes(s) ||
      r.transactionNumber.toLowerCase().includes(s) ||
      (r.invoiceNumber && r.invoiceNumber.toLowerCase().includes(s)) ||
      r.customerName.toLowerCase().includes(s)
    )
  }



  // Bangun unifiedData dari items yang sudah difilter
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let unifiedData: any[] = []

  if (productTypeFilter === 'Good' || productTypeFilter === 'all') {
    const goodData = filtered.filter(r => r.productType !== 'Service').map(row => ({
      id: row.id,
      date: row.date,
      invoiceNumber: row.invoiceNumber || '-',
      salesOrderNumber: row.transactionNumber,
      customerName: row.customerName,
      productName: row.productName,
      value: row.subTotal,
      payAmount: row.subTotal,
      paid: true,
      type: 'Good',
      qty: row.qty,
      npwp: row.npwp,
      void: row.void
    }))
    unifiedData = [...unifiedData, ...goodData]
  }

  if (productTypeFilter === 'Service' || productTypeFilter === 'all') {
    const serviceData = filtered.filter(r => r.productType === 'Service').map(row => ({
      id: row.id,
      date: row.date,
      invoiceNumber: row.transactionNumber,
      salesOrderNumber: row.transactionNumber,
      customerName: row.customerName,
      productName: row.productName,
      value: row.subTotal,
      payAmount: row.subTotal,
      paid: true,
      type: 'Service',
      qty: row.qty,
      dpp: row.dpp,
      taxes: row.taxes,
      npwp: row.npwp,
      void: row.void
    }))
    unifiedData = [...unifiedData, ...serviceData]
  }

  // Sort berdasarkan nomor belakang invoiceNumber (ascending)
  function getTrailingNumber(invoiceNumber: string): number {
    if (!invoiceNumber) return 0
    const match = invoiceNumber.match(/(\d+)$/)
    return match ? parseInt(match[1], 10) : 0
  }
  unifiedData.sort((a, b) => getTrailingNumber(a.invoiceNumber) - getTrailingNumber(b.invoiceNumber))

  // Gunakan totalRevenue dari API (konsisten dengan dashboard) ketika tidak ada filter produk/tipe
  // Jika ada filter tambahan (tipe/produk/search), hitung dari baris yang tampil
  const isFiltered = productTypeFilter !== 'all' || selectedProduct !== 'all' || search.trim() !== ''
  const totalCalculatedRevenue = isFiltered
    ? unifiedData.reduce((acc, row) => acc + row.value, 0)
    : apiTotalRevenue
  const totalTransactionCount = isFiltered ? unifiedData.length : apiTotalTransactions

  function toExcel() {
    unifiedData.forEach((row, index) => {
      if (!row.void) {
        unifiedData[index].void = false
      }
    })

    const totalMinus = unifiedData.filter((row) => row.void).map((r) => r.dpp).reduce((sum, num) => sum + num, 0)

    const pphGrandTotalCorrectionValue = unifiedData
      .filter((row) => row.void)
      .flatMap((row) => row.taxes || [])
      .filter((tax) => tax?.isPPh)
      .reduce((sum, tax) => sum + (Number(tax.taxValue) || 0), 0)


    if (unifiedData.length === 0) return alert('Tidak ada data untuk diexport')

    // Collect all unique tax names and their type (isPPh) by checking the name
    const taxInfo = new Map<string, boolean>()
    unifiedData.forEach(row => {
      if (Array.isArray(row.taxes)) {
        row.taxes.forEach((t: any) => {
          if (t && t.taxName) {
            const isPPh = t.isPPh
            taxInfo.set(t.taxName, isPPh)
          }
        })

        // jika row.taxes tidak menyertakan pajak yang status isPPh nya false, tambahkan pajak "PPN" dengan nilai 0
        if (!row.taxes.some((t: any) => t && !t.isPPh)) {
          row.taxes.push({
            taxName: 'PPN',
            percentage: 0,
            taxValue: 0,
            isPPh: false
          })
          taxInfo.set('PPN', false)
        }
      }
    })

    const taxCols = Array.from(taxInfo.keys())

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any[] = unifiedData.map((row, i) => {
      const rowData: any = {
        'NO': i + 1,
        'NO. TRANSAKSI': row.invoiceNumber || '-',
        'NPWP': row.npwp || '',
        'TGL PENJUALAN': fmtDate(row.date),
        'NAMA CUSTOMER': row.customerName || '-',
        'DESKRIPSI': row.productName || '-',
        'DPP': row.value,
      }

      // Initialize all tax columns to 0
      taxCols.forEach(tc => { rowData[tc] = 0 })

      // Assign tax percentage or nominal based on isPPh
      if (Array.isArray(row.taxes)) {
        row.taxes.forEach((t: any) => {
          if (t && t.taxName) {
            const pct = parseFloat(t.percentage) || 0
            if (taxInfo.get(t.taxName)) {
              rowData[t.taxName] = t.taxValue
            }
            else {
              rowData[t.taxName] = pct ? `${pct}%` : '0%'
            }
          }
        })
      }

      return rowData
    })

    const totalQty = unifiedData.reduce((acc, row) => acc + (row.qty || 0), 0)
    const totalNilai = unifiedData.reduce((acc, row) => acc + (row.value || 0), 0)

    const grandTotalRow: any = {
      'NO': '',
      'NO. TRANSAKSI': '',
      'NPWP': '',
      'TGL PENJUALAN': '',
      'NAMA CUSTOMER': '',
      'DESKRIPSI': 'GRAND TOTAL',
      'DPP': totalNilai - totalMinus,
    }

    // Jumlahkan hanya kolom nominal (PPh), sisanya biarkan kosong
    taxCols.forEach(tc => {
      if (taxInfo.get(tc)) {
        grandTotalRow[tc] = data.reduce(
          (acc, row) => acc + (typeof row[tc] === 'number' ? row[tc] : 0),
          0
        ) - unifiedData
          .filter((row) => row.void)
          .flatMap((row) => row.taxes || [])
          .filter((tax) => tax?.isPPh && tax.taxName === tc)
          .reduce((sum, tax) => sum + (Number(tax.taxValue) || 0), 0)
      }
      else {
        grandTotalRow[tc] = ''
      }
    })

    data.push(grandTotalRow)

    const sd = new Date(startDate)
    const month = sd.toLocaleString('id-ID', { month: 'long' })
    const year = sd.getFullYear()
    const titleText = `LAPORAN PENJUALAN PERIODE ${month.toUpperCase()} ${year}`

    const worksheet = SXLSX.utils.json_to_sheet([])

    // Add title
    SXLSX.utils.sheet_add_aoa(worksheet, [[titleText]], { origin: "A1" })

    // Add data table starting at row 3 (skip row 2)
    SXLSX.utils.sheet_add_json(worksheet, data, { origin: "A3" })

    unifiedData.forEach((row, index) => {
      if (!row.void) return

      const excelRow = index + 3 // Data pertama berada di Excel row 3

      for (let col = 0; col < Object.keys(data[0]).length; col++) {
        const cellAddress = SXLSX.utils.encode_cell({
          r: excelRow,
          c: col
        })

        if (!worksheet[cellAddress]) continue

        worksheet[cellAddress].s = {
          ...worksheet[cellAddress].s,
          fill: {
            patternType: 'solid',
            fgColor: { rgb: 'FFFF0000' }
          },
          font: {
            ...worksheet[cellAddress].s?.font,
            color: { rgb: 'FFFFFFFF' }
          }
        }
      }
    })

    // Format numbers so they show with thousands separator in Excel (and sum works)
    for (const key in worksheet) {
      if (key.startsWith('!')) continue;
      const cell = worksheet[key];
      // Format number cells (skip column A which is 'NO' or 'Date')
      if (cell.t === 'n' && !key.startsWith('A')) {
        cell.z = '#,##0';
      }
    }

    // Merge cells for title to center it
    const colCount = 8
    worksheet['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } }
    ]

    // Style title
    if (worksheet['A1']) {
      worksheet['A1'].s = {
        alignment: { horizontal: 'center', vertical: 'center' },
        font: { bold: true, sz: 16 }
      }
    }

    // Set row height for the title
    worksheet['!rows'] = [
      { hpt: 30 }
    ]

    // Set column widths
    worksheet['!cols'] = [
      { wch: 5 },  // NO
      { wch: 15 }, // TGL PENJUALAN
      { wch: 25 }, // NO. TRANSAKSI
      { wch: 40 }, // CUSTOMER
      { wch: 30 }, // PRODUK / LAYANAN
      { wch: 10 }, // TIPE
      { wch: 8 },  // QTY
      { wch: 18 }, // NILAI
    ]

    const workbook = SXLSX.utils.book_new()
    SXLSX.utils.book_append_sheet(workbook, worksheet, 'Product Sales')
    SXLSX.writeFile(workbook, `product-sales-${new Date().toISOString().slice(0, 10)}.xlsx`)

  }


  // ─── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-teal-50/30 to-blue-50/20 p-6">
      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <div className="rounded-xl bg-orange-600 p-2.5 shadow-lg shadow-orange-200">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-5 text-white">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 21v-7.5a.75.75 0 0 1 .75-.75h3a.75.75 0 0 1 .75.75V21m-4.5 0H2.36m11.14 0H18m0 0h3.64m-1.39 0V9.349m-16.5 11.65V9.35m0 0a3.001 3.001 0 0 0 3.75-.615A2.993 2.993 0 0 0 9.75 9.75c.896 0 1.7-.393 2.25-1.016a2.993 2.993 0 0 0 2.25 1.016c.896 0 1.7-.393 2.25-1.016a3.001 3.001 0 0 0 3.75.614m-16.5 0a3.004 3.004 0 0 1-.621-4.72L4.318 3.44A1.5 1.5 0 0 1 5.378 3h13.243a1.5 1.5 0 0 1 1.06.44l1.19 1.189a3.004 3.004 0 0 1-.621 4.72m-13.5 8.65h3.75a.75.75 0 0 0 .75-.75V15h-1.5v5.25m5.25-10.5V15m1.5-4.5V15" />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Product Sales Report</h1>
            <p className="text-sm text-slate-500">Laporan penjualan produk dan layanan.</p>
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
            <label className="text-xs font-semibold text-slate-600">Tipe Produk</label>
            <select
              value={productTypeFilter}
              onChange={e => {
                setProductTypeFilter(e.target.value)
                setSelectedProduct('all')
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-black focus:outline-none focus:ring-2 focus:ring-orange-300 min-w-[150px]"
            >
              <option value="all">Semua Tipe</option>
              <option value="Good">Barang (Good)</option>
              <option value="Service">Layanan (Service)</option>
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-slate-600">Produk / Layanan</label>
            <select
              value={selectedProduct}
              onChange={e => setSelectedProduct(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-black focus:outline-none focus:ring-2 focus:ring-orange-300 min-w-[150px]"
            >
              <option value="all">Semua</option>
              {uniqueProducts.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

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
            disabled={loading || !hasRun || productTypeFilter === 'all'}
            className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-200 transition-all hover:bg-emerald-700 active:scale-95 disabled:opacity-60"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="size-4"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>
            Export Excel
          </button>
        </div>
      </div>

      {/* ── Summary Cards ────────────────────────────────────────────────────── */}
      {hasRun && !loading && (
        <div className="mb-6 flex gap-4 ">
          <SummaryCard label="Total Pendapatan" value={fmtMoney(Math.round(totalCalculatedRevenue - totalMinus))} color="emerald" icon="💰" />
          <SummaryCard label="Total Transaksi" value={totalTransactionCount - totalVoid} color="amber" icon="📄" />
        </div>
      )}

      {/* ── Table Card ───────────────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-slate-100 bg-white shadow-sm overflow-hidden">
        {hasRun && !loading && (
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-3">
            <span className="text-sm text-slate-500">
              {unifiedData.length} rincian penjualan ditemukan
            </span>
            <input
              type="search"
              placeholder="Cari transaksi, pelanggan, produk…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-72 rounded-xl border border-slate-200 px-4 py-2 text-sm text-black focus:outline-none focus:ring-2 focus:ring-orange-300"
            />
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-28 gap-3">
            <span className="loading loading-spinner loading-lg text-orange-600" />
            <p className="text-sm text-slate-400">Menghitung penjualan produk…</p>
          </div>
        ) : !hasRun ? (
          <div className="flex flex-col items-center justify-center py-28 text-slate-400 gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1" stroke="currentColor" className="size-16 text-slate-200 mb-2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 21v-7.5a.75.75 0 0 1 .75-.75h3a.75.75 0 0 1 .75.75V21m-4.5 0H2.36m11.14 0H18m0 0h3.64m-1.39 0V9.349m-16.5 11.65V9.35m0 0a3.001 3.001 0 0 0 3.75-.615A2.993 2.993 0 0 0 9.75 9.75c.896 0 1.7-.393 2.25-1.016a2.993 2.993 0 0 0 2.25 1.016c.896 0 1.7-.393 2.25-1.016a3.001 3.001 0 0 0 3.75.614m-16.5 0a3.004 3.004 0 0 1-.621-4.72L4.318 3.44A1.5 1.5 0 0 1 5.378 3h13.243a1.5 1.5 0 0 1 1.06.44l1.19 1.189a3.004 3.004 0 0 1-.621 4.72m-13.5 8.65h3.75a.75.75 0 0 0 .75-.75V15h-1.5v5.25m5.25-10.5V15m1.5-4.5V15" />
            </svg>
            <p className="font-semibold">Pilih periode lalu klik <span className="text-orange-600">Tampilkan Laporan</span></p>
          </div>
        ) : unifiedData.length === 0 ? (
          <div className="py-20 text-center text-slate-400 text-sm">Tidak ada data penjualan pada periode ini.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-center">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-center">Date</th>
                  <th className="px-4 py-3 text-center">Invoice Number</th>
                  <th className="px-4 py-3 text-center">Customer</th>
                  <th className="px-4 py-3 text-center">Description</th>
                  <th className="px-4 py-3 text-center">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {unifiedData.map((row) => (
                  <tr key={row.id} className={row.void ? 'text-red-900' : ''}>
                    <td className="px-4 py-3.5 text-xs whitespace-nowrap">{fmtDate(row.date)}</td>
                    <td className="px-4 py-3.5 font-mono text-xs">{row.invoiceNumber}</td>
                    <td className="px-4 py-3.5 font-medium truncate text-xs">{row.customerName}</td>
                    <td className="px-4 py-3.5 text-xs font-medium">{row.productName}</td>
                    <td className="px-4 py-3.5 font-mono text-xs">{fmtMoney(row.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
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
    <div className={`rounded-2xl border p-5 shadow-sm ${colorMap[color]} flex-1`}>
      <p className="mb-1 text-[11px] font-semibold uppercase tracking-widest opacity-70">
        {icon && <span className="mr-1">{icon}</span>}{label}
      </p>
      <p className="text-xl sm:text-2xl font-bold truncate" title={String(value)}>{value}</p>
    </div>
  )
}
