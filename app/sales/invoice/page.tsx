"use client"

import { Suspense, useState } from "react"
import { useSearchParams } from "next/navigation"
import ProductInvoiceView from "@/components/sales/product-invoice"
import ServiceInvoiceView from "@/components/sales/service-invoice"

function InvoiceTabs() {
  const searchParams = useSearchParams()
  const [invoiceType, setInvoiceType] = useState<"product" | "service">(
    searchParams.get("type") === "service" ? "service" : "product"
  )

  function changeType(next: "product" | "service") {
    setInvoiceType(next)

    const params = new URLSearchParams(window.location.search)
    if (next === "service") params.set("type", "service")
    else params.delete("type")

    const query = params.toString()
    window.history.replaceState(null, "", query ? `/sales/invoice?${query}` : "/sales/invoice")
  }

  return (
    <div className="flex flex-col">
      <div className="flex flex-row flex-wrap items-center justify-between gap-3 px-3 md:px-6 pt-3 bg-white text-black print:hidden">
        <h1 className="page-title text-gray-900">Invoices</h1>
        <div className="flex items-center gap-1 rounded-lg bg-gray-100 p-1">
          <button
            type="button"
            className={`rounded-md px-3 py-1 text-sm font-semibold ${invoiceType === "product" ? "bg-blue-900 text-white" : "bg-white text-gray-900"}`}
            onClick={() => changeType("product")}
          >
            Barang
          </button>
          <button
            type="button"
            className={`rounded-md px-3 py-1 text-sm font-semibold ${invoiceType === "service" ? "bg-blue-900 text-white" : "bg-white text-gray-900"}`}
            onClick={() => changeType("service")}
          >
            Jasa
          </button>
        </div>
      </div>

      {invoiceType === "service" ? <ServiceInvoiceView /> : <ProductInvoiceView showTitle={false} />}
    </div>
  )
}

export default function InvoicePage() {
  return (
    <Suspense fallback={null}>
      <InvoiceTabs />
    </Suspense>
  )
}
