/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars, react-hooks/exhaustive-deps */

"use client"

import useAuth from "@/store/auth"
import useFetch from "@/hooks/useFetch";
import { useForm } from "react-hook-form"
import { useRef, useState, useEffect } from "react"
import { useRouter } from 'next/navigation'
import { NumericFormat } from "react-number-format";
import { usePermission } from "@/hooks/usePermission"



type FilterType = 'barang' | 'jasa' | 'vendor'

function PriceAlert({ alert, currentPrice, label }: {
  alert: any
  currentPrice?: number
  label: string
}) {
  if (!alert?.date) return null

  return (
    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm">
      <div className="font-semibold text-amber-800 mb-2">
        Riwayat Pembelian Terakhir
      </div>

      <div className="font-medium text-gray-800 mb-1">{label}</div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-gray-600">
        <span>
          Tanggal: <strong>
            {new Date(alert.date).toLocaleDateString('id-ID')}
          </strong>
        </span>

        <span>
          Harga terakhir: <strong>
            Rp {Number(alert.pricePerUnit).toLocaleString('id-ID')}
          </strong>
        </span>

        {currentPrice != null && (
          <span>
            Harga sekarang: <strong>
              Rp {Number(currentPrice).toLocaleString('id-ID')}
            </strong>
          </span>
        )}
      </div>
    </div>
  )
}

export default function Debt() {
  const loggedIn = useAuth((state) => state.loggedIn)
  const isSuperAdmin = useAuth((state) => state.isSuperAdmin)
  const masterAccountId = useAuth((state) => state.masterAccountId)
  const userId = useAuth((state) => state.userId)
  const hasHydrated = useAuth((s) => s._hasHydrated)
  const { canCreate, canEdit, canDelete } = usePermission()

  const payRef = useRef<HTMLDialogElement>(null)
  const logsRef = useRef<HTMLDialogElement>(null)
  const editLogRef = useRef<HTMLDialogElement>(null)
  const createInvoiceRef = useRef<HTMLDialogElement>(null)
  const listInvoiceRef = useRef<HTMLDialogElement>(null)
  const relatedInvoicesRef = useRef<HTMLDialogElement>(null)
  const selectInvoicesRef = useRef<HTMLDialogElement>(null)
  const refundRef = useRef<HTMLDialogElement>(null)
  const vendorPphRef = useRef<HTMLDialogElement>(null)

  const [filterType, setFilterType] = useState<FilterType>('barang')
  const [statusFilter, setStatusFilter] = useState<'unpaid' | 'paid'>('unpaid')
  const [monthFilter, setMonthFilter] = useState<string>("")
  const [vendorFilter, setVendorFilter] = useState<string>("")
  const [vendors, setVendors] = useState<any[]>([])
  const [debts, setDebts] = useState<any[]>([])
  const [logs, setLogs] = useState<any[]>([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [editingLog, setEditingLog] = useState<any>(null)
  const [editApprovalCode, setEditApprovalCode] = useState("")
  const [editAmount, setEditAmount] = useState<number | string>(0)
  const [editDate, setEditDate] = useState("")
  const [editTime, setEditTime] = useState("")
  const [editPaymentMethod, setEditPaymentMethod] = useState("")
  const [editSubmitting, setEditSubmitting] = useState(false)
  const [editBankAccountId, setEditBankAccountId] = useState("")
  const [paySubmitting, setPaySubmitting] = useState(false)
  const [bulkPaySubmitting, setBulkPaySubmitting] = useState(false)
  const [selectedDebt, setSelectedDebt] = useState<any>(null)
  const [selectedLogDebt, setSelectedLogDebt] = useState<any>(null)

  const [expandedItem, setExpandedItem] = useState<number | null>(null)

  const [payFormData, setPayFormData] = useState({
    payAmount: 0 as number | string,
    paymentMethod: 'Cash',
    bankAccountId: '',
    payDate: getLocalDateTime().date,
    payTime: getLocalDateTime().time,
    destinationAccountNumber: '',
    destinationDescription: '',
    description: '',
  })
  const [availableBalance, setAvailableBalance] = useState<number | null>(null)
  const [balanceLoading, setBalanceLoading] = useState(false)

  const [createInvoiceSubmitting, setCreateInvoiceSubmitting] = useState(false)
  const [createInvoiceData, setCreateInvoiceData] = useState({
    id: '',
    invoiceNumber: '',
    vendorId: '',
    nominal: '' as number | string,
    tanggal: new Date().toISOString().split('T')[0],
    keterangan: ''
  })
  const [manualInvoices, setManualInvoices] = useState<any[]>([])
  const [manualInvoicesLoading, setManualInvoicesLoading] = useState(false)
  const [candidateInvoices, setCandidateInvoices] = useState<any[]>([])
  const [selectedCandidateInvoices, setSelectedCandidateInvoices] = useState<string[]>([])
  const [candidateInvoicesLoading, setCandidateInvoicesLoading] = useState(false)
  const [assigningInvoice, setAssigningInvoice] = useState<any>(null)
  const [assigningSubmitting, setAssigningSubmitting] = useState(false)

  const [editDestinationAccountNumber, setEditDestinationAccountNumber] = useState("")
  const [editDestinationDescription, setEditDestinationDescription] = useState("")

  const [selectedRefundLog, setSelectedRefundLog] = useState<any>(null)
  const [refundAmount, setRefundAmount] = useState<number | string>(0)
  const [refundMethod, setRefundMethod] = useState<'Cash' | 'Bank'>('Cash')
  const [refundBankAccountId, setRefundBankAccountId] = useState('')
  const [refundDate, setRefundDate] = useState(getLocalDateTime().date)
  const [refundTime, setRefundTime] = useState(getLocalDateTime().time)
  const [refundDescription, setRefundDescription] = useState('')
  const [refundSubmitting, setRefundSubmitting] = useState(false)

  const priceComparisonRef = useRef<HTMLDialogElement>(null)

  const [vendorPphDebt, setVendorPphDebt] = useState<any>(null)
  const [vendorPphSubmitting, setVendorPphSubmitting] = useState(false)
  const [vendorPphFile, setVendorPphFile] = useState<File | null>(null)
  const [vendorPphForm, setVendorPphForm] = useState({
    enabled: true,
    taxName: 'PPh',
    taxValue: 0 as number | string,
    taxBase: 0 as number | string,
    taxAmount: 0 as number | string,
    taxDate: getLocalDateTime().date,
    alreadyRecordedInCashflow: false,
    cashflowMethod: 'Cash' as 'Cash' | 'Bank',
    cashflowBankAccountId: '',
    cashflowDate: getLocalDateTime().date,
    cashflowTime: getLocalDateTime().time,
    cashflowNote: '',
  })

  const [refundLogs, setRefundLogs] = useState<any[]>([])
  const [refundLogsLoading, setRefundLogsLoading] = useState(false)
  const refundLogsRef = useRef<HTMLDialogElement>(null)

  const [editingRefund, setEditingRefund] = useState<any>(null);
  const [editRefundAmount, setEditRefundAmount] = useState(0);
  const [editRefundMethod, setEditRefundMethod] = useState<"Cash" | "Bank">("Cash");
  const [editRefundBankAccountId, setEditRefundBankAccountId] = useState("");
  const [editRefundDate, setEditRefundDate] = useState("");
  const [editRefundTime, setEditRefundTime] = useState("");
  const [editRefundDescription, setEditRefundDescription] = useState("");

  const openEditRefund = (refund: any) => {
    setEditingRefund(refund);
    setEditRefundAmount(refund.refundAmount);
    setEditRefundMethod(refund.refundMethod);
    setEditRefundBankAccountId(refund.refundBankAccountId || "");
    setEditRefundDate(new Date(refund.refundDate).toISOString().split("T")[0]);
    setEditRefundTime(refund.refundTime);
    setEditRefundDescription(refund.refundDescription || "");

    (document.getElementById("edit_refund_modal") as HTMLDialogElement).showModal();
  };

  const _updateRefund = async () => {
    if (!editingRefund) return;

    const payload = {
      _id: editingRefund._id,
      refundAmount: Number(editRefundAmount),
      refundMethod: editRefundMethod,
      refundBankAccountId:
        editRefundMethod === "Bank" ? editRefundBankAccountId : null,
      refundDate: new Date(editRefundDate).toISOString(),
      refundTime: editRefundTime,
      refundDescription: editRefundDescription,
      refundNumber: editingRefund?.refundNumber,
      purchaseOrderNumber: selectedDebt.purchaseOrderNumber,
    };
    setEditingRefund(true);

    updateRefundFn.fn('', JSON.stringify(payload), (r) => {
      (document.getElementById("edit_refund_modal") as HTMLDialogElement).close();
      fetchDebts();
    })


  };

  function openRefund(log: any) {
    setSelectedRefundLog(log)
    setRefundAmount(Math.abs(log.amount))
    setRefundMethod('Cash')
    setRefundBankAccountId('')
    setRefundDate(getLocalDateTime().date)
    setRefundDescription('')

    refundRef.current?.showModal()
  }


  const router = useRouter()

  const bankAccountFn = useFetch<any[], any>({
    url: `/api/web/bank-accounts?id=${masterAccountId}`,
    method: 'GET'
  })

  const putFn = useFetch<any, any>({
    url: '/api/web/purchases',
    method: 'PUT'
  })

  const getFn = useFetch<any[], any>({
    url: '',
    method: 'GET'
  })

  const getVendorsFn = useFetch<any[], any>({
    url: '',
    method: 'GET'
  })

  const refundFn = useFetch<any, any>({
    url: '/api/web/debt/refund',
    method: 'POST'
  })

  const refundLogsFn = useFetch<any[], any>({
    url: '',
    method: 'GET',
    onError: () => {
      setRefundLogs([])
      setRefundLogsLoading(false)
    }
  })

  const updateRefundFn = useFetch<any, any>({
    url: '/api/web/debt/refund',
    method: 'PUT'
  })

  function fetchDebts(type: FilterType = filterType, stat: string = statusFilter, mon: string = monthFilter, ven: string = vendorFilter) {
    let url = `/api/web/debt?id=${masterAccountId}&filterType=${type}&status=${stat}`
    if (mon) url += `&month=${mon}`
    if (ven) url += `&vendorId=${ven}`
    getFn.fn(url, "{}", (result) => {
      setDebts(result ?? [])
    })
  }

  function handleFilterChange(type: FilterType) {
    setFilterType(type)
    setDebts([])
    fetchDebts(type, statusFilter, monthFilter, vendorFilter)
  }

  function handleStatusChange(stat: 'unpaid' | 'paid') {
    setStatusFilter(stat)
    setDebts([])
    fetchDebts(filterType, stat, monthFilter, vendorFilter)
  }

  function handleMonthChange(mon: string) {
    setMonthFilter(mon)
    setDebts([])
    fetchDebts(filterType, statusFilter, mon, vendorFilter)
  }

  function handleVendorChange(ven: string) {
    setVendorFilter(ven)
    setDebts([])
    fetchDebts(filterType, statusFilter, monthFilter, ven)
  }

  // ─── Open Pay Modal ──────────────────────────────────────────────────────────
  function openVendorPph(debt: any) {
    setVendorPphDebt(debt)
    const baseAmount = Number(debt.baseVendorAmount ?? debt.originalDebt ?? debt.debt ?? 0)
    const afterTaxAmount = Number(debt.totalVendorAmount ?? baseAmount)
    const diffAmount = Math.max(0, Math.round(baseAmount - afterTaxAmount))
    const pphTax = debt.vendor?.populatedTaxes?.find((t: any) => t.isPPh)
    const existing = debt.vendorPphReport
    const hasSaved = Boolean(existing && (existing.enabled || (existing.taxAmount ?? 0) > 0))

    const defaultTaxName = hasSaved ? (existing.taxName || pphTax?.name || 'PPh') : (pphTax?.name || 'PPh')
    const defaultNote = `PPh ${defaultTaxName} - Inv ${debt.invoiceNumber}${debt.vendor?.name ? ` (${debt.vendor.name})` : ''}`
    const localNow = getLocalDateTime()

    setVendorPphForm({
      enabled: hasSaved ? Boolean(existing.enabled) : true,
      taxName: defaultTaxName,
      taxValue: hasSaved
        ? (existing.taxValue ?? pphTax?.value ?? 0)
        : (pphTax?.value ?? (baseAmount > 0 && diffAmount > 0 ? Number(((diffAmount / baseAmount) * 100).toFixed(2)) : 0)),
      taxBase: hasSaved ? (existing.taxBase ?? baseAmount) : baseAmount,
      taxAmount: hasSaved ? (existing.taxAmount ?? diffAmount) : diffAmount,
      taxDate: hasSaved && existing.taxDate
        ? new Date(existing.taxDate).toISOString().split('T')[0]
        : (debt.date ? new Date(debt.date).toISOString().split('T')[0] : localNow.date),
      alreadyRecordedInCashflow: hasSaved ? Boolean(existing.alreadyRecordedInCashflow) : false,
      cashflowMethod: hasSaved && existing.cashflowMethod === 'Bank' ? 'Bank' : 'Cash',
      cashflowBankAccountId: hasSaved && existing.cashflowBankAccountId ? String(existing.cashflowBankAccountId) : '',
      cashflowDate: hasSaved && existing.cashflowDate
        ? new Date(existing.cashflowDate).toISOString().split('T')[0]
        : localNow.date,
      cashflowTime: hasSaved && existing.cashflowTime ? existing.cashflowTime : localNow.time,
      cashflowNote: hasSaved && existing.cashflowNote ? existing.cashflowNote : defaultNote,
    })
    setVendorPphFile(null)
    vendorPphRef.current?.showModal()
  }

  async function submitVendorPph() {
    if (!vendorPphDebt) return
    const taxAmountNum = Number(vendorPphForm.taxAmount) || 0
    if (vendorPphForm.enabled && taxAmountNum <= 0) {
      return alert('Nominal selisih pengurangan PPh harus lebih dari 0')
    }
    if (vendorPphForm.enabled && !vendorPphForm.alreadyRecordedInCashflow && vendorPphForm.cashflowMethod === 'Bank' && !vendorPphForm.cashflowBankAccountId) {
      return alert('Pilih rekening bank untuk pencatatan cashflow')
    }

    setVendorPphSubmitting(true)
    try {
      const res = await fetch('/api/web/debt/vendor-pph', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceId: vendorPphDebt._id,
          enabled: vendorPphForm.enabled,
          taxName: vendorPphForm.taxName,
          taxValue: Number(vendorPphForm.taxValue) || 0,
          taxBase: Number(vendorPphForm.taxBase) || 0,
          taxAmount: taxAmountNum,
          taxDate: vendorPphForm.taxDate,
          alreadyRecordedInCashflow: vendorPphForm.alreadyRecordedInCashflow,
          cashflowMethod: vendorPphForm.cashflowMethod,
          cashflowBankAccountId: vendorPphForm.cashflowMethod === 'Bank' ? vendorPphForm.cashflowBankAccountId : null,
          cashflowDate: vendorPphForm.cashflowDate,
          cashflowTime: vendorPphForm.cashflowTime,
          cashflowNote: vendorPphForm.cashflowNote,
          userId,
        }),
      })
      const data = await res.json()
      if (!data.error) {
        if (vendorPphFile) {
          const uploadFormData = new FormData()
          uploadFormData.append('invoiceId', vendorPphDebt._id)
          uploadFormData.append('file', vendorPphFile)
          const uploadRes = await fetch('/api/web/invoice/pph-proof', {
            method: 'POST',
            body: uploadFormData,
          })
          const uploadData = await uploadRes.json()
          if (!uploadRes.ok || uploadData.error) {
            alert(uploadData.message || 'Pengaturan PPh tersimpan, namun gagal mengupload file bukti potong')
            fetchDebts()
            return
          }
        }
        alert(data.message || 'Berhasil disimpan')
        setVendorPphFile(null)
        vendorPphRef.current?.close()
        fetchDebts()
      } else {
        alert(data.message || 'Gagal menyimpan pengaturan PPh')
      }
    } catch (e: unknown) {
      alert((e as Error).message)
    } finally {
      setVendorPphSubmitting(false)
    }
  }

  function openPay(debt: any) {
    const { date, time } = getLocalDateTime()

    setSelectedDebt(debt)
    setPayFormData({
      payAmount: 0,
      paymentMethod: 'Cash',
      bankAccountId: '',
      payDate: date,
      payTime: time,
      destinationAccountNumber: selectedDebt?.nonCashDst?.accountNumber || '',
      destinationDescription: selectedDebt?.nonCashDst?.description,
      description: '',
    })

    setAvailableBalance(null)
    fetchAvailableBalance('Cash', '', date)
    payRef.current?.showModal()
  }

  // ─── Fetch saldo tersedia dari API ───────────────────────────────────────────
  async function fetchAvailableBalance(method: string, bankAccountId: string, date?: string) {
    if (!masterAccountId) return
    setBalanceLoading(true)
    try {
      const params = new URLSearchParams({ id: masterAccountId, paymentMethod: method })
      if (bankAccountId) params.set('bankAccountId', bankAccountId)
      if (date) params.set('date', date)
      const res = await fetch(`/api/web/finance/balance?${params}`)
      const json = await res.json()
      if (!json.error) setAvailableBalance(json.result ?? 0)
      else setAvailableBalance(null)
    } catch {
      setAvailableBalance(null)
    } finally {
      setBalanceLoading(false)
    }
  }

  function openCreateInvoice() {
    setCreateInvoiceData({
      id: '',
      invoiceNumber: '',
      vendorId: '',
      nominal: '',
      tanggal: new Date().toISOString().split('T')[0],
      keterangan: ''
    })
    createInvoiceRef.current?.showModal()
  }

  async function fetchManualInvoices() {
    setManualInvoicesLoading(true)
    try {
      const res = await fetch(`/api/web/debt/invoice?id=${masterAccountId}`)
      const data = await res.json()
      setManualInvoices(data.result || [])
    } catch (e) {
      console.error(e)
    } finally {
      setManualInvoicesLoading(false)
    }
  }

  function openListInvoice() {
    listInvoiceRef.current?.showModal()
    fetchManualInvoices()
  }

  function viewRelatedInvoices(debt: any) {
    setSelectedDebt(debt)
    relatedInvoicesRef.current?.showModal()
  }

  function openEditInvoice(inv: any) {
    setCreateInvoiceData({
      id: inv._id,
      invoiceNumber: inv.invoiceNumber || '',
      vendorId: inv.vendorId,
      nominal: inv.debt,
      tanggal: new Date(inv.date).toISOString().split('T')[0],
      keterangan: inv.description || ''
    })
    createInvoiceRef.current?.showModal()
  }

  async function deleteManualInvoice(id: string) {
    if (!confirm('Yakin ingin menghapus invoice ini?')) return
    try {
      const res = await fetch(`/api/web/debt/invoice?id=${id}`, { method: 'DELETE' })
      const json = await res.json()
      if (json.error) return alert(json.message)
      fetchManualInvoices()
    } catch (e: any) {
      alert(e.message)
    }
  }

  async function openSelectPurchases(inv: any) {
    setAssigningInvoice(inv)
    setSelectedCandidateInvoices([])
    setCandidateInvoices([])
    selectInvoicesRef.current?.showModal()

    setCandidateInvoicesLoading(true)
    try {
      const res = await fetch(`/api/web/debt/invoice/assign?vendorId=${inv.vendorId}&masterAccountId=${masterAccountId}`)
      const data = await res.json()
      setCandidateInvoices(data.result || [])
    } catch (e) {
      console.error(e)
    } finally {
      setCandidateInvoicesLoading(false)
    }
  }

  function toggleCandidateInvoice(id: string) {
    setSelectedCandidateInvoices(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  async function submitAssignInvoices() {
    if (selectedCandidateInvoices.length === 0) return alert("Pilih minimal 1 invoice")
    if (!assigningInvoice) return

    setAssigningSubmitting(true)
    try {
      const res = await fetch('/api/web/debt/invoice/assign', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceIds: selectedCandidateInvoices,
          vendorInvoiceNumber: assigningInvoice.invoiceNumber
        })
      })
      const json = await res.json()
      if (json.error) return alert(json.message)

      alert("Invoice berhasil diasosiasikan")
      selectInvoicesRef.current?.close()
      fetchManualInvoices()
    } catch (e: any) {
      alert(e.message)
    } finally {
      setAssigningSubmitting(false)
    }
  }

  async function submitCreateInvoice() {
    const { id, invoiceNumber, vendorId, nominal, tanggal, keterangan } = createInvoiceData
    if (!vendorId) return alert("Pilih vendor terlebih dahulu")
    if (!nominal || Number(nominal) <= 0) return alert("Nominal harus lebih dari 0")
    if (!tanggal) return alert("Pilih tanggal")

    setCreateInvoiceSubmitting(true)
    try {
      const isEdit = !!id
      const res = await fetch('/api/web/debt/invoice', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          invoiceNumber,
          vendorId,
          nominal: Number(nominal),
          tanggal,
          keterangan,
          masterAccountId
        })
      })
      const json = await res.json()
      if (json.error) return alert(json.message)

      alert(isEdit ? "Invoice berhasil diupdate!" : "Invoice berhasil dibuat!")
      if (isEdit) fetchManualInvoices()
      createInvoiceRef.current?.close()
    } catch (e: any) {
      alert(e.message)
    } finally {
      setCreateInvoiceSubmitting(false)
    }
  }


  async function payPurchase() {
    if (!selectedDebt) return

    const { payAmount, paymentMethod, bankAccountId, payDate, payTime, description, destinationAccountNumber, destinationDescription } = payFormData
    const newPayAmt = Number(payAmount)

    if (newPayAmt <= 0) return alert("Amount harus lebih dari 0")

    if (filterType === 'barang' && (!payDate || !payTime)) {
      return alert("Tanggal dan jam pembayaran wajib diisi")
    }

    if (availableBalance !== null && newPayAmt > availableBalance) {
      return alert(`Jumlah bayar melebihi saldo tersedia (Rp ${availableBalance.toLocaleString('id-ID')})`)
    }

    const paymentDate = filterType === 'barang'
      ? new Date(`${payDate}T${payTime}:00`).toISOString()
      : payDate
        ? new Date(payDate).toISOString()
        : new Date().toISOString()

    const payload = JSON.stringify({
      _id: selectedDebt._id,
      type: "payment",
      newPayAmt,
      payAmount: selectedDebt.payAmount + newPayAmt,
      status: '___approved',
      reference: description || null,
      purchaseType: selectedDebt.purchaseType,
      paymentMethod,
      bankAccountId: paymentMethod === 'Cash' ? null : bankAccountId,
      date: paymentDate,
      userId,
      to: selectedDebt.supplier?.bussinessName || selectedDebt.vendor?.name || '',
      time: payTime,
      destinationAccountNumber,
      destinationDescription
    })

    setPaySubmitting(true)

    try {
      const res = await fetch('/api/web/purchases', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      })

      const json = await res.json()
      if (json.error) return alert(json.message)

      fetchDebts()
      payRef.current?.close()
    }
    catch (e: any) {
      alert(e.message)
    }
    finally {
      setPaySubmitting(false)
    }
  }

  const _refund = () => {
    // call post endpoint

    const poNumber = selectedLogDebt.purchaseOrderNumber

    const param = JSON.stringify({
      refundAmount,
      refundMethod,
      refundBankAccountId,
      refundDate,
      refundDescription,
      refundTime,
      poNumber
    })

    refundFn.fn('', param, (result) => {
      refundRef?.current?.close()
      window.location.href = '/finance/debt'
    })


  }


  // ─── Pay: barang or jasa (via Purchase) ─────────────────────────────────────
  // async function payPurchase() {
  //   if (!selectedDebt) return
  //   const { payAmount, paymentMethod, bankAccountId, payDate, description } = payFormData
  //   const newPayAmt = Number(payAmount)
  //   if (newPayAmt <= 0) return alert("Amount harus lebih dari 0")

  //   const remaining = selectedDebt.finalPrice - selectedDebt.payAmount

  //   if (availableBalance !== null && newPayAmt > availableBalance) {
  //     return alert(`Jumlah bayar melebihi saldo tersedia (Rp ${availableBalance.toLocaleString('id-ID')})`)
  //   }

  //   const payload = JSON.stringify({
  //     _id: selectedDebt._id,
  //     type: "payment",
  //     newPayAmt,
  //     payAmount: selectedDebt.payAmount + newPayAmt,
  //     status: '___approved',
  //     reference: description || null,
  //     purchaseType: selectedDebt.purchaseType,
  //     paymentMethod,
  //     bankAccountId: paymentMethod === 'Cash' ? null : bankAccountId,
  //     date: payDate ? new Date(payDate).toISOString() : new Date().toISOString(),
  //     userId,
  //     to: selectedDebt.supplier?.bussinessName || selectedDebt.vendor?.name || ''
  //   })

  //   setPaySubmitting(true)
  //   try {
  //     const res = await fetch('/api/web/purchases', {
  //       method: 'PUT',
  //       headers: { 'Content-Type': 'application/json' },
  //       body: payload
  //     })
  //     const json = await res.json()
  //     if (json.error) return alert(json.message)

  //     fetchDebts()
  //     payRef.current?.close()
  //   }
  //   catch (e: any) {
  //     alert(e.message)
  //   }
  //   finally {
  //     setPaySubmitting(false)
  //   }
  // }

  // ─── Pay: vendor (via Invoice) ────────────────────────────────────────────────
  async function payVendorDebt() {
    if (!selectedDebt) return
    const { payAmount, paymentMethod, bankAccountId, payDate, description, payTime } = payFormData
    const newPayAmt = Number(payAmount)
    if (newPayAmt <= 0) return alert("Amount harus lebih dari 0")

    const rem = (selectedDebt.totalVendorAmount ?? selectedDebt.debt ?? 0) - (selectedDebt.vendorPaid ?? 0)

    if (availableBalance !== null && newPayAmt > availableBalance) {
      return alert(`Jumlah bayar melebihi saldo tersedia (Rp ${availableBalance.toLocaleString('id-ID')})`)
    }

    setPaySubmitting(true)
    try {
      const res = await fetch('/api/web/debt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceId: selectedDebt._id,
          payAmount: newPayAmt,
          paymentMethod,
          bankAccountId: paymentMethod === 'Cash' ? null : bankAccountId,
          payDate,
          userId,
          masterAccountId,
          description,
          time: payTime,
          vendor: selectedDebt.vendor._id
        })
      })
      const json = await res.json()
      if (json.error) return alert(json.message)

      // Re-fetch dari server untuk menghindari bug double update di local state
      fetchDebts()
      payRef.current?.close()
    } catch (e: any) {
      alert(e.message)
    } finally {
      setPaySubmitting(false)
    }
  }

  async function markAsPaid(debt: any) {
    if (!confirm('Yakin ingin menandai hutang ini sebagai lunas? (Pembayaran menggunakan Cash)')) return;
    const rem = remaining(debt);
    if (rem <= 0) return alert('Hutang sudah lunas');

    if (filterType === 'vendor') {
      try {
        const res = await fetch('/api/web/debt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            invoiceId: debt._id,
            payAmount: rem,
            paymentMethod: 'Cash',
            bankAccountId: null,
            payDate: new Date().toISOString().split('T')[0],
            userId,
            masterAccountId
          })
        })
        const json = await res.json()
        if (json.error) return alert(json.message)
        fetchDebts()
      } catch (e: any) {
        alert(e.message)
      }
    } else {
      // Implementasi untuk barang/jasa jika diperlukan
      alert('Tandai lunas untuk barang/jasa belum diimplementasikan backend');
    }
  }

  async function handlePay() {
    if (filterType === 'vendor') {
      await payVendorDebt()
    }
    else {
      await payPurchase()
    }
  }

  async function markAllAsPaid() {
    if (!vendorFilter || !monthFilter) return;
    const unpaidDebts = debts.filter(d => remaining(d) > 0 && (filterType === 'vendor' || d.status === 'ordered'));
    if (unpaidDebts.length === 0) return alert("Tidak ada hutang yang belum lunas pada kriteria ini.");

    if (!confirm(`Yakin ingin melunasi ${unpaidDebts.length} tagihan secara bersamaan? (Pembayaran otomatis menggunakan Cash pada tanggal hari ini)`)) return;

    setBulkPaySubmitting(true);
    let successCount = 0;
    try {
      for (const debt of unpaidDebts) {
        const rem = remaining(debt);
        if (filterType === 'vendor') {
          const res = await fetch('/api/web/debt', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              invoiceId: debt._id,
              payAmount: rem,
              paymentMethod: 'Cash',
              bankAccountId: null,
              payDate: new Date().toISOString().split('T')[0],
              userId,
              masterAccountId
            })
          });
          const json = await res.json();
          if (!json.error) successCount++;
        } else {
          // For barang and jasa, via /api/web/purchases
          const payload = JSON.stringify({
            _id: debt._id,
            type: "payment",
            newPayAmt: rem,
            payAmount: (debt.payAmount ?? 0) + rem,
            status: '___approved',
            reference: null,
            purchaseType: debt.purchaseType,
            paymentMethod: 'Cash',
            date: new Date().toISOString(),
            userId,
            to: debt.supplier?.bussinessName || debt.vendor?.name || ''
          });
          const res = await fetch('/api/web/purchases', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: payload
          });
          const json = await res.json();
          if (!json.error) successCount++;
        }
      }
      alert(`Berhasil melunasi ${successCount} dari ${unpaidDebts.length} tagihan.`);
      fetchDebts();
    }
    catch (e: any) {
      alert(e.message);
    }
    finally {
      setBulkPaySubmitting(false);
    }
  }

  async function viewRefundLogs(debt: any) {
    setSelectedDebt(debt)
    setRefundLogsLoading(true)
    refundLogsRef?.current?.showModal()
    refundLogsFn.fn(`/api/web/debt/refund?po=${debt.purchaseOrderNumber}`, {}, (r) => {
      console.table(r[0])
      setRefundLogs(r)
      setRefundLogsLoading(false)
    })
  }

  async function viewLogs(debt: any) {
    setSelectedLogDebt(debt)
    setLogs([])
    logsRef.current?.showModal()
    setLogsLoading(true)
    try {
      const res = await fetch(`/api/web/log/purchase?purchaseId=${debt._id}`)
      const data = await res.json()
      if (data.noResult || data.error) {
        setLogs([])
      }
      else {
        setLogs(data.result || [])
      }
    }
    catch (e) {
      setLogs([])
    }
    finally {
      setLogsLoading(false)
    }
  }


  // function openEditLog(log: any) {
  //   console.log(log)
  //   const dateTime = getJakartaDateTime(log.date)
  //   setEditingLog(log)
  //   setEditAmount(Math.abs(log.amount))
  //   setEditDate(dateTime.date)
  //   setEditTime(dateTime.time)
  //   // Gunakan log.reference (format "BankName-AccountNumber") untuk non-Cash,
  //   // karena itu yang cocok dengan option value pada dropdown bank account.
  //   // Jika Cash atau tidak ada reference bank, gunakan log.paymentMethod atau default 'Cash'.
  //   const isCashLog = !log.paymentMethod || log.paymentMethod === 'Cash'
  //   setEditPaymentMethod(isCashLog ? 'Cash' : (log.reference || log.paymentMethod || 'Cash'))
  //   setEditDestinationAccountNumber(isCashLog ? '' : log.nonCashDst.accountNumber)
  //   setEditDestinationDescription(isCashLog ? '' : log.nonCashDst.description)
  //   setEditApprovalCode("")
  //   editLogRef.current?.showModal()
  // }

  function openEditLog(log: any, debt: any) {
    const dateTime = getJakartaDateTime(log.date)

    setEditingLog(log)
    setEditAmount(Math.abs(log.amount))
    setEditDate(dateTime.date)
    setEditTime(dateTime.time)

    const isCashLog = !log.paymentMethod || log.paymentMethod === 'Cash'

    if (isCashLog) {
      setEditPaymentMethod('Cash')
    }
    else {

      const matchedBank = bankAccountFn.result?.find((bank: any) => {
        const bankValue = `${bank.bank}-${bank.accountNumber}`

        return (
          log.reference === bankValue ||
          log.paymentMethod === bankValue ||
          log.reference === bank.bank ||
          log.paymentMethod === bank.bank
        )
      })

      setEditPaymentMethod(
        matchedBank
          ? `${matchedBank.bank}-${matchedBank.accountNumber}`
          : log.reference || log.paymentMethod
      )
    }

    setEditDestinationAccountNumber(
      log.nonCashDst?.accountNumber ||
      debt?.nonCashDst?.accountNumber ||
      ''
    )

    setEditDestinationDescription(
      log.nonCashDst?.description ||
      debt?.nonCashDst?.description ||
      ''
    )
    setEditApprovalCode('')

    editLogRef.current?.showModal()
  }



  async function submitEditLog() {
    if (!editingLog) return
    if (!isSuperAdmin && !editApprovalCode) {
      return alert("Kode approval wajib diisi")
    }
    if (Number(editAmount) <= 0) return alert("Amount harus lebih dari 0")
    if (filterType === "barang" && (!editDate || !editTime)) {
      return alert("Tanggal dan jam pembayaran wajib diisi")
    }

    setEditSubmitting(true)

    try {
      const isBarang = filterType === "barang"
      const apiUrl = filterType === "vendor" ? "/api/web/debt" : "/api/web/log/purchase"

      // Interpretasikan tanggal dan jam sebagai WIB, lalu konversi ke UTC.
      const newDateTime = isBarang
        ? new Date(`${editDate}T${editTime}:00+07:00`).toISOString()
        : undefined

      const reference = editPaymentMethod !== 'Cash'
        ? editPaymentMethod
        : null

      const res = await fetch(apiUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          logId: editingLog._id,
          ...(isSuperAdmin ? {} : { approvalCode: editApprovalCode }),
          userId,
          newAmount: Number(editAmount),
          newDate: editDate,
          ...(isBarang && {
            newTime: editTime,
            newDateTime,
          }),
          newPaymentMethod: editPaymentMethod,
          newTime: editTime,
          reference,
          destinationAccountNumber: editDestinationAccountNumber,
          destinationDescription: editDestinationDescription
        }),
      })

      const response = await res.json()

      if (response.error) {
        alert(response.message || "Gagal menyimpan perubahan")
        return
      }

      editLogRef.current?.close()

      if (selectedLogDebt) {
        await viewLogs(selectedLogDebt)
      }

      fetchDebts()
    }
    catch (e: any) {
      alert(e.message)
    }
    finally {
      setEditSubmitting(false)
    }
  }

  async function deleteLog(log: any) {
    const approvalCode = isSuperAdmin
      ? null
      : prompt("Masukkan kode approval supervisor untuk menghapus pembayaran ini:")

    if (!isSuperAdmin && !approvalCode) return
    try {
      const approvalParam = isSuperAdmin
        ? ""
        : `&approvalCode=${encodeURIComponent(approvalCode!)}`

      const apiUrl = filterType === 'vendor'
        ? `/api/web/debt?logId=${log._id}${approvalParam}`
        : `/api/web/log/purchase?logId=${log._id}${approvalParam}`
      const res = await fetch(apiUrl, { method: 'DELETE' })
      const json = await res.json()
      if (json.error) return alert(json.message || 'Gagal menghapus')

      // Refresh logs & debts
      if (selectedLogDebt) viewLogs(selectedLogDebt)
      fetchDebts()
    } catch (e: any) {
      alert(e.message)
    }
  }

  function recalculateDebt(invoice: any, debt: number) {
    return debt / invoice.qty * (invoice.qty - invoice.missing)
  }

  function calculateTotalVendorAmount(invoices: any) {
    if (!Array.isArray(invoices)) return 0;
    const debts = invoices.map((invoice: any) => {
      return (invoice.debt || 0) / (invoice.qty || 1) * ((invoice.qty || 0) - (invoice.missing || 0))
    })

    return debts.reduce((sum: number, n: number) => sum + n, 0)
  }

  useEffect(() => {
    if (hasHydrated) {
      const bankUrl = `/api/web/bank-accounts?id=${masterAccountId}`
      bankAccountFn.fn(bankUrl, "{}", () => { })
      getVendorsFn.fn(`/api/web/vendor?id=${masterAccountId}`, "{}", setVendors)
      fetchDebts('barang', 'unpaid', '', '')

    }
  }, [masterAccountId, hasHydrated])

  if (!hasHydrated) return null
  if (!loggedIn) router.push('/login')
  if (!isSuperAdmin) router.push('/dashboard')

  const remaining = (debt: any) => {
    // Untuk vendor: gunakan `remaining` yang sudah dihitung API, atau hitung dari totalVendorAmount
    if (filterType === 'vendor') {
      if (debt.remaining !== undefined) return debt.remaining
      return (debt.totalVendorAmount ?? debt.debt ?? 0) - (debt.vendorPaid ?? 0)
    }
    return (debt.finalPrice ?? 0) - (debt.payAmount ?? 0)
  }

  // ── Helper: ambil label produk dari PR (single atau multi-item) ──────────
  function getDebtProductLabel(d: any): string {
    // Single-item
    const isAssetSingle = d.itemType === 'asset' || (d.product?.category && !d.product?.conversionRatioX)
    if (d.product?.productName) return isAssetSingle ? `${d.product.productName}` : d.product.productName
    if (d.product?.name) return isAssetSingle ? `${d.product.name}` : d.product.name
    if (d.invItem?.name) return d.invItem.name
    if (d.description) return d.description
    // Multi-item
    if (Array.isArray(d.items) && d.items.length > 0) {
      if (d.items.length === 1) {
        const it = d.items[0]
        const isAsset = it.itemType === 'asset' || (it.product?.category && !it.product?.conversionRatioX)
        const name = it.product?.productName || it.product?.name || '-'
        return isAsset ? `${name}` : name
      }
      // Multi-item: gunakan dropdown komponen (lihat DebtProductCell)
      return d.items?.length > 0 ? `${d.items.length} item(s)` : '-'
    }
    return '-'
  }

  // ── Komponen dropdown untuk multi-item PR di tabel ────────────────────────
  function DebtProductCell({ d }: { d: any }) {
    // Single-item
    if (d.product?.productName || d.product?.name || d.invItem?.name) {
      const isAsset = d.itemType === 'asset' || (d.product?.category && !d.product?.conversionRatioX)
      const name = d.product?.productName || d.product?.name || d.invItem?.name
      return (
        <span>
          {isAsset ? `${name}` : name}
          {d.quantity != null && (
            <span className="text-gray-400 ml-1">×{d.quantity}</span>
          )}
        </span>
      )
    }

    if (d.description && (!Array.isArray(d.items) || d.items.length === 0)) {
      return <span>{d.description}</span>
    }

    // Multi-item procurement
    if (Array.isArray(d.items) && d.items.length > 0) {
      if (d.items.length === 1) {
        const it = d.items[0]
        const isAsset = it.itemType === 'asset' || (it.product?.category && !it.product?.conversionRatioX)
        const name = it.product?.productName || it.product?.name || '-'
        return (
          <span>
            {isAsset ? `${name}` : name}
            {it.quantity != null && (
              <span className="text-gray-400 ml-1">×{it.quantity}</span>
            )}
          </span>
        )
      }

      return (
        <details className="group cursor-pointer">
          <summary className="list-none flex items-center gap-1 text-blue-700 hover:text-blue-900 font-medium select-none whitespace-nowrap">
            <svg className="size-3 transition-transform group-open:rotate-90" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clipRule="evenodd" />
            </svg>
            {d.items.length} item(s)
          </summary>

          <ul className="mt-1 space-y-0.5 pl-1">
            {d.items.map((it: any, idx: number) => {
              const isAsset = it.itemType === 'asset' || (it.product?.category && !it.product?.conversionRatioX)
              const name = it.product?.productName || it.product?.name || '-'
              return (
                <li key={idx} className="text-xs text-gray-700 whitespace-nowrap">
                  {idx + 1}. {isAsset ? `${name}` : name}
                  {it.quantity != null && (
                    <span className="text-gray-400 ml-1"><span className="font-bold">×{it.quantity}</span></span>
                  )}
                </li>
              )
            })}
          </ul>
        </details>
      )
    }

    return <span>-</span>
  }

  const filterTabs: { key: FilterType; label: string }[] = [
    { key: 'barang', label: '📦 Hutang Barang' },
    { key: 'jasa', label: '🔧 Hutang Jasa' },
    { key: 'vendor', label: '🤝 Hutang Vendor' },
  ]

  function getLocalDateTime() {
    const now = new Date()
    const pad = (value: number) => String(value).padStart(2, '0')

    return {
      date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
      time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    }
  }

  function getJakartaDateTime(value?: string | Date) {
    const date = value ? new Date(value) : new Date()

    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date)

    const part = (type: string) =>
      parts.find(p => p.type === type)?.value ?? ""

    return {
      date: `${part("year")}-${part("month")}-${part("day")}`,
      time: `${part("hour")}:${part("minute")}`,
    }
  }

  return (
    <>
      <div className="h-full p-3 md:p-6 flex flex-col gap-3 text-black">
        <div className="flex justify-between items-center gap-2">
          <span className="page-title">Debts</span>
          <div className="flex gap-2">
            {filterType === 'vendor' && (
              <button className="btn btn-sm btn-outline btn-primary bg-white" onClick={openListInvoice}>
                List Invoice Manual
              </button>
            )}
            {filterType === 'vendor' && canCreate('/finance/debt') && (
              <button className="btn btn-sm btn-primary" onClick={openCreateInvoice}>
                + Buat Invoice Vendor
              </button>
            )}
          </div>
        </div>
        <div className="relative bg-white h-full border-t-4 border-blue-900 flex flex-col p-6 gap-6">

          {/* Filters */}
          <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
            <div className="flex flex-row gap-2 flex-wrap">
              {filterTabs.map(tab => (
                <button
                  key={tab.key}
                  onClick={() => handleFilterChange(tab.key)}
                  className={`px-4 py-2 rounded-full text-sm font-medium border transition-all ${filterType === tab.key
                    ? 'bg-blue-900 text-white border-blue-900'
                    : 'bg-white text-gray-600 border-gray-300 hover:border-blue-900'
                    }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 items-center md:justify-end">
              {
                (filterType === 'vendor' || filterType === 'jasa') && (
                  <select
                    className="select select-sm select-bordered w-auto max-w-[180px]"
                    value={vendorFilter}
                    onChange={(e) => handleVendorChange(e.target.value)}
                  >
                    <option value="">-- Semua Vendor --</option>
                    {vendors?.map((v: any) => (
                      <option key={v._id} value={v._id}>{v.name}</option>
                    ))}
                  </select>
                )
              }
            </div>
          </div>

          {/* Table */}
          {
            getFn.loading
              ?
              <div className="flex-1 flex flex-col justify-center items-center">
                <span className="loading loading-spinner loading-xl"></span>
              </div>
              :
              getFn.error
                ?
                <div>
                  <p>{getFn.message}</p>
                </div>
                :
                debts.length === 0
                  ?
                  <div className="flex-1 flex flex-col justify-center items-center text-gray-400 gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="size-12">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                    </svg>
                    <span className="text-sm">Tidak ada hutang</span>
                  </div>
                  :
                  <div className="overflow-x-auto w-full">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Tanggal</th>
                          {filterType === 'barang' && <th>Produk</th>}
                          {filterType === 'jasa' && <th>Deskripsi</th>}
                          {filterType === 'vendor' && <th>No. Invoice</th>}
                          <th>
                            {filterType === 'barang' ? 'Supplier/Vendor' : 'Vendor'}
                          </th>
                          {filterType === 'barang' && <th>Rek. Tujuan</th>}
                          {filterType === 'vendor' && <th>Tagihan</th>}
                          {filterType === 'vendor' && <th>Total Hutang</th>}
                          {filterType != 'vendor' && <th>Total</th>}

                          <th>Sudah Dibayar</th>
                          <th>Sisa</th>
                          {filterType !== 'vendor' && <th>Status</th>}
                          <th>Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {debts.map((d, index) => (
                          <tr key={index}>
                            <td>{new Date(d.date).toLocaleDateString('id-ID')}</td>

                            {filterType === 'barang' && (
                              <td>
                                <div className="flex items-center gap-2">
                                  <DebtProductCell d={d} />
                                  <button
                                    type="button"
                                    className="btn btn-xs btn-outline btn-info"
                                    onClick={() => {
                                      setSelectedDebt(d)
                                      setExpandedItem(null)
                                      priceComparisonRef.current?.showModal()
                                    }}
                                  >
                                    Perbandingan
                                  </button>
                                </div>
                              </td>
                            )}
                            {filterType === 'jasa' && <td>{d.description ?? '-'}</td>}
                            {filterType === 'vendor' && <td>{d.invoiceNumber}</td>}
                            <td>
                              {filterType === 'vendor'
                                ? (d.vendor?.name || '-')
                                : (d.supplier?.bussinessName || d.vendor?.name || d.customSupplier || '-')}
                            </td>
                            {
                              filterType === 'barang' && d.nonCashDst && (
                                <>
                                  <td>{d.nonCashDst.accountNumber}</td>
                                </>
                              )
                            }
                            {
                              filterType === 'barang' && !d.nonCashDst && (
                                <>
                                  <td>-</td>
                                </>
                              )
                            }
                            <td>
                              {(filterType === 'vendor'
                                ? (d.originalDebt ?? d.debt)
                                : d.finalPrice)?.toLocaleString('id-ID')}
                              {d.vendor?.populatedTaxes && d.vendor.populatedTaxes.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-1.5">
                                  {d.vendor.populatedTaxes.map((t: any) => (
                                    <span key={t._id} className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${t.isPPh ? 'bg-red-50 text-red-600 border-red-200' : 'bg-green-50 text-green-600 border-green-200'}`} title={t.name}>
                                      {t.name} {t.isPPh ? '-' : '+'}{t.value}%
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                            {filterType === 'vendor' && (
                              <td>
                                <button
                                  className={`underline font-semibold hover:text-blue-800 ${d.debt !== d.totalVendorAmount ? 'text-orange-600' : 'text-blue-600'}`}
                                  onClick={() => viewRelatedInvoices(d)}
                                  title="Lihat Invoice Terkait"
                                >
                                  {d.totalVendorAmount?.toLocaleString('id-ID')}
                                </button>
                                {d.vendorPphReport?.enabled && (
                                  <div className="mt-1">
                                    <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
                                      PPh Report: Rp {Number(d.vendorPphReport.taxAmount || 0).toLocaleString('id-ID')}
                                    </span>
                                  </div>
                                )}
                              </td>
                            )}
                            <td>
                              {(
                                filterType === 'vendor'
                                  ? (d.vendorPaid ?? 0).toLocaleString('id-ID')
                                  : (d.payAmount ?? 0).toLocaleString('id-ID')
                              )}
                            </td>
                            <td className="font-semibold text-red-700">
                              {remaining(d)?.toLocaleString('id-ID')}
                            </td>
                            {filterType !== 'vendor' && (
                              <td>{d.status || '-'}</td>
                            )}
                            <td>
                              <div className="flex flex-row gap-1">
                                {(() => {
                                  const canPay = filterType === 'vendor' || d.status === 'ordered'

                                  return remaining(d) > 0 && canCreate('/finance/debt') && (
                                    <button
                                      className="btn btn-xs btn-primary"
                                      onClick={() => openPay(d)}
                                      disabled={!canPay}
                                      title={!canPay
                                        ? 'Pembayaran hanya bisa dilakukan jika status ordered'
                                        : undefined}
                                    >
                                      Bayar
                                    </button>
                                  )
                                })()}
                                <button
                                  className="btn btn-xs btn-outline"
                                  onClick={() => viewLogs(d)}
                                  title="Lihat & Edit Riwayat Pembayaran"
                                >
                                  Riwayat
                                </button>
                                <button
                                  className="btn btn-xs btn-outline"
                                  onClick={() => viewRefundLogs(d)}
                                  title="Lihat & Edit Riwayat Refund"
                                >
                                  Refund log
                                </button>
                                {filterType === 'vendor' && (
                                  <button
                                    className={`btn btn-xs ${d.vendorPphReport?.enabled ? 'btn-warning' : 'btn-outline btn-warning'}`}
                                    onClick={() => openVendorPph(d)}
                                    title="Atur nilai selisih pengurangan PPh untuk Reports/Tax"
                                  >
                                    {d.vendorPphReport?.enabled ? 'PPh ✓' : 'Atur PPh'}
                                  </button>
                                )}

                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
          }
        </div>

        {/* ─── Pay Modal ─── */}
        <dialog id="pay_modal" ref={payRef} className="modal text-black">
          <div className="modal-box w-11/12 max-w-3xl">
            <h3 className="font-bold text-lg mb-4 pb-3 border-b">
              {filterType === 'vendor' ? 'Bayar Hutang Vendor' : 'Tambah Pembayaran'}
            </h3>
            <div className="flex flex-col gap-4">
              {selectedDebt && (
                <div className="bg-blue-50/50 border border-blue-200 rounded-lg p-5 mb-2">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1">
                      <span className="text-gray-500 text-xs font-medium uppercase tracking-wider">
                        {filterType === 'vendor' ? 'No. Invoice' : 'Produk / Deskripsi'}
                      </span>
                      <span className="font-semibold text-gray-800 text-base">
                        {filterType === 'barang' ? <DebtProductCell d={selectedDebt} /> :
                          filterType === 'jasa' ? (selectedDebt.description || '-') :
                            (selectedDebt.invoiceNumber || '-')}
                      </span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-gray-500 text-xs font-medium uppercase tracking-wider">Vendor / Supplier</span>
                      <span className="font-semibold text-gray-800 text-base">
                        {filterType === 'vendor' ? (selectedDebt.vendor?.name || '-') : (selectedDebt.supplier?.bussinessName || selectedDebt.vendor?.name || selectedDebt.customSupplier || '-')}
                      </span>
                    </div>
                  </div>
                  {
                    selectedDebt?.purchaseType !== "service" && (
                      <span className="text-red-600 font-bold text-2xl">Rp {remaining(selectedDebt)?.toLocaleString('id-ID')}</span>
                    )
                  }
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <fieldset className="fieldset hidden">
                  <legend className="fieldset-legend">Vendor Id</legend>
                  <input
                    className="input w-full"
                    type="text"
                    value={selectedDebt?.vendor?._id}
                    required
                  />
                </fieldset>
                <fieldset className="fieldset">
                  <legend className="fieldset-legend">Tanggal Pembayaran</legend>
                  <input
                    className="input w-full"
                    type="date"
                    value={payFormData.payDate}
                    onChange={e => {
                      const newDate = e.target.value
                      setPayFormData(p => ({ ...p, payDate: newDate }))
                      fetchAvailableBalance(payFormData.paymentMethod, payFormData.bankAccountId, newDate)
                    }}
                    required
                  />
                </fieldset>

                <fieldset className="fieldset">
                  <legend className="fieldset-legend">Jumlah Bayar</legend>
                  <NumericFormat
                    thousandSeparator="."
                    decimalSeparator=","
                    decimalScale={2}
                    fixedDecimalScale
                    allowNegative={false}
                    value={payFormData.payAmount}
                    onValueChange={(values) => {
                      // if empty string, floatValue is un defined
                      setPayFormData(p => ({ ...p, payAmount: values.floatValue ?? "" }))
                    }}
                    className="input w-full"
                    placeholder="Contoh: 150000"
                  />
                </fieldset>
                <fieldset className="fieldset">
                  <legend className="fieldset-legend">Jam Pembayaran</legend>
                  <input
                    className="input w-full"
                    type="text"
                    inputMode="numeric"
                    placeholder="HH:mm"
                    maxLength={5}
                    value={payFormData.payTime}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, "").slice(0, 4)

                      const formatted = value.length > 2
                        ? `${value.slice(0, 2)}:${value.slice(2)}`
                        : value

                      setPayFormData(p => ({
                        ...p,
                        payTime: formatted
                      }))
                    }}
                    required
                    pattern="^([01]\d|2[0-3]):[0-5]\d$"
                  />
                </fieldset>

                <fieldset className="fieldset">
                  <legend className="fieldset-legend">Metode Pembayaran</legend>
                  <select
                    className="select w-full"
                    value={payFormData.bankAccountId}
                    onChange={e => {
                      const bankAccountId = e.target.value
                      const bank = bankAccountFn.result?.find(
                        (b: any) => b._id === bankAccountId
                      )
                      const paymentMethod = bank
                        ? `transfer from ${bank.bank}`
                        : 'Cash'

                      setPayFormData(p => ({
                        ...p,
                        paymentMethod,
                        bankAccountId
                      }))

                      fetchAvailableBalance(
                        paymentMethod,
                        bankAccountId,
                        payFormData.payDate
                      )
                    }}
                  >
                    <option value="">Cash</option>
                    {bankAccountFn.result?.map((bank: any) => (
                      <option key={bank._id} value={bank._id}>
                        {bank.bank} ({bank.accountName})
                      </option>
                    ))}
                  </select>
                </fieldset>

                {payFormData.paymentMethod !== 'Cash' && (
                  <fieldset className="fieldset md:col-span-2">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <fieldset className="fieldset">
                        <legend className="fieldset-legend">
                          Rekening tujuan
                        </legend>
                        <input
                          readOnly
                          type="text"
                          className="input w-full"
                          placeholder="Nomor rekening tujuan"
                          value={filterType === 'vendor' ? selectedDebt.vendor?.bankAccountNumber : selectedDebt?.nonCashDst?.accountNumber}
                          onChange={e =>
                            setPayFormData(p => ({
                              ...p,
                              destinationAccountNumber: e.target.value,
                            }))
                          }
                        />
                      </fieldset>

                      <fieldset className="fieldset">
                        <legend className="fieldset-legend">
                          Deksripsi tujuan
                        </legend>
                        <input
                          readOnly
                          type="text"
                          className="input w-full"
                          placeholder="Keterangan tujuan transfer"
                          value={filterType === 'vendor' ? selectedDebt.vendor?.bankAccountType : selectedDebt?.nonCashDst?.description}
                          onChange={e =>
                            setPayFormData(p => ({
                              ...p,
                              destinationDescription: e.target.value,
                            }))
                          }
                        />
                      </fieldset>
                    </div>
                  </fieldset>
                )}
              </div>

              <fieldset className="fieldset w-full min-w-0">
                {/* Tampilan sisa saldo */}
                <div className="mt-2 w-full min-w-0">
                  {balanceLoading ? (
                    <span className="text-xs text-gray-400 flex items-center gap-1">
                      <span className="loading loading-spinner loading-xs"></span> Memuat saldo...
                    </span>
                  ) : availableBalance !== null ? (
                    <div className={`flex w-full box-border items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border ${availableBalance <= 0
                      ? 'bg-red-50 border-red-200 text-red-700'
                      : Number(payFormData.payAmount) > availableBalance
                        ? 'bg-orange-50 border-orange-200 text-orange-700'
                        : 'bg-green-50 border-green-200 text-green-700'
                      }`}>
                      <svg xmlns="http://www.w3.org/2000/svg" className="size-4 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0 1 15.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 0 1 3 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 0 0-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 0 1-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 0 0 3 15h-.75M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm3 0h.008v.008H18V10.5Zm-12 0h.008v.008H6V10.5Z" />
                      </svg>
                      <span>Saldo tersedia: <strong>Rp {availableBalance.toLocaleString('id-ID')}</strong></span>
                    </div>
                  ) : null}
                </div>
              </fieldset>

              <fieldset className="fieldset mt-2">
                <legend className="fieldset-legend">Keterangan Tambahan</legend>
                <input
                  className="input w-full"
                  type="text"
                  placeholder="Deskripsi atau catatan pembayaran"
                  value={payFormData.description}
                  onChange={e => setPayFormData(p => ({ ...p, description: e.target.value }))}
                />
              </fieldset>

              <div className="modal-action">
                <button type="button" className="btn" onClick={() => payRef.current?.close()}>Batal</button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={paySubmitting || (availableBalance !== null && Number(payFormData.payAmount) > availableBalance)}
                  title={availableBalance !== null && Number(payFormData.payAmount) > availableBalance ? `Saldo tidak mencukupi. Tersedia: Rp ${availableBalance.toLocaleString('id-ID')}` : ''}
                  onClick={handlePay}
                >
                  {paySubmitting ? <span className="loading loading-spinner loading-sm"></span> : 'Simpan Pembayaran'}
                </button>
              </div>
            </div>
          </div>
        </dialog>

        <dialog ref={priceComparisonRef} className="modal text-black">
          <div className="modal-box max-w-2xl">
            <h3 className="font-bold text-lg mb-4">
              Perbandingan Harga Pembelian
            </h3>

            {selectedDebt?.items?.length > 0 ? (
              <div className="flex flex-col gap-2">
                {selectedDebt.items.map((item: any, index: number) => {
                  const isAsset = item.itemType === 'asset' || (item.product?.category && !item.product?.conversionRatioX)
                  const pName = item.product?.productName || item.product?.name || '-'
                  return (
                    <div key={index} className="border rounded-lg">
                      <button
                        type="button"
                        onClick={() => setExpandedItem(
                          expandedItem === index ? null : index
                        )}
                        className="w-full flex justify-between items-center p-3 text-sm font-medium"
                      >
                        <span>{index + 1}. {isAsset ? `${pName}` : pName}</span>
                        <span>{expandedItem === index ? '▲' : '▼'}</span>
                      </button>

                      {expandedItem === index && (
                        <div className="px-3 pb-3 text-sm space-y-2">
                          <div className="flex justify-between">
                            <span className="text-gray-500">Harga sekarang</span>
                            <span>
                              {(item.finalPrice / item.quantity).toLocaleString("id-ID")}
                            </span>
                          </div>

                          {Array.isArray(item.history) && item.history.length > 0 ? (
                            <div className="space-y-2">
                              <div className="font-semibold text-gray-700">
                                Riwayat Pembelian
                              </div>

                              {item.history.map((history: any, historyIndex: number) => (
                                <div
                                  key={history.purchaseId || historyIndex}
                                  className="flex justify-between items-center border-b pb-2"
                                >
                                  <div className="flex flex-col">
                                    <span className="text-gray-500">
                                      History {historyIndex + 1}
                                    </span>
                                    <span className="text-xs text-gray-400">
                                      {new Date(history.date).toLocaleDateString('id-ID')}
                                    </span>
                                  </div>

                                  <div className="text-right">
                                    <div className="font-medium">
                                      Rp {Math.floor(
                                        history.finalPrice / history.quantity
                                      ).toLocaleString('id-ID')}
                                    </div>
                                    <div className="text-xs text-gray-400">
                                      Qty: {history.quantity}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-gray-400">
                              Belum ada riwayat pembelian sebelumnya
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="text-sm text-gray-500">Tidak ada data barang.</p>
            )}

            <div className="modal-action">
              <button
                className="btn"
                onClick={() => priceComparisonRef.current?.close()}
              >
                Tutup
              </button>
            </div>
          </div>
        </dialog>

        {/* --- logs refund --- */}
        <dialog id="logs_modal" ref={refundLogsRef} className="modal text-black">
          <div className="modal-box max-w-3xl">
            <h3 className="font-bold text-lg mb-4">Riwayat Refund</h3>

            {refundLogsLoading ? (
              <div className="text-center py-8">Memuat data...</div>
            ) : refundLogs.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                Belum ada riwayat refund
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="table table-sm w-full">
                  <thead>
                    <tr>
                      <th>No. Refund</th>
                      <th>Tanggal</th>
                      <th>Metode</th>
                      <th>Jumlah</th>
                      <th>Keterangan</th>
                      <th>...</th>
                    </tr>
                  </thead>
                  <tbody>
                    {refundLogs.map((log: any) => (
                      <tr key={log._id}>
                        <td className="font-medium">{log.refundNumber}</td>
                        <td>
                          {new Date(log.refundDate).toLocaleDateString("id-ID")}{" "}
                          {log.refundTime}
                        </td>
                        <td>
                          {log.refundMethod === "Bank" ? (
                            <div>
                              <div>Bank</div>
                              <div className="text-xs text-gray-500">
                                {log.refundBankAccountId || "-"}
                              </div>
                            </div>
                          ) : (
                            "Cash"
                          )}
                        </td>
                        <td className="font-semibold whitespace-nowrap">
                          Rp {Number(log.refundAmount).toLocaleString("id-ID")}
                        </td>
                        <td>{log.refundDescription || "-"}</td>
                        <td>
                          <button
                            className="btn btn-xs btn-warning"
                            onClick={() => openEditRefund(log)}
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="modal-action">
              <button
                className="btn"
                onClick={() => refundLogsRef.current?.close()}
              >
                Tutup
              </button>
            </div>
          </div>
        </dialog>

        <dialog id="edit_refund_modal" className="modal text-black">
          <div className="modal-box max-w-lg">
            <h3 className="font-bold text-lg mb-4">
              Edit Refund
            </h3>

            <div className="space-y-3">
              <div>
                <label className="label">Nomor Refund</label>
                <input
                  className="input input-bordered w-full"
                  value={editingRefund?.refundNumber || ""}
                  disabled
                />
              </div>

              <div>
                <label className="label">Jumlah Refund</label>
                <NumericFormat
                  className="input input-bordered w-full"
                  thousandSeparator="."
                  decimalSeparator=","
                  value={editRefundAmount}
                  onValueChange={(values) =>
                    setEditRefundAmount(Number(values.value))
                  }
                />
              </div>

              <div>
                <label className="label">Metode Refund</label>
                <select
                  className="select select-bordered w-full"
                  value={editRefundMethod}
                  onChange={(e) =>
                    setEditRefundMethod(e.target.value as "Cash" | "Bank")
                  }
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank">Bank</option>
                </select>
              </div>

              {editRefundMethod === "Bank" && (
                <div>
                  <label className="label">Rekening Bank</label>
                  <select
                    className="select select-bordered w-full"
                    value={editRefundBankAccountId}
                    onChange={(e) => setEditRefundBankAccountId(e.target.value)}
                  >
                    <option value="">-- Pilih rekening --</option>
                    {bankAccountFn.result?.map((bank: any) => (
                      <option key={bank._id} value={bank._id}>
                        {bank.bank} - {bank.accountNumber} ({bank.accountName})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="label">Tanggal Refund</label>
                <input
                  type="date"
                  className="input input-bordered w-full"
                  value={editRefundDate}
                  onChange={(e) => setEditRefundDate(e.target.value)}
                />
              </div>

              <div>
                <label className="label">Waktu Refund</label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="HH:mm"
                  maxLength={5}
                  className="input input-bordered w-full"
                  value={editRefundTime}
                  onChange={(e) => {
                    const value = e.target.value.replace(/\D/g, "").slice(0, 4)

                    const formatted = value.length > 2
                      ? `${value.slice(0, 2)}:${value.slice(2)}`
                      : value

                    setEditRefundTime(formatted)
                  }}
                  pattern="^([01]\d|2[0-3]):[0-5]\d$"
                />
              </div>

              <div>
                <label className="label">Keterangan</label>
                <textarea
                  className="textarea textarea-bordered w-full"
                  value={editRefundDescription}
                  onChange={(e) => setEditRefundDescription(e.target.value)}
                />
              </div>
            </div>

            <div className="modal-action">
              <button
                className="btn"
                onClick={() =>
                  (document.getElementById("edit_refund_modal") as HTMLDialogElement).close()
                }
              >
                Batal
              </button>

              <button className="btn btn-primary" onClick={_updateRefund}>
                Simpan Perubahan
              </button>
            </div>
          </div>
        </dialog>

        {/* ─── Logs Modal ─── */}
        <dialog id="logs_modal" ref={logsRef} className="modal text-black">
          <div className="modal-box max-w-4xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-lg">Payment Logs</h3>
              <button className="btn btn-sm btn-circle" onClick={() => logsRef.current?.close()}>✕</button>
            </div>
            {logsLoading ? (
              <div className="flex flex-col justify-center items-center p-6"><span className="loading loading-spinner"></span></div>
            ) : logs.length === 0 ? (
              <p>Belum ada log pembayaran.</p>
            ) : (
              <div className="overflow-x-auto w-full">
                <table className="table text-sm">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>No.</th>
                      <th>Amount</th>
                      <th>Metode</th>
                      <th>Diinput Oleh</th>
                      <th>Diedit Pada</th>
                      <th>Diedit Oleh</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((L, i) => (
                      <tr key={i}>
                        <td>{new Date(L.date).toLocaleDateString('id-ID')}</td>
                        <td>{L.paymentNumber}</td>
                        <td>{Math.abs(L.amount).toLocaleString('id-ID')}</td>
                        <td>{L.paymentMethod || '-'}</td>
                        <td>{L.createdBy?.name || '-'}</td>
                        <td>{L.editedAt ? new Date(L.editedAt).toLocaleString('id-ID') : '-'}</td>
                        <td>{L.editedBy?.name || '-'}</td>
                        <td className="flex flex-row gap-1">
                          <button className="btn btn-xs btn-warning" onClick={() => openEditLog(L, selectedDebt)}>Edit</button>
                          <button className="btn btn-xs btn-error" onClick={() => deleteLog(L)}>Hapus</button>
                          <button className="btn btn-xs btn-warning" onClick={() => openRefund(L)}>Refund</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </dialog>

        {/* ─── Refund Modal ─── */}
        <dialog id="refund_modal" ref={refundRef} className="modal text-black">
          <div className="modal-box w-11/12 max-w-2xl max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="font-bold text-xl">Refund Pembayaran</h3>
                <p className="text-sm text-gray-500 mt-1">
                  Catat pengembalian dana dari pembayaran sebelumnya
                </p>
              </div>

              <button
                type="button"
                className="btn btn-sm btn-circle btn-ghost"
                onClick={() => refundRef.current?.close()}
              >
                ✕
              </button>
            </div>

            {selectedRefundLog && (
              <div className="flex flex-col gap-5">
                {/* Informasi pembayaran */}
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-semibold text-gray-700">
                      Informasi Pembayaran
                    </span>
                    <span className="badge badge-warning">Refund</span>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-gray-500">No. Pembayaran</p>
                      <p className="font-semibold mt-1">
                        {selectedRefundLog.paymentNumber || '-'}
                      </p>
                    </div>

                    <div>
                      <p className="text-gray-500">Tanggal Pembayaran</p>
                      <p className="font-semibold mt-1">
                        {new Date(selectedRefundLog.date).toLocaleDateString('id-ID')}
                      </p>
                    </div>

                    <div>
                      <p className="text-gray-500">Metode Pembayaran Asal</p>
                      <p className="font-semibold mt-1">
                        {selectedRefundLog.paymentMethod || 'Cash'}
                      </p>
                    </div>

                    <div>
                      <p className="text-gray-500">Nominal Pembayaran</p>
                      <p className="font-bold text-gray-900 mt-1">
                        Rp {Math.abs(Number(selectedRefundLog.amount || 0)).toLocaleString('id-ID')}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Nominal refund */}
                <fieldset className="fieldset">
                  <legend className="fieldset-legend">
                    Nominal Refund
                  </legend>

                  <NumericFormat
                    className="input input-lg w-full font-bold text-lg"
                    value={refundAmount}
                    thousandSeparator="."
                    decimalSeparator=","
                    prefix="Rp "
                    allowNegative={false}
                    onValueChange={(values) => setRefundAmount(values.floatValue ?? '')}
                  />

                  <p className="text-xs text-gray-500 mt-1">
                    Maksimal nominal refund: Rp{' '}
                    {Math.abs(Number(selectedRefundLog.amount || 0)).toLocaleString('id-ID')}
                  </p>
                </fieldset>

                {/* Tujuan penerimaan dana */}
                <div>
                  <label className="label mb-2">
                    <span className="label-text font-semibold">
                      Dana Diterima Melalui
                    </span>
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    {/* Cash */}
                    <button
                      type="button"
                      onClick={() => {
                        setRefundMethod('Cash')
                        setRefundBankAccountId('')
                      }}
                      className={`rounded-xl border-2 p-4 text-left transition-all ${refundMethod === 'Cash'
                        ? 'border-primary bg-primary/5'
                        : 'border-gray-200 hover:border-gray-400'
                        }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-2xl">💵</span>
                        {refundMethod === 'Cash' && (
                          <span className="text-primary font-bold">✓</span>
                        )}
                      </div>

                      <p className="font-bold mt-3">Cash</p>
                      <p className="text-xs text-gray-500 mt-1">
                        Uang diterima secara tunai
                      </p>
                    </button>

                    {/* Bank */}
                    <button
                      type="button"
                      onClick={() => setRefundMethod('Bank')}
                      className={`rounded-xl border-2 p-4 text-left transition-all ${refundMethod === 'Bank'
                        ? 'border-primary bg-primary/5'
                        : 'border-gray-200 hover:border-gray-400'
                        }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-2xl">🏦</span>
                        {refundMethod === 'Bank' && (
                          <span className="text-primary font-bold">✓</span>
                        )}
                      </div>

                      <p className="font-bold mt-3">Rekening Bank</p>
                      <p className="text-xs text-gray-500 mt-1">
                        Dana masuk ke rekening perusahaan
                      </p>
                    </button>
                  </div>
                </div>

                {/* Pilihan rekening */}
                {refundMethod === 'Bank' && (
                  <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                    <fieldset className="fieldset">
                      <legend className="fieldset-legend text-blue-900">
                        Pilih Rekening Perusahaan
                      </legend>

                      <select
                        className="select select-bordered w-full bg-white"
                        value={refundBankAccountId}
                        onChange={(e) => setRefundBankAccountId(e.target.value)}
                      >
                        <option value="">-- Pilih rekening --</option>

                        {bankAccountFn.result?.map((bank: any) => (
                          <option key={bank._id} value={bank._id}>
                            {bank.bank} - {bank.accountNumber} ({bank.accountName})
                          </option>
                        ))}
                      </select>
                    </fieldset>

                    {refundBankAccountId && (() => {
                      const selectedBank = bankAccountFn.result?.find(
                        (bank: any) => bank._id === refundBankAccountId
                      )

                      return selectedBank ? (
                        <div className="mt-3 rounded-lg bg-white border border-blue-100 p-3">
                          <p className="text-xs text-gray-500">
                            Rekening penerima refund
                          </p>
                          <p className="font-bold text-gray-800 mt-1">
                            {selectedBank.bank}
                          </p>
                          <p className="text-sm text-gray-600">
                            {selectedBank.accountNumber}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">
                            A.n. {selectedBank.accountName}
                          </p>
                        </div>
                      ) : null
                    })()}
                  </div>
                )}

                {/* Tanggal */}
                <fieldset className="fieldset">
                  <legend className="fieldset-legend">Tanggal Refund</legend>
                  <input
                    type="date"
                    className="input w-full"
                    value={refundDate}
                    onChange={(e) => setRefundDate(e.target.value)}
                  />
                </fieldset>

                {/* Waktu */}
                <fieldset className="fieldset">
                  <legend className="fieldset-legend">Waktu Refund</legend>
                  <input
                    type="time"
                    className="input w-full"
                    value={refundTime}
                    onChange={(e) => setRefundTime(e.target.value)}
                  />
                </fieldset>

                {/* Keterangan */}
                <fieldset className="fieldset">
                  <legend className="fieldset-legend">
                    Keterangan <span className="text-gray-400">(Opsional)</span>
                  </legend>

                  <textarea
                    className="textarea textarea-bordered w-full"
                    rows={3}
                    placeholder="Contoh: Pengembalian dana karena kelebihan pembayaran..."
                    value={refundDescription}
                    onChange={(e) => setRefundDescription(e.target.value)}
                  />
                </fieldset>

                {/* Ringkasan */}
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-4">
                  <p className="text-xs text-amber-700 font-semibold mb-2">
                    RINGKASAN REFUND
                  </p>

                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">
                      Dana diterima melalui
                    </span>
                    <span className="font-semibold text-sm">
                      {refundMethod === 'Cash'
                        ? 'Cash'
                        : bankAccountFn.result?.find(
                          (bank: any) => bank._id === refundBankAccountId
                        )?.bank || 'Rekening Bank'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center mt-3 pt-3 border-t border-amber-200">
                    <span className="font-semibold">Total Refund</span>
                    <span className="font-bold text-xl text-amber-800">
                      Rp {Number(refundAmount || 0).toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="modal-action mt-0">
                  <button
                    type="button"
                    className="btn btn-ghost"
                  >
                    Batal
                  </button>

                  <button
                    type="button"
                    className="btn btn-warning"
                    onClick={() => _refund()}
                    disabled={
                      refundSubmitting ||
                      Number(refundAmount) <= 0 ||
                      Number(refundAmount) > Math.abs(Number(selectedRefundLog.amount || 0)) ||
                      !refundDate ||
                      (refundMethod === 'Bank' && !refundBankAccountId)
                    }
                  >
                    {refundSubmitting ? (
                      <span className="loading loading-spinner loading-sm" />
                    ) : (
                      'Proses Refund'
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </dialog>



        {/* ─── Edit Log Modal ─── */}
        <dialog id="edit_log_modal" ref={editLogRef} className="modal text-black">
          <div className="modal-box w-11/12 max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-lg">Edit Payment Log</h3>
              <button
                className="btn btn-sm btn-circle"
                onClick={() => editLogRef.current?.close()}
              >
                ✕
              </button>
            </div>

            {editingLog && (
              <div className="flex flex-col gap-3">
                <div className="bg-yellow-50 border border-yellow-300 rounded-md p-3 text-sm text-yellow-800">
                  ⚠️ Perubahan ini memerlukan kode approval dari supervisor.
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-2">
                  <fieldset className="fieldset">
                    <legend className="fieldset-legend">No. Pembayaran</legend>
                    <input
                      className="input w-full bg-gray-100"
                      value={editingLog.paymentNumber}
                      type="text"
                      readOnly
                    />
                  </fieldset>

                  <fieldset className="fieldset">
                    <legend className="fieldset-legend">Amount</legend>
                    <input
                      className="input w-full"
                      type="number"
                      value={editAmount}
                      onChange={e =>
                        setEditAmount(e.target.value === '' ? '' : Number(e.target.value))
                      }
                      required
                    />
                  </fieldset>

                  <fieldset className="fieldset">
                    <legend className="fieldset-legend">Tanggal Pembayaran</legend>
                    <input
                      className="input w-full"
                      type="date"
                      value={editDate}
                      onChange={e => setEditDate(e.target.value)}
                      required
                    />
                  </fieldset>

                  <fieldset className="fieldset">
                    <legend className="fieldset-legend">Jam Pembayaran (WIB)</legend>
                    <input
                      className="input w-full"
                      type="text"
                      inputMode="numeric"
                      placeholder="HH:mm"
                      maxLength={5}
                      value={editTime}
                      onChange={(e) => {
                        const value = e.target.value.replace(/\D/g, "").slice(0, 4)

                        const formatted = value.length > 2
                          ? `${value.slice(0, 2)}:${value.slice(2)}`
                          : value

                        setEditTime(formatted)
                      }}
                      pattern="^([01]\d|2[0-3]):[0-5]\d$"
                      required
                    />
                  </fieldset>

                  <fieldset className="fieldset md:col-span-2">
                    <legend className="fieldset-legend">Metode Pembayaran</legend>
                    <select
                      className="select w-full"
                      value={editPaymentMethod}
                      onChange={
                        e => setEditPaymentMethod(e.target.value)
                      }
                    >
                      <option value="Cash">Cash</option>
                      {bankAccountFn.result?.map((bank: any) => (
                        <option
                          key={bank._id}
                          value={`${bank.bank}-${bank.accountNumber}`}
                        >
                          transfer from {bank.bank} ({bank.accountName})
                        </option>
                      ))}
                    </select>
                  </fieldset>

                  {editPaymentMethod !== 'Cash' && (
                    <>
                      <fieldset className="fieldset">
                        <legend className="fieldset-legend">Destinasi</legend>
                        <input
                          type="text"
                          className="input w-full"
                          placeholder="Nomor rekening tujuan"
                          value={editDestinationAccountNumber}
                          onChange={e => setEditDestinationAccountNumber(e.target.value)}
                        />
                      </fieldset>

                      <fieldset className="fieldset">
                        <legend className="fieldset-legend">Deskripsi Destinasi</legend>
                        <input
                          type="text"
                          className="input w-full"
                          placeholder="Keterangan tujuan transfer"
                          value={editDestinationDescription}
                          onChange={e => setEditDestinationDescription(e.target.value)}
                        />
                      </fieldset>
                    </>
                  )}
                  {
                    !isSuperAdmin && (
                      <fieldset className="fieldset md:col-span-2">
                        <legend className="fieldset-legend">Kode Approval Supervisor</legend>
                        <input
                          className="input w-full"
                          type="password"
                          placeholder="Masukkan kode approval"
                          value={editApprovalCode}
                          onChange={e => setEditApprovalCode(e.target.value)}
                          required
                        />
                      </fieldset>
                    )
                  }
                </div>

                <div className="modal-action">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => editLogRef.current?.close()}
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    className="btn btn-warning"
                    disabled={editSubmitting}
                    onClick={submitEditLog}
                  >
                    {editSubmitting ? (
                      <span className="loading loading-spinner loading-sm"></span>
                    ) : (
                      'Simpan Perubahan'
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </dialog>

        {/* ─── Create Invoice Vendor Modal ─── */}
        <dialog id="create_invoice_modal" ref={createInvoiceRef} className="modal text-black">
          <div className="modal-box w-11/12 max-w-2xl">
            <h3 className="font-bold text-lg mb-4">{createInvoiceData.id ? 'Edit' : 'Buat'} Invoice Vendor Manual</h3>
            <div className="flex flex-col gap-3">
              <fieldset className="fieldset">
                <legend className="fieldset-legend">No. Invoice</legend>
                <input
                  className="input w-full"
                  type="text"
                  placeholder="Kosongkan untuk generate otomatis"
                  value={createInvoiceData.invoiceNumber}
                  onChange={e => setCreateInvoiceData(p => ({ ...p, invoiceNumber: e.target.value }))}
                />
              </fieldset>

              <fieldset className="fieldset">
                <legend className="fieldset-legend">Vendor</legend>
                <select
                  className="select w-full"
                  value={createInvoiceData.vendorId}
                  onChange={e => setCreateInvoiceData(p => ({ ...p, vendorId: e.target.value }))}
                >
                  <option value="">-- Pilih Vendor --</option>
                  {vendors?.map((v: any) => (
                    <option key={v._id} value={v._id}>{v.name}</option>
                  ))}
                </select>
              </fieldset>

              <fieldset className="fieldset">
                <legend className="fieldset-legend">Tanggal Invoice</legend>
                <input
                  className="input w-full"
                  type="date"
                  value={createInvoiceData.tanggal}
                  onChange={e => setCreateInvoiceData(p => ({ ...p, tanggal: e.target.value }))}
                  required
                />
              </fieldset>

              <fieldset className="fieldset">
                <legend className="fieldset-legend">Nominal</legend>
                <NumericFormat
                  thousandSeparator="."
                  decimalSeparator=","
                  decimalScale={2}
                  fixedDecimalScale
                  allowNegative={false}
                  value={createInvoiceData.nominal}
                  onValueChange={(values) => {
                    setCreateInvoiceData(p => ({ ...p, nominal: values.floatValue ?? "" }))
                  }}
                  className="input w-full"
                  placeholder="Contoh: 150000"
                />
              </fieldset>

              <fieldset className="fieldset">
                <legend className="fieldset-legend">Keterangan</legend>
                <input
                  className="input w-full"
                  type="text"
                  placeholder="Masukkan keterangan invoice"
                  value={createInvoiceData.keterangan}
                  onChange={e => setCreateInvoiceData(p => ({ ...p, keterangan: e.target.value }))}
                />
              </fieldset>

              <div className="modal-action">
                <button type="button" className="btn" onClick={() => createInvoiceRef.current?.close()}>Batal</button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={createInvoiceSubmitting}
                  onClick={submitCreateInvoice}
                >
                  {createInvoiceSubmitting ? <span className="loading loading-spinner loading-sm"></span> : (createInvoiceData.id ? 'Simpan Perubahan' : 'Buat Invoice')}
                </button>
              </div>
            </div>
          </div>
        </dialog>

        {/* ─── List Invoice Manual Modal ─── */}
        <dialog id="list_invoice_modal" ref={listInvoiceRef} className="modal text-black">
          <div className="modal-box !w-[75vw] !max-w-[75vw]">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-lg">Daftar Invoice Vendor Manual</h3>
              <button className="btn btn-sm btn-circle" onClick={() => listInvoiceRef.current?.close()}>✕</button>
            </div>
            {manualInvoicesLoading ? (
              <div className="flex flex-col justify-center items-center p-6"><span className="loading loading-spinner"></span></div>
            ) : manualInvoices.length === 0 ? (
              <p>Belum ada invoice manual.</p>
            ) : (
              <div className="overflow-x-auto w-full">
                <table className="table text-sm">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>No. Invoice</th>
                      <th>Vendor</th>
                      <th>Nominal</th>
                      <th>Keterangan</th>
                      <th>Invoice Terkait</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {manualInvoices.map((inv, i) => (
                      <tr key={i}>
                        <td>{new Date(inv.date).toLocaleDateString('id-ID')}</td>
                        <td>{inv.invoiceNumber}</td>
                        <td>{inv.vendor?.name || '-'}</td>
                        <td>{inv.debt?.toLocaleString('id-ID')}</td>
                        <td>{inv.description || '-'}</td>
                        <td>
                          {inv.relatedInvoices?.length > 0 ? (
                            <button className="btn btn-xs btn-info" onClick={() => viewRelatedInvoices(inv)}>
                              {inv.relatedInvoices.length} invoice
                            </button>
                          ) : (
                            '-'
                          )}
                        </td>
                        <td className="flex flex-row gap-1">
                          <button className="btn btn-xs btn-warning" onClick={() => openEditInvoice(inv)}>Edit</button>
                          <button className="btn btn-xs btn-error" onClick={() => deleteManualInvoice(inv._id)}>Hapus</button>
                          <button className="btn btn-xs btn-primary" onClick={() => openSelectPurchases(inv)}>Pilih Invoice Terkait</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </dialog >

        {/* ─── Related Invoices Modal ─── */}
        < dialog id="related_invoices_modal" ref={relatedInvoicesRef} className="modal text-black" >
          <div className="modal-box w-11/12 max-w-4xl">
            <h3 className="font-bold text-lg mb-4">Rincian Hutang Invoice Terkait</h3>
            {selectedDebt && (
              <div className="flex flex-col gap-4">
                <div className="bg-blue-50 border border-blue-200 rounded-md p-4 text-sm flex justify-between items-center">
                  <div>
                    <div className="text-gray-500 mb-1">Invoice Manual</div>
                    <div className="font-bold text-lg">{selectedDebt.invoiceNumber}</div>
                    <div className="text-gray-600">{selectedDebt.vendor?.name}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-gray-500 mb-1">Nominal Tagihan</div>
                    <div className="font-bold text-xl text-blue-800">
                      Rp {selectedDebt.debt?.toLocaleString('id-ID')}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto border rounded-lg">
                  <table className="table table-zebra w-full text-sm">
                    <thead className="bg-gray-100">
                      <tr>
                        <th>Tanggal</th>
                        <th>No. Invoice</th>
                        <th>Keterangan</th>
                        <th className="text-right">Hutang (Debt)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedDebt.relatedInvoices?.length > 0 ? (
                        selectedDebt.relatedInvoices.map((inv: any, idx: number) => (
                          <tr key={idx}>
                            <td>{new Date(inv.date).toLocaleDateString('id-ID')}</td>
                            <td className="font-medium">{inv.invoiceNumber}</td>
                            <td>{inv.description || '-'}</td>
                            <td className="text-right font-semibold">
                              {recalculateDebt(inv, inv.debt)?.toLocaleString('id-ID')}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4} className="text-center py-8 text-gray-500">
                            Tidak ada invoice terkait yang ditemukan.
                          </td>
                        </tr>
                      )}
                    </tbody>
                    <tfoot className="bg-gray-50 font-bold">
                      <tr>
                        <td colSpan={3} className="text-right py-3">Total Hutang Akumulatif:</td>
                        <td className="text-right text-red-600 text-base py-3">
                          Rp {Number(calculateTotalVendorAmount(selectedDebt.relatedInvoices)).toLocaleString('id-ID')}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {selectedDebt.debt !== calculateTotalVendorAmount(selectedDebt.relatedInvoices) && (
                  <div className="alert alert-warning text-sm shadow-sm">
                    <svg xmlns="http://www.w3.org/2000/svg" className="stroke-current shrink-0 h-6 w-6" fill="none" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                    <span><strong>Perhatian:</strong> Terdapat selisih antara nominal tagihan dan total hutang akumulatif!</span>
                  </div>
                )}
              </div>
            )}
            <div className="modal-action">
              <button className="btn" onClick={() => relatedInvoicesRef.current?.close()}>Tutup</button>
            </div>
          </div>
        </dialog >

        {/* ─── Select Invoices to Assign Modal ─── */}
        < dialog id="select_invoices_modal" ref={selectInvoicesRef} className="modal text-black" >
          <div className="modal-box !w-[95vw] !max-w-[95vw] h-[90vh] flex flex-col">
            <h3 className="font-bold text-lg mb-2">Pilih Invoice Terkait</h3>
            {assigningInvoice && (
              <div className="mb-4 text-sm text-gray-600">
                <p>
                  Pilih invoice yang akan diasosiasikan dengan invoice manual <b>{assigningInvoice.invoiceNumber}</b>.
                </p>
                {assigningInvoice.relatedInvoices?.length > 0 && (
                  <div className="mt-2 bg-blue-50 border border-blue-200 rounded-md p-3">
                    <div className="font-medium mb-1">
                      Sudah terkait ({assigningInvoice.relatedInvoices.length} invoice):
                    </div>
                    <ul className="list-disc pl-5">
                      {assigningInvoice.relatedInvoices.map((rel: any, idx: number) => (
                        <li key={idx}>
                          {rel.invoiceNumber} — Rp {Number(rel.debt || 0).toLocaleString('id-ID')}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
            {candidateInvoicesLoading ? (
              <div className="flex flex-col justify-center items-center p-6"><span className="loading loading-spinner"></span></div>
            ) : candidateInvoices.length === 0 ? (
              <p className="py-4 text-gray-500">Tidak ada invoice yang bisa dipilih untuk vendor ini.</p>
            ) : (
              <div className="overflow-x-auto border rounded-lg flex-1 min-h-0">
                <table className="table table-zebra w-full text-xs">
                  <thead className="bg-gray-100 sticky top-0 z-10">
                    <tr>
                      <th className="w-10 text-center">
                        <input
                          type="checkbox"
                          className="checkbox checkbox-sm"
                          checked={selectedCandidateInvoices.length === candidateInvoices.length && candidateInvoices.length > 0}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedCandidateInvoices(candidateInvoices.map((c: any) => c._id))
                            } else {
                              setSelectedCandidateInvoices([])
                            }
                          }}
                        />
                      </th>
                      <th>Tanggal</th>
                      <th>No. Invoice</th>
                      <th>No. Sales Order</th>
                      <th>Customer</th>
                      <th>Produk</th>
                      <th className="text-right">Nilai</th>
                    </tr>
                  </thead>
                  <tbody>
                    {candidateInvoices.map((inv: any, idx: number) => (
                      <tr key={idx} className="hover cursor-pointer" onClick={() => toggleCandidateInvoice(inv._id)}>
                        <td className="text-center" onClick={e => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            className="checkbox checkbox-sm"
                            checked={selectedCandidateInvoices.includes(inv._id)}
                            onChange={() => toggleCandidateInvoice(inv._id)}
                          />
                        </td>
                        <td className="whitespace-nowrap">{new Date(inv.date).toLocaleDateString('id-ID')}</td>
                        <td className="font-medium whitespace-nowrap">{inv.invoiceNumber}</td>
                        <td className="whitespace-nowrap">{inv.serviceOrder?.salesOrderNumber || inv.salesOrderNumber || '-'}</td>
                        <td>
                          <div className="font-medium">
                            {inv.customer?.name || inv.serviceOrder?.customCustomer?.name || '-'}
                          </div>
                          {inv.customer?.bussinessName && (
                            <div className="text-gray-500">{inv.customer.bussinessName}</div>
                          )}
                        </td>
                        <td>{inv.product?.productName || '-'}</td>
                        <td className="text-right font-semibold whitespace-nowrap">
                          {(inv.serviceOrder?.vendorPrice ?? inv.debt ?? 0).toLocaleString('id-ID')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {selectedCandidateInvoices.length > 0 && (
              <div className="mt-3 text-xs text-gray-500">
                {selectedCandidateInvoices.length} invoice dipilih
              </div>
            )}
            <div className="modal-action">
              <button className="btn" onClick={() => selectInvoicesRef.current?.close()}>Batal</button>
              <button
                className="btn btn-primary"
                disabled={assigningSubmitting || candidateInvoicesLoading || selectedCandidateInvoices.length === 0}
                onClick={submitAssignInvoices}
              >
                {assigningSubmitting
                  ? <span className="loading loading-spinner loading-sm"></span>
                  : ('Simpan Asosiasi' + (selectedCandidateInvoices.length > 0 ? ` (${selectedCandidateInvoices.length})` : ''))}
              </button>
            </div>
          </div>
        </dialog >

        {/* ─── Vendor PPh Tax Report Modal ─── */}
        <dialog id="vendor_pph_modal" ref={vendorPphRef} className="modal text-black">
          <div className="modal-box w-11/12 max-w-xl">
            <h3 className="font-bold text-lg mb-3 pb-2 border-b">
              Atur PPh Hutang Vendor (Reports / Tax)
            </h3>

            {vendorPphDebt && (() => {
              const baseVal = Number(vendorPphDebt.baseVendorAmount ?? vendorPphDebt.originalDebt ?? vendorPphDebt.debt ?? 0)
              const afterVal = Number(vendorPphDebt.totalVendorAmount ?? baseVal)
              const diffVal = Math.max(0, Math.round(baseVal - afterVal))
              return (
                <div className="bg-amber-50/60 border border-amber-200 rounded-lg p-4 mb-4 text-sm">
                  <div className="flex justify-between mb-1">
                    <span className="text-gray-600">No. Invoice:</span>
                    <span className="font-semibold">{vendorPphDebt.invoiceNumber}</span>
                  </div>
                  <div className="flex justify-between mb-1">
                    <span className="text-gray-600">Vendor:</span>
                    <span className="font-semibold">{vendorPphDebt.vendor?.name || '-'}</span>
                  </div>
                  <div className="flex justify-between mb-1">
                    <span className="text-gray-600">Nominal Awal:</span>
                    <span className="font-mono">Rp {baseVal.toLocaleString('id-ID')}</span>
                  </div>
                  <div className="flex justify-between mb-1">
                    <span className="text-gray-600">Total Setelah Pajak:</span>
                    <span className="font-mono">Rp {afterVal.toLocaleString('id-ID')}</span>
                  </div>
                  <div className="flex justify-between pt-1.5 mt-1.5 border-t border-amber-200">
                    <span className="font-semibold text-amber-800">Selisih Pengurangan:</span>
                    <span className="font-mono font-bold text-amber-800">Rp {diffVal.toLocaleString('id-ID')}</span>
                  </div>
                </div>
              )
            })()}

            <div className="flex flex-col gap-3">
              <label className="flex items-center gap-3 cursor-pointer p-3 rounded-lg border border-gray-200 hover:bg-gray-50">
                <input
                  type="checkbox"
                  className="checkbox checkbox-warning checkbox-sm"
                  checked={vendorPphForm.enabled}
                  onChange={e => setVendorPphForm(prev => ({ ...prev, enabled: e.target.checked }))}
                />
                <div>
                  <div className="font-semibold text-sm">Tampilkan di Reports/Tax</div>
                  <div className="text-xs text-gray-500">
                    Masuk ke bagian &ldquo;PPh — Pembayaran Kita ke Pihak Lain Berkurang&rdquo;
                  </div>
                </div>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-gray-600">Jenis / Nama PPh</label>
                  <input
                    type="text"
                    className="input input-bordered input-sm w-full"
                    placeholder="Contoh: PPh 23"
                    value={vendorPphForm.taxName}
                    onChange={e => setVendorPphForm(prev => ({ ...prev, taxName: e.target.value }))}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-gray-600">Persentase PPh (%)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="input input-bordered input-sm w-full"
                    value={vendorPphForm.taxValue}
                    onChange={e => {
                      const pct = Number(e.target.value) || 0
                      const base = Number(vendorPphForm.taxBase) || 0
                      setVendorPphForm(prev => ({
                        ...prev,
                        taxValue: e.target.value,
                        taxAmount: base > 0 && pct > 0 ? Math.round((base * pct) / 100) : prev.taxAmount
                      }))
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-gray-600">Tax Base (Nominal Awal)</label>
                  <NumericFormat
                    thousandSeparator="."
                    decimalSeparator=","
                    className="input input-bordered input-sm w-full"
                    value={vendorPphForm.taxBase}
                    onValueChange={(vals) => {
                      setVendorPphForm(prev => ({ ...prev, taxBase: vals.floatValue ?? 0 }))
                    }}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-gray-600">Nominal Selisih Pengurangan (PPh)</label>
                  <NumericFormat
                    thousandSeparator="."
                    decimalSeparator=","
                    className="input input-bordered input-sm w-full font-semibold"
                    value={vendorPphForm.taxAmount}
                    onValueChange={(vals) => {
                      setVendorPphForm(prev => ({ ...prev, taxAmount: vals.floatValue ?? 0 }))
                    }}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-gray-600">Tanggal Pembayaran</label>
                  <input
                    type="date"
                    className="input input-bordered input-sm w-full"
                    value={vendorPphForm.taxDate}
                    onChange={e => setVendorPphForm(prev => ({ ...prev, taxDate: e.target.value }))}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-gray-600">Upload Bukti Potong PPh (Opsional)</label>
                  {vendorPphDebt?.pphProofFile && (
                    <div className="flex items-center justify-between gap-2 rounded-md border border-teal-200 bg-teal-50 px-3 py-2 text-xs">
                      <span className="truncate font-medium text-teal-900">
                        {vendorPphDebt.pphProofFileName || 'File Bukti Potong PPh'}
                      </span>
                      <a
                        href={vendorPphDebt.pphProofFile}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-xs bg-teal-700 text-white hover:bg-teal-800 border-none shrink-0"
                      >
                        Lihat File
                      </a>
                    </div>
                  )}
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*"
                    className="file-input file-input-bordered file-input-sm w-full bg-white"
                    onChange={e => {
                      const file = e.target.files?.[0] || null
                      if (file && file.size > 10 * 1024 * 1024) {
                        alert('Ukuran file maksimal 10 MB')
                        e.target.value = ''
                        setVendorPphFile(null)
                        return
                      }
                      setVendorPphFile(file)
                    }}
                  />
                  <span className="text-[11px] text-gray-500">Format: PDF, JPG, PNG, WEBP (Maks. 10 MB)</span>
                </div>
              </div>

              {vendorPphForm.enabled && (
                <div className="mt-2 pt-3 border-t border-gray-200 flex flex-col gap-3">
                  <label className="flex items-start gap-3 cursor-pointer p-3 rounded-lg border border-gray-200 hover:bg-gray-50">
                    <input
                      type="checkbox"
                      className="checkbox checkbox-primary checkbox-sm mt-0.5"
                      checked={vendorPphForm.alreadyRecordedInCashflow}
                      onChange={e => setVendorPphForm(prev => ({ ...prev, alreadyRecordedInCashflow: e.target.checked }))}
                    />
                    <div>
                      <div className="font-semibold text-sm">Sudah dicatat manual di Cashflow</div>
                      <div className="text-xs text-gray-500">
                        Centang jika sudah dicatat manual. Jika tidak dicentang, sistem akan mencatat otomatis ke Cashflow.
                      </div>
                    </div>
                  </label>

                  {!vendorPphForm.alreadyRecordedInCashflow && (
                    <div className="bg-blue-50/50 border border-blue-200 rounded-lg p-3.5 flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-blue-800">
                          Pencatatan Cashflow
                        </span>
                        {vendorPphDebt?.vendorPphReport?.cashflowId && (
                          <span className="text-[11px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-medium">
                            Memperbarui catatan Cashflow yang ada
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="flex flex-col gap-1">
                          <label className="text-xs font-semibold text-gray-600">Metode Pembayaran</label>
                          <select
                            className="select select-bordered select-sm w-full"
                            value={vendorPphForm.cashflowMethod}
                            onChange={e => setVendorPphForm(prev => ({
                              ...prev,
                              cashflowMethod: e.target.value as 'Cash' | 'Bank',
                              cashflowBankAccountId: e.target.value === 'Cash' ? '' : prev.cashflowBankAccountId,
                            }))}
                          >
                            <option value="Cash">Cash</option>
                            <option value="Bank">Bank</option>
                          </select>
                        </div>

                        {vendorPphForm.cashflowMethod === 'Bank' && (
                          <div className="flex flex-col gap-1">
                            <label className="text-xs font-semibold text-gray-600">Rekening Bank</label>
                            <select
                              className="select select-bordered select-sm w-full"
                              value={vendorPphForm.cashflowBankAccountId}
                              onChange={e => setVendorPphForm(prev => ({ ...prev, cashflowBankAccountId: e.target.value }))}
                            >
                              <option value="">-- Pilih Rekening Bank --</option>
                              {bankAccountFn.result?.map((bank: any) => (
                                <option key={bank._id} value={bank._id}>
                                  {bank.bank} - {bank.accountNumber} ({bank.accountName})
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="flex flex-col gap-1">
                          <label className="text-xs font-semibold text-gray-600">Tanggal Cashflow</label>
                          <input
                            type="date"
                            className="input input-bordered input-sm w-full"
                            value={vendorPphForm.cashflowDate}
                            onChange={e => setVendorPphForm(prev => ({ ...prev, cashflowDate: e.target.value }))}
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-xs font-semibold text-gray-600">Waktu Cashflow</label>
                          <input
                            type="time"
                            className="input input-bordered input-sm w-full"
                            value={vendorPphForm.cashflowTime}
                            onChange={e => setVendorPphForm(prev => ({ ...prev, cashflowTime: e.target.value }))}
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1">
                        <label className="text-xs font-semibold text-gray-600">Keterangan Cashflow (Custom)</label>
                        <input
                          type="text"
                          className="input input-bordered input-sm w-full"
                          placeholder="Masukkan keterangan pencatatan cashflow"
                          value={vendorPphForm.cashflowNote}
                          onChange={e => setVendorPphForm(prev => ({ ...prev, cashflowNote: e.target.value }))}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="modal-action">
              <button
                className="btn btn-sm"
                onClick={() => vendorPphRef.current?.close()}
                disabled={vendorPphSubmitting}
              >
                Batal
              </button>
              <button
                className="btn btn-sm btn-warning"
                onClick={submitVendorPph}
                disabled={vendorPphSubmitting}
              >
                {vendorPphSubmitting ? <span className="loading loading-spinner loading-xs" /> : 'Simpan Pengaturan PPh'}
              </button>
            </div>
          </div>
        </dialog>

      </div >
    </>
  )
}