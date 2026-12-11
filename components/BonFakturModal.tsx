"use client"
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useRef, useState } from "react"

interface CompanyInfo {
  name?: string
  address?: string
  phone?: string
  email?: string
}

interface BonFakturModalProps {
  order: any | null
  products?: any[]
  company?: CompanyInfo | null
  fallbackCompanyName?: string
  cashierName?: string
  onClose: () => void
}

function formatRp(value: number) {
  return `Rp ${Math.round(Number(value) || 0).toLocaleString("id-ID")}`
}

function ReceiptContent({
  order,
  products,
  company,
  fallbackCompanyName,
  cashierName,
  paperWidth,
}: {
  order: any
  products: any[]
  company?: CompanyInfo | null
  fallbackCompanyName?: string
  cashierName?: string
  paperWidth: "80mm" | "58mm"
}) {
  const companyName = company?.name || fallbackCompanyName || "Perusahaan"
  const customerName =
    order?.customCustomer?.name ||
    order?.customer?.bussinessName ||
    "-"
  const customerAddress =
    order?.customCustomer?.address ||
    order?.customer?.address ||
    ""

  const cartItems = Array.isArray(order?.cart) && order.cart.length > 0
    ? order.cart.map((c: any) => {
      const pid = c.productId?._id || c.productId
      const prodObj =
        (typeof c.productId === "object" && c.productId?.productName
          ? c.productId
          : products.find((p: any) => p._id?.toString() === pid?.toString())) || null
      const qty = Number(c.qty) || 0
      const subTotal = Number(c.subTotal) || 0
      const unitPrice = qty > 0 ? Math.round(subTotal / qty) : subTotal
      const unit = prodObj?.conversionRatioY ? ` ${prodObj.conversionRatioY}` : ""
      return {
        name: prodObj?.productName || "Produk",
        qty,
        unit,
        unitPrice,
        subTotal,
      }
    })
    : order?.product && typeof order.product === "object"
      ? [
        {
          name: order.product.productName || "Produk",
          qty: Number(order.quantity) || 1,
          unit: order.product.conversionRatioY ? ` ${order.product.conversionRatioY}` : "",
          unitPrice: Number(order.total) || 0,
          subTotal: Number(order.total) || 0,
        },
      ]
      : []

  const subtotal =
    cartItems.length > 0
      ? cartItems.reduce((sum: number, item: any) => sum + item.subTotal, 0)
      : Number(order?.total) || 0

  const discountAmount =
    order?.discountType === "percent"
      ? Math.round(subtotal * ((Number(order?.discountValue) || 0) / 100))
      : order?.discountType === "fixed"
        ? Number(order?.discountValue) || 0
        : 0

  const taxValue = Number(order?.taxValue) || 0
  const grandTotal =
    Number(order?.total) > 0
      ? Number(order.total)
      : Math.max(0, subtotal - discountAmount + taxValue)

  const widthClass = paperWidth === "58mm" ? "w-[58mm] text-[11px]" : "w-[80mm] text-[12px]"

  return (
    <div
      className={`${widthClass} mx-auto bg-white text-black font-mono leading-snug p-3 select-text`}
    >
      {/* Header Perusahaan */}
      <div className="text-center border-b border-dashed border-gray-500 pb-2 mb-2">
        <div className="font-bold text-sm uppercase tracking-wide">{companyName}</div>
        {company?.address && <div className="text-[10px] mt-0.5 break-words">{company.address}</div>}
        {company?.phone && <div className="text-[10px]">Telp: {company.phone}</div>}
        <div className="font-bold text-xs mt-1.5 tracking-widest border-t border-dashed border-gray-400 pt-1">
          BON FAKTUR
        </div>
        {order?.void && (
          <div className="mt-1 font-bold text-red-600 text-xs tracking-widest">
            *** VOID ***
          </div>
        )}
      </div>

      {/* Info Order */}
      <div className="border-b border-dashed border-gray-500 pb-2 mb-2 text-[11px] flex flex-col gap-0.5">
        <div className="flex justify-between gap-2">
          <span>No. Order</span>
          <span className="font-bold text-right">{order?.salesOrderNumber || "-"}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Tanggal</span>
          <span className="text-right">
            {order?.saleDate ? new Date(order.saleDate).toLocaleDateString("id-ID") : "-"}
          </span>
        </div>
        {order?.payTerm && (
          <div className="flex justify-between gap-2 hidden">
            <span>Jatuh Tempo</span>
            <span className="text-right">
              {new Date(order.payTerm).toLocaleDateString("id-ID")}
            </span>
          </div>
        )}
        {order?.taxInvoiceNumber && (
          <div className="flex justify-between gap-2">
            <span>Faktur Pajak</span>
            <span className="text-right">{order.taxInvoiceNumber}</span>
          </div>
        )}
        <div className="flex justify-between gap-2">
          <span>Customer</span>
          <span className="font-semibold text-right break-words max-w-[60%]">{customerName}</span>
        </div>
        {customerAddress && (
          <div className="flex justify-between gap-2">
            <span>Alamat</span>
            <span className="text-right break-words max-w-[65%] text-[10px]">{customerAddress}</span>
          </div>
        )}
        <div className="flex justify-between gap-2 hidden">
          <span>Kasir</span>
          <span className="text-right">{order?.u?.name || cashierName || "-"}</span>
        </div>
      </div>

      {/* Daftar Item */}
      <div className="border-b border-dashed border-gray-500 pb-2 mb-2 flex flex-col gap-1.5">
        {cartItems.length > 0 ? (
          cartItems.map((item: any, idx: number) => (
            <div key={idx} className="flex flex-col">
              <div className="font-semibold break-words">{item.name}</div>
              <div className="flex justify-between text-[11px]">
                <span>
                  {item.qty}
                  {item.unit} x {item.unitPrice.toLocaleString("id-ID")}
                </span>
                <span className="font-medium">{item.subTotal.toLocaleString("id-ID")}</span>
              </div>
            </div>
          ))
        ) : (
          <div className="text-center text-gray-500 py-1">Tidak ada item</div>
        )}
      </div>

      {/* Ringkasan Total */}
      <div className="border-b border-dashed border-gray-500 pb-2 mb-2 flex flex-col gap-0.5 text-[11px]">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{formatRp(subtotal)}</span>
        </div>
        {discountAmount > 0 && (
          <div className="flex justify-between">
            <span>
              Diskon
              {order?.discountType === "percent" ? ` (${order?.discountValue || 0}%)` : ""}
            </span>
            <span>-{formatRp(discountAmount)}</span>
          </div>
        )}
        {taxValue > 0 && (
          <div className="flex justify-between">
            <span>Pajak</span>
            <span>{formatRp(taxValue)}</span>
          </div>
        )}
        <div className="flex justify-between font-bold text-xs border-t border-dashed border-gray-400 pt-1 mt-1">
          <span>TOTAL</span>
          <span>{formatRp(grandTotal)}</span>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center text-[10px] text-gray-700 pt-1">
        <div>Terima kasih atas kepercayaan Anda</div>
        <div className="mt-0.5">Dicetak: {new Date().toLocaleString("id-ID")}</div>
      </div>
    </div>
  )
}

export default function BonFakturModal({
  order,
  products = [],
  company,
  fallbackCompanyName,
  cashierName,
  onClose,
}: BonFakturModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [paperWidth, setPaperWidth] = useState<"80mm" | "58mm">("80mm")

  useEffect(() => {
    if (order) {
      dialogRef.current?.showModal()
    } else {
      dialogRef.current?.close()
    }
  }, [order])

  function handleClose() {
    dialogRef.current?.close()
    onClose()
  }

  return (
    <>
      {order && (
        <style jsx global>{`
          @media print {
            @page {
              size: ${paperWidth} auto;
              margin: 2mm;
            }
            body {
              background: #fff !important;
            }
          }
        `}</style>
      )}

      <dialog ref={dialogRef} onClose={onClose} className="modal h-full text-black print:hidden">
        <div className="modal-box max-w-md flex flex-col gap-4 bg-slate-100">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-gray-800">Preview Bon Faktur</h3>
            <div className="join">
              <button
                type="button"
                onClick={() => setPaperWidth("58mm")}
                className={`btn btn-xs join-item ${paperWidth === "58mm" ? "btn-neutral" : "bg-white text-gray-700"}`}
              >
                58mm
              </button>
              <button
                type="button"
                onClick={() => setPaperWidth("80mm")}
                className={`btn btn-xs join-item ${paperWidth === "80mm" ? "btn-neutral" : "bg-white text-gray-700"}`}
              >
                80mm
              </button>
            </div>
          </div>

          <div className="overflow-y-auto max-h-[65vh] py-2 flex justify-center">
            {order && (
              <div className="shadow-md border border-gray-200 bg-white">
                <ReceiptContent
                  order={order}
                  products={products}
                  company={company}
                  fallbackCompanyName={fallbackCompanyName}
                  cashierName={cashierName}
                  paperWidth={paperWidth}
                />
              </div>
            )}
          </div>

          <div className="modal-action mt-0">
            <button type="button" className="btn" onClick={handleClose}>
              Tutup
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn bg-black text-white hover:bg-gray-800"
            >
              Cetak Bon Faktur
            </button>
          </div>
        </div>
      </dialog>

      {/* Print-only thermal area (di luar dialog agar tidak terpotong top-layer saat print) */}
      {order && (
        <div id="bon-faktur-print-area" className="hidden print:block bg-white text-black">
          <ReceiptContent
            order={order}
            products={products}
            company={company}
            fallbackCompanyName={fallbackCompanyName}
            cashierName={cashierName}
            paperWidth={paperWidth}
          />
        </div>
      )}
    </>
  )
}

