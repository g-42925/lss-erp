/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars, react-hooks/exhaustive-deps */
"use client"

import useAuth from "@/store/auth"
import useFetch from "@/hooks/useFetch"
import { useForm } from "react-hook-form"
import { useRef, useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { NumericFormat } from "react-number-format"

type PredefinedUnit = {
  _id: string
  name: string
  symbol: string
  category: string
  isActive: boolean
  factorToBase: number
}

type Variant = {
  _id: string
  productId: string
  productName: string
  variantName: string
  category?: string
  subCategory?: string
  brand?: string
  sellingPrice: number
  applicableTax: string
  sellingPriceTaxType: string
  discountType: string
  discountValue: number
  reorderPoint: number
  safetyStock: number
  remain: number
  isUncertainCost?: boolean
  nonPerishable?: boolean
  unit?: PredefinedUnit | null
  ftb?: PredefinedUnit | null
}

type VariantFormData = {
  category: string
  subCategory: string
  brand: string
  unit: string
  ftb: string
  sellingPrice: string
  applicableTax: string
  sellingPriceTaxType: string
  discountType: string
  discountValue: string
  reorderPoint: string
  safetyStock: string
  isUncertainCost: boolean,
  nonPerishable: boolean
}

const EMPTY_FORM: VariantFormData = {
  category: "",
  subCategory: "",
  brand: "",
  unit: "", ftb: "",
  sellingPrice: "",
  applicableTax: "none",
  sellingPriceTaxType: "inclusive",
  discountType: "none", discountValue: "0",
  reorderPoint: "0", safetyStock: "0",
  isUncertainCost: false,
  nonPerishable: false,
}

export default function SalesItemsPage() {
  const loggedIn = useAuth((s) => s.loggedIn)
  const masterAccountId = useAuth((s) => s.masterAccountId)
  const hasHydrated = useAuth((s) => s._hasHydrated)
  const router = useRouter()

  const addVariantRef = useRef<HTMLDialogElement>(null)
  const editVariantRef = useRef<HTMLDialogElement>(null)

  const [variants, setVariants] = useState<Variant[]>([])
  const [search, setSearch] = useState("")
  const [editVariant, setEditVariant] = useState<Variant | null>(null)
  const [variantSubmitting, setVariantSubmitting] = useState(false)
  const [variantLoading, setVariantLoading] = useState(false)
  const [predefinedUnits, setPredefinedUnits] = useState<PredefinedUnit[]>([])

  const addVariantForm = useForm<VariantFormData>({ defaultValues: EMPTY_FORM })
  const editVariantForm = useForm<VariantFormData>()

  const getPredefinedUnits = useFetch<PredefinedUnit[], any>({ url: "/api/web/predefined-unit", method: "GET" })

  const discountType = addVariantForm.watch("discountType")
  const editDiscountType = editVariantForm.watch("discountType")

  useEffect(() => {
    if (discountType === "none") {
      addVariantForm.setValue("discountValue", "0")
    }
  }, [discountType, addVariantForm])

  useEffect(() => {
    if (editDiscountType === "none") {
      editVariantForm.setValue("discountValue", "0")
    }
  }, [editDiscountType, editVariantForm])

  const loadItems = useCallback(async () => {
    if (!masterAccountId) return
    setVariantLoading(true)
    try {
      const res = await fetch(`/api/web/products?id=${masterAccountId}&salesItems=1`, { cache: "no-store" })
      const json = await res.json()
      setVariants(json.result ?? [])
    } catch {
      setVariants([])
    } finally {
      setVariantLoading(false)
    }
  }, [masterAccountId])

  useEffect(() => {
    if (hasHydrated && !loggedIn) router.push("/login")
  }, [hasHydrated, loggedIn, router])

  useEffect(() => {
    if (hasHydrated && loggedIn && masterAccountId) {
      loadItems()
      getPredefinedUnits.fn("", {}, (result) => {
        setPredefinedUnits((result ?? []).filter((u) => u.isActive !== false))
      })
    }
  }, [masterAccountId, hasHydrated, loggedIn])

  if (!hasHydrated || !loggedIn) return null

  const filteredVariants = search.trim()
    ? variants.filter((v) =>
      v.productName?.toLowerCase().includes(search.toLowerCase()) ||
      v.category?.toLowerCase().includes(search.toLowerCase()) ||
      v.subCategory?.toLowerCase().includes(search.toLowerCase()) ||
      v.brand?.toLowerCase().includes(search.toLowerCase()) ||
      v.productId?.toLowerCase().includes(search.toLowerCase()))
    : variants

  async function handleAddVariant(data: VariantFormData) {
    setVariantSubmitting(true)
    try {
      const fd = new FormData()
      fd.append("command", "addVariant")
      fd.append("id", masterAccountId ?? "")
      fd.append("category", data.category || "")
      fd.append("subCategory", data.subCategory || "")
      fd.append("brand", data.brand || "")
      fd.append("unit", data.unit || "")
      fd.append("ftb", data.ftb || "")
      fd.append("sellingPrice", data.sellingPrice || "0")
      fd.append("applicableTax", data.applicableTax || "none")
      fd.append("sellingPriceTaxType", data.sellingPriceTaxType || "inclusive")
      fd.append("discountType", data.discountType || "none")
      fd.append("discountValue", data.discountValue || "0")
      fd.append("reorderPoint", data.reorderPoint || "0")
      fd.append("safetyStock", data.safetyStock || "0")
      fd.append("isUncertainCost", String(Boolean(data.isUncertainCost)))
      fd.append("nonPerishable", String(Boolean(data.nonPerishable)))
      const res = await fetch("/api/web/products", { method: "POST", body: fd })
      const json = await res.json()
      if (json.error || json.noResult) { alert(json.message || "Gagal menambahkan item"); return }
      await loadItems()
      addVariantForm.reset(EMPTY_FORM)
      addVariantRef.current?.close()
    } catch (e: any) { alert(e.message) } finally { setVariantSubmitting(false) }
  }

  function openEditVariant(v: Variant) {
    setEditVariant(v)
    editVariantForm.reset({
      category: v.category ?? "",
      subCategory: v.subCategory ?? "",
      brand: v.brand ?? "",
      unit: v.unit?._id ?? "",
      ftb: v.ftb?._id ?? "",
      sellingPrice: String(v.sellingPrice ?? 0),
      applicableTax: v.applicableTax || "none",
      sellingPriceTaxType: v.sellingPriceTaxType || "inclusive",
      discountType: v.discountType || "none",
      discountValue: String(v.discountValue ?? 0),
      reorderPoint: String(v.reorderPoint ?? 0),
      safetyStock: String(v.safetyStock ?? 0),
      isUncertainCost: Boolean(v.isUncertainCost),
      nonPerishable: Boolean(v.nonPerishable),
    })
    editVariantRef.current?.showModal()
  }

  async function handleEditVariant(data: VariantFormData) {
    if (!editVariant) return
    setVariantSubmitting(true)
    try {
      const fd = new FormData()
      fd.append("command", "updateVariant")
      fd.append("id", masterAccountId ?? "")
      fd.append("xId", editVariant._id)
      fd.append("category", data.category || "")
      fd.append("subCategory", data.subCategory || "")
      fd.append("brand", data.brand || "")
      fd.append("unit", data.unit || "")
      fd.append("ftb", data.ftb || "")
      fd.append("applicableTax", data.applicableTax || "none")
      fd.append("sellingPriceTaxType", data.sellingPriceTaxType || "inclusive")
      fd.append("sellingPrice", data.sellingPrice || "0")
      fd.append("discountType", data.discountType || "none")
      fd.append("discountValue", data.discountType === "none" ? "0" : (data.discountValue || "0"))
      fd.append("reorderPoint", data.reorderPoint || "0")
      fd.append("safetyStock", data.safetyStock || "0")
      fd.append("isUncertainCost", String(Boolean(data.isUncertainCost)))
      fd.append("nonPerishable", String(Boolean(data.nonPerishable)))
      const res = await fetch("/api/web/products", { method: "POST", body: fd })
      const json = await res.json()
      if (json.error || json.noResult) { alert(json.message || "Gagal mengubah item"); return }
      await loadItems()
      editVariantRef.current?.close()
      setEditVariant(null)
    } catch (e: any) { alert(e.message) } finally { setVariantSubmitting(false) }
  }

  function stockBadge(stock: number) {
    if (!stock || stock <= 0) return "bg-red-100 text-red-700 border border-red-200"
    if (stock <= 5) return "bg-amber-100 text-amber-700 border border-amber-200"
    return "bg-emerald-100 text-emerald-700 border border-emerald-200"
  }

  function taxLabel(tax: string) {
    if (tax === "ppn") return "PPN 11%"
    if (tax === "ppn12") return "PPN 12%"
    return "Tanpa pajak"
  }

  const inp = "text-black w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300"
  const inpB = "text-black w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
  const sel = `${inp} bg-white`
  const selB = `${inpB} bg-white`
  const lbl = "block text-sm font-semibold text-slate-600 mb-1"

  return (
    <>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-emerald-50 p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-slate-800 tracking-tight">Sales Items</h1>
            <p className="text-slate-500 text-sm mt-1">Kelola item barang untuk dijual / dipesan</p>
          </div>
          <button
            id="btn-add-variant"
            onClick={() => { addVariantForm.reset(EMPTY_FORM); addVariantRef.current?.showModal() }}
            className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 active:scale-95 transition-all text-white font-semibold px-5 py-2.5 rounded-xl shadow-lg shadow-emerald-200"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="size-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Tambah Item
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
            <p className="text-slate-400 text-xs font-semibold uppercase tracking-widest mb-1">Total Item</p>
            <p className="text-3xl font-bold text-slate-800">{variants.length}</p>
          </div>
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
            <p className="text-slate-400 text-xs font-semibold uppercase tracking-widest mb-1">Item Bersih</p>
            <p className="text-3xl font-bold text-emerald-600">{variants.filter((v) => (v.sellingPrice || 0) > 0).length}</p>
          </div>
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
            <p className="text-slate-400 text-xs font-semibold uppercase tracking-widest mb-1">Stok Habis</p>
            <p className="text-3xl font-bold text-amber-500">{variants.filter((v) => (v.remain ?? 0) <= 0).length}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <span className="text-slate-600 font-medium text-sm">{filteredVariants.length} item</span>
            <input
              type="search"
              placeholder="Cari nama item atau kode…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="text-black border border-slate-200 rounded-xl px-4 py-2 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-emerald-300"
            />
          </div>

          {variantLoading ? (
            <div className="flex justify-center items-center py-20">
              <span className="loading loading-spinner loading-lg text-emerald-600" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table w-full text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-3 text-left">Kode</th>
                    <th className="px-6 py-3 text-left">Kategori</th>
                    <th className="px-6 py-3 text-left">Sub Kategori</th>
                    <th className="px-6 py-3 text-left">Merek</th>
                    <th className="px-6 py-3 text-left">Satuan &amp; Konversi</th>
                    <th className="px-6 py-3 text-center">Tipe Modal</th>
                    <th className="px-6 py-3 text-right">Harga Jual Default</th>
                    <th className="px-6 py-3 text-center">Pajak</th>
                    <th className="px-6 py-3 text-center">Stok</th>
                    <th className="px-6 py-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {filteredVariants.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="text-center py-14 text-slate-400 text-sm">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="size-12 mx-auto mb-3 text-slate-300">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z" />
                        </svg>
                        <p className="font-medium">{search ? "Tidak ada item yang cocok" : "Belum ada item"}</p>
                        {!search && <p className="text-xs mt-1 text-slate-300">Klik &quot;Tambah Item&quot; untuk menambahkan item barang.</p>}
                      </td>
                    </tr>
                  ) : (
                    filteredVariants.map((v) => (
                      <tr key={v._id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4 font-mono text-slate-400 text-xs">{v.productId}</td>
                        <td className="px-6 py-4">
                          <span className="font-semibold text-slate-800">{v.category || "-"}</span>
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-slate-700">{v.subCategory || "-"}</span>
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-slate-700">{v.brand || "-"}</span>
                        </td>
                        <td className="px-6 py-4">
                          {v.unit ? (
                            <div>
                              <span className="text-xs font-semibold text-slate-700">{v.unit.name} ({v.unit.symbol})</span>
                              {v.ftb && (
                                <p className="text-xs text-slate-400 mt-0.5">
                                  Base: {v.ftb.name} ({v.ftb.symbol}) · ×{v.ftb.factorToBase}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">pcs</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-center">
                          {v.isUncertainCost ? (
                            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                              Non Cost Avg
                            </span>
                          ) : (
                            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Cost Avg
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right font-semibold text-slate-800">
                          Rp {Number(v.sellingPrice || 0).toLocaleString("id-ID")}
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className="text-xs text-slate-500">{taxLabel(v.applicableTax)}</span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className={`text-xs font-bold px-3 py-1 rounded-full ${stockBadge(v.remain ?? 0)}`}>
                            {v.remain ?? 0} {v.unit?.symbol || "pcs"}
                            {v.ftb ? ` (${(v.remain ?? 0) * v.ftb.factorToBase} ${v.ftb.symbol})` : ""}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <button
                            id={`btn-edit-variant-${v.productId}`}
                            onClick={() => openEditVariant(v)}
                            className="bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-xs px-3 py-1.5 rounded-lg transition-all"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ── Add Item Modal ────────────────────────────────────────────────── */}
      <dialog ref={addVariantRef} id="modal-add-variant" className="modal">
        <div className="modal-box rounded-2xl max-w-lg max-h-[90vh] overflow-y-auto p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-2">
            <div className="bg-emerald-100 text-emerald-700 p-2 rounded-xl">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="size-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-800">Tambah Item</h2>
              <p className="text-slate-400 text-xs">Item ini dapat dijual dan dipesan.</p>
            </div>
          </div>
          <form onSubmit={addVariantForm.handleSubmit(handleAddVariant)} className="flex flex-col gap-4 mt-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={lbl}>Kategori</label>
                <input id="input-variant-category" {...addVariantForm.register("category")} className={inp} placeholder="Kategori" />
              </div>
              <div>
                <label className={lbl}>Sub Kategori</label>
                <input id="input-variant-sub-category" {...addVariantForm.register("subCategory")} className={inp} placeholder="Sub Kategori" />
              </div>
              <div>
                <label className={lbl}>Merek</label>
                <input id="input-variant-brand" {...addVariantForm.register("brand")} className={inp} placeholder="Merek" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={lbl}>Unit <span className="text-red-500">*</span></label>
                <select
                  id="input-variant-unit"
                  {...addVariantForm.register("unit", { required: "Unit wajib dipilih." })}
                  className={sel}
                >
                  <option value="">Pilih Unit</option>
                  {predefinedUnits.map((unit) => (
                    <option key={unit._id} value={unit._id}>
                      {unit.name} ({unit.symbol})
                    </option>
                  ))}
                </select>
                {addVariantForm.formState.errors.unit && (
                  <p className="text-red-500 text-xs mt-1">{addVariantForm.formState.errors.unit.message}</p>
                )}
              </div>
              <div>
                <label className={lbl}>Factor to Base <span className="text-slate-400 font-normal">(opsional)</span></label>
                <select
                  id="input-variant-ftb"
                  {...addVariantForm.register("ftb")}
                  className={sel}
                >
                  <option value="">None</option>
                  {predefinedUnits.map((unit) => (
                    <option key={unit._id} value={unit._id}>
                      {unit.name} ({unit.symbol})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className={lbl}>Harga Jual Default <span className="text-red-500">*</span></label>
              <NumericFormat
                id="input-variant-price"
                onValueChange={(v) => addVariantForm.setValue("sellingPrice", v.value)}
                thousandSeparator="."
                decimalSeparator=","
                prefix="Rp "
                className={inp}
                placeholder="Rp 0"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={lbl}>Pajak Penjualan</label>
                <select id="input-variant-tax" {...addVariantForm.register("applicableTax")} className={sel}>
                  <option value="none">Tidak ada</option>
                  <option value="ppn">PPN 11%</option>
                  <option value="ppn12">PPN 12%</option>
                </select>
              </div>
              <div>
                <label className={lbl}>Tipe Harga Pajak</label>
                <select id="input-variant-tax-type" {...addVariantForm.register("sellingPriceTaxType")} className={sel}>
                  <option value="inclusive">Inclusive</option>
                  <option value="exclusive">Exclusive</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={lbl}>Tipe Diskon</label>
                <select id="input-variant-discount-type" {...addVariantForm.register("discountType")} className={sel}>
                  <option value="none">Tidak ada</option>
                  <option value="percent">Persen (%)</option>
                  <option value="fixed">Nominal (Rp)</option>
                </select>
              </div>
              <div>
                <label className={lbl}>Nilai Diskon</label>
                <input id="input-variant-discount-value" type="number" {...addVariantForm.register("discountValue")} className={inp} placeholder="0" min="0" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={lbl}>Reorder Point</label>
                <input id="input-variant-reorder-point" type="number" min="0" {...addVariantForm.register("reorderPoint")} className={inp} placeholder="0" />
              </div>
              <div>
                <label className={lbl}>Safety Stock</label>
                <input id="input-variant-safety-stock" type="number" min="0" {...addVariantForm.register("safetyStock")} className={inp} placeholder="0" />
              </div>
            </div>
            <div className="flex w-full items-center gap-4 p-3.5 rounded-xl border border-slate-200 bg-slate-50">
              <label className="flex flex-1 items-center gap-2.5 cursor-pointer">
                <input
                  id="input-variant-uncertain-cost"
                  type="checkbox"
                  {...addVariantForm.register("isUncertainCost")}
                  className="!h-4 !w-4 !min-w-4 shrink-0 appearance-auto accent-amber-500 cursor-pointer"
                />
                <span className="text-xs font-semibold text-slate-800">Non Avg cost</span>
              </label>
              <label className="flex flex-1 items-center gap-2.5 cursor-pointer">
                <input
                  id="input-variant-non-perishable"
                  type="checkbox"
                  {...addVariantForm.register("nonPerishable")}
                  className="!h-4 !w-4 !min-w-4 shrink-0 appearance-auto accent-amber-500 cursor-pointer"
                />
                <span className="text-xs font-semibold text-slate-800">Non Perishable</span>
              </label>
            </div>

            <div className="flex gap-3 pt-2">
              <button type="button" onClick={() => { addVariantRef.current?.close(); addVariantForm.reset(EMPTY_FORM) }} className="flex-1 border border-slate-200 text-slate-600 font-semibold rounded-xl py-2.5 hover:bg-slate-50 transition-colors text-sm">Batal</button>
              <button id="btn-submit-add-variant" type="submit" disabled={variantSubmitting} className="flex-1 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-semibold rounded-xl py-2.5 transition-colors text-sm shadow-lg shadow-emerald-200">
                {variantSubmitting ? <span className="loading loading-spinner loading-xs" /> : "Simpan Item"}
              </button>
            </div>
          </form>
        </div>
        <form method="dialog" className="modal-backdrop"><button>close</button></form>
      </dialog>

      {/* ── Edit Item Modal ───────────────────────────────────────────────── */}
      <dialog
        ref={editVariantRef}
        id="modal-edit-variant"
        className="modal"
      >
        <div className="modal-box max-w-2xl max-h-[90vh] !p-0 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
          <div className="px-6 py-5 border-b border-slate-100 bg-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-blue-50 text-blue-700">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.8" stroke="currentColor" className="size-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Z" />
                </svg>
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-800">Edit Item</h2>
                <p className="text-xs text-slate-400">Ubah informasi dan konfigurasi item</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => { editVariantRef.current?.close(); setEditVariant(null) }}
              className="btn btn-ghost btn-sm btn-circle text-slate-400"
              aria-label="Tutup"
            >
              ✕
            </button>
          </div>

          <form
            onSubmit={editVariantForm.handleSubmit(handleEditVariant)}
            className="flex flex-col flex-1 min-h-0"
          >
            <div className="overflow-y-auto px-6 py-5 space-y-6">
              <section>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Informasi Item</h3>
                  <span className="text-xs font-mono text-slate-400">{editVariant?.productId}</span>
                </div>
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className={lbl}>Kategori</label>
                    <input
                      id="input-edit-variant-category"
                      {...editVariantForm.register("category")}
                      className={inpB}
                      placeholder="Kategori"
                    />
                  </div>
                  <div>
                    <label className={lbl}>Sub Kategori</label>
                    <input
                      id="input-edit-variant-sub-category"
                      {...editVariantForm.register("subCategory")}
                      className={inpB}
                      placeholder="Sub Kategori"
                    />
                  </div>
                  <div>
                    <label className={lbl}>Merek</label>
                    <input
                      id="input-edit-variant-brand"
                      {...editVariantForm.register("brand")}
                      className={inpB}
                      placeholder="Merek"
                    />
                  </div>
                </div>
              </section>

              <section>
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Satuan &amp; Konversi</h3>
                <div className="p-4 rounded-xl border border-slate-200">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={lbl}>Unit <span className="text-red-500">*</span></label>
                      <select
                        id="input-edit-variant-unit"
                        {...editVariantForm.register("unit", { required: "Unit wajib dipilih." })}
                        className={selB}
                      >
                        <option value="">Pilih Unit</option>
                        {predefinedUnits.map((unit) => (
                          <option key={unit._id} value={unit._id}>
                            {unit.name} ({unit.symbol})
                          </option>
                        ))}
                      </select>
                      {editVariantForm.formState.errors.unit && (
                        <p className="text-red-500 text-xs mt-1">{editVariantForm.formState.errors.unit.message}</p>
                      )}
                    </div>
                    <div>
                      <label className={lbl}>Factor to Base <span className="text-slate-400 font-normal">(opsional)</span></label>
                      <select
                        id="input-edit-variant-ftb"
                        {...editVariantForm.register("ftb")}
                        className={selB}
                      >
                        <option value="">None</option>
                        {predefinedUnits.map((unit) => (
                          <option key={unit._id} value={unit._id}>
                            {unit.name} ({unit.symbol})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </section>

              <section>
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Harga &amp; Pajak</h3>
                <div className="p-4 rounded-xl border border-slate-200 space-y-4">
                  <div>
                    <label className={lbl}>Harga Jual Default <span className="text-red-500">*</span></label>
                    <NumericFormat
                      id="input-edit-variant-price"
                      value={editVariantForm.watch("sellingPrice")}
                      onValueChange={(v) => editVariantForm.setValue("sellingPrice", v.value)}
                      thousandSeparator="."
                      decimalSeparator=","
                      prefix="Rp "
                      className={inpB}
                      placeholder="Rp 0"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={lbl}>Pajak Penjualan</label>
                      <select
                        id="input-edit-variant-tax"
                        {...editVariantForm.register("applicableTax")}
                        className={selB}
                      >
                        <option value="none">Tidak ada</option>
                        <option value="ppn">PPN 11%</option>
                        <option value="ppn12">PPN 12%</option>
                      </select>
                    </div>
                    <div>
                      <label className={lbl}>Tipe Harga Pajak</label>
                      <select
                        id="input-edit-variant-tax-type"
                        {...editVariantForm.register("sellingPriceTaxType")}
                        className={selB}
                      >
                        <option value="inclusive">Harga sudah termasuk pajak</option>
                        <option value="exclusive">Harga belum termasuk pajak</option>
                      </select>
                    </div>
                  </div>
                </div>
              </section>

              <section>
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Pengaturan Diskon</h3>
                <div className="p-4 rounded-xl border border-slate-200">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={lbl}>Tipe Diskon</label>
                      <select
                        id="input-edit-variant-discount-type"
                        {...editVariantForm.register("discountType")}
                        className={selB}
                      >
                        <option value="none">Tidak ada diskon</option>
                        <option value="percent">Persentase (%)</option>
                        <option value="fixed">Nominal (Rp)</option>
                      </select>
                    </div>
                    <div>
                      <label className={lbl}>
                        Nilai Diskon
                        {editDiscountType === "percent" ? " (%)" : editDiscountType === "fixed" ? " (Rp)" : ""}
                      </label>
                      <input
                        id="input-edit-variant-discount-value"
                        type="number"
                        min="0"
                        step="any"
                        {...editVariantForm.register("discountValue")}
                        className={inpB}
                        placeholder="0"
                        disabled={editDiscountType === "none"}
                      />
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 mt-3">
                    {editDiscountType === "percent"
                      ? "Diskon dihitung berdasarkan persentase dari harga jual."
                      : editDiscountType === "fixed"
                        ? "Diskon menggunakan nominal tetap dalam Rupiah."
                        : "Item ini tidak memiliki konfigurasi diskon."}
                  </p>
                </div>
              </section>

              <section>
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Stok Minimum</h3>
                <div className="p-4 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={lbl}>Reorder Point</label>
                    <input
                      id="input-edit-variant-reorder-point"
                      type="number"
                      min="0"
                      {...editVariantForm.register("reorderPoint")}
                      className={inpB}
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className={lbl}>Safety Stock</label>
                    <input
                      id="input-edit-variant-safety-stock"
                      type="number"
                      min="0"
                      {...editVariantForm.register("safetyStock")}
                      className={inpB}
                      placeholder="0"
                    />
                  </div>
                </div>
              </section>

              <section>
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Metode Perhitungan Modal</h3>
                <div className="flex w-full items-center gap-4 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                  <label className="flex flex-1 items-center gap-3 cursor-pointer">
                    <input
                      id="input-edit-variant-uncertain-cost"
                      type="checkbox"
                      {...editVariantForm.register("isUncertainCost")}
                      className="!h-4 !w-4 !min-w-4 shrink-0 appearance-auto accent-amber-500 cursor-pointer"
                    />
                    <span className="text-sm font-semibold text-slate-800">Non Cost Avg</span>
                  </label>
                  <label className="flex flex-1 items-center gap-3 cursor-pointer">
                    <input
                      id="input-edit-variant-non-perishable"
                      type="checkbox"
                      {...editVariantForm.register("nonPerishable")}
                      className="!h-4 !w-4 !min-w-4 shrink-0 appearance-auto accent-amber-500 cursor-pointer"
                    />
                    <span className="text-sm font-semibold text-slate-800">Non Perishable</span>
                  </label>
                </div>
              </section>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-white flex flex-col-reverse sm:flex-row gap-3 shrink-0">
              <button
                type="button"
                onClick={() => { editVariantRef.current?.close(); setEditVariant(null) }}
                disabled={variantSubmitting}
                className="flex-1 border border-slate-200 text-slate-600 font-semibold rounded-xl py-3 hover:bg-slate-50 transition-colors text-sm disabled:opacity-50"
              >
                Batal
              </button>
              <button
                id="btn-submit-edit-variant"
                type="submit"
                disabled={variantSubmitting}
                className="flex-1 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-semibold rounded-xl py-3 transition-colors text-sm shadow-lg shadow-blue-200 flex items-center justify-center gap-2"
              >
                {variantSubmitting ? (
                  <>
                    <span className="loading loading-spinner loading-xs" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="size-4">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                    </svg>
                    Simpan Perubahan
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        <form method="dialog" className="modal-backdrop">
          <button onClick={() => setEditVariant(null)}>close</button>
        </form>
      </dialog>
    </>
  )
}
