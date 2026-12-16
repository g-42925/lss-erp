/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars, react-hooks/exhaustive-deps */
"use client"

import useAuth from "@/store/auth"
import useFetch from "@/hooks/useFetch"
import { useForm } from "react-hook-form"
import { useRef, useState, useEffect, useCallback, useMemo } from "react"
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

type SalesItem = {
  _id: string
  productId: string
  productName: string
  variantName: string
  category: string
  subCategory: string
  brand: string
  description: string
  image: string
  sellingPrice: number
  applicableTax: string
  sellingPriceTaxType: string
  discountType: string
  discountValue: number
  reorderPoint: number
  safetyStock: number
  isUncertainCost: boolean
  nonPerishable: boolean
  remain: number
  parentItem?: string | null
  unit?: PredefinedUnit | null
  ftb?: PredefinedUnit | null
}

type ItemFormData = {
  productName: string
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
  isUncertainCost: boolean
  nonPerishable: boolean
}

type VariantFormData = {
  variantName: string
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
  isUncertainCost: boolean
  nonPerishable: boolean
}

export default function SalesItemsPage() {
  const { masterAccountId } = useAuth()
  const router = useRouter()

  const [items, setItems] = useState<SalesItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [itemSubmitting, setItemSubmitting] = useState(false)
  const [variantSubmitting, setVariantSubmitting] = useState(false)
  const [variantTarget, setVariantTarget] = useState<SalesItem | null>(null)
  const [editTarget, setEditTarget] = useState<SalesItem | null>(null)
  const [predefinedUnits, setPredefinedUnits] = useState<PredefinedUnit[]>([])

  const addItemRef = useRef<HTMLDialogElement>(null)
  const addVariantRef = useRef<HTMLDialogElement>(null)
  const editVariantRef = useRef<HTMLDialogElement>(null)

  const inp = "text-black w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300"
  const inpB = "text-black w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
  const sel = `${inp} bg-white`
  const selB = `${inpB} bg-white`
  const lbl = "block text-sm font-semibold text-slate-600 mb-1"

  const addItemForm = useForm<ItemFormData>({
    defaultValues: {
      productName: "", category: "", subCategory: "", brand: "",
      unit: "", ftb: "",
      sellingPrice: "", applicableTax: "none", sellingPriceTaxType: "inclusive",
      discountType: "none", discountValue: "0",
      reorderPoint: "0", safetyStock: "0",
      isUncertainCost: false, nonPerishable: false,
    },
  })
  const addVariantForm = useForm<VariantFormData>({
    defaultValues: {
      variantName: "", category: "", subCategory: "", brand: "",
      unit: "", ftb: "",
      sellingPrice: "", applicableTax: "none", sellingPriceTaxType: "inclusive",
      discountType: "none", discountValue: "0",
      reorderPoint: "0", safetyStock: "0",
      isUncertainCost: false, nonPerishable: false,
    },
  })
  const editVariantForm = useForm<VariantFormData>()

  const getFn = useFetch<SalesItem[], any>({ url: "", method: "GET", onError: (m) => alert(m) })
  const getPredefinedUnits = useFetch<PredefinedUnit[], any>({ url: "/api/web/predefined-unit", method: "GET" })

  const itemDiscountType = addItemForm.watch("discountType")
  const variantDiscountType = addVariantForm.watch("discountType")
  const editDiscountType = editVariantForm.watch("discountType")

  const loadItems = useCallback(() => {
    if (!masterAccountId) return
    getFn.fn(`/api/web/products?id=${masterAccountId}&salesItems=1`, {}, (result) => {
      setItems(result ?? [])
      setLoading(false)
    })
  }, [masterAccountId])

  useEffect(() => {
    loadItems()
  }, [loadItems])

  useEffect(() => {
    getPredefinedUnits.fn("", {}, (result) => {
      setPredefinedUnits((result ?? []).filter((u) => u.isActive !== false))
    })
  }, [])

  // ── Pengelompokan: item induk beserta variannya ─────────────────────────────
  const parentItems = useMemo(
    () => items.filter((i) => !i.parentItem),
    [items],
  )
  const variantsOf = useCallback(
    (parentId: string) => items.filter((i) => i.parentItem === parentId),
    [items],
  )
  const filteredItems = useMemo(() => {
    if (!search.trim()) return parentItems
    const q = search.toLowerCase()
    return parentItems.filter((p) =>
      p.productName?.toLowerCase().includes(q) ||
      p.category?.toLowerCase().includes(q) ||
      p.subCategory?.toLowerCase().includes(q) ||
      p.brand?.toLowerCase().includes(q) ||
      variantsOf(p._id).some((v) => v.variantName?.toLowerCase().includes(q))
    )
  }, [parentItems, search, variantsOf])

  // ── Submit: tambah item ─────────────────────────────────────────────────────
  async function handleAddItem(data: ItemFormData) {
    setItemSubmitting(true)
    try {
      const fd = new FormData()
      fd.append("id", masterAccountId)
      fd.append("command", "addVariant")
      fd.append("productName", data.productName)
      fd.append("category", data.category)
      fd.append("subCategory", data.subCategory)
      fd.append("brand", data.brand)
      if (data.unit) fd.append("unit", data.unit)
      if (data.ftb) fd.append("ftb", data.ftb)
      fd.append("sellingPrice", data.sellingPrice || "0")
      fd.append("applicableTax", data.applicableTax)
      fd.append("sellingPriceTaxType", data.sellingPriceTaxType)
      fd.append("discountType", data.discountType)
      fd.append("discountValue", data.discountValue || "0")
      fd.append("reorderPoint", data.reorderPoint || "0")
      fd.append("safetyStock", data.safetyStock || "0")
      fd.append("isUncertainCost", String(data.isUncertainCost))
      fd.append("nonPerishable", String(data.nonPerishable))

      const res = await fetch("/api/web/products", { method: "POST", body: fd })
      const json = await res.json()
      if (json.error || json.noResult) { alert(json.message || "Gagal menambahkan item"); return }
      addItemRef.current?.close()
      addItemForm.reset()
      loadItems()
    } finally {
      setItemSubmitting(false)
    }
  }

  // ── Submit: tambah varian dari item induk ───────────────────────────────────
  async function handleAddVariant(data: VariantFormData) {
    if (!variantTarget) return
    setVariantSubmitting(true)
    try {
      const fd = new FormData()
      fd.append("id", masterAccountId)
      fd.append("command", "addVariant")
      fd.append("parentItemId", variantTarget._id)
      fd.append("variantName", data.variantName)
      if (data.category) fd.append("category", data.category)
      if (data.subCategory) fd.append("subCategory", data.subCategory)
      if (data.brand) fd.append("brand", data.brand)
      if (data.unit) fd.append("unit", data.unit)
      if (data.ftb) fd.append("ftb", data.ftb)
      fd.append("sellingPrice", data.sellingPrice || "0")
      fd.append("applicableTax", data.applicableTax)
      fd.append("sellingPriceTaxType", data.sellingPriceTaxType)
      fd.append("discountType", data.discountType)
      fd.append("discountValue", data.discountValue || "0")
      fd.append("reorderPoint", data.reorderPoint || "0")
      fd.append("safetyStock", data.safetyStock || "0")
      fd.append("isUncertainCost", String(data.isUncertainCost))
      fd.append("nonPerishable", String(data.nonPerishable))

      const res = await fetch("/api/web/products", { method: "POST", body: fd })
      const json = await res.json()
      if (json.error || json.noResult) { alert(json.message || "Gagal menambahkan varian"); return }
      addVariantRef.current?.close()
      setVariantTarget(null)
      addVariantForm.reset()
      loadItems()
    } finally {
      setVariantSubmitting(false)
    }
  }

  // ── Submit: ubah item / varian ──────────────────────────────────────────────
  async function handleEditVariant(data: VariantFormData) {
    if (!editTarget) return
    setVariantSubmitting(true)
    try {
      const fd = new FormData()
      fd.append("id", masterAccountId)
      fd.append("command", "updateVariant")
      fd.append("xId", editTarget._id)
      fd.append("variantName", data.variantName)
      fd.append("category", data.category)
      fd.append("subCategory", data.subCategory)
      fd.append("brand", data.brand)
      fd.append("productName", editTarget.parentItem ? "" : data.variantName)
      if (data.unit) fd.append("unit", data.unit)
      if (data.ftb) fd.append("ftb", data.ftb)
      fd.append("sellingPrice", data.sellingPrice || "0")
      fd.append("applicableTax", data.applicableTax)
      fd.append("sellingPriceTaxType", data.sellingPriceTaxType)
      fd.append("discountType", data.discountType)
      fd.append("discountValue", data.discountValue || "0")
      fd.append("reorderPoint", data.reorderPoint || "0")
      fd.append("safetyStock", data.safetyStock || "0")
      fd.append("isUncertainCost", String(data.isUncertainCost))
      fd.append("nonPerishable", String(data.nonPerishable))

      const res = await fetch("/api/web/products", { method: "POST", body: fd })
      const json = await res.json()
      if (json.error || json.noResult) { alert(json.message || "Gagal mengubah item"); return }
      editVariantRef.current?.close()
      setEditTarget(null)
      loadItems()
    } finally {
      setVariantSubmitting(false)
    }
  }

  function openAddVariant(item: SalesItem) {
    setVariantTarget(item)
    addVariantForm.reset({
      variantName: "", category: item.category || "", subCategory: item.subCategory || "", brand: item.brand || "",
      unit: item.unit?._id || "", ftb: item.ftb?._id || "",
      sellingPrice: "", applicableTax: item.applicableTax || "none", sellingPriceTaxType: item.sellingPriceTaxType || "inclusive",
      discountType: "none", discountValue: "0",
      reorderPoint: String(item.reorderPoint || 0), safetyStock: String(item.safetyStock || 0),
      isUncertainCost: item.isUncertainCost, nonPerishable: item.nonPerishable,
    })
    addVariantRef.current?.showModal()
  }

  function openEdit(target: SalesItem) {
    setEditTarget(target)
    editVariantForm.reset({
      variantName: target.parentItem ? (target.variantName || "") : (target.productName || ""),
      category: target.category || "", subCategory: target.subCategory || "", brand: target.brand || "",
      unit: target.unit?._id || "", ftb: target.ftb?._id || "",
      sellingPrice: String(target.sellingPrice || ""),
      applicableTax: target.applicableTax || "none", sellingPriceTaxType: target.sellingPriceTaxType || "inclusive",
      discountType: target.discountType || "none", discountValue: String(target.discountValue || "0"),
      reorderPoint: String(target.reorderPoint || 0), safetyStock: String(target.safetyStock || 0),
      isUncertainCost: target.isUncertainCost, nonPerishable: target.nonPerishable,
    })
    editVariantRef.current?.showModal()
  }

  const fmtRp = (v: any) => `Rp ${Number(v || 0).toLocaleString("id-ID")}`

  // ── Bentuk umum modal item / varian ─────────────────────────────────────────
  function UnitAndPriceSections({
    form, inpCls, selCls, discountTypeValue, idPrefix,
  }: {
    form: ReturnType<typeof useForm<ItemFormData>> | ReturnType<typeof useForm<VariantFormData>>
    inpCls: string
    selCls: string
    discountTypeValue: string
    idPrefix: string
  }) {
    const f = form as any
    return (
      <>
        <section>
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Satuan &amp; Konversi</h3>
          <div className="p-4 rounded-xl border border-slate-200">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={lbl}>Unit <span className="text-red-500">*</span></label>
                <select
                  id={`input-${idPrefix}-unit`}
                  {...f.register("unit", { required: "Unit wajib dipilih." })}
                  className={selCls}
                >
                  <option value="">Pilih Unit</option>
                  {predefinedUnits.map((unit) => (
                    <option key={unit._id} value={unit._id}>
                      {unit.name} ({unit.symbol})
                    </option>
                  ))}
                </select>
                {f.formState.errors.unit && (
                  <p className="text-red-500 text-xs mt-1">{f.formState.errors.unit.message}</p>
                )}
              </div>
              <div>
                <label className={lbl}>Factor to Base <span className="text-slate-400 font-normal">(opsional)</span></label>
                <select id={`input-${idPrefix}-ftb`} {...f.register("ftb")} className={selCls}>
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
                id={`input-${idPrefix}-price`}
                value={f.watch("sellingPrice")}
                onValueChange={(v: any) => f.setValue("sellingPrice", v.value)}
                thousandSeparator="."
                decimalSeparator=","
                prefix="Rp "
                className={inpCls}
                placeholder="Rp 0"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={lbl}>Pajak Penjualan</label>
                <select id={`input-${idPrefix}-tax`} {...f.register("applicableTax")} className={selCls}>
                  <option value="none">Tidak ada</option>
                  <option value="ppn">PPN 11%</option>
                  <option value="ppn12">PPN 12%</option>
                </select>
              </div>
              <div>
                <label className={lbl}>Tipe Harga Pajak</label>
                <select id={`input-${idPrefix}-tax-type`} {...f.register("sellingPriceTaxType")} className={selCls}>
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
                <select id={`input-${idPrefix}-discount-type`} {...f.register("discountType")} className={selCls}>
                  <option value="none">Tidak ada diskon</option>
                  <option value="percent">Persentase (%)</option>
                  <option value="fixed">Nominal (Rp)</option>
                </select>
              </div>
              <div>
                <label className={lbl}>
                  Nilai Diskon
                  {discountTypeValue === "percent" ? " (%)" : discountTypeValue === "fixed" ? " (Rp)" : ""}
                </label>
                <input
                  id={`input-${idPrefix}-discount-value`}
                  type="number"
                  min="0"
                  step="any"
                  {...f.register("discountValue")}
                  className={inpCls}
                  placeholder="0"
                  disabled={discountTypeValue === "none"}
                />
              </div>
            </div>
            <p className="text-xs text-slate-400 mt-3">
              {discountTypeValue === "percent"
                ? "Diskon dihitung berdasarkan persentase dari harga jual."
                : discountTypeValue === "fixed"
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
              <input id={`input-${idPrefix}-reorder-point`} type="number" min="0" {...f.register("reorderPoint")} className={inpCls} placeholder="0" />
            </div>
            <div>
              <label className={lbl}>Safety Stock</label>
              <input id={`input-${idPrefix}-safety-stock`} type="number" min="0" {...f.register("safetyStock")} className={inpCls} placeholder="0" />
            </div>
          </div>
        </section>

        <section>
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Metode Perhitungan Modal</h3>
          <div className="flex w-full items-center gap-4 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
            <label className="flex flex-1 items-center gap-3 cursor-pointer">
              <input
                id={`input-${idPrefix}-uncertain-cost`}
                type="checkbox"
                {...f.register("isUncertainCost")}
                className="!h-4 !w-4 !min-w-4 shrink-0 appearance-auto accent-amber-500 cursor-pointer"
              />
              <span className="text-sm font-semibold text-slate-800">Non Cost Avg</span>
            </label>
            <label className="flex flex-1 items-center gap-3 cursor-pointer">
              <input
                id={`input-${idPrefix}-non-perishable`}
                type="checkbox"
                {...f.register("nonPerishable")}
                className="!h-4 !w-4 !min-w-4 shrink-0 appearance-auto accent-amber-500 cursor-pointer"
              />
              <span className="text-sm font-semibold text-slate-800">Non Perishable</span>
            </label>
          </div>
        </section>
      </>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-extrabold text-slate-800 tracking-tight">Item Penjualan</h1>
            <p className="text-xs text-slate-400 mt-0.5">Kelola item penjualan beserta variannya</p>
          </div>
          <button
            id="btn-add-item"
            onClick={() => { addItemForm.reset(); addItemRef.current?.showModal() }}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl px-4 py-2.5 text-sm shadow-lg shadow-emerald-200 transition-colors flex items-center gap-2"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="size-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Tambah Item
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
        <div className="mb-4">
          <input
            id="input-search-items"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama item, kategori, atau varian..."
            className={inp}
          />
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-700">Daftar Item</h2>
            <span className="text-xs text-slate-400">{filteredItems.length} item</span>
          </div>

          {loading || getFn.loading ? (
            <div className="px-6 py-12 text-center text-sm text-slate-400">Memuat item...</div>
          ) : filteredItems.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-400">
              Belum ada item penjualan. Klik &quot;Tambah Item&quot; untuk membuat item pertama.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {filteredItems.map((item) => {
                const variants = variantsOf(item._id)
                return (
                  <li key={item._id} className="px-6 py-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800 truncate">{item.productName}</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {[item.category, item.subCategory, item.brand].filter(Boolean).join(" • ") || "Tanpa kategori"}
                          {item.unit ? ` • ${item.unit.symbol}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-sm font-semibold text-slate-700">{fmtRp(item.sellingPrice)}</span>
                        <button
                          id={`btn-edit-item-${item._id}`}
                          onClick={() => openEdit(item)}
                          className="border border-slate-200 text-slate-600 rounded-lg px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 transition-colors"
                        >
                          Edit
                        </button>
                        <button
                          id={`btn-add-variant-${item._id}`}
                          onClick={() => openAddVariant(item)}
                          className="border border-emerald-200 text-emerald-700 rounded-lg px-3 py-1.5 text-xs font-semibold hover:bg-emerald-50 transition-colors"
                        >
                          Tambah Varian
                        </button>
                        <button
                          id={`btn-quotation-${item._id}`}
                          onClick={() => router.push(`/sales/goods-quotation?itemId=${item._id}`)}
                          className="bg-blue-700 hover:bg-blue-800 text-white rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors"
                        >
                          Buat Quotation
                        </button>
                      </div>
                    </div>

                    {variants.length > 0 && (
                      <ul className="mt-3 ml-0 sm:ml-4 space-y-1.5">
                        {variants.map((v) => (
                          <li key={v._id} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 border border-slate-100 px-3 py-2">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-700 truncate">
                                {v.variantName || v.productName}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {fmtRp(v.sellingPrice)}
                                {v.unit ? ` • ${v.unit.symbol}` : ""}
                              </p>
                            </div>
                            <button
                              id={`btn-edit-variant-${v._id}`}
                              onClick={() => openEdit(v)}
                              className="border border-slate-200 text-slate-600 rounded-lg px-2.5 py-1 text-[11px] font-semibold hover:bg-white transition-colors shrink-0"
                            >
                              Edit
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </main>

      {/* ── Modal: Tambah Item ──────────────────────────────────────────────── */}
      <dialog ref={addItemRef} className="modal">
        <div className="modal-box max-w-2xl bg-white p-0">
          <form onSubmit={addItemForm.handleSubmit(handleAddItem)} className="flex flex-col max-h-[85vh]">
            <div className="px-6 py-4 border-b border-slate-100">
              <h3 className="font-bold text-lg text-slate-800">Tambah Item Penjualan</h3>
            </div>

            <div className="px-6 py-5 space-y-6 overflow-y-auto">
              <section>
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Informasi Item</h3>
                <div className="p-4 rounded-xl border border-slate-200 space-y-4">
                  <div>
                    <label className={lbl}>Nama Item <span className="text-red-500">*</span></label>
                    <input
                      id="input-item-name"
                      {...addItemForm.register("productName", { required: "Nama item wajib diisi." })}
                      className={inp}
                      placeholder="Nama item"
                    />
                    {addItemForm.formState.errors.productName && (
                      <p className="text-red-500 text-xs mt-1">Nama item wajib diisi.</p>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className={lbl}>Kategori</label>
                      <input id="input-item-category" {...addItemForm.register("category")} className={inp} placeholder="Kategori" />
                    </div>
                    <div>
                      <label className={lbl}>Sub Kategori</label>
                      <input id="input-item-sub-category" {...addItemForm.register("subCategory")} className={inp} placeholder="Sub Kategori" />
                    </div>
                    <div>
                      <label className={lbl}>Merek</label>
                      <input id="input-item-brand" {...addItemForm.register("brand")} className={inp} placeholder="Merek" />
                    </div>
                  </div>
                </div>
              </section>

              <UnitAndPriceSections form={addItemForm} inpCls={inp} selCls={sel} discountTypeValue={itemDiscountType} idPrefix="item" />
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-white flex flex-col-reverse sm:flex-row gap-3 shrink-0">
              <button
                type="button"
                onClick={() => addItemRef.current?.close()}
                disabled={itemSubmitting}
                className="flex-1 border border-slate-200 text-slate-600 font-semibold rounded-xl py-3 hover:bg-slate-50 transition-colors text-sm disabled:opacity-50"
              >
                Batal
              </button>
              <button
                id="btn-submit-item"
                type="submit"
                disabled={itemSubmitting}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold rounded-xl py-3 transition-colors text-sm shadow-lg shadow-emerald-200 flex items-center justify-center gap-2"
              >
                {itemSubmitting ? (
                  <>
                    <span className="loading loading-spinner loading-xs" />
                    Menyimpan...
                  </>
                ) : (
                  "Simpan Item"
                )}
              </button>
            </div>
          </form>
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>close</button>
        </form>
      </dialog>

      {/* ── Modal: Tambah Varian ────────────────────────────────────────────── */}
      <dialog ref={addVariantRef} className="modal">
        <div className="modal-box max-w-2xl bg-white p-0">
          <form onSubmit={addVariantForm.handleSubmit(handleAddVariant)} className="flex flex-col max-h-[85vh]">
            <div className="px-6 py-4 border-b border-slate-100">
              <h3 className="font-bold text-lg text-slate-800">Tambah Varian</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Varian untuk item: <span className="font-semibold text-slate-600">{variantTarget?.productName}</span>
              </p>
            </div>

            <div className="px-6 py-5 space-y-6 overflow-y-auto">
              <section>
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Informasi Varian</h3>
                <div className="p-4 rounded-xl border border-slate-200 space-y-4">
                  <div>
                    <label className={lbl}>Nama Varian <span className="text-red-500">*</span></label>
                    <input
                      id="input-variant-name"
                      {...addVariantForm.register("variantName", { required: "Nama varian wajib diisi." })}
                      className={inpB}
                      placeholder="Contoh: Merah, Ukuran L"
                    />
                    {addVariantForm.formState.errors.variantName && (
                      <p className="text-red-500 text-xs mt-1">Nama varian wajib diisi.</p>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className={lbl}>Kategori</label>
                      <input id="input-variant-category" {...addVariantForm.register("category")} className={inpB} placeholder="Kategori" />
                    </div>
                    <div>
                      <label className={lbl}>Sub Kategori</label>
                      <input id="input-variant-sub-category" {...addVariantForm.register("subCategory")} className={inpB} placeholder="Sub Kategori" />
                    </div>
                    <div>
                      <label className={lbl}>Merek</label>
                      <input id="input-variant-brand" {...addVariantForm.register("brand")} className={inpB} placeholder="Merek" />
                    </div>
                  </div>
                </div>
              </section>

              <UnitAndPriceSections form={addVariantForm} inpCls={inpB} selCls={selB} discountTypeValue={variantDiscountType} idPrefix="variant" />
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-white flex flex-col-reverse sm:flex-row gap-3 shrink-0">
              <button
                type="button"
                onClick={() => { addVariantRef.current?.close(); setVariantTarget(null) }}
                disabled={variantSubmitting}
                className="flex-1 border border-slate-200 text-slate-600 font-semibold rounded-xl py-3 hover:bg-slate-50 transition-colors text-sm disabled:opacity-50"
              >
                Batal
              </button>
              <button
                id="btn-submit-variant"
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
                  "Tambah Varian"
                )}
              </button>
            </div>
          </form>
        </div>
        <form method="dialog" className="modal-backdrop">
          <button onClick={() => setVariantTarget(null)}>close</button>
        </form>
      </dialog>

      {/* ── Modal: Edit Item / Varian ───────────────────────────────────────── */}
      <dialog ref={editVariantRef} className="modal">
        <div className="modal-box max-w-2xl bg-white p-0">
          <form onSubmit={editVariantForm.handleSubmit(handleEditVariant)} className="flex flex-col max-h-[85vh]">
            <div className="px-6 py-4 border-b border-slate-100">
              <h3 className="font-bold text-lg text-slate-800">
                {editTarget?.parentItem ? "Ubah Varian" : "Ubah Item"}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {editTarget?.parentItem
                  ? <>Bagian dari item: <span className="font-semibold text-slate-600">{editTarget?.productName?.split(" - ")[0]}</span></>
                  : "Perubahan nama item juga diterapkan pada nama variannya."}
              </p>
            </div>

            <div className="px-6 py-5 space-y-6 overflow-y-auto">
              <section>
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">
                  {editTarget?.parentItem ? "Informasi Varian" : "Informasi Item"}
                </h3>
                <div className="p-4 rounded-xl border border-slate-200 space-y-4">
                  <div>
                    <label className={lbl}>
                      {editTarget?.parentItem ? "Nama Varian" : "Nama Item"} <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="input-edit-variant-name"
                      {...editVariantForm.register("variantName", { required: "Nama wajib diisi." })}
                      className={inpB}
                      placeholder={editTarget?.parentItem ? "Nama varian" : "Nama item"}
                    />
                    {editVariantForm.formState.errors.variantName && (
                      <p className="text-red-500 text-xs mt-1">{editVariantForm.formState.errors.variantName.message}</p>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className={lbl}>Kategori</label>
                      <input id="input-edit-variant-category" {...editVariantForm.register("category")} className={inpB} placeholder="Kategori" />
                    </div>
                    <div>
                      <label className={lbl}>Sub Kategori</label>
                      <input id="input-edit-variant-sub-category" {...editVariantForm.register("subCategory")} className={inpB} placeholder="Sub Kategori" />
                    </div>
                    <div>
                      <label className={lbl}>Merek</label>
                      <input id="input-edit-variant-brand" {...editVariantForm.register("brand")} className={inpB} placeholder="Merek" />
                    </div>
                  </div>
                </div>
              </section>

              <UnitAndPriceSections form={editVariantForm} inpCls={inpB} selCls={selB} discountTypeValue={editDiscountType} idPrefix="edit-variant" />
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-white flex flex-col-reverse sm:flex-row gap-3 shrink-0">
              <button
                type="button"
                onClick={() => { editVariantRef.current?.close(); setEditTarget(null) }}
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
                  "Simpan Perubahan"
                )}
              </button>
            </div>
          </form>
        </div>
        <form method="dialog" className="modal-backdrop">
          <button onClick={() => setEditTarget(null)}>close</button>
        </form>
      </dialog>
    </div>
  )
}
