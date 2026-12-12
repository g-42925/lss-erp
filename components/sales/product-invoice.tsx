"use client"
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react-hooks/exhaustive-deps */
import useAuth from "@/store/auth"
import useFetch from '@/hooks/useFetch'
import Image from "next/image"
import Link from "next/link";
import PphProofModal from "@/components/PphProofModal";
import TaxInvoiceModal from "@/components/TaxInvoiceModal";

import { useForm } from 'react-hook-form'
import { useRef, useEffect, useState, useCallback } from 'react'

export default function ProductInvoiceView({ showTitle = true }: { showTitle?: boolean }) {
  const loggedIn = useAuth((state) => state.loggedIn)
  const isSuperAdmin = useAuth((state) => state.isSuperAdmin)
  const masterAccountId = useAuth((state) => state.masterAccountId)
  const name = useAuth((state) => state.name)
  const hasHydrated = useAuth((s) => s._hasHydrated)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResult, setSearchResult] = useState<any[]>([])
  const [selectedProduct, setSelectedProduct] = useState<string>('')
  const [selectedMonth, setSelectedMonth] = useState<string>('')
  const [customers, setCustomers] = useState<any[]>([])
  const [quotations, setQuotations] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [invoices, setInvoices] = useState<any[]>([])
  const [bankAccounts, setBankAccounts] = useState<any[]>([])
  const [contract, setContract] = useState<File | null>(null)
  const [orders, setOrders] = useState<any[]>([])
  const [contractFileName, setContractFileName] = useState<File | null>(null)
  const [attachment, setAttachment] = useState<File | null>(null)
  const [attachmentFileName, setAttachmentFileName] = useState<File | null>(null)
  const modalRef = useRef<HTMLDialogElement>(null)
  const editRef = useRef<HTMLDialogElement>(null)
  const invoiceModalRef = useRef<HTMLDialogElement>(null)
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null)
  const [pphProofInvoice, setPphProofInvoice] = useState<any>(null)
  const [taxInvoiceTarget, setTaxInvoiceTarget] = useState<any>(null)

  function openInvoice(invoice: any) {
    console.log(invoice)
    setSelectedInvoice(invoice)
    invoiceModalRef.current?.showModal()
  }


  const newInvoiceForm = useForm()

  const addInvoiceFn = useFetch<any, any>({
    url: '/api/web/invoice/product',
    method: 'POST',
    onError: (m) => {
      alert(m)
    }
  })

  const closeInvoiceFn = useFetch<any, any>({
    url: '/api/web/invoice/product',
    method: 'PUT',
    onError: (m) => {
      alert(m)
    }
  })

  const syncOrderFn = useFetch<any, any>({
    url: '/api/web/invoice/sync-order',
    method: 'POST',
    onError: (m) => {
      alert(m)
    }
  })

  function handleSyncOrder(invoice: any) {
    if (!confirm("Are you sure you want to sync order data from Sales Order?")) return;
    const body = JSON.stringify({ invoiceId: invoice._id });
    syncOrderFn.fn('', body, (res) => {
      const updated = res;
      const applySynced = (inv: any) => {
        if (inv._id !== updated._id) return inv;
        const syncedOrder = updated.snapshot?.order;
        return {
          ...inv,
          snapshot: updated.snapshot,
          order: syncedOrder
            ? {
                ...inv.order,
                ...syncedOrder,
                customer: syncedOrder.customer || inv.order?.customer,
              }
            : inv.order,
        };
      };
      getInvoicesFn.reset(getInvoicesFn.result?.map(applySynced))
      setSearchResult(searchResult.map(applySynced))
      alert("Order data synchronized successfully!");
    })
  }

  const getBankAccountsFn = useFetch<any, any>({
    url: '',
    method: 'GET'
  })

  const getProductsFn = useFetch<any, any>({
    url: '',
    method: 'GET'
  });

  const getInvoicesFn = useFetch<any, any>({
    url: '',
    method: 'GET',
    onError: (m) => {
      alert(m)
    }
  })

  const getOrdersFn = useFetch<any, any>({
    url: '',
    method: 'GET'
  })

  const getCompaniesFn = useFetch<any, any>({
    url: '',
    method: 'GET',
    onError: (m) => {
      alert(m)
    }
  })

  const getTaxesFn = useFetch<any, any>({
    url: '',
    method: 'GET',
    onError: (m) => {
      alert(m)
    }
  })


  const submit = useCallback((data: any) => {
    const body = JSON.stringify({
      ...data,
      id: masterAccountId,
      invoiceType: 'product'
    })
    addInvoiceFn.fn('', body, (i) => {
      setInvoices([
        i,
        ...invoices
      ])
      modalRef.current?.close()
    })
  }, [masterAccountId, invoices, addInvoiceFn])

  function closeInvoice(invoice: any) {
    if (!confirm('Mark this invoice as fully paid?')) return
    const params = {
      salesOrderNumber: invoice.salesOrderNumber,
      paid: true,
      payAmount: invoice.order.total
    }
    closeInvoiceFn.fn('', JSON.stringify(params), () => {
      getInvoicesFn.reset(
        getInvoicesFn.result?.map((inv: any) =>
          inv.salesOrderNumber === invoice.salesOrderNumber
            ? { ...inv, paid: true, payAmount: invoice.order.total }
            : inv
        )
      )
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

  function getInvoiceProduct(cartItem: any, fallbackProduct?: any) {
    return (
      products.find((p: any) => p._id?.toString() === cartItem?.productId?.toString()) ||
      fallbackProduct
    )
  }

  function getInvoiceItemAmount(cartItem: any, product?: any): number {
    if (cartItem?.payAmount !== undefined && cartItem?.payAmount !== null) {
      return Number(cartItem.payAmount) || 0
    }
    if (cartItem?.subTotal !== undefined && cartItem?.subTotal !== null) {
      return Number(cartItem.subTotal) || 0
    }
    const unitPrice = product?.conversionValue && Number(product.conversionValue) > 0
      ? Number(product.smallestUnitPrice || (Number(product.sellingPrice) / Number(product.conversionValue))) || 0
      : Number(product?.sellingPrice) || 0
    return (Number(cartItem?.qty) || 0) * unitPrice
  }

  function getInvoiceItemUnitPrice(cartItem: any, product?: any): number {
    const qty = Number(cartItem?.qty) || 0
    if (cartItem?.payAmount !== undefined && cartItem?.payAmount !== null) {
      return qty > 0 ? Math.round((Number(cartItem.payAmount) || 0) / qty) : (Number(cartItem.payAmount) || 0)
    }
    if (cartItem?.subTotal !== undefined && cartItem?.subTotal !== null) {
      return qty > 0 ? Math.round((Number(cartItem.subTotal) || 0) / qty) : (Number(cartItem.subTotal) || 0)
    }
    if (product?.conversionValue && Number(product.conversionValue) > 0) {
      return Number(product.smallestUnitPrice || (Number(product.sellingPrice) / Number(product.conversionValue))) || 0
    }
    return Number(product?.sellingPrice) || 0
  }

  function getInvoiceSubtotal(invoice: any): number {
    const cart = invoice?.order?.cart || []
    return Math.round(
      cart.reduce((sum: number, c: any) => {
        const prod = getInvoiceProduct(c, invoice?.product)
        return sum + getInvoiceItemAmount(c, prod)
      }, 0)
    )
  }

  function countDiscount(invoice: any) {
    if (!invoice?.order) return 0
    const { discountType, discountValue } = invoice.order
    const adjustedSubtotal = getInvoiceSubtotal(invoice)

    if (discountType === "percent") {
      return Number(discountValue) > 100
        ? Number(discountValue) || 0
        : Math.round(adjustedSubtotal * ((Number(discountValue) || 0) / 100))
    }
    if (discountType === "fixed") {
      return Number(discountValue) || 0
    }
    return 0
  }

  function getInvoiceTaxes(invoice: any): { taxName: string; taxAmount: number }[] {
    if (!invoice?.order) return []

    if (Array.isArray(invoice.order.taxes) && invoice.order.taxes.length > 0) {
      return invoice.order.taxes.map((t: any) => ({
        taxName: t.taxName || 'Tax',
        taxAmount: Number(t.taxValue) || 0,
      }))
    }

    const cartTaxMap: Record<string, number> = {}
    for (const c of (invoice.order.cart || [])) {
      for (const t of (c.taxes || [])) {
        if (!t.taxName) continue
        cartTaxMap[t.taxName] = (cartTaxMap[t.taxName] || 0) + (Number(t.taxAmount) || 0)
      }
    }
    const cartTaxEntries = Object.entries(cartTaxMap)
    if (cartTaxEntries.length > 0) {
      return cartTaxEntries.map(([taxName, taxAmount]) => ({
        taxName,
        taxAmount: Math.round(taxAmount),
      }))
    }

    const { applicableTax, sellingPriceTaxType } = invoice?.product ?? {}
    if (applicableTax && sellingPriceTaxType === 'exclusive') {
      const subtotal = getInvoiceSubtotal(invoice)
      const disc = countDiscount(invoice)
      const taxableBase = Math.max(0, subtotal - disc)
      return (getTaxesFn.result ?? [])
        .filter((tax: any) => new RegExp(applicableTax, 'i').test(tax.name))
        .map((tax: any) => ({
          taxName: tax.name,
          taxAmount: Math.round(taxableBase * ((Number(tax.value) || 0) / 100)),
        }))
    }

    return []
  }

  function countTotal(invoice: any, discount: any) {
    const subtotal = getInvoiceSubtotal(invoice)
    const taxSum = getInvoiceTaxes(invoice).reduce((sum, t) => sum + t.taxAmount, 0)
    return Math.max(0, subtotal - (Number(discount) || 0) + taxSum)
  }

  function whatTax(taxName: string) {
    const taxes = getTaxesFn.result?.filter((t: any) => t.name === taxName) ?? []
    if (!taxes.length) return ''
    return `${taxes[0].value}%`
  }

  function hasPpnTax(invoice: any): boolean {
    return getInvoiceTaxes(invoice).some((t) =>
      t.taxName.toLowerCase().includes('ppn')
    )
  }

  function search(e: React.ChangeEvent<HTMLInputElement>) {
    const v = e.target.value.toLowerCase()
    setSearchQuery(v)
    if (v.length < 1) {
      setSearchResult([])
      return
    }
    if (getInvoicesFn.result) {
      const filtered = getInvoicesFn.result.filter((s: any) => {
        const cName = s.order?.customCustomer?.name || s.order?.customer?.bussinessName || ''
        const pName = s.variousItem ? s.product : s.product?.productName || ''
        return (
          s.invoiceNumber?.toLowerCase().includes(v) ||
          s.salesOrderNumber?.toLowerCase().includes(v) ||
          cName.toLowerCase().includes(v) ||
          pName.toLowerCase().includes(v)
        )
      })
      setSearchResult(filtered)
    }
  }


  useEffect(() => {
    if (hasHydrated) {
      const url4 = `/api/web/invoice/product?id=${masterAccountId}&type=product`
      const url5 = `/api/web/products?id=${masterAccountId}&type=good`
      const url6 = `/api/web/companies?id=${masterAccountId}`
      const url7 = `/api/web/bank-accounts?id=${masterAccountId}`
      const url8 = `/api/web/tax?id=${masterAccountId}`
      const urlOrder = `/api/web/order?id=${masterAccountId}&type=good`

      const body = JSON.stringify({})

      getTaxesFn.fn(url8, body, (result: any) => { })
      getBankAccountsFn.fn(url7, body, (result: any) => { setBankAccounts(result) })
      getInvoicesFn.fn(url4, body, (result) => { })
      getCompaniesFn.fn(url6, body, (result: any) => { })
      getOrdersFn.fn(urlOrder, body, (result: any) => { setOrders(result) })
      getProductsFn.fn(url5, body, (result: any) => {
        setProducts(result)
      })
    }
  }, [masterAccountId])

  const invoiceBase = searchQuery.length > 0 ? searchResult : (getInvoicesFn.result || [])
  const scopedInvoices = invoiceBase.filter((s: any) => {
    if (selectedProduct) {
      const productId = String(s.variousItem ? '' : (s.product?._id || s.order?.product?._id || s.order?.productId || ''))
      if (productId !== selectedProduct) return false
    }

    if (!selectedMonth) return true
    if (!s.date) return false
    const d = new Date(s.date)
    if (isNaN(d.getTime())) return false
    return String(d.getMonth() + 1) === selectedMonth
  })

  const invoiceValue = (s: any) => Number(s.order?.total || 0)
  const paidInvoices = scopedInvoices.filter((s: any) => Boolean(s.paid))
  const unpaidInvoices = scopedInvoices.filter((s: any) => !s.paid)
  const paidTotal = paidInvoices.reduce((sum: number, s: any) => sum + invoiceValue(s), 0)
  const unpaidTotal = unpaidInvoices.reduce((sum: number, s: any) => sum + invoiceValue(s), 0)

  return (
    <>
      <style jsx global>{`
        @media print {
          @page {
            margin: 10mm;
            size: A4;
            /* Suppress browser-native header/footer (URL, date, page number) */
            margin-top: 15mm;
            margin-bottom: 0;
          }
          thead { display: table-header-group !important; }
          tbody { display: table-row-group !important; }
          tfoot { display: table-footer-group !important; }
          tr, .invoice-header, .bank-accounts-section {
            page-break-inside: avoid !important;
            page-break-after: auto;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            page-break-inside: auto;
          }
          .page-break { page-break-after: always; }
        }
        @media screen {
          .modal-box.invoice-modal {
            width: 90vw !important;
            max-width: 90vw !important;
          }
        }
      `}
      </style>
      <div className="h-full p-6 flex flex-col gap-3 print:hidden text-black">
        {showTitle && <span className="page-title">Invoices</span>}
        <div className="bg-white rounded-md h-full border-t-4 border-blue-900 flex flex-col p-6 gap-6 relative">
          <div className="flex flex-row sm:flex-row gap-2 items-start sm:items-center">
            <input type="search" placeholder="Search" className="toolbar-search flex-1" value={searchQuery} onChange={search} />
            <div className="flex flex-row flex-wrap gap-2 items-center ml-auto">
              <select className="select select-sm select-bordered w-40" value={selectedProduct} onChange={(e) => setSelectedProduct(e.target.value)}>
                <option value="">Semua Produk</option>
                {(products || []).map((p: any) => (
                  <option key={p._id} value={String(p._id)}>
                    {p.productName}{p.variantName ? ` - ${p.variantName}` : ""}
                  </option>
                ))}
              </select>
              <select className="select select-sm select-bordered w-32" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)}>
                <option value="">Semua</option>
                <option value="1">Januari</option>
                <option value="2">Februari</option>
                <option value="3">Maret</option>
                <option value="4">April</option>
                <option value="5">Mei</option>
                <option value="6">Juni</option>
                <option value="7">Juli</option>
                <option value="8">Agustus</option>
                <option value="9">September</option>
                <option value="10">Oktober</option>
                <option value="11">November</option>
                <option value="12">Desember</option>
              </select>
            </div>
          </div>

          {!getInvoicesFn.loading && !getInvoicesFn.error && !getInvoicesFn.noResult && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="flex flex-col rounded-lg border border-gray-200 bg-gray-50 px-4 py-3">
                <span className="text-xs font-semibold uppercase tracking-wide text-gray-700">
                  Total Paid · {paidInvoices.length} invoice
                </span>
                <span className="text-xl font-semibold text-green-800">
                  {paidTotal.toLocaleString('id-ID', { maximumFractionDigits: 0 })}
                </span>
              </div>
              <div className="flex flex-col rounded-lg border border-gray-200 bg-gray-50 px-4 py-3">
                <span className="text-xs font-semibold uppercase tracking-wide text-gray-700">
                  Total Unpaid · {unpaidInvoices.length} invoice
                </span>
                <span className="text-xl font-semibold text-amber-700">
                  {unpaidTotal.toLocaleString('id-ID', { maximumFractionDigits: 0 })}
                </span>
              </div>
            </div>
          )}
          {
            getInvoicesFn.loading
              ?
              <div className="flex-1 flex flex-col justify-center items-center">
                <span className="loading loading-spinner loading-xl"></span>
              </div>
              :
              getInvoicesFn.error || getInvoicesFn.noResult
                ?
                <div>
                  <p>{getInvoicesFn.message}</p>
                </div>
                :
                <div>
                  <div className="overflow-x-auto w-full">
                    <table className="table text-center">
                      <thead>
                        <tr>
                          <th>date</th>
                          <th>invoice number</th>
                          <th>sales order number</th>
                          <th>Customer</th>
                          <th>Product</th>
                          <th>Value</th>
                          <th>pay amount</th>
                          <th>paid</th>
                          <th>...</th>
                        </tr>
                      </thead>
                      <tbody className="text-center">
                        {
                          scopedInvoices.length === 0 ? (
                            <tr>
                              <td colSpan={9} className="py-4 text-gray-500">No results found</td>
                            </tr>
                          ) : (
                            scopedInvoices.map((s: any, index: number) => {
                              return (
                                <tr key={index}>
                                  <td>{new Date(s.date).toLocaleDateString('id-ID')}</td>
                                  <td>{s.invoiceNumber}</td>
                                  <td>{s.salesOrderNumber}</td>
                                  <td>{s.order?.customCustomer ? s.order.customCustomer.name : s.order?.customer?.bussinessName}</td>
                                  <td>{s.variousItem ? s.product : s.product?.productName}</td>
                                  <td>{Number(s.order?.total || 0).toLocaleString('id-ID')}</td>
                                  <td>{Number(s.payAmount || 0).toLocaleString('id-ID')}</td>
                                  <td>
                                    <span className={`badge badge-sm ${s.paid ? 'badge-success' : 'badge-warning'}`}>
                                      {s.paid ? 'paid' : 'unpaid'}
                                    </span>
                                  </td>
                                  <td className="flex flex-row gap-1 justify-center items-center">
                                    <button onClick={() => openInvoice(s)} title="View Invoice">
                                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="size-6">
                                        <path fillRule="evenodd" d="M7.875 1.5C6.839 1.5 6 2.34 6 3.375v2.99c-.426.053-.851.11-1.274.174-1.454.218-2.476 1.483-2.476 2.917v6.294a3 3 0 0 0 3 3h.27l-.155 1.705A1.875 1.875 0 0 0 7.232 22.5h9.536a1.875 1.875 0 0 0 1.867-2.045l-.155-1.705h.27a3 3 0 0 0 3-3V9.456c0-1.434-1.022-2.7-2.476-2.917A48.716 48.716 0 0 0 18 6.366V3.375c0-1.036-.84-1.875-1.875-1.875h-8.25ZM16.5 6.205v-2.83A.375.375 0 0 0 16.125 3h-8.25a.375.375 0 0 0-.375.375v2.83a49.353 49.353 0 0 1 9 0Zm-.217 8.265c.178.018.317.16.333.337l.526 5.784a.375.375 0 0 1-.374.409H7.232a.375.375 0 0 1-.374-.409l.526-5.784a.373.373 0 0 1 .333-.337 41.741 41.741 0 0 1 8.566 0Zm.967-3.97a.75.75 0 0 1 .75-.75h.008a.75.75 0 0 1 .75.75v.008a.75.75 0 0 1-.75.75H18a.75.75 0 0 1-.75-.75V10.5ZM15 9.75a.75.75 0 0 0-.75.75v.008c0 .414.336.75.75.75h.008a.75.75 0 0 0 .75-.75V10.5a.75.75 0 0 0-.75-.75H15Z" clipRule="evenodd" />
                                      </svg>
                                    </button>
                                    {!s.paid && (
                                      <button
                                        onClick={() => closeInvoice(s)}
                                        disabled={closeInvoiceFn.loading}
                                        title="Close Invoice (Mark as Paid)"
                                        className="text-green-700 hover:text-green-900"
                                      >
                                        {closeInvoiceFn.loading ? (
                                          <span className="loading loading-spinner loading-xs"></span>
                                        )
                                          : (
                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="size-6">
                                              <path fillRule="evenodd" d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12Zm13.36-1.814a.75.75 0 1 0-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 0 0-1.06 1.06l2.25 2.25a.75.75 0 0 0 1.14-.094l3.75-5.25Z" clipRule="evenodd" />
                                            </svg>
                                          )}
                                      </button>
                                    )}
                                    <button
                                      className="text-indigo-600 hover:text-indigo-800"
                                      onClick={() => handleSyncOrder(s)}
                                      disabled={syncOrderFn.loading}
                                      title="Sync from Sales Order"
                                    >
                                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-6">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" />
                                      </svg>
                                    </button>
                                    <button
                                      className={s.pphProofFile ? 'text-teal-600 hover:text-teal-800' : 'text-gray-400 hover:text-blue-600'}
                                      onClick={() => setPphProofInvoice(s)}
                                      title={s.pphProofFile ? `Bukti Potong PPh: ${s.pphProofFileName || 'Terupload'}` : 'Upload Bukti Potong PPh'}
                                    >
                                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-6">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m6.75 12-3-3m0 0-3 3m3-3v6m-1.5-15H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                                      </svg>
                                    </button>
                                    {hasPpnTax(s) && (
                                      <button
                                        className={(s.taxInvoiceNumber || s.order?.taxInvoiceNumber) ? 'text-emerald-600 hover:text-emerald-800' : 'text-gray-400 hover:text-emerald-600'}
                                        onClick={() => setTaxInvoiceTarget(s)}
                                        title={(s.taxInvoiceNumber || s.order?.taxInvoiceNumber) ? `No. Faktur Pajak: ${s.taxInvoiceNumber || s.order?.taxInvoiceNumber}` : 'Input No. Faktur Pajak'}
                                      >
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-6">
                                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 14.25l6-6m4.5-3.493V21.75l-3.75-1.5-3.75 1.5-3.75-1.5-3.75 1.5V4.757c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0 1 11.186 0c1.1.128 1.907 1.077 1.907 2.185ZM9.75 9h.008v.008H9.75V9Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm4.125 4.5h.008v.008h-.008V13.5Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" />
                                        </svg>
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              )
                            })
                          )
                        }
                      </tbody>
                    </table>
                  </div>
                </div>
          }
          <button className="bg-black text-white rounded-full p-3 absolute right-10 bottom-10">
            <Link href="/sales/invoice">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="size-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
              </svg>
            </Link>
          </button>
        </div>
      </div>
      <dialog ref={modalRef} id="my_modal_1" className="modal h-full text-black">
        <form onSubmit={newInvoiceForm.handleSubmit((data) => submit(data))} className="h-100 modal-box flex flex-col gap-3">
          <h3 className="text-lg font-bold">Make invoice</h3>
          <div className="flex flex-row items-center gap-3">
            <label className="w-[100px]">Date</label>
            <input {...newInvoiceForm.register("date", { required: true })} type="date" className="input flex-1" />
          </div>
          <div className="flex flex-row items-center gap-3">
            <label className="w-[70px]">Sales Order Number</label>
            <select {...newInvoiceForm.register("salesOrderNumber")} className="select flex-1">
              <option value="">-- Select Sales Order --</option>
              {orders && orders.map((o: any, idx: number) => (
                <option key={idx} value={o.salesOrderNumber}>
                  {o.salesOrderNumber} - {o.customer?.bussinessName || o.customCustomer?.name} (Rp {Number(o.total || 0).toLocaleString('id-ID')})
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-row items-center gap-3">
            <label className="w-[70px]">Pay Amount</label>
            <label className="input flex-1">
              <input {...newInvoiceForm.register('payAmount')} type="text" />
            </label>
          </div>
          <div className="flex flex-row items-center gap-2">
            <label className="w-[70px]">Paid</label>
            <select {...newInvoiceForm.register("paid")} className="select flex-1">
              <option>
                false
              </option>
              <option>
                true
              </option>
            </select>
          </div>
          {addInvoiceFn.noResult || addInvoiceFn.error ? <label className="input-validator text-red-900" htmlFor="role">something went wrong</label> : <></>}
          <div className="flex flex-row gap-3 modal-action">
            <button className="btn bg-red-900 text-white">Submit</button>
          </div>
        </form>
      </dialog>

      <dialog ref={invoiceModalRef} className="modal h-full print:hidden">
        <div className="modal-box invoice-modal flex flex-col gap-6 print:block print:max-w-full print:w-full print:border-none print:shadow-none print:m-0 print:p-0 print:bg-white print:text-black">
          <div className="flex justify-between items-start border-b pb-4 print:border-b-2 print:border-gray-200">
            <div className="grid gap-4 w-full items-start invoice-header" style={{ gridTemplateColumns: '7fr 3fr 4fr' }}>
              <div className="flex flex-row gap-3">
                {getCompaniesFn.result?.[0]?.logo ? (
                  <Image
                    src={getCompaniesFn.result[0].logo}
                    className="object-contain flex-shrink-0"
                    alt="Logo"
                    width={55}
                    height={55}
                  />
                ) : null}
                <div className="min-w-0">
                  <p className="text-lg text-gray-500 font-bold underline leading-tight">{getCompaniesFn.result?.[0]?.name}</p>
                  <p className="text-xs text-gray-500 break-words">{getCompaniesFn.result?.[0]?.address}</p>
                  <p className="text-xs text-gray-500">{getCompaniesFn.result?.[0]?.phone}</p>
                  <p className="text-xs text-gray-500">{getCompaniesFn.result?.[0]?.site}</p>
                </div>
              </div>
              <div className="flex flex-col">
                <span className="text-2xl text-black font-bold">Invoice</span>
                <span className="text-sm text-gray-500">No: {selectedInvoice?.invoiceNumber}</span>
                <span className="text-sm text-gray-500">Date: {new Date(selectedInvoice?.date).toLocaleDateString('id-ID')}</span>
                <span className="text-sm text-gray-500">Termin: {selectedInvoice?.order?.payTerm ? new Date(selectedInvoice.order.payTerm).toLocaleDateString('id-ID') : '-'}</span>
              </div>
              <div className="flex flex-col text-right">
                <span className="text-sm text-gray-500 break-words">To: {selectedInvoice?.order?.customCustomer ? selectedInvoice?.order?.customCustomer?.name : selectedInvoice?.order?.customer?.bussinessName}</span>
                <span className="text-sm text-gray-500 break-words">Address: {selectedInvoice?.order?.customCustomer ? selectedInvoice?.order?.customCustomer?.address : selectedInvoice?.order?.customer?.address}</span>
              </div>
            </div>
          </div>
          <div className="">

            {selectedInvoice?.variousItem && selectedInvoice?.order?.cart?.length > 1 ? (
              (() => {
                const itemChunks = (selectedInvoice.order.cart as any[]).reduce((acc: any[][], curr: any, idx: number) => {
                  const chunkIdx = Math.floor(idx / 5);
                  if (!acc[chunkIdx]) acc[chunkIdx] = [];
                  acc[chunkIdx].push(curr);
                  return acc;
                }, []);

                return itemChunks.map((chunk, chunkIdx) => (
                  <div key={chunkIdx} className={chunkIdx < itemChunks.length - 1 ? "page-break" : ""}>
                    <table className="w-full text-left table-fixed">
                      <thead className={chunkIdx > 0 ? "hidden print:table-header-group" : ""}>
                        <tr className="border-b-2 border-gray-200">
                          <th className="py-2 text-sm text-gray-600 uppercase">No</th>
                          <th className="py-2 text-sm text-gray-600 uppercase">Product</th>
                          <th className="py-2 text-sm text-gray-600 uppercase text-right">Price</th>
                          <th className="py-2 text-sm text-gray-600 uppercase text-right">Qty</th>
                          <th className="py-2 text-sm text-gray-600 uppercase text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="border-gray-200">
                        {chunk.map((cartItem: any, idx: number) => {
                          const index = chunkIdx * 5 + idx + 1;
                          const matchedProduct = getInvoiceProduct(cartItem, selectedInvoice?.product);
                          const itemPrice = getInvoiceItemUnitPrice(cartItem, matchedProduct);
                          const itemAmount = getInvoiceItemAmount(cartItem, matchedProduct);
                          return (
                            <tr key={idx}>
                              <td className="py-[5px] text-sm text-gray-800">{index}</td>
                              <td className="py-[5px] text-sm text-gray-800">{matchedProduct?.productName || '-'}</td>
                              <td className="py-[5px] text-sm text-gray-800 text-right">{itemPrice.toLocaleString('id-ID')}</td>
                              <td className="py-[5px] text-sm text-gray-800 text-right">{`${cartItem.qty}${matchedProduct?.conversionRatioY ? ` ${matchedProduct.conversionRatioY}` : ''}`}</td>
                              <td className="py-[5px] text-sm text-gray-800 text-right font-medium">{itemAmount.toLocaleString('id-ID')}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ));
              })()
            ) : (
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b-2 border-gray-200">
                    <th className="py-2 text-sm text-gray-600 uppercase">No</th>
                    <th className="py-2 text-sm text-gray-600 uppercase">Product</th>
                    <th className="py-2 text-sm text-gray-600 uppercase text-right">Price</th>
                    <th className="py-2 text-sm text-gray-600 uppercase text-right">Qty</th>
                    <th className="py-2 text-sm text-gray-600 uppercase text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="border-gray-200">
                  {(() => {
                    const firstItem = selectedInvoice?.order?.cart?.[0];
                    const firstProd = getInvoiceProduct(firstItem, selectedInvoice?.product);
                    const itemPrice = getInvoiceItemUnitPrice(firstItem, firstProd);
                    const itemAmount = getInvoiceItemAmount(firstItem, firstProd);
                    return (
                      <tr key={"single"}>
                        <td className="py-[5px] text-sm text-gray-800">1</td>
                        <td className="py-[5px] text-sm text-gray-800">{firstProd?.productName || '-'}</td>
                        <td className="py-[5px] text-sm text-gray-800 text-right">{itemPrice.toLocaleString('id-ID')}</td>
                        <td className="py-[5px] text-sm text-gray-800 text-right">{`${firstItem?.qty ?? 0}${firstProd?.conversionRatioY ? ` ${firstProd.conversionRatioY}` : ''}`}</td>
                        <td className="py-[5px] text-sm text-gray-800 text-right font-medium">{itemAmount.toLocaleString('id-ID')}</td>
                      </tr>
                    );
                  })()}
                </tbody>
              </table>
            )}
          </div>
          <div className="flex justify-end mt-4 break-inside-avoid">
            <div className="w-full flex flex-row">
              <div className="w-1/2 flex flex-col justify-center">
                {bankAccounts && bankAccounts.length > 0 && (
                  <div className="">
                    {bankAccounts.filter((acc: any) => acc.main).map((acc: any, idx: number) => (
                      <div key={idx} className="flex items-center py-1">
                        <span className="text-sm text-black">{acc.bank} · {acc.accountNumber} ({acc.accountName}) </span>
                      </div>
                    ))}
                  </div>
                )
                }
              </div>
              <div className="ml-auto w-1/2 flex flex-col justify-between py-2 border-b print:border-gray-200">
                <div className="flex flex-row">
                  <span className="text-gray-700 text-sm">Subtotal</span>
                  <span className="text-gray-800 ml-auto text-sm">{getInvoiceSubtotal(selectedInvoice).toLocaleString('id-ID')}</span>
                </div>
                <div className="flex flex-row">
                  <span className="text-gray-700 text-sm">Discount</span>
                  <span className="text-gray-800 ml-auto text-sm">{Number(countDiscount(selectedInvoice)).toLocaleString('id-ID')}</span>
                </div>
                {getInvoiceTaxes(selectedInvoice).map((t, idx) => (
                  <div key={idx} className="flex flex-row">
                    <span className="text-gray-700 text-sm">{t.taxName}</span>
                    <span className="text-gray-800 ml-auto text-sm">{t.taxAmount.toLocaleString('id-ID')}</span>
                  </div>
                ))}
                <div className="flex flex-row font-bold">
                  <span className="text-gray-700 text-sm">Total</span>
                  <span className="text-gray-800 ml-auto text-sm">{Number(countTotal(selectedInvoice, countDiscount(selectedInvoice))).toLocaleString('id-ID')}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Signature section */}
          <div className="flex flex-row mt-8 gap-4">
            <div className="flex flex-col items-center w-1/2">
              <div className="w-full border-b border-gray-400 h-16 mb-2"></div>
              <span className="text-sm font-semibold text-gray-800">{name || 'Admin'}</span>
              <span className="text-xs text-gray-500">Dibuat Oleh</span>
            </div>
            <div className="flex flex-col items-center w-1/2">
              <div className="w-full border-b border-gray-400 h-16 mb-2"></div>
              <span className="text-sm text-gray-700">Hormat Kami</span>
            </div>
          </div>

          <div className="modal-action print:hidden">
            <button type="button" onClick={(e) => { e.preventDefault(); window.print(); }} className="btn bg-black text-white px-6 hover:bg-gray-800">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="size-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6.72 13.829c-.24.03-.48.062-.72.096m.72-.096a42.415 42.415 0 0 1 10.56 0m-10.56 0L6.34 18m10.94-4.171c.24.03.48.062.72.096m-.72-.096L17.66 18m0 0 .229 2.523a1.125 1.125 0 0 1-1.12 1.227H7.231c-.662 0-1.18-.568-1.12-1.227L6.34 18m11.318 0h1.091A2.25 2.25 0 0 0 21 15.75V9.456c0-1.081-.768-2.015-1.837-2.175a48.055 48.055 0 0 0-1.913-.247M6.34 18H5.25A2.25 2.25 0 0 1 3 15.75V9.456c0-1.081.768-2.015 1.837-2.175a48.041 48.041 0 0 1 1.913-.247m10.5 0a48.536 48.536 0 0 0-10.5 0v-2.941c0-1.13.91-2.046 2.046-2.046h6.408c1.135 0 2.046.915 2.046 2.046v2.941Z" />
              </svg>
              Print
            </button>
            <button type="button" onClick={() => invoiceModalRef.current?.close()} className="btn">Close</button>
          </div>
        </div >
      </dialog >

      {/* ========== PRINT-ONLY INVOICE AREA ========== */}
      {/* Rendered as a regular div so browsers include it in print (dialog top-layer is excluded) */}
      <div id="invoice-print-area" className="hidden print:block bg-white text-black p-8">
        {selectedInvoice && (
          <>
            {/* Header */}
            <div className="grid gap-6 w-full items-start border-b-2 border-gray-200 pb-4 mb-6 invoice-header" style={{ gridTemplateColumns: '5fr 3fr 4fr' }}>
              <div className="flex flex-row gap-3">
                {getCompaniesFn.result?.[0]?.logo && (
                  <Image
                    src={getCompaniesFn.result[0].logo}
                    className="object-contain flex-shrink-0"
                    alt="Logo"
                    width={55}
                    height={55}
                  />
                )}
                <div className="min-w-0">
                  <p className="text-lg text-gray-500 font-bold underline leading-tight">{getCompaniesFn.result?.[0]?.name}</p>
                  <p className="text-xs text-gray-500 break-words">{getCompaniesFn.result?.[0]?.address}</p>
                  <p className="text-xs text-gray-500">{getCompaniesFn.result?.[0]?.phone}</p>
                  <p className="text-xs text-gray-500">{getCompaniesFn.result?.[0]?.site}</p>
                </div>
              </div>
              <div className="flex flex-col">
                <span className="text-2xl font-bold">Invoice</span>
                <span className="text-sm text-gray-500">No: {selectedInvoice?.invoiceNumber}</span>
                <span className="text-sm text-gray-500">Date: {selectedInvoice?.date ? new Date(selectedInvoice.date).toLocaleDateString('id-ID') : ''}</span>
                <span className="text-sm text-gray-500">Termin: {selectedInvoice?.order?.payTerm ? new Date(selectedInvoice.order.payTerm).toLocaleDateString('id-ID') : '-'}</span>
              </div>
              <div className="flex flex-col gap-1">
                <div>
                  <span className="text-xs font-semibold text-gray-600 uppercase tracking-wide">To</span>
                  <p className="text-sm text-gray-700 break-words leading-snug">{selectedInvoice?.order?.customCustomer ? selectedInvoice.order.customCustomer.name : selectedInvoice?.order?.customer?.bussinessName}</p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Address</span>
                  <p className="text-sm text-gray-700 break-words leading-snug">{selectedInvoice?.order?.customCustomer ? selectedInvoice.order.customCustomer.address : selectedInvoice?.order?.customer?.address}</p>
                </div>
              </div>
            </div>

            {/* Product table */}
            {selectedInvoice?.variousItem && selectedInvoice?.order?.cart?.length > 1 ? (
              (() => {
                const itemChunks = (selectedInvoice.order.cart as any[]).reduce((acc: any[][], curr: any, idx: number) => {
                  const chunkIdx = Math.floor(idx / 5);
                  if (!acc[chunkIdx]) acc[chunkIdx] = [];
                  acc[chunkIdx].push(curr);
                  return acc;
                }, []);
                return itemChunks.map((chunk, chunkIdx) => (
                  <div key={chunkIdx} className={chunkIdx < itemChunks.length - 1 ? 'page-break' : ''}>
                    <table className="w-full text-left table-fixed">
                      <thead>
                        <tr className="border-b-2 border-gray-200">
                          <th className="py-2 text-sm text-gray-600 uppercase">No</th>
                          <th className="py-2 text-sm text-gray-600 uppercase">Product</th>
                          <th className="py-2 text-sm text-gray-600 uppercase text-right">Price</th>
                          <th className="py-2 text-sm text-gray-600 uppercase text-right">Qty</th>
                          <th className="py-2 text-sm text-gray-600 uppercase text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {chunk.map((cartItem: any, idx: number) => {
                          const index = chunkIdx * 5 + idx + 1;
                          const mp = getInvoiceProduct(cartItem, selectedInvoice?.product);
                          const itemPrice = getInvoiceItemUnitPrice(cartItem, mp);
                          const itemAmount = getInvoiceItemAmount(cartItem, mp);
                          return (
                            <tr key={idx}>
                              <td className="py-[5px] text-sm text-gray-800">{index}</td>
                              <td className="py-[5px] text-sm text-gray-800">{mp?.productName || '-'}</td>
                              <td className="py-[5px] text-sm text-gray-800 text-right">{itemPrice.toLocaleString('id-ID')}</td>
                              <td className="py-[5px] text-sm text-gray-800 text-right">{`${cartItem.qty}${mp?.conversionRatioY ? ` ${mp.conversionRatioY}` : ''}`}</td>
                              <td className="py-[5px] text-sm text-gray-800 text-right font-medium">{itemAmount.toLocaleString('id-ID')}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ));
              })()
            ) : (
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b-2 border-gray-200">
                    <th className="py-2 text-sm text-gray-600 uppercase">No</th>
                    <th className="py-2 text-sm text-gray-600 uppercase">Product</th>
                    <th className="py-2 text-sm text-gray-600 uppercase text-right">Price</th>
                    <th className="py-2 text-sm text-gray-600 uppercase text-right">Qty</th>
                    <th className="py-2 text-sm text-gray-600 uppercase text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    const firstItem = selectedInvoice?.order?.cart?.[0];
                    const firstProd = getInvoiceProduct(firstItem, selectedInvoice?.product);
                    const itemPrice = getInvoiceItemUnitPrice(firstItem, firstProd);
                    const itemAmount = getInvoiceItemAmount(firstItem, firstProd);
                    return (
                      <tr>
                        <td className="py-[5px] text-sm text-gray-800">1</td>
                        <td className="py-[5px] text-sm text-gray-800">{firstProd?.productName || '-'}</td>
                        <td className="py-[5px] text-sm text-gray-800 text-right">{itemPrice.toLocaleString('id-ID')}</td>
                        <td className="py-[5px] text-sm text-gray-800 text-right">{`${firstItem?.qty ?? 0}${firstProd?.conversionRatioY ? ` ${firstProd.conversionRatioY}` : ''}`}</td>
                        <td className="py-[5px] text-sm text-gray-800 text-right font-medium">{itemAmount.toLocaleString('id-ID')}</td>
                      </tr>
                    );
                  })()}
                </tbody>
              </table>
            )}

            {/* Totals + Bank accounts */}
            <div className="flex flex-row mt-6">
              <div className="w-1/2 flex flex-col justify-center bank-accounts-section">
                {bankAccounts && bankAccounts.length > 0 && bankAccounts.filter((acc: any) => acc.main).map((acc: any, idx: number) => (
                  <div key={idx} className="py-1">
                    <span className="text-sm text-black">{acc.bank} · {acc.accountNumber} ({acc.accountName})</span>
                  </div>
                ))}
              </div>
              <div className="w-1/2 flex flex-col border-b border-gray-200 py-2">
                <div className="flex flex-row">
                  <span className="text-gray-700 text-sm">Subtotal</span>
                  <span className="text-gray-800 ml-auto text-sm">{getInvoiceSubtotal(selectedInvoice).toLocaleString('id-ID')}</span>
                </div>
                <div className="flex flex-row">
                  <span className="text-gray-700 text-sm">Discount</span>
                  <span className="text-gray-800 ml-auto text-sm">{Number(countDiscount(selectedInvoice)).toLocaleString('id-ID')}</span>
                </div>
                {getInvoiceTaxes(selectedInvoice).map((t, idx) => (
                  <div key={idx} className="flex flex-row">
                    <span className="text-gray-700 text-sm">{t.taxName}</span>
                    <span className="text-gray-800 ml-auto text-sm">{t.taxAmount.toLocaleString('id-ID')}</span>
                  </div>
                ))}
                <div className="flex flex-row font-bold">
                  <span className="text-gray-700 text-sm">Total</span>
                  <span className="text-gray-800 ml-auto text-sm">{Number(countTotal(selectedInvoice, countDiscount(selectedInvoice))).toLocaleString('id-ID')}</span>
                </div>
                {Number(selectedInvoice?.payAmount || 0) > 0 && (
                  <div className="flex flex-row text-sm text-gray-700 pt-1">
                    <span>Dibayar</span>
                    <span className="ml-auto font-medium">{Number(selectedInvoice.payAmount).toLocaleString('id-ID')}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Signature section */}
            <div className="flex flex-row mt-10 gap-8">
              <div className="flex flex-col items-center w-1/2">
                <div className="w-full border-b border-gray-400 h-16 mb-2"></div>
                <span className="text-sm font-semibold text-gray-800">{name || 'Admin'}</span>
                <span className="text-xs text-gray-500">Dibuat Oleh</span>
              </div>
              <div className="flex flex-col items-center w-1/2">
                <div className="w-full border-b border-gray-400 h-16 mb-2"></div>
                <span className="text-sm text-gray-700">Hormat Kami</span>
              </div>
            </div>
          </>
        )}
      </div>
      <PphProofModal
        invoice={pphProofInvoice}
        onClose={() => setPphProofInvoice(null)}
        onSuccess={(updatedInvoice) => {
          const patch = (inv: any) =>
            inv._id === updatedInvoice._id
              ? {
                  ...inv,
                  pphProofFile: updatedInvoice.pphProofFile,
                  pphProofFileName: updatedInvoice.pphProofFileName,
                  pphProofUploadedAt: updatedInvoice.pphProofUploadedAt,
                }
              : inv
          getInvoicesFn.reset(getInvoicesFn.result?.map(patch))
          setSearchResult((prev) => prev.map(patch))
        }}
      />
      <TaxInvoiceModal
        invoice={taxInvoiceTarget}
        onClose={() => setTaxInvoiceTarget(null)}
        onSuccess={(updatedInvoice) => {
          const patch = (inv: any) =>
            inv._id === updatedInvoice._id
              ? {
                  ...inv,
                  taxInvoiceNumber: updatedInvoice.taxInvoiceNumber,
                }
              : inv
          getInvoicesFn.reset(getInvoicesFn.result?.map(patch))
          setSearchResult((prev) => prev.map(patch))
        }}
      />
    </>
  )
}