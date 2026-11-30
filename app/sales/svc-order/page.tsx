"use client"
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react-hooks/exhaustive-deps */
import useAuth from "@/store/auth"
import useFetch from '@/hooks/useFetch'
import Link from "next/link"
import { formatDate } from "@/lib/utils"

import { useRouter, useSearchParams } from 'next/navigation'

import { Controller, useForm } from "react-hook-form";
import { useRef, useEffect, useState, useMemo, Suspense } from 'react'
import { ContractsIcon } from '@hugeicons/core-free-icons'
import { AddInvoiceIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { AddCircleHalfDotIcon } from '@hugeicons/core-free-icons';
import { ArrowLeftRightIcon } from '@hugeicons/core-free-icons';
import { PercentCircleIcon } from '@hugeicons/core-free-icons';
import { NumericFormat } from "react-number-format";


export default function XOrder() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <XOrderContent />
    </Suspense>
  )
}

function XOrderContent() {
  const masterAccountId = useAuth((state) => state.masterAccountId)
  const hasHydrated = useAuth((s) => s._hasHydrated)
  const [searchTerm, setSearchTerm] = useState<string>("")
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 10
  const [searchResult, setSearchResult] = useState<any[]>([])
  const [customers, setCustomers] = useState<any[]>([])
  const [vendors, setVendors] = useState<any[]>([])
  const [quotations, setQuotations] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [contract, setContract] = useState<File | null>(null)
  const [orders, setOrders] = useState<any[]>([])
  const [contractFileName, setContractFileName] = useState<File | null>(null)
  const [attachment, setAttachment] = useState<File | null>(null)
  const [attachmentFileName, setAttachmentFileName] = useState<File | null>(null)
  const [directMode, setDirectMode] = useState<boolean>(false)

  // Direct mode state
  const [directContract, setDirectContract] = useState<File | null>(null)
  const [directAttachment, setDirectAttachment] = useState<File | null>(null)
  const [editContract, setEditContract] = useState<File | null>(null)
  const [selectedTaxes, setSelectedTaxes] = useState<any[]>([])

  const modalRef = useRef<HTMLDialogElement>(null)
  const editRef = useRef<HTMLDialogElement>(null)
  const invoiceModalRef = useRef<HTMLDialogElement>(null)
  const applyTaxModalRef = useRef<HTMLDialogElement>(null)
  const closeConfirmRef = useRef<HTMLDialogElement>(null)
  const vendorPriceModalRef = useRef<HTMLDialogElement>(null)

  const [applyTaxOrder, setApplyTaxOrder] = useState<any>(null)
  const [applyTaxSelected, setApplyTaxSelected] = useState<any[]>([])
  const applyTaxSelectedRef = useRef<any[]>([])
  const [localOrders, setLocalOrders] = useState<any[]>([])
  const [payTerm, setPayTerm] = useState<string>(new Date().toISOString().split('T')[0])
  const [debt, setDebt] = useState<string>('no')
  const [hidden, setHidden] = useState<boolean>(false)
  const [statusFilter, setStatusFilter] = useState<'active' | 'closed' | 'all'>('active')
  const [closeTargetOrder, setCloseTargetOrder] = useState<any>(null)
  const [vendorPriceOrder, setVendorPriceOrder] = useState<any>(null)
  const [vendorPriceValue, setVendorPriceValue] = useState<string>('')
  const [vendorPriceLoading, setVendorPriceLoading] = useState(false)
  const [vendorPriceError, setVendorPriceError] = useState(false)
  const [syncLoading, setSyncLoading] = useState(false)
  const [syncingOrderId, setSyncingOrderId] = useState<string | null>(null)

  const [qProduct, setQProduct] = useState<string>('')

  const lastDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().split("T")[0];

  const newQuotationForm = useForm()
  const editQuotationForm = useForm()
  const newOrderForm = useForm()
  const newInvoiceForm = useForm<any>({
    defaultValues: {
      date: lastDayOfMonth
    }
  })
  const editOrderForm = useForm()
  const directOrderForm = useForm<any>({
    defaultValues: {
      customerId: "",
      customerName: "",
      address: "",
      taxNumber: "",
      productId: "",
      price: 0,
      contractType: "Full",
      frequency: "Month",
      qty: 1,
      range: 1,
      debt: "no",
      payTerm: payTerm,
      dueDate: 0,
      paymentMethod: "Cash",
      payAmount: 0,
      periodStart: new Date().toISOString().split("T")[0],
      periodEnd: new Date().toISOString().split("T")[0],
      handledBy: "internal",
      vendorId: "",
    }
  })

  const watchHandledBy = directOrderForm.watch("handledBy")
  const watchEditHandledBy = editOrderForm.watch("handledBy")
  const watchEditCustomerId = editOrderForm.watch("customerId")

  const watchContractType = directOrderForm.watch("contractType")
  const watchFrequency = directOrderForm.watch("frequency")
  const watchRange = directOrderForm.watch("range")
  const watchDebt = directOrderForm.watch("debt")
  const watchPrice = directOrderForm.watch("price")

  const isOneTimeMultiMonth = watchContractType === "One Time" && watchFrequency === "Month" && Number(watchRange) > 1
  const isOneTimeOnce = watchContractType === "One Time" && watchFrequency === "Once"
  const isOneTimeOnceDebtNo = watchContractType === "One Time" && watchFrequency === "Once" && watchDebt === "no"
  const isOneTimeMonthOneRangeDebt = watchContractType === "One Time" && watchFrequency === "Month" && Number(watchRange) === 1 && watchDebt === "no"

  const router = useRouter()

  useEffect(() => {
    if (isOneTimeOnce) {
      directOrderForm.setValue("qty", 1)
      directOrderForm.setValue("range", 1)
    }
  }, [isOneTimeOnce, directOrderForm])

  const watchPeriodStart = directOrderForm.watch("periodStart");
  const watchPeriodEnd = directOrderForm.watch("periodEnd");
  const watchEditPeriodStart = editOrderForm.watch("periodStart");
  const watchEditPeriodEnd = editOrderForm.watch("periodEnd");

  useEffect(() => {
    if (watchPeriodStart && watchPeriodEnd) {
      const start = new Date(watchPeriodStart);
      const end = new Date(watchPeriodEnd);
      let months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth()) + 1;
      if (months < 1) months = 1;
      directOrderForm.setValue("range", months);
    }
  }, [watchPeriodStart, watchPeriodEnd, directOrderForm]);

  useEffect(() => {
    if (watchEditPeriodStart && watchEditPeriodEnd) {
      const start = new Date(watchEditPeriodStart);
      const end = new Date(watchEditPeriodEnd);
      let months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth()) + 1;
      if (months < 1) months = 1;
      editOrderForm.setValue("range", months);
    }
  }, [watchEditPeriodStart, watchEditPeriodEnd, editOrderForm]);



  useEffect(() => {
    if (isOneTimeMonthOneRangeDebt || isOneTimeOnceDebtNo) {
      directOrderForm.setValue("payAmount", watchPrice)
    }
  }, [isOneTimeMonthOneRangeDebt, isOneTimeOnceDebtNo, watchPrice, directOrderForm])

  const bankAccounts = useFetch<any[], any>({
    url: '',
    method: 'GET',
    onError: (m) => {
      alert(m)
    }
  })

  const addOrderFn = useFetch<any, any>({
    url: '/api/web/order',
    method: 'POST',
    onError: (m) => {
      alert(m)
    }
  })

  const addDirectServiceOrderFn = useFetch<any, any>({
    url: '/api/web/service-csale',
    method: 'POST',
    onError: (m) => {
      alert(m)
    }
  })

  const updateDirectServiceOrderFn = useFetch<any, any>({
    url: '/api/web/service-csale',
    method: 'PUT',
    onError: (m) => {
      alert(m)
    }
  })

  const addInvoiceFn = useFetch<any, any>({
    url: '/api/web/invoice/service',
    method: 'POST',
    onError: (m) => {
      alert(m)
    }
  })

  const activateInvoiceFn = useFetch<any, any>({
    url: '/api/web/invoice/svc',
    method: 'PUT',
    onError: (m) => {
      alert(m)
    }
  })

  function activateInvoice(son: string) {
    const params = {
      salesOrderNumber: son,
      status: 'active'
    }

    activateInvoiceFn.fn(``, JSON.stringify(params), (r) => {
      alert("Invoice activated successfully")
    })
  }

  const getOrdersFn = useFetch<any, any>({
    url: '',
    method: 'GET',
    onError: (m) => {
      alert(m)
    }
  })

  const getCustomersFn = useFetch<any, any>({
    url: '',
    method: 'GET',
    onError: (m) => {
      alert(m)
    }
  })

  const getVendorsFn = useFetch<any, any>({
    url: '',
    method: 'GET',
    onError: (m) => {
      alert(m)
    }
  })

  const getProductsFn = useFetch<any, any>({
    url: '',
    method: 'GET',
    onError: (m) => {
      alert(m)
    }
  })

  const getServiceOrdersFn = useFetch<any[], any>({
    url: '',
    method: 'GET',
    onError: (m) => {
      alert(m)
    }
  })

  const getTaxesFn = useFetch<any[], any>({
    url: '',
    method: 'GET',
    onError: (m) => {
      alert(m)
    }
  })

  const [applyTaxLoading, setApplyTaxLoading] = useState(false)
  const [applyTaxError, setApplyTaxError] = useState(false)

  const closeOrderFn = useFetch<any, any>({
    url: '/api/web/service-csale',
    method: 'PATCH',
    onError: (m) => {
      alert(m)
    }
  })

  function openCloseConfirm(order: any) {
    setCloseTargetOrder(order)
    closeConfirmRef.current?.showModal()
  }

  async function confirmCloseOrder() {
    if (!closeTargetOrder) return
    const action = closeTargetOrder.status === 'closed' ? 'reopen' : 'close'
    closeOrderFn.fn('', JSON.stringify({ _id: closeTargetOrder._id, action }), () => {
      setLocalOrders(prev =>
        prev.map(o =>
          o._id === closeTargetOrder._id
            ? { ...o, status: action === 'close' ? 'closed' : 'active' }
            : o
        )
      )
      closeConfirmRef.current?.close()
      setCloseTargetOrder(null)
    })
  }


  function openVendorPriceModal(order: any) {
    setVendorPriceOrder(order)
    setVendorPriceValue(String(order.vendorPrice ?? 0))
    setVendorPriceError(false)
    vendorPriceModalRef.current?.showModal()
  }

  async function submitVendorPrice() {
    if (!vendorPriceOrder) return
    setVendorPriceLoading(true)
    setVendorPriceError(false)
    try {
      const res = await fetch('/api/web/service-csale', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ _id: vendorPriceOrder._id, vendorPrice: parseFloat(vendorPriceValue) || 0 }),
      })
      const json = await res.json()
      if (json.error || json.noResult) {
        setVendorPriceError(true)
        return
      }
      setLocalOrders(prev =>
        prev.map(o => o._id === vendorPriceOrder._id ? { ...o, vendorPrice: parseFloat(vendorPriceValue) || 0 } : o)
      )
      vendorPriceModalRef.current?.close()
      setVendorPriceOrder(null)
    } catch {
      setVendorPriceError(true)
    } finally {
      setVendorPriceLoading(false)
    }
  }

  function submitInvoice(data: any) {
    const params = {
      salesOrderNumber: data.salesOrderNumber,
      status: 'active',
      missing: parseInt(data.missing) || 0,
      date: data.date,
      payAmount: parseFloat(data.payAmount) || 0
    }

    activateInvoiceFn.fn('', JSON.stringify(params), (r) => {
      invoiceModalRef.current?.close()
      window.location.href = '/sales/svc-order'
    })
  }

  function makeInvoice(salesOrderNumber: string, salesOrderId: string) {
    newInvoiceForm.reset({ salesOrderNumber: salesOrderNumber, salesOrderId: salesOrderId, missing: 0, paid: "false" })
    invoiceModalRef.current?.showModal()
  }

  function submit(data: any) {
    const formData = new FormData()
    formData.append("id", masterAccountId)
    if (contract) formData.append("contract", contract as any)
    if (attachment) formData.append("attachment", attachment as any)
    formData.append("productType", "service")

    Object.keys(data).forEach((key) => {
      formData.append(key, data[key])
    })

    addOrderFn.fn('', formData, (r) => {
      modalRef.current?.close()

      setOrders(
        [
          r,
          ...orders
        ]
      )
    })
  }

  function submitDirectOrder(data: any) {
    const taxes: any[] = []

    selectedTaxes.forEach(tax => {
      const value = data.price * (tax.value / 100)

      taxes.push({
        taxName: tax.name,
        taxValue: value,
        isPPh: tax.isPPh
      })
    })

    const formData = new FormData()

    formData.append("taxes", JSON.stringify(taxes))

    formData.append("id", masterAccountId)

    if (directContract) formData.append("contract", directContract as any)

    Object.keys(data).forEach((key) => {
      formData.append(key, data[key])
    })


    addDirectServiceOrderFn.fn('', formData, (r) => {
      window.location.href = '/sales/svc-order'
    })
  }

  function openApplyTaxModal(order: any) {
    // Selalu ambil versi terkini dari localOrders agar pre-selection sinkron
    const freshOrder = localOrders.find(o => o._id === order._id) || order
    setApplyTaxOrder(freshOrder)
    const existing = (freshOrder.taxes || []).map((t: any) => {
      const found = getTaxesFn.result?.find((tx: any) => tx.name === t.taxName)
      return found || null
    }).filter(Boolean)
    setApplyTaxSelected(existing)
    applyTaxSelectedRef.current = existing
    applyTaxModalRef.current?.showModal()
  }

  function toggleApplyTax(tax: any) {
    setApplyTaxSelected(prev => {
      const exists = prev.some(t => (t._id || t.id) === (tax._id || tax.id))
      const next = exists
        ? prev.filter(t => (t._id || t.id) !== (tax._id || tax.id))
        : [...prev, tax]
      applyTaxSelectedRef.current = next
      return next
    })
  }

  async function submitApplyTax() {
    if (!applyTaxOrder) return

    // Baca dari ref untuk memastikan nilai terkini (bukan closure stale)
    const currentSelected = applyTaxSelectedRef.current
    const taxes = currentSelected.map(tax => ({
      taxName: tax.name,
      taxValue: applyTaxOrder.price * (tax.value / 100),
      isPPh: tax.isPPh
    }))

    console.log('[ApplyTax] selected:', currentSelected.map(t => t.name))
    console.log('[ApplyTax] taxes payload:', taxes)

    setApplyTaxLoading(true)
    setApplyTaxError(false)

    try {
      const res = await fetch('/api/web/service-csale', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ _id: applyTaxOrder._id, taxes }),
      })
      const json = await res.json()
      if (json.error || json.noResult) {
        setApplyTaxError(true)
        return
      }
      // Update baris order di local state tanpa reload
      setLocalOrders(prev =>
        prev.map(o => o._id === applyTaxOrder._id ? { ...o, taxes } : o)
      )
      applyTaxModalRef.current?.close()
      setApplyTaxOrder(null)
      setApplyTaxSelected([])
    } catch {
      setApplyTaxError(true)
    } finally {
      setApplyTaxLoading(false)
    }
  }

  function getOrderCustomerId(order: any): string {
    if (!order?.customerId) return ""
    return typeof order.customerId === "object"
      ? (order.customerId?._id || "")
      : String(order.customerId)
  }

  function onEditCustomerSelect(customerId: string) {
    editOrderForm.setValue("customerId", customerId)
    const customer = customers.find((c: any) => c._id === customerId)
    if (customer) {
      editOrderForm.setValue("customerName", customer.bussinessName)
      editOrderForm.setValue("address", customer.address)
      if (!editOrderForm.getValues("taxNumber") && customer.taxNumber) {
        editOrderForm.setValue("taxNumber", customer.taxNumber)
      }
    }
  }

  function syncEditFormFromCustomer() {
    const customerId = editOrderForm.getValues("customerId")
    const customer = customers.find((c: any) => c._id === customerId)
    if (!customer) {
      alert("Pilih customer terlebih dahulu")
      return
    }
    editOrderForm.setValue("customerName", customer.bussinessName)
    editOrderForm.setValue("address", customer.address)
  }

  async function syncSingleOrderCustomer(order: any) {
    const customerId = getOrderCustomerId(order)
    if (!customerId) {
      alert("Service order ini belum memiliki customerId. Silakan pilih customer di Edit Order terlebih dahulu.")
      return
    }
    setSyncingOrderId(order._id)
    try {
      const res = await fetch('/api/web/service-csale', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ _id: order._id, action: 'syncCustomer' }),
      })
      const json = await res.json()
      if (json.error || json.noResult) {
        alert(json.message || 'Gagal melakukan sync customer')
        return
      }
      setLocalOrders(prev =>
        prev.map(o =>
          o._id === order._id
            ? { ...o, customCustomer: json.result?.customCustomer ?? o.customCustomer }
            : o
        )
      )
    } catch {
      alert('Terjadi kesalahan saat sync customer')
    } finally {
      setSyncingOrderId(null)
    }
  }

  async function syncAllOrderCustomers() {
    if (!masterAccountId) return
    setSyncLoading(true)
    try {
      const res = await fetch('/api/web/service-csale', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'syncAllCustomers', masterAccountId }),
      })
      const json = await res.json()
      if (json.error || json.noResult) {
        alert(json.message || 'Gagal melakukan sync customer')
        return
      }
      const updatedMap = new Map<string, any>(
        (json.result?.updatedOrders || []).map((u: any) => [u._id, u.customCustomer])
      )
      if (updatedMap.size > 0) {
        setLocalOrders(prev =>
          prev.map(o =>
            updatedMap.has(o._id)
              ? { ...o, customCustomer: updatedMap.get(o._id) }
              : o
          )
        )
      }
      alert(`Sync selesai: ${json.result?.syncedCount ?? 0} service order diperbarui.`)
    } catch {
      alert('Terjadi kesalahan saat sync customer')
    } finally {
      setSyncLoading(false)
    }
  }

  function openEditModal(order: any) {
    const cid = getOrderCustomerId(order)
    const linkedCustomer = customers.find((c: any) => c._id === cid)
    editOrderForm.reset({
      _id: order._id,
      customerId: cid,
      customerName: order.customCustomer?.name || linkedCustomer?.bussinessName || "",
      address: order.customCustomer?.address || linkedCustomer?.address || "",
      taxNumber: order.taxNumber || order.customCustomer?.taxNumber || "",
      productId: order.productId,
      price: order.price,
      contractType: order.contractType,
      frequency: order.frequency,
      qty: order.qty,
      range: order.range,
      billed: order.billed,
      dueDate: order.dueDate || 0,
      periodStart: order.periodStart ? new Date(order.periodStart).toISOString().split('T')[0] : "",
      periodEnd: order.periodEnd ? new Date(order.periodEnd).toISOString().split('T')[0] : "",
      handledBy: order.handledBy || "internal",
      vendorId: order.vendorId || "",
    })
    editRef.current?.showModal()
  }

  function submitEditOrder(data: any) {
    console.log('[EditOrder] data from form:', data)
    const formData = new FormData()
    formData.append("_id", data._id)
    formData.append("id", masterAccountId)
    formData.append("customerId", data.customerId || "")
    formData.append("customer", JSON.stringify({
      name: data.customerName,
      address: data.address
    }))
    formData.append("taxNumber", data.taxNumber || "")
    formData.append("productId", data.productId)
    formData.append("price", data.price)
    formData.append("contractType", data.contractType)
    formData.append("frequency", data.frequency)
    formData.append("qty", data.qty)
    formData.append("range", data.range)
    formData.append("billed", data.billed)
    formData.append("dueDate", data.dueDate || 0)
    formData.append("periodStart", data.periodStart || "")
    formData.append("periodEnd", data.periodEnd || "")
    formData.append("handledBy", data.handledBy || "internal")
    if (data.handledBy === "vendor") {
      formData.append("vendorId", data.vendorId || "")
    }

    if (editContract) {
      formData.append("contract", editContract as any)
    }

    // Update optimis — langsung merge data form ke localOrders
    // Jika API gagal, onError dari useFetch akan memunculkan alert
    const optimisticUpdate = (prev: any[]) => {
      const source = prev.length > 0 ? prev : (getServiceOrdersFn.result as any[] ?? [])
      return source.map((o: any) => {
        if (o._id !== data._id) return o
        return {
          ...o,
          customerId: data.customerId || undefined,
          customCustomer: {
            ...(o.customCustomer || {}),
            name: data.customerName,
            address: data.address,
            taxNumber: data.taxNumber,
          },
          taxNumber: data.taxNumber,
          productId: data.productId,
          price: Number(data.price),
          contractType: data.contractType,
          frequency: data.frequency,
          qty: Number(data.qty),
          range: Number(data.range),
          billed: data.billed,
          dueDate: Number(data.dueDate) || 0,
          periodStart: data.periodStart,
          periodEnd: data.periodEnd,
          handledBy: data.handledBy,
          vendorId: data.handledBy === "vendor" ? data.vendorId : undefined,
        }
      })
    }

    updateDirectServiceOrderFn.fn('', formData, () => {
      console.log('[EditOrder] API success, updating localOrders')
      setLocalOrders(optimisticUpdate)
      editRef.current?.close()
    })
  }

  async function attachmentSubmit(e: any) {
    const file = e.target.files[0]
    setAttachment(file)
    setAttachmentFileName(file)
    console.log(file)
  }

  async function contractSubmit(e: any) {
    const file = e.target.files[0]
    setContract(file)
    setContractFileName(file)
    console.log(file)
  }

  const searchParams = useSearchParams()
  const qNumber = searchParams.get("qNumber")
  const optIndex = searchParams.get("optIndex")

  useEffect(() => {
    if (hasHydrated && qNumber && masterAccountId) {
      const url = `/api/web/quotations?id=${masterAccountId}&qNumber=${qNumber}&type=service`
      fetch(url)
        .then(res => res.json())
        .then(data => {
          if (data.result && data.result.length > 0) {
            const q = data.result[0]
            setDirectMode(true)
            const qTaxes = q.cart?.[0]?.taxes || []
            const ppnSelection = qTaxes.map((t: any) => `${t.taxName}|${t.taxValue}`)

            if (q.contractType === "One Time") setHidden(true)

            setQProduct(q.productId?._id || q.productId)

            let selectedOpt = { price: 0, frequency: "Month", qty: 1 }
            if (q.priceOptions && q.priceOptions.length > 0) {
              const idx = optIndex ? parseInt(optIndex) : 0
              selectedOpt = q.priceOptions[idx] || q.priceOptions[0]
            }

            directOrderForm.reset({
              customerId: q.customerId?._id || q.customerId || "",
              customerName: q.customCustomer?.name || q.customerId?.bussinessName || q.customerId?.name || "",
              address: q.customCustomer?.address || q.customerId?.address || "",
              productId: q.productId?._id || q.productId,
              price: selectedOpt.price || q.price || 0,
              contractType: q.contractType || "Full",
              frequency: selectedOpt.frequency || q.frequency || "Month",
              qty: selectedOpt.qty || q.qty || 1,
              range: q.range || 1,
              debt: "no",
              payTerm: payTerm,
              dueDate: 0,
              paymentMethod: "Cash",
              payAmount: 0,
              ppn: ppnSelection.length > 0 ? ppnSelection : ["no"],
              periodStart: "",
              periodEnd: "",
            })
          }
        })
    }
  }, [hasHydrated, qNumber, optIndex, directOrderForm, payTerm, masterAccountId])

  useEffect(() => {
    if (hasHydrated) {
      const url4 = `/api/web/order?id=${masterAccountId}&type=service`
      const urlCustomers = `/api/web/customers?id=${masterAccountId}`
      const urlProducts = `/api/web/products?id=${masterAccountId}&type=service`
      const url3 = `/api/web/tax?id=${masterAccountId}`
      const url5 = `/api/web/service-csale?id=${masterAccountId}`
      const url6 = `/api/web/bank-accounts?id=${masterAccountId}`
      const urlVendors = `/api/web/vendor?id=${masterAccountId}`

      const body = JSON.stringify({})

      getOrdersFn.fn(url4, body, (result) => {
        setOrders(result)
      })

      getCustomersFn.fn(urlCustomers, body, (result) => {
        setCustomers(result)
        console.log(result)
      })

      getProductsFn.fn(urlProducts, body, (result) => {
        setProducts(result)
      })

      getVendorsFn.fn(urlVendors, body, (result) => {
        setVendors(result)
      })

      getTaxesFn.fn(url3, body, (_) => { })

      bankAccounts.fn(url6, body, (result) => { })

      getServiceOrdersFn.fn(url5, body, (result) => {
        setLocalOrders(result)
      })
    }
  }, [masterAccountId])

  function onContractChg(value: string) {
    if (value === "One Time") {
      directOrderForm.setValue("frequency", "Once")
      setHidden(true)
    }
    else {
      setHidden(false)
    }
  }

  function toggleTax(tax: any) {
    if (selectedTaxes.some(t => (t._id || t.id) === (tax._id || tax.id))) {
      setSelectedTaxes(selectedTaxes.filter(t => (t._id || t.id) !== (tax._id || tax.id)))
    } else {
      setSelectedTaxes([...selectedTaxes, tax])
    }
  }

  const filteredOrders = useMemo(() => {
    if (!localOrders.length && !getServiceOrdersFn.result) return [];

    const source = localOrders.length > 0 ? localOrders : (getServiceOrdersFn.result ?? []);

    return source.filter((order: any) => {
      const searchLower = searchTerm.toLowerCase();
      const matchSearch = searchTerm === "" ||
        (order.salesOrderNumber?.toLowerCase().includes(searchLower)) ||
        (order.customCustomer?.name?.toLowerCase().includes(searchLower)) ||
        (getOrderCustomerId(order).toLowerCase().includes(searchLower)) ||
        (order.date?.toLowerCase().includes(searchLower)) ||
        (new Date(order.date).toISOString().split('T')[0].includes(searchLower));

      const orderStatus = order.status || 'active';
      const matchStatus =
        statusFilter === 'all' ||
        orderStatus === statusFilter;

      return matchSearch && matchStatus;
    });
  }, [localOrders, getServiceOrdersFn.result, searchTerm, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter]);

  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredOrders.slice(start, start + itemsPerPage);
  }, [filteredOrders, currentPage]);

  function onDirectCustomerSelect(customerId: string) {
    directOrderForm.setValue("customerId", customerId)
    const customer = customers.find((c: any) => c._id === customerId)
    if (customer) {
      directOrderForm.setValue("customerName", customer.bussinessName)
      directOrderForm.setValue("address", customer.address)
      directOrderForm.setValue("taxNumber", customer.taxNumber || "")
    }
  }

  function onCustomerChange(e: any) {
    const customer = customers.find((c: any) => c.bussinessName === e.target.value)
    if (customer) {
      directOrderForm.setValue("customerId", customer._id)
      directOrderForm.setValue("address", customer.address)
      directOrderForm.setValue("taxNumber", customer.taxNumber || "")
    }
  }

  // Direct Service Order Mode
  if (directMode) {
    return (
      <>
        <div className="h-full p-6 flex flex-col gap-3">
          <div className="bg-white h-full border-t-4 border-blue-900 flex flex-col p-6 gap-6 relative overflow-y-auto">
            <div className="flex flex-row items-center gap-3">
              <span className="text-lg font-bold">New Service Order</span>
              <button onClick={() => setDirectMode(false)} className="btn btn-sm ml-auto">← Back</button>
            </div>

            <form onSubmit={directOrderForm.handleSubmit(submitDirectOrder)} className="flex flex-col gap-4 max-w-xl">
              {/* Customer (Master) */}
              <div className="flex flex-row items-center gap-3">
                <label className="w-[110px] text-sm font-medium">
                  Pilih Customer
                </label>
                <select
                  {...directOrderForm.register("customerId", {
                    onChange: (e) => onDirectCustomerSelect(e.target.value)
                  })}
                  className="select flex-1"
                >
                  <option value="">-- Pilih Customer (Opsional / Custom) --</option>
                  {customers.map((customer: any) => (
                    <option key={customer._id} value={customer._id}>
                      {customer.bussinessName}
                    </option>
                  ))}
                </select>
              </div>

              {/* Customer */}
              <div className="flex flex-row items-center gap-3">
                <label className="w-[110px] text-sm font-medium">
                  Customer
                </label>
                <input
                  list="customers"
                  {...directOrderForm.register("customerName", {
                    onChange: (e) => {
                      onCustomerChange(e)
                    }
                  })}
                  type="text"
                  className="input flex-1"
                  required
                />

                <datalist id="customers">
                  {getCustomersFn.result?.map((customer: any) => (
                    <option
                      key={customer._id}
                      value={customer.bussinessName}
                    />
                  ))}
                </datalist>
              </div>

              <div className="flex flex-row items-center gap-3">
                <label className="w-[110px] text-sm font-medium">Address</label>
                <input {...directOrderForm.register("address")} type="text" className="input flex-1" required />
              </div>

              <div className="flex flex-row items-center gap-3">
                <label className="w-[110px] text-sm font-medium">Tax Number</label>
                <input {...directOrderForm.register("taxNumber")} type="text" className="input flex-1" placeholder="Tax Number (KTP/NPWP)" />
              </div>

              {/* Product */}
              <div className="flex flex-row items-center gap-3">
                <label className="w-[110px] text-sm font-medium">Service Product</label>
                <select defaultValue={qProduct} {...directOrderForm.register("productId")} className="select flex-1" required>
                  <option value="">Select Product</option>
                  {products.map((p) => (
                    <option key={p._id} value={`${p._id}`}>{p.productName}</option>
                  ))}
                </select>
              </div>

              {/* Price */}
              <div className="flex flex-row items-center gap-3">
                <label className="w-[110px] text-sm font-medium">Price</label>
                <Controller
                  control={directOrderForm.control}
                  name="price"
                  render={({ field }) => (
                    <NumericFormat
                      value={field.value}
                      onValueChange={(values) => field.onChange(values.floatValue ?? "")}
                      thousandSeparator="."
                      decimalSeparator=","
                      decimalScale={0}
                      allowNegative={false}
                      placeholder="Service price"
                      className="input flex-1"
                    />
                  )}
                />
                {
                  /*
                    <input
                      {...directOrderForm.register("price")}
                      type="number"
                      placeholder="Service price"
                      className="input flex-1"
                      required
                    />
                  */
                }

              </div>

              {/* Handled By */}
              <div className="flex flex-row items-center gap-3">
                <label className="w-[110px] text-sm font-medium">Handled By</label>
                <select {...directOrderForm.register("handledBy")} className="select flex-1">
                  <option value="internal">Internal</option>
                  <option value="vendor">Vendor</option>
                </select>
              </div>

              {/* Vendor Selection */}
              {watchHandledBy === "vendor" && (
                <div className="flex flex-row items-center gap-3">
                  <label className="w-[110px] text-sm font-medium">Select Vendor</label>
                  <select {...directOrderForm.register("vendorId")} className="select flex-1" required>
                    <option value="">Select Vendor</option>
                    {vendors.map((v) => (
                      <option key={v._id} value={v._id}>{v.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Contract Type */}
              <div className="flex flex-row items-center gap-3">
                <label className="w-[110px] text-sm font-medium">Service Type</label>
                <select {...directOrderForm.register("contractType", { onChange: (e) => onContractChg(e.target.value) })} className="select flex-1">
                  <option value="Full">Full</option>
                  <option value="Trial">Trial</option>
                  <option value="One Time">One Time</option>
                </select>
              </div>

              {/* Period Start */}
              <div className="flex flex-row items-center gap-3">
                <label className="w-[110px] text-sm font-medium">Period Start</label>
                <input
                  {...directOrderForm.register("periodStart")}
                  type="date"
                  className="input flex-1"
                />
              </div>

              {/* Period End */}
              <div className="flex flex-row items-center gap-3">
                <label className="w-[110px] text-sm font-medium">Period End</label>
                <input
                  {...directOrderForm.register("periodEnd")}
                  type="date"
                  className="input flex-1"
                />
              </div>

              {/* Frequency */}
              <div className="flex flex-row items-center gap-3">
                <label className="w-[110px] text-sm font-medium">Frequency</label>
                <select {...directOrderForm.register("frequency")} className="select flex-1">
                  <option disabled={watchContractType === "One Time"} value="Month">Month</option>
                  <option disabled={watchContractType !== "One Time"} value="Once">Once</option>
                </select>
              </div>

              <div className="flex flex-row items-center gap-3">
                <label className="w-[110px] text-sm font-medium">Qty</label>
                <input
                  {...directOrderForm.register("qty")}
                  type="number"
                  placeholder="Quantity"
                  className="input flex-1"
                  required
                  readOnly={isOneTimeOnce}
                />
              </div>

              <input type="hidden" {...directOrderForm.register("range")} />

              <div className={`flex flex-row items-center gap-3 ${(hidden && !isOneTimeMultiMonth) ? '' : 'hidden'}`}>
                <label className="w-[110px] text-sm font-medium ">Debt</label>
                <select {...directOrderForm.register('debt', { onChange: (e) => setDebt(e.target.value) })} className="select flex-1">
                  <option>
                    no
                  </option>
                  <option>
                    yes
                  </option>
                </select>
              </div>

              <div className={`flex flex-row items-center gap-3 ${(hidden && !isOneTimeMultiMonth) ? '' : 'hidden'}`}>
                <label className="w-[110px] text-sm font-medium">Pay term</label>
                <label className="input flex-1">
                  <input {...directOrderForm.register('payTerm')} type="date" placeholder="pay term" />
                </label>
              </div>

              <div className={`flex flex-row items-center gap-3 ${(!hidden || isOneTimeMultiMonth) ? '' : 'hidden'}`}>
                <label className="w-[110px] text-sm font-medium">Termin</label>
                <label className="input flex-1">
                  <input {...directOrderForm.register("dueDate")} type="number" placeholder="termin" />
                  <span className="badge badge-neutral badge-xs">Date</span>
                </label>
              </div>


              <div className={`flex flex-row items-center gap-3 ${(hidden && !isOneTimeMultiMonth) ? '' : 'hidden'}`}>
                <label className="w-[110px] text-sm font-medium">Payment Method</label>
                <select {...directOrderForm.register('paymentMethod')} className="select flex-1">
                  <option>
                    Cash
                  </option>
                  {
                    bankAccounts.result?.map((bank: any) => {
                      return (
                        <option value={`transfer to ${bank.bank}`} key={bank._id}>
                          transfer to {bank.bank} ({bank.accountName})
                        </option>
                      )
                    })
                  }
                </select>
              </div>

              <div className={`flex flex-row items-center gap-3 ${hidden ? '' : 'hidden'}`}>
                <label className="w-[110px] text-sm font-medium">Pay Amount</label>
                <input
                  placeholder="pay amount"
                  {...directOrderForm.register("payAmount")}
                  type="number"
                  className="input flex-1"
                />
              </div>


              <div className="flex flex-row items-center gap-3">
                <label className="w-[110px] text-sm font-medium">Contract Doc</label>
                <input
                  onChange={(e) => setDirectContract(e.target.files?.[0] ?? null)}
                  type="file"
                  className="file-input flex-1"
                />
              </div>

              {
                addDirectServiceOrderFn.error || addDirectServiceOrderFn.noResult ? (
                  <p className="text-red-700 text-sm">Something went wrong. Please try again.</p>
                )
                  :
                  <></>
              }

              <div className="flex flex-row gap-3 mt-4">
                <button type="submit" disabled={addDirectServiceOrderFn.loading} className="btn bg-blue-900 text-white flex-1">
                  {
                    addDirectServiceOrderFn.loading ? (
                      <span className="loading loading-spinner loading-sm"></span>
                    )
                      :
                      "Submit Order"
                  }
                </button>
                <button type="button" onClick={() => { setDirectMode(false); directOrderForm.reset(); setSelectedTaxes([]) }} className="btn btn-outline flex-1">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      </>
    )
  }

  function downloadContract(url: string) {
    const link = document.createElement("a")
    link.href = url
    link.download = "contract.pdf"
    link.click()
  }


  return (
    <>
      <div className="p-3 md:p-6 flex flex-col gap-3 text-black min-h-screen">
        <div className="bg-white border-t-4 border-blue-900 flex flex-col p-6 gap-6 relative flex-1">
          <div className="sticky top-0 z-20 -mx-6 -mt-6 px-6 pt-6 pb-3 bg-white border-b border-gray-100 flex flex-col sm:flex-row gap-2 items-start sm:items-center">
            <span className="self-center font-semibold">Service Orders</span>
            {/* Status filter tabs */}
            <div className="flex flex-row gap-1 rounded-full border border-gray-200 bg-gray-100 p-1">
              {(['active', 'closed', 'all'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setStatusFilter(f)}
                  className={`px-3 py-1 rounded-full text-sm font-medium capitalize transition-all ${statusFilter === f
                    ? f === 'active'
                      ? 'bg-blue-900 text-white shadow'
                      : f === 'closed'
                        ? 'bg-red-700 text-white shadow'
                        : 'bg-gray-800 text-white shadow'
                    : 'text-gray-500 hover:text-gray-800'
                    }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="flex flex-row gap-3 ml-auto items-center">
              <button
                type="button"
                onClick={syncAllOrderCustomers}
                disabled={syncLoading}
                className="btn btn-sm btn-outline gap-1.5"
                title="Sync customCustomer.name & address dengan customer.bussinessName & address"
              >
                {syncLoading ? (
                  <span className="loading loading-spinner loading-xs"></span>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-4">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" />
                  </svg>
                )}
                Sync Customer
              </button>
              <input type="search" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search" className="toolbar-search" />
              <button onClick={() => setDirectMode(true)} className="bg-black text-white p-3 rounded-full">
                <HugeiconsIcon
                  icon={AddCircleHalfDotIcon}
                  size={24}
                  color="currentColor"
                  strokeWidth={1.5}
                />
              </button>
              <button className="bg-black text-white rounded-full p-3">
                <Link href="/sales/order">
                  <HugeiconsIcon
                    icon={ArrowLeftRightIcon}
                    size={24}
                    color="currentColor"
                    strokeWidth={1.5}
                  />
                </Link>
              </button>
            </div>
          </div>

          {
            getOrdersFn.loading
              ?
              <div className="flex-1 flex flex-col justify-center items-center">
                <span className="loading loading-spinner loading-xl"></span>
              </div>
              :
              getOrdersFn.error || getOrdersFn.noResult
                ?
                <div>
                  <p>{getOrdersFn.message}</p>
                </div>
                :
                <div>
                  <div className="w-full">
                    <table className="table text-center">
                      <thead>
                        <tr>
                          <th>Order Number</th>
                          <th>Product</th>
                          <th>Contract Type</th>
                          <th>Customer</th>
                          <th>Contract Start</th>
                          <th>Contract End</th>
                          <th>Frequency</th>
                          <th>Price</th>
                          <th>Billed</th>
                          <th>Status</th>
                          <th>...</th>
                        </tr>
                      </thead>
                      <tbody className="text-center">
                        {
                          searchResult.length < 1
                            ?
                            paginatedOrders?.map((s: any, index: number) => {
                              const cid = getOrderCustomerId(s)
                              const linkedCustomer = cid ? customers.find((c: any) => c._id === cid) : null
                              const isOutOfSync = Boolean(
                                linkedCustomer &&
                                (
                                  (s.customCustomer?.name ?? '') !== linkedCustomer.bussinessName ||
                                  (s.customCustomer?.address ?? '') !== linkedCustomer.address
                                )
                              )
                              return (
                                <tr key={index} className={s.status === 'closed' ? 'opacity-60' : ''}>
                                  <td>{s.salesOrderNumber}</td>
                                  <td>{products.filter(p => p._id === s.productId)[0]?.productName ?? '-'}</td>
                                  <td>{s.contractType}</td>
                                  <td>
                                    <div className="flex flex-col items-center gap-0.5">
                                      <span>{s.customCustomer ? s.customCustomer.name : (linkedCustomer?.bussinessName || s.customerId || '-')}</span>
                                      {isOutOfSync && (
                                        <span className="badge badge-warning badge-xs">Out of sync</span>
                                      )}
                                    </div>
                                  </td>
                                  <td>{formatDate(s.periodStart)}</td>
                                  <td>{formatDate(s.periodEnd)}</td>
                                  <td>{s.frequency}</td>
                                  <td>{new Intl.NumberFormat('id-ID').format(s.price)}</td>
                                  <td>{s.billed}</td>
                                  <td>
                                    <span className={`badge badge-sm ${(s.status || 'active') === 'active'
                                      ? 'badge-success'
                                      : 'badge-error'
                                      }`}>
                                      {s.status || 'active'}
                                    </span>
                                  </td>
                                  <td>
                                    <div className={`dropdown dropdown-left ${index === 0 ? 'dropdown-bottom' : 'dropdown-end'}`}>
                                      <div tabIndex={0} role="button" className="btn btn-ghost btn-sm px-1">
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-5">
                                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 12.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 18.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Z" />
                                        </svg>
                                      </div>
                                      <ul tabIndex={0} className="dropdown-content z-[1] menu p-2 shadow bg-white border border-gray-200 rounded-box w-48 text-left">
                                        <li>
                                          <button
                                            onClick={() => s.contract && downloadContract(s.contract)}
                                            className={`flex items-center gap-2 ${!s.contract ? 'opacity-40 cursor-not-allowed' : ''}`}
                                          >
                                            <HugeiconsIcon icon={ContractsIcon} size={18} /> Download Contract
                                          </button>
                                        </li>
                                        <li>
                                          {
                                            s.contractType === "One Time" && s.frequency === "Once" ?
                                              (
                                                <button disabled={activateInvoiceFn.loading || Number(s.range) === Number(s.billed)} onClick={() => submitInvoice({ salesOrderNumber: s.salesOrderNumber, missing: 0 })} className={`flex items-center gap-2 ${Number(s.range) === Number(s.billed) ? "text-gray-400 cursor-not-allowed" : "text-gray-900"}`}>
                                                  <HugeiconsIcon icon={AddInvoiceIcon} size={18} /> Invoice
                                                </button>
                                              )
                                              :
                                              (
                                                <button disabled={activateInvoiceFn.loading || Number(s.range) === Number(s.billed)} onClick={() => makeInvoice(s.salesOrderNumber, s._id)} className={`flex items-center gap-2 ${Number(s.range) === Number(s.billed) ? "text-gray-400 cursor-not-allowed" : "text-gray-900"}`}>
                                                  <HugeiconsIcon icon={AddInvoiceIcon} size={18} /> Invoice
                                                </button>
                                              )
                                          }
                                        </li>
                                        <li>
                                          <button
                                            onClick={() => openApplyTaxModal(s)}
                                            className={`flex items-center gap-2 ${s.taxes && s.taxes.length > 0 ? 'text-emerald-600' : 'text-gray-900'}`}
                                          >
                                            <HugeiconsIcon icon={PercentCircleIcon} size={18} /> Apply Tax
                                            {s.taxes && s.taxes.length > 0 && (
                                              <span className="bg-emerald-500 text-white text-[9px] font-bold rounded-full px-1.5 py-0.5 leading-none">
                                                {s.taxes.length}
                                              </span>
                                            )}
                                          </button>
                                        </li>
                                        {s.handledBy !== 'internal' && (
                                          <li>
                                            <button onClick={() => openVendorPriceModal(s)} className="flex items-center gap-2 text-amber-700">
                                              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-4">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-3-2.818.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                                              </svg>
                                              Harga Vendor
                                            </button>
                                          </li>
                                        )}
                                        <li>
                                          <button onClick={() => openEditModal(s)} className="text-gray-900 flex items-center gap-2">
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-4">
                                              <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
                                            </svg>
                                            Edit Order
                                          </button>
                                        </li>
                                        <li>
                                          <button
                                            onClick={() => syncSingleOrderCustomer(s)}
                                            disabled={!cid || syncingOrderId === s._id}
                                            className={`flex items-center gap-2 ${!cid ? 'opacity-40 cursor-not-allowed text-gray-400' : 'text-blue-700'}`}
                                            title={!cid ? 'Pilih customer terlebih dahulu di Edit Order' : 'Sync customCustomer dengan master customer'}
                                          >
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-4">
                                              <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" />
                                            </svg>
                                            {syncingOrderId === s._id ? 'Syncing...' : 'Sync Customer'}
                                          </button>
                                        </li>
                                        <li>
                                          <button
                                            onClick={() => openCloseConfirm(s)}
                                            className={`flex items-center gap-2 ${(s.status || 'active') === 'closed' ? 'text-green-600' : 'text-red-600'}`}
                                          >
                                            {(s.status || 'active') === 'closed' ? (
                                              <>
                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-4">
                                                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                                                </svg>
                                                Reopen
                                              </>
                                            ) : (
                                              <>
                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-4">
                                                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
                                                </svg>
                                                Close
                                              </>
                                            )}
                                          </button>
                                        </li>
                                      </ul>
                                    </div>
                                  </td>
                                </tr>
                              )
                            })
                            :
                            searchResult.map((role, index) => {
                              return (
                                <tr key={index}>
                                  <td>{role.name}</td>
                                  <td className="flex flex-row gap-3">
                                    <button className="btn">
                                      Edit
                                    </button>
                                  </td>
                                </tr>
                              )
                            })
                        }
                      </tbody>
                    </table>
                  </div>
                  {searchResult.length < 1 && filteredOrders.length > 0 && (
                    <div className="flex justify-between items-center mt-4 p-4 border-t">
                      <div className="text-sm text-gray-500">
                        Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, filteredOrders.length)} of {filteredOrders.length} entries
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          className="btn btn-sm btn-outline"
                          disabled={currentPage === 1}
                          onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                        >
                          Previous
                        </button>
                        <span className="text-sm font-medium">Page {currentPage} of {Math.ceil(filteredOrders.length / itemsPerPage)}</span>
                        <button
                          className="btn btn-sm btn-outline"
                          disabled={currentPage >= Math.ceil(filteredOrders.length / itemsPerPage)}
                          onClick={() => setCurrentPage(prev => prev + 1)}
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </div>
          }
        </div>
      </div >

      <dialog ref={invoiceModalRef} className="modal h-full text-black">
        <form onSubmit={newInvoiceForm.handleSubmit(submitInvoice)} className="h-86 modal-box flex flex-col gap-3">
          <h3 className="text-lg font-bold">Make invoice</h3>
          <div className="flex flex-row items-center gap-3">
            <label className="w-[70px]">Date</label>
            <input {...newInvoiceForm.register("date", { required: true })} type="date" className="input flex-1" />
          </div>
          <div className="flex flex-row items-center gap-3">
            <label className="w-[70px]">Sales Order Number</label>
            <input {...newInvoiceForm.register("salesOrderNumber")} type="text" className="input flex-1" />
          </div>
          <div className="flex flex-row items-center gap-3 hidden">
            <label className="w-[70px]">Sales Order Id</label>
            <input {...newInvoiceForm.register("salesOrderId")} type="text" className="input flex-1" />
          </div>
          <div className="flex flex-row items-center gap-3 hidden">
            <label className="w-[70px]">Pay Amount</label>
            <input
              {...newInvoiceForm.register('payAmount')}
              type="number"
              placeholder="0 (leave empty for full payment later)"
              className="input flex-1"
            />
          </div>
          <div className="flex flex-row items-center gap-3">
            <label className="w-[70px]">Missing</label>
            <label className="input flex-1">
              <input {...newInvoiceForm.register('missing')} type="text" />
            </label>
          </div>
          <div className="flex flex-row items-center gap-2 hidden">
            <label className="w-[70px]">Paid</label>
            <select {...newInvoiceForm.register("paid")} className="select flex-1">
              <option value="false">false</option>
              <option value="true">true</option>
            </select>
          </div>
          {addInvoiceFn.noResult || addInvoiceFn.error ? <label className="input-validator text-red-900">something went wrong</label> : <></>}
          <div className="flex flex-row gap-3 modal-action">
            <button type="button" className="btn" onClick={() => invoiceModalRef.current?.close()}>Cancel</button>
            <button className="btn bg-black text-white">Submit</button>
          </div>
        </form>
      </dialog>
      {/* Apply Tax Modal */}
      <dialog ref={applyTaxModalRef} className="modal h-full text-black">
        <div className="modal-box flex flex-col gap-4">
          <h3 className="text-lg font-bold">Apply Tax to Order</h3>
          {applyTaxOrder && (
            <div className="bg-slate-50 rounded-lg p-3 text-sm flex flex-col gap-1">
              <span className="font-medium text-slate-700">{applyTaxOrder.salesOrderNumber}</span>
              <span className="text-slate-500">
                {applyTaxOrder.customCustomer?.name || applyTaxOrder.customerId}
              </span>
              <span className="text-slate-500">
                Price: {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(applyTaxOrder.price)}
              </span>
            </div>
          )}

          <div>
            <p className="text-sm font-medium text-slate-600 mb-2">Select taxes to apply:</p>
            <div className="flex flex-row flex-wrap gap-2">
              {getTaxesFn.result?.length === 0 && (
                <p className="text-sm text-slate-400">No taxes configured. Add taxes in the Taxes menu first.</p>
              )}
              {getTaxesFn.result?.map((tax: any) => {
                const isSelected = applyTaxSelected.some(t => (t._id || t.id) === (tax._id || tax.id));
                const taxAmount = applyTaxOrder ? applyTaxOrder.price * (tax.value / 100) : 0;
                return (
                  <button
                    key={tax._id || tax.id}
                    type="button"
                    onClick={() => toggleApplyTax(tax)}
                    className={`flex flex-col items-start px-4 py-2 rounded-xl border text-sm font-medium transition-all ${isSelected
                      ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-indigo-300'
                      }`}
                  >
                    <span>{tax.name} — {tax.value}%</span>
                    {applyTaxOrder && (
                      <span className={`text-xs opacity-70 ${tax.isPPh ? 'text-red-500' : ''}`}>
                        {tax.isPPh ? '-' : '+'}{new Intl.NumberFormat('id-ID').format(taxAmount)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {applyTaxSelected.length > 0 && applyTaxOrder && (
            <div className="bg-indigo-50 border border-indigo-100 rounded-lg p-3 text-sm">
              <p className="font-medium text-indigo-800 mb-1">Summary</p>
              {applyTaxSelected.map((t: any) => (
                <div key={t._id || t.id} className={`flex justify-between ${t.isPPh ? 'text-red-600' : 'text-indigo-700'}`}>
                  <span>{t.name} ({t.value}%)</span>
                  <span>{t.isPPh ? '-' : '+'}{new Intl.NumberFormat('id-ID').format(applyTaxOrder.price * (t.value / 100))}</span>
                </div>
              ))}
              <div className="flex justify-between font-bold text-indigo-900 border-t border-indigo-200 mt-2 pt-2">
                <span>Total after tax</span>
                <span>
                  {new Intl.NumberFormat('id-ID').format(
                    applyTaxOrder.price + applyTaxSelected.reduce((acc: number, t: any) => {
                      const amount = applyTaxOrder.price * (t.value / 100);
                      return t.isPPh ? acc - amount : acc + amount;
                    }, 0)
                  )}
                </span>
              </div>
            </div>
          )}

          {applyTaxError
            ? <p className="text-red-600 text-sm">Something went wrong. Please try again.</p>
            : null
          }

          <div className="flex flex-row gap-3 modal-action mt-0">
            <button
              type="button"
              className="btn flex-1"
              onClick={() => {
                applyTaxModalRef.current?.close()
                setApplyTaxOrder(null)
                setApplyTaxSelected([])
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={applyTaxLoading}
              onClick={submitApplyTax}
              className="btn bg-indigo-700 text-white flex-1"
            >
              {applyTaxLoading
                ? <span className="loading loading-spinner loading-sm"></span>
                : 'Apply Tax'
              }
            </button>
          </div>
        </div>
      </dialog>

      <dialog ref={editRef} className="modal h-full text-black">
        <form onSubmit={editOrderForm.handleSubmit(submitEditOrder)} className="h-86 modal-box flex flex-col gap-3">
          <h3 className="text-lg font-bold">Edit Service Order</h3>

          <input type="hidden" {...editOrderForm.register("_id")} />

          <div className="flex flex-row items-center gap-3">
            <label className="w-[110px] text-sm font-medium">Pilih Customer</label>
            <select
              {...editOrderForm.register("customerId", {
                onChange: (e) => onEditCustomerSelect(e.target.value)
              })}
              className="select flex-1"
            >
              <option value="">-- Belum dipilih --</option>
              {customers.map((customer: any) => (
                <option key={customer._id} value={customer._id}>
                  {customer.bussinessName}
                </option>
              ))}
            </select>
            {watchEditCustomerId && (
              <button
                type="button"
                onClick={syncEditFormFromCustomer}
                className="btn btn-sm btn-outline"
                title="Sync nama & alamat dari master customer"
              >
                Sync
              </button>
            )}
          </div>

          <div className="flex flex-row items-center gap-3">
            <label className="w-[110px] text-sm font-medium">Customer</label>
            <input
              list="edit-customers"
              {...editOrderForm.register("customerName")}
              type="text"
              className="input flex-1"
              required
            />
            <datalist id="edit-customers">
              {customers.map((customer: any) => (
                <option key={customer._id} value={customer.bussinessName} />
              ))}
            </datalist>
          </div>

          <div className="flex flex-row items-center gap-3">
            <label className="w-[110px] text-sm font-medium">Address</label>
            <input {...editOrderForm.register("address")} type="text" className="input flex-1" />
          </div>

          <div className="flex flex-row items-center gap-3">
            <label className="w-[110px] text-sm font-medium">Tax Number</label>
            <input {...editOrderForm.register("taxNumber")} type="text" className="input flex-1" placeholder="Tax Number (KTP/NPWP)" />
          </div>

          <div className="flex flex-row items-center gap-3">
            <label className="w-[110px] text-sm font-medium">Product</label>
            <select {...editOrderForm.register("productId")} className="select flex-1" required>
              <option value="">Select Product</option>
              {products.map((p) => (
                <option key={p._id} value={`${p._id}`}>{p.productName}</option>
              ))}
            </select>
          </div>

          {/* Handled By */}
          <div className="flex flex-row items-center gap-3">
            <label className="w-[110px] text-sm font-medium">Handled By</label>
            <select {...editOrderForm.register("handledBy")} className="select flex-1">
              <option value="internal">Internal</option>
              <option value="vendor">Vendor</option>
            </select>
          </div>

          {/* Vendor Selection */}
          {watchEditHandledBy === "vendor" && (
            <div className="flex flex-row items-center gap-3">
              <label className="w-[110px] text-sm font-medium">Select Vendor</label>
              <select {...editOrderForm.register("vendorId")} className="select flex-1" required>
                <option value="">Select Vendor</option>
                {vendors.map((v) => (
                  <option key={v._id} value={v._id}>{v.name}</option>
                ))}
              </select>
            </div>
          )}

          <div className="flex flex-row items-center gap-3">
            <label className="w-[110px] text-sm font-medium">Contract Type</label>
            <select {...editOrderForm.register("contractType")} className="select flex-1">
              <option value="Full">Full</option>
              <option value="Trial">Trial</option>
              <option value="One Time">One Time</option>
            </select>
          </div>

          <div className="flex flex-row items-center gap-3">
            <label className="w-[110px] text-sm font-medium">Period Start</label>
            <input onClick={(e) => (e.target as HTMLInputElement).showPicker()} {...editOrderForm.register("periodStart")} type="date" className="input flex-1 cursor-pointer" />
          </div>

          <div className="flex flex-row items-center gap-3">
            <label className="w-[110px] text-sm font-medium">Period End</label>
            <input onClick={(e) => (e.target as HTMLInputElement).showPicker()} {...editOrderForm.register("periodEnd")} type="date" className="input flex-1 cursor-pointer" />
          </div>

          <div className="flex flex-row items-center gap-3">
            <label className="w-[110px] text-sm font-medium">Frequency</label>
            <select {...editOrderForm.register("frequency")} className="select flex-1">
              <option value="Month">Month</option>
              <option value="Once">Once</option>
            </select>
          </div>

          <div className="flex flex-row items-center gap-3">
            <label className="w-[110px] text-sm font-medium">Qty</label>
            <input {...editOrderForm.register("qty")} type="number" className="input flex-1" />
          </div>

          <input type="hidden" {...editOrderForm.register("range")} />

          <div className="flex flex-row items-center gap-3">
            <label className="w-[110px] text-sm font-medium">Price</label>
            <Controller
              control={editOrderForm.control}
              name="price"
              render={({ field }) => (
                <NumericFormat
                  value={field.value ?? ""}
                  onValueChange={({ floatValue }) => field.onChange(floatValue ?? 0)}
                  thousandSeparator="."
                  decimalSeparator=","
                  decimalScale={0}
                  allowNegative={false}
                  className="input flex-1"
                />
              )}
            />
          </div>

          <div className="flex flex-row items-center gap-3">
            <label className="w-[110px] text-sm font-medium">Billed</label>
            <input {...editOrderForm.register("billed")} type="text" className="input flex-1" />
          </div>

          <div className="flex flex-row items-center gap-3">
            <label className="w-[110px] text-sm font-medium">Termin</label>
            <input {...editOrderForm.register("dueDate")} type="number" className="input flex-1" placeholder="termin" />
          </div>

          <div className="flex flex-row items-center gap-3">
            <label className="w-[110px] text-sm font-medium">Contract Doc</label>
            <input
              onChange={(e) => setEditContract(e.target.files?.[0] ?? null)}
              type="file"
              className="file-input flex-1"
            />
          </div>

          {updateDirectServiceOrderFn.noResult || updateDirectServiceOrderFn.error ? <label className="input-validator text-red-900">something went wrong</label> : <></>}

          <div className="flex flex-row gap-3 modal-action mt-4">
            <button type="button" className="btn flex-1" onClick={() => editRef.current?.close()}>Cancel</button>
            <button type="submit" disabled={updateDirectServiceOrderFn.loading} className="btn bg-blue-900 text-white flex-1">
              {updateDirectServiceOrderFn.loading ? <span className="loading loading-spinner loading-sm"></span> : "Save Changes"}
            </button>
          </div>
        </form>
      </dialog>

      {/* Vendor Price Modal */}
      <dialog ref={vendorPriceModalRef} className="modal h-full text-black">
        <div className="modal-box flex flex-col gap-4 max-w-sm">
          <h3 className="text-lg font-bold">Edit Harga Vendor</h3>
          {vendorPriceOrder && (
            <div className="bg-slate-50 rounded-lg p-3 text-sm flex flex-col gap-1">
              <span className="font-medium text-slate-700">{vendorPriceOrder.salesOrderNumber}</span>
              <span className="text-slate-500">{vendorPriceOrder.customCustomer?.name || vendorPriceOrder.customerId}</span>
              <span className="text-slate-400 text-xs">Harga jual: {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(vendorPriceOrder.price)}</span>
            </div>
          )}
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-slate-600">Harga Vendor (Vendor Price)</label>
            <label className="input w-full">
              <span className="text-slate-400 text-sm">Rp</span>
              <NumericFormat
                value={vendorPriceValue}
                onValueChange={(values) => setVendorPriceValue(values.floatValue?.toString() ?? '')}
                thousandSeparator=","
                decimalSeparator="."
                allowNegative={false}
                placeholder="0"
                className="flex-1"
              />
            </label>
          </div>
          {vendorPriceOrder && Number(vendorPriceValue) > 0 && (
            <div className="bg-amber-50 border border-amber-100 rounded-lg p-3 text-sm flex flex-col gap-1">
              <div className="flex justify-between text-slate-600">
                <span>Harga Jual</span>
                <span>{new Intl.NumberFormat('id-ID').format(vendorPriceOrder.price)}</span>
              </div>
              <div className="flex justify-between text-amber-700">
                <span>Harga Vendor</span>
                <span>{new Intl.NumberFormat('id-ID').format(Number(vendorPriceValue))}</span>
              </div>
              <div className="flex justify-between font-bold border-t border-amber-200 mt-1 pt-1 text-slate-800">
                <span>Margin</span>
                <span className={vendorPriceOrder.price - Number(vendorPriceValue) >= 0 ? 'text-emerald-600' : 'text-red-600'}>
                  {new Intl.NumberFormat('id-ID').format(vendorPriceOrder.price - Number(vendorPriceValue))}
                </span>
              </div>
            </div>
          )}
          {vendorPriceError && (
            <p className="text-red-600 text-sm">Terjadi kesalahan. Silakan coba lagi.</p>
          )}
          <div className="flex flex-row gap-3 modal-action mt-0">
            <button
              type="button"
              className="btn flex-1"
              onClick={() => {
                vendorPriceModalRef.current?.close()
                setVendorPriceOrder(null)
              }}
            >
              Batal
            </button>
            <button
              type="button"
              disabled={vendorPriceLoading}
              onClick={submitVendorPrice}
              className="btn bg-amber-600 text-white flex-1"
            >
              {vendorPriceLoading
                ? <span className="loading loading-spinner loading-sm"></span>
                : 'Simpan'
              }
            </button>
          </div>
        </div>
      </dialog>

      {/* Close Order Confirmation Modal */}
      <dialog ref={closeConfirmRef} className="modal h-full text-black">
        <div className="modal-box flex flex-col gap-4 max-w-sm">
          <h3 className="text-lg font-bold">
            {closeTargetOrder?.status === 'closed' ? 'Reopen Order?' : 'Close Order?'}
          </h3>
          {closeTargetOrder && (
            <div className="bg-slate-50 rounded-lg p-3 text-sm flex flex-col gap-1">
              <span className="font-semibold text-slate-700">{closeTargetOrder.salesOrderNumber}</span>
              <span className="text-slate-500">{closeTargetOrder.customCustomer?.name || closeTargetOrder.customerId}</span>
            </div>
          )}
          <p className="text-sm text-slate-600">
            {closeTargetOrder?.status === 'closed'
              ? 'Order ini akan dibuka kembali dan menjadi aktif.'
              : 'Order yang ditutup tidak akan muncul di daftar aktif. Anda masih bisa melihatnya di filter "Closed".'}
          </p>
          {closeOrderFn.error && (
            <p className="text-red-600 text-sm">Terjadi kesalahan. Silakan coba lagi.</p>
          )}
          <div className="flex flex-row gap-3 modal-action mt-0">
            <button
              type="button"
              className="btn flex-1"
              onClick={() => {
                closeConfirmRef.current?.close()
                setCloseTargetOrder(null)
              }}
            >
              Batal
            </button>
            <button
              type="button"
              disabled={closeOrderFn.loading}
              onClick={confirmCloseOrder}
              className={`btn flex-1 text-white ${closeTargetOrder?.status === 'closed' ? 'bg-green-700' : 'bg-red-700'}`}
            >
              {closeOrderFn.loading
                ? <span className="loading loading-spinner loading-sm"></span>
                : closeTargetOrder?.status === 'closed' ? 'Buka Kembali' : 'Tutup Order'
              }
            </button>
          </div>
        </div>
      </dialog>
    </>
  )
}
