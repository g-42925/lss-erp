"use client"
import React, { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import useFetch from '@/hooks/useFetch'


import useAuth from '@/store/auth'

const MONTH_OPTIONS = [
  { value: '01', label: 'Januari' },
  { value: '02', label: 'Februari' },
  { value: '03', label: 'Maret' },
  { value: '04', label: 'April' },
  { value: '05', label: 'Mei' },
  { value: '06', label: 'Juni' },
  { value: '07', label: 'Juli' },
  { value: '08', label: 'Agustus' },
  { value: '09', label: 'September' },
  { value: '10', label: 'Oktober' },
  { value: '11', label: 'November' },
  { value: '12', label: 'Desember' },
]

export default function CoaPage() {
  const masterAccountId = useAuth((state) => state.masterAccountId)
  const hasHydrated = useAuth((s) => s._hasHydrated)
  const [openModal, setOpenModal] = useState(false)
  const [editingCoa, setEditingCoa] = useState<any>(null)

  const [accountCode, setAccountCode] = useState("")
  const [accountName, setAccountName] = useState("")
  const [category, setCategory] = useState("Asset")

  // Cashflow assignment modal state
  const [cashflowModalOpen, setCashflowModalOpen] = useState(false)
  const [selectedCoa, setSelectedCoa] = useState<any>(null)
  const [cashflows, setCashflows] = useState<any[]>([])
  const [bankAccounts, setBankAccounts] = useState<any[]>([])
  const [loadingCashflows, setLoadingCashflows] = useState(false)
  const [savingCashflows, setSavingCashflows] = useState(false)
  const [selectedCashflowIds, setSelectedCashflowIds] = useState<string[]>([])
  const [cashflowSearch, setCashflowSearch] = useState("")
  const [cashflowFilter, setCashflowFilter] = useState<'all' | 'in' | 'out' | 'initial' | 'selected' | 'unassigned'>('all')
  const [accountTypeFilter, setAccountTypeFilter] = useState<'all' | 'Cash' | 'Bank'>('all')
  const [selectedBankAccountId, setSelectedBankAccountId] = useState<string>("")
  const [cashflowYear, setCashflowYear] = useState<string>("")
  const [cashflowMonth, setCashflowMonth] = useState<string>("")

  const getCoaFn = useFetch<any[], any>({
    url: '',
    method: 'GET',
    onError: (m) => alert(m)
  })

  const addCoaFn = useFetch<any, any>({
    url: '/api/web/finance/accounting/coa',
    method: 'POST',
    onError: (m) => alert(m)
  })

  const editCoaFn = useFetch<any, any>({
    url: '/api/web/finance/accounting/coa',
    method: 'PUT',
    onError: (m) => alert(m)
  })

  useEffect(() => {
    if (masterAccountId && hasHydrated) {
      getCoaFn.fn(`/api/web/finance/accounting/coa?id=${masterAccountId}`, null, (res: any) => { })
    }
  }, [masterAccountId, hasHydrated])

  function generateNextAccountCode(coas: Array<{ accountCode?: string }> = []): string {
    const hundredCodes = coas
      .map((c) => Number(String(c?.accountCode || '').trim()))
      .filter((n) => Number.isInteger(n) && n >= 100 && n < 1000)

    if (hundredCodes.length === 0) {
      return "100"
    }

    return String(Math.max(...hundredCodes) + 1)
  }

  function openCreateModal() {
    setEditingCoa(null)
    setAccountCode(generateNextAccountCode(getCoaFn.result || []))
    setAccountName("")
    setCategory("Asset")
    setOpenModal(true)
  }

  function openEditModal(coa: any) {
    setEditingCoa(coa)
    setAccountCode(coa.accountCode || "")
    setAccountName(coa.accountName || "")
    setCategory(coa.category || "Asset")
    setOpenModal(true)
  }

  function submitCoa(e: React.FormEvent) {
    e.preventDefault()
    if (editingCoa) {
      const payload = JSON.stringify({
        id: masterAccountId,
        coaId: editingCoa._id,
        accountCode: accountCode,
        accountName: accountName,
        category: category
      })

      editCoaFn.fn('', payload, (res: any) => {
        setOpenModal(false)
        setEditingCoa(null)
        getCoaFn.reset(res)
        setAccountCode("")
        setAccountName("")
        setCategory("Asset")
      })
      return
    }

    const payload = JSON.stringify({
      id: masterAccountId,
      accountCode: accountCode,
      accountName: accountName,
      category: category
    })

    addCoaFn.fn('', payload, (res: any) => {
      setOpenModal(false)
      getCoaFn.reset(res)
      setAccountCode("")
      setAccountName("")
      setCategory("Asset")
    })
  }

  async function openAssignCashflowModal(coa: any) {
    setSelectedCoa(coa)
    setCashflowModalOpen(true)
    setCashflowSearch("")
    setCashflowFilter("all")
    setAccountTypeFilter("all")
    setSelectedBankAccountId("")
    setCashflowYear("")
    setCashflowMonth("")
    setLoadingCashflows(true)
    try {
      const res = await fetch(`/api/web/finance/accounting/coa/cashflows?id=${masterAccountId}`, {
        cache: 'no-store'
      })
      const data = await res.json()
      if (data.error || data.noResult) {
        alert(data.message || "Gagal memuat data cashflow")
        setCashflows([])
        setBankAccounts([])
        setSelectedCashflowIds([])
      } else {
        const list = data.result?.cashflows || []
        const banks = data.result?.bankAccounts || []
        setCashflows(list)
        setBankAccounts(banks)
        setSelectedCashflowIds(
          list
            .filter((cf: any) => cf.coaId === coa._id)
            .map((cf: any) => cf.selectionKey || cf._id)
        )
      }
    } catch (err: any) {
      alert(err?.message || "Terjadi kesalahan saat memuat cashflow")
    } finally {
      setLoadingCashflows(false)
    }
  }

  function toggleCashflowSelection(cashflowId: string) {
    setSelectedCashflowIds((prev) =>
      prev.includes(cashflowId)
        ? prev.filter((id) => id !== cashflowId)
        : [...prev, cashflowId]
    )
  }

  const cashflowYears = Array.from(
    new Set(
      cashflows
        .map((cf) => {
          const d = new Date(cf.date)
          return Number.isNaN(d.getTime()) ? '' : String(d.getFullYear())
        })
        .filter(Boolean)
    )
  ).sort((a, b) => Number(b) - Number(a))

  const filteredCashflows = cashflows.filter((cf) => {
    if (accountTypeFilter === 'Cash' && cf.accountType !== 'Cash') return false
    if (accountTypeFilter === 'Bank') {
      if (cf.accountType !== 'Bank') return false
      if (selectedBankAccountId && cf.bankAccountId !== selectedBankAccountId) return false
    }

    if (cashflowYear || cashflowMonth) {
      const d = new Date(cf.date)
      if (Number.isNaN(d.getTime())) return false
      if (cashflowYear && String(d.getFullYear()) !== cashflowYear) return false
      if (cashflowMonth && String(d.getMonth() + 1).padStart(2, '0') !== cashflowMonth) return false
    }

    if (cashflowFilter === 'in' && cf.type !== 'in') return false
    if (cashflowFilter === 'out' && cf.type !== 'out') return false
    if (cashflowFilter === 'initial' && cf.type !== 'initial') return false
    const key = cf.selectionKey || cf._id
    if (cashflowFilter === 'selected' && !selectedCashflowIds.includes(key)) return false
    if (cashflowFilter === 'unassigned' && cf.coaId !== null) return false

    const q = cashflowSearch.trim().toLowerCase()
    if (!q) return true
    return [
      cf.reference,
      cf.from,
      cf.to,
      cf.source,
      cf.bankName,
      cf.bankAccountNumber,
      cf.accountType,
      cf.coa?.accountCode,
      cf.coa?.accountName,
      String(cf.amount || '')
    ].some((val) => String(val || '').toLowerCase().includes(q))
  })

  function toggleSelectAllFiltered() {
    const filteredIds = filteredCashflows.map((cf) => cf.selectionKey || cf._id)
    const allFilteredSelected =
      filteredIds.length > 0 && filteredIds.every((id) => selectedCashflowIds.includes(id))

    if (allFilteredSelected) {
      setSelectedCashflowIds((prev) => prev.filter((id) => !filteredIds.includes(id)))
    } else {
      setSelectedCashflowIds((prev) => Array.from(new Set([...prev, ...filteredIds])))
    }
  }

  async function saveCashflowAssignment() {
    if (!selectedCoa || !masterAccountId) return
    setSavingCashflows(true)
    try {
      const selectedItems = cashflows
        .filter((cf) => selectedCashflowIds.includes(cf.selectionKey || cf._id))
        .map((cf) => ({
          entityType: cf.entityType || 'cashflow',
          id: cf._id,
        }))

      const res = await fetch('/api/web/finance/accounting/coa/cashflows', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: masterAccountId,
          coaId: selectedCoa._id,
          selectedItems,
        }),
      })
      const data = await res.json()
      if (data.error || data.noResult) {
        alert(data.message || "Gagal menyimpan pilihan cashflow")
      } else {
        setCashflowModalOpen(false)
        setSelectedCoa(null)
        getCoaFn.fn(`/api/web/finance/accounting/coa?id=${masterAccountId}`, null, () => { })
      }
    } catch (err: any) {
      alert(err?.message || "Terjadi kesalahan saat menyimpan")
    } finally {
      setSavingCashflows(false)
    }
  }

  function formatRupiah(amount: number) {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(amount || 0)
  }

  function formatDate(dateStr: string) {
    if (!dateStr) return '-'
    return new Date(dateStr).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  }

  const categoryColors: Record<string, string> = {
    'Asset': 'bg-blue-100 text-blue-700 border-blue-200',
    'Liability': 'bg-red-100 text-red-700 border-red-200',
    'Equity': 'bg-purple-100 text-purple-700 border-purple-200',
    'Revenue': 'bg-green-100 text-green-700 border-green-200',
    'Expense': 'bg-orange-100 text-orange-700 border-orange-200',
  }

  return (
    <div className="flex flex-col min-h-screen bg-gray-50 pb-20">
      <div className="bg-gradient-to-r from-blue-900 to-indigo-900 p-8 shadow-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 p-12 opacity-10 pointer-events-none">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-32 h-32 text-white">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 9.776c.112-.017.227-.026.344-.026h15.812c.117 0 .232.009.344.026m-16.5 0a2.25 2.25 0 00-1.883 2.542l.857 6a2.25 2.25 0 002.227 1.932H19.05a2.25 2.25 0 002.227-1.932l.857-6a2.25 2.25 0 00-1.883-2.542m-16.5 0V6A2.25 2.25 0 016 3.75h3.879a1.5 1.5 0 011.06.44l2.122 2.12a1.5 1.5 0 001.06.44H18A2.25 2.25 0 0120.25 9v.776" />
          </svg>
        </div>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center relative z-10">
          <div className="mb-4 sm:mb-0">
            <h1 className="text-3xl font-extrabold text-white tracking-tight">Chart of Accounts</h1>
          </div>
          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 bg-white text-indigo-900 px-5 py-2.5 rounded-full font-bold shadow-[0_8px_15px_rgba(0,0,0,0.1)] hover:shadow-[0_12px_20px_rgba(0,0,0,0.2)] hover:-translate-y-0.5 transition-all active:scale-95"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            New Account
          </button>
        </div>
      </div>

      <div className="p-6 md:p-8 max-w-6xl mx-auto w-full">
        {getCoaFn.loading ? (
          <div className="flex justify-center items-center py-20">
            <span className="loading loading-spinner loading-lg text-indigo-600"></span>
          </div>
        ) : (
          <div className="bg-white rounded-3xl shadow-[0_8px_30px_rgba(0,0,0,0.04)] border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="py-4 px-6 font-bold text-gray-600 text-sm uppercase tracking-wider">Account Code</th>
                    <th className="py-4 px-6 font-bold text-gray-600 text-sm uppercase tracking-wider">Account Name</th>
                    <th className="py-4 px-6 font-bold text-gray-600 text-sm uppercase tracking-wider">Category</th>
                    <th className="py-4 px-6 font-bold text-gray-600 text-sm uppercase tracking-wider text-right">Total Nominal</th>
                    <th className="py-4 px-6 font-bold text-gray-600 text-sm uppercase tracking-wider text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {getCoaFn.result?.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-10 text-gray-500 font-medium">
                        Belum ada data Chart of Accounts.
                      </td>
                    </tr>
                  ) : (
                    getCoaFn.result?.map((coa, idx) => (
                      <tr key={coa._id || idx} className="hover:bg-indigo-50/30 transition-colors group">
                        <td className="py-4 px-6">
                          <span className="font-semibold text-gray-900 group-hover:text-indigo-700 transition-colors">{coa.accountCode}</span>
                        </td>
                        <td className="py-4 px-6">
                          <span className="text-gray-700 font-medium">{coa.accountName}</span>
                        </td>
                        <td className="py-4 px-6">
                          <span className={`px-3 py-1 text-xs font-bold rounded-full border shadow-sm ${categoryColors[coa.category] || 'bg-gray-100 text-gray-700'}`}>
                            {coa.category}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right">
                          <span className="font-bold text-gray-900 tabular-nums">
                            {formatRupiah(coa.totalAmount ?? 0)}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(coa)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-500 hover:text-white hover:border-amber-500 transition-all shadow-sm active:scale-95"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                              </svg>
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => openAssignCashflowModal(coa)}
                              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition-all shadow-sm active:scale-95"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
                              </svg>
                              Pilih Cashflow
                              <span className="px-1.5 py-0.5 rounded-full text-[11px] bg-white/80 text-indigo-800 border border-indigo-200/80">
                                {coa.cashflowCount ?? 0}
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {openModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setOpenModal(false)}></div>
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md relative z-10 overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="bg-gradient-to-r from-indigo-600 to-blue-600 p-6">
              <h3 className="text-xl font-bold text-white">{editingCoa ? 'Edit COA' : 'Create New COA'}</h3>
              <p className="text-indigo-100 text-sm mt-1">
                {editingCoa ? 'Perbarui data akun buku besar' : 'Tambahkan akun buku besar baru'}
              </p>
            </div>

            <form onSubmit={submitCoa} className="p-6 flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <label className="text-sm font-bold text-gray-700">Account Code</label>
                <input
                  type="text"
                  value={accountCode}
                  onChange={e => setAccountCode(e.target.value)}
                  placeholder="e.g., 100"
                  className="px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all font-medium"
                  required
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-sm font-bold text-gray-700">Account Name</label>
                <input
                  type="text"
                  value={accountName}
                  onChange={e => setAccountName(e.target.value)}
                  placeholder="e.g., Kas Kecil"
                  className="px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all font-medium"
                  required
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-sm font-bold text-gray-700">Category</label>
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  className="px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all font-medium"
                >
                  <option value="Revenue">Revenue</option>
                  <option value="Income">Income</option>
                  <option value="Expense">Expense</option>
                </select>
              </div>

              <div className="flex flex-row justify-end gap-3 mt-4">
                <button
                  type="button"
                  onClick={() => setOpenModal(false)}
                  className="px-5 py-2.5 rounded-xl font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addCoaFn.loading || editCoaFn.loading}
                  className="px-5 py-2.5 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-md hover:shadow-lg transition-all disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {(addCoaFn.loading || editCoaFn.loading)
                    ? 'Saving...'
                    : editingCoa
                      ? 'Update Account'
                      : 'Save Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {cashflowModalOpen && selectedCoa && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !savingCashflows && setCashflowModalOpen(false)}></div>
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col relative z-10 overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="bg-gradient-to-r from-indigo-600 to-blue-600 p-6 shrink-0">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-xl font-bold text-white">Pilih Entity Cashflow</h3>
                  <p className="text-indigo-100 text-sm mt-1">
                    COA: <span className="font-bold text-white">{selectedCoa.accountCode} - {selectedCoa.accountName}</span> ({selectedCoa.category})
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingCashflows}
                  onClick={() => setCashflowModalOpen(false)}
                  className="text-white/80 hover:text-white p-1 rounded-lg transition-colors"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="p-4 border-b border-gray-100 bg-gray-50/70 flex flex-col gap-3 shrink-0">
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={cashflowSearch}
                  onChange={(e) => setCashflowSearch(e.target.value)}
                  placeholder="Cari referensi, dari/ke, bank, atau nominal..."
                  className="flex-1 px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={toggleSelectAllFiltered}
                  disabled={loadingCashflows || filteredCashflows.length === 0}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold bg-white border border-gray-200 text-gray-700 hover:bg-gray-100 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {filteredCashflows.length > 0 && filteredCashflows.every((cf) => selectedCashflowIds.includes(cf.selectionKey || cf._id))
                    ? 'Batal Pilih Semua'
                    : 'Pilih Semua (Terfilter)'}
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-gray-200 w-fit">
                  {[
                    { key: 'all', label: 'Semua Jenis' },
                    { key: 'Cash', label: 'Kas (Cash)' },
                    { key: 'Bank', label: 'Bank' },
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setAccountTypeFilter(item.key as 'all' | 'Cash' | 'Bank')
                        if (item.key !== 'Bank') {
                          setSelectedBankAccountId('')
                        }
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${accountTypeFilter === item.key
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-gray-600 hover:bg-gray-100'
                        }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={cashflowYear}
                    onChange={(e) => setCashflowYear(e.target.value)}
                    aria-label="Filter tahun"
                    className="px-3.5 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">Semua Tahun</option>
                    {cashflowYears.map((year) => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </select>
                  <select
                    value={cashflowMonth}
                    onChange={(e) => setCashflowMonth(e.target.value)}
                    aria-label="Filter bulan"
                    className="px-3.5 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">Semua Bulan</option>
                    {MONTH_OPTIONS.map((month) => (
                      <option key={month.value} value={month.value}>{month.label}</option>
                    ))}
                  </select>
                  {(cashflowYear || cashflowMonth) && (
                    <button
                      type="button"
                      onClick={() => {
                        setCashflowYear("")
                        setCashflowMonth("")
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-bold text-gray-600 bg-white border border-gray-200 hover:bg-gray-100 transition-colors whitespace-nowrap"
                    >
                      Reset Periode
                    </button>
                  )}
                </div>

                {accountTypeFilter === 'Bank' && (
                  <select
                    value={selectedBankAccountId}
                    onChange={(e) => setSelectedBankAccountId(e.target.value)}
                    className="flex-1 sm:max-w-xs px-3.5 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">Semua Rekening Bank ({bankAccounts.length})</option>
                    {bankAccounts.map((bank) => (
                      <option key={bank._id} value={bank._id}>
                        {bank.bank}{bank.accountNumber ? ` - ${bank.accountNumber}` : ''}{bank.holderName ? ` (${bank.holderName})` : ''}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { key: 'all', label: 'Semua' },
                  { key: 'selected', label: `Dipilih (${selectedCashflowIds.length})` },
                  { key: 'unassigned', label: 'Belum Ada COA' },
                  { key: 'in', label: 'Masuk (In)' },
                  { key: 'out', label: 'Keluar (Out)' },
                  { key: 'initial', label: 'Saldo Awal (Initial)' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setCashflowFilter(tab.key as any)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${cashflowFilter === tab.key
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
                      }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {loadingCashflows ? (
                <div className="flex justify-center items-center py-16">
                  <span className="loading loading-spinner loading-lg text-indigo-600"></span>
                </div>
              ) : filteredCashflows.length === 0 ? (
                <div className="text-center py-16 text-gray-500 text-sm font-medium">
                  Tidak ada entity cashflow yang sesuai.
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {filteredCashflows.map((cf) => {
                    const itemKey = cf.selectionKey || cf._id
                    const isChecked = selectedCashflowIds.includes(itemKey)
                    const assignedToOther = cf.coaId && cf.coaId !== selectedCoa._id
                    const typeBadge =
                      cf.type === 'in'
                        ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                        : cf.type === 'out'
                          ? 'bg-rose-100 text-rose-700 border-rose-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200'

                    return (
                      <label
                        key={itemKey}
                        className={`flex items-start gap-3 p-3.5 rounded-2xl border cursor-pointer transition-all ${isChecked
                          ? 'bg-indigo-50/70 border-indigo-300 shadow-sm'
                          : 'bg-white border-gray-200 hover:bg-gray-50'
                          }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleCashflowSelection(itemKey)}
                          className="mt-1 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`px-2 py-0.5 text-[11px] font-bold uppercase rounded-full border ${typeBadge}`}>
                                {cf.type === 'initial' ? 'Saldo Awal' : cf.type}
                              </span>
                              {cf.source && (
                                <span className={`px-2 py-0.5 text-[11px] font-bold rounded-md border ${cf.source === 'Sales Invoice'
                                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                                  : 'bg-gray-50 text-gray-600 border-gray-200'
                                  }`}>
                                  {cf.source}
                                </span>
                              )}
                              <span className="text-xs font-semibold text-gray-500">
                                {formatDate(cf.date)}{cf.time ? ` • ${cf.time}` : ''}
                              </span>
                              <span className="text-xs font-medium text-gray-600 bg-gray-100 px-2 py-0.5 rounded-md">
                                {cf.accountType === 'Bank'
                                  ? `${cf.bankName || 'Bank'}${cf.bankAccountNumber ? ` - ${cf.bankAccountNumber}` : ''}`
                                  : 'Cash'}
                              </span>
                            </div>
                            <span className={`text-sm font-bold ${cf.type === 'in' ? 'text-emerald-700' : cf.type === 'out' ? 'text-rose-700' : 'text-gray-800'}`}>
                              {formatRupiah(cf.amount)}
                            </span>
                          </div>

                          <div className="mt-1.5 text-sm font-semibold text-gray-800 truncate">
                            {cf.reference || '-'}
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                            {(cf.from || cf.to) && (
                              <span>
                                {cf.from || '-'} → {cf.to || '-'}
                              </span>
                            )}
                            {assignedToOther && cf.coa && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 font-medium">
                                Saat ini: {cf.coa.accountCode} - {cf.coa.accountName}
                              </span>
                            )}
                          </div>
                        </div>
                      </label>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-gray-100 bg-gray-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 text-sm">
                <span className="font-semibold text-gray-600">
                  {selectedCashflowIds.length} cashflow dipilih
                </span>
                <span className="hidden sm:inline text-gray-300">•</span>
                <span className="font-bold text-indigo-700">
                  Total: {formatRupiah(
                    cashflows
                      .filter((cf) => selectedCashflowIds.includes(cf.selectionKey || cf._id))
                      .reduce((sum, cf) => sum + (Number(cf.amount) || 0), 0)
                  )}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={savingCashflows}
                  onClick={() => setCashflowModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl font-bold text-gray-600 bg-gray-200/80 hover:bg-gray-200 transition-colors disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={savingCashflows || loadingCashflows}
                  onClick={saveCashflowAssignment}
                  className="px-5 py-2.5 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-md hover:shadow-lg transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {savingCashflows ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
