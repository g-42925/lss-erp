"use client"

import { useEffect, useRef, useState } from "react"

export interface TaxInvoiceTarget {
  _id: string
  invoiceNumber?: string
  taxInvoiceNumber?: string
  order?: {
    taxInvoiceNumber?: string
    customCustomer?: { name?: string }
    customer?: { bussinessName?: string }
  }
}

interface TaxInvoiceModalProps {
  invoice: TaxInvoiceTarget | null
  onClose: () => void
  onSuccess: (updatedInvoice: TaxInvoiceTarget) => void
}

export default function TaxInvoiceModal({ invoice, onClose, onSuccess }: TaxInvoiceModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [taxInvoiceNumber, setTaxInvoiceNumber] = useState("")
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState("")

  useEffect(() => {
    if (invoice) {
      setTaxInvoiceNumber(invoice.taxInvoiceNumber || invoice.order?.taxInvoiceNumber || "")
      setErrorMsg("")
      dialogRef.current?.showModal()
    } else {
      dialogRef.current?.close()
    }
  }, [invoice])

  function handleClose() {
    dialogRef.current?.close()
    onClose()
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!invoice?._id) return

    const trimmed = taxInvoiceNumber.trim()
    if (!trimmed) {
      setErrorMsg("Nomor faktur pajak wajib diisi")
      return
    }

    setLoading(true)
    setErrorMsg("")
    try {
      const res = await fetch("/api/web/invoice/tax-invoice", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: invoice._id,
          taxInvoiceNumber: trimmed,
        }),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.message || "Gagal menyimpan nomor faktur pajak")
      }
      onSuccess(data.result)
      handleClose()
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan nomor faktur pajak")
    } finally {
      setLoading(false)
    }
  }

  const customerName =
    invoice?.order?.customCustomer?.name ||
    invoice?.order?.customer?.bussinessName ||
    "-"

  return (
    <dialog ref={dialogRef} onClose={onClose} className="modal h-full text-black print:hidden">
      <form onSubmit={handleSubmit} className="modal-box flex flex-col gap-4 max-w-lg">
        <h3 className="text-lg font-bold">Nomor Faktur Pajak (PPN)</h3>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm flex flex-col gap-1">
          <div className="flex justify-between">
            <span className="text-slate-500">No. Invoice:</span>
            <span className="font-semibold">{invoice?.invoiceNumber || "-"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Customer:</span>
            <span className="font-medium">{customerName}</span>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium">Nomor Faktur Pajak</label>
          <input
            type="text"
            value={taxInvoiceNumber}
            onChange={(e) => {
              setErrorMsg("")
              setTaxInvoiceNumber(e.target.value)
            }}
            placeholder="Contoh: 010.000-26.00000001"
            className="input input-bordered w-full bg-white text-black font-mono"
            autoFocus
          />
          <span className="text-xs text-slate-500">
            Masukkan nomor faktur pajak untuk transaksi PPN ini.
          </span>
        </div>

        {errorMsg && (
          <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
            {errorMsg}
          </div>
        )}

        <div className="modal-action mt-2">
          <button type="button" className="btn" onClick={handleClose} disabled={loading}>
            Batal
          </button>
          <button
            type="submit"
            disabled={loading || !taxInvoiceNumber.trim()}
            className="btn bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            {loading ? <span className="loading loading-spinner loading-sm"></span> : "Simpan"}
          </button>
        </div>
      </form>
    </dialog>
  )
}

