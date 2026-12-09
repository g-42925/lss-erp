"use client"

import { useEffect, useRef, useState } from "react"

export interface PphProofInvoice {
  _id: string
  invoiceNumber?: string
  pphProofFile?: string
  pphProofFileName?: string
  pphProofUploadedAt?: string | Date | null
  order?: {
    customCustomer?: { name?: string }
    customer?: { bussinessName?: string }
  }
}

interface PphProofModalProps {
  invoice: PphProofInvoice | null
  onClose: () => void
  onSuccess: (updatedInvoice: PphProofInvoice) => void
}

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB

export default function PphProofModal({ invoice, onClose, onSuccess }: PphProofModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState("")

  useEffect(() => {
    if (invoice) {
      setSelectedFile(null)
      setErrorMsg("")
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
      dialogRef.current?.showModal()
    } else {
      dialogRef.current?.close()
    }
  }, [invoice])

  function handleClose() {
    dialogRef.current?.close()
    onClose()
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setErrorMsg("")
    const file = e.target.files?.[0] || null
    if (file && file.size > MAX_FILE_SIZE) {
      setErrorMsg("Ukuran file maksimal 10 MB")
      setSelectedFile(null)
      e.target.value = ""
      return
    }
    setSelectedFile(file)
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault()
    if (!invoice?._id) return
    if (!selectedFile) {
      setErrorMsg("Pilih file bukti potong PPh terlebih dahulu")
      return
    }

    setLoading(true)
    setErrorMsg("")
    try {
      const formData = new FormData()
      formData.append("invoiceId", invoice._id)
      formData.append("file", selectedFile)

      const res = await fetch("/api/web/invoice/pph-proof", {
        method: "POST",
        body: formData,
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.message || "Gagal mengupload file")
      }
      onSuccess(data.result)
      handleClose()
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mengupload file")
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete() {
    if (!invoice?._id) return
    if (!confirm("Hapus file bukti potong PPh dari invoice ini?")) return

    setLoading(true)
    setErrorMsg("")
    try {
      const res = await fetch(`/api/web/invoice/pph-proof?invoiceId=${encodeURIComponent(invoice._id)}`, {
        method: "DELETE",
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.message || "Gagal menghapus file")
      }
      onSuccess(data.result)
      handleClose()
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus file")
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
      <form onSubmit={handleUpload} className="modal-box flex flex-col gap-4 max-w-lg">
        <h3 className="text-lg font-bold">Bukti Potong PPh</h3>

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

        {invoice?.pphProofFile && (
          <div className="bg-teal-50 border border-teal-200 rounded-lg p-3 flex flex-col gap-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-teal-900 truncate">
                  {invoice.pphProofFileName || "File Bukti Potong PPh"}
                </p>
                {invoice.pphProofUploadedAt && (
                  <p className="text-xs text-teal-700">
                    Diupload: {new Date(invoice.pphProofUploadedAt).toLocaleString("id-ID")}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={invoice.pphProofFile}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-xs bg-teal-700 text-white hover:bg-teal-800 border-none"
                >
                  Lihat File
                </a>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={loading}
                  className="btn btn-xs bg-red-600 text-white hover:bg-red-700 border-none"
                >
                  Hapus
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium">
            {invoice?.pphProofFile ? "Ganti File Bukti Potong PPh" : "Pilih File Bukti Potong PPh"}
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*"
            onChange={handleFileChange}
            className="file-input file-input-bordered w-full bg-white"
          />
          <span className="text-xs text-slate-500">Format: PDF, JPG, PNG, WEBP (Maks. 10 MB)</span>
          {selectedFile && (
            <span className="text-xs text-slate-700 font-medium">
              Dipilih: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
            </span>
          )}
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
            disabled={loading || !selectedFile}
            className="btn bg-blue-900 text-white hover:bg-blue-800 disabled:opacity-50"
          >
            {loading ? <span className="loading loading-spinner loading-sm"></span> : "Simpan / Upload"}
          </button>
        </div>
      </form>
    </dialog>
  )
}

