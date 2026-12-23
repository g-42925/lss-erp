
/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars, react-hooks/exhaustive-deps */
"use client"

import useAuth from "@/store/auth"
import useFetch from "@/hooks/useFetch"
import CreatableSelect from "react-select/creatable"

import { useForm, Controller } from "react-hook-form"
import { useRef, useState, useEffect } from "react"
import { useRouter } from "next/navigation"

type Unit = {
  _id: string
  name: string
  symbol: string
  category: string
  isActive: boolean
  factorToBase: number
}

type InvItem = {
  _id: string
  itemCode: string
  name: string
  unit: Unit
  ftb?: Unit | null
  category: string
  itemType: string
  currentStock: number
  createdAt: string
}

type ItemForm = {
  name: string
  unit: string
  ftb?: string
  category: string
  itemType: string
}

export default function InvItemsPage() {
  const loggedIn = useAuth((s) => s.loggedIn)
  const masterAccountId = useAuth((s) => s.masterAccountId)
  const hasHydrated = useAuth((s) => s._hasHydrated)
  const router = useRouter()

  const addRef = useRef<HTMLDialogElement>(null)
  const editRef = useRef<HTMLDialogElement>(null)
  const editTypeRef = useRef<HTMLDialogElement>(null)
  const useModalRef = useRef<HTMLDialogElement>(null)

  const [items, setItems] = useState<InvItem[]>([])
  const [search, setSearch] = useState("")
  const [selectedType, setSelectedType] = useState("all")

  const [selectedItem, setSelectedItem] = useState<InvItem | null>(null)
  const [editItem, setEditItem] = useState<InvItem | null>(null)
  const [editingType, setEditingType] = useState<{ oldType: string; newType: string }>({
    oldType: "",
    newType: "",
  })

  const [predefinedUnits, setPredefinedUnits] = useState<any[]>([])

  const addForm = useForm<ItemForm>()
  const editForm = useForm<ItemForm>()
  const useFormRef = useForm<{ qty: number; note: string }>()

  // ── Fetch ───────────────────────────────────────────────────────────────

  const getFn = useFetch<InvItem[], any>({
    url: `/api/web/inv-items?id=${masterAccountId}`,
    method: "GET",
    onError: (m) => alert(m),
  })

  const getPredefinedUnits = useFetch<any[], any>({
    url: `/api/web/predefined-unit`,
    method: "GET",
    onError: (m) => alert(m),
  })

  const postFn = useFetch<InvItem, any>({
    url: `/api/web/inv-items`,
    method: "POST",
    onError: (m) => alert(m),
  })

  const putFn = useFetch<InvItem, any>({
    url: `/api/web/inv-items`,
    method: "PUT",
    onError: (m) => alert(m),
  })

  const patchTypeFn = useFetch<{ oldType: string; newType: string }, any>({
    url: `/api/web/inv-items`,
    method: "PATCH",
    onError: (m) => alert(m),
  })

  const useFn = useFetch<any, any>({
    url: `/api/web/inv-usage`,
    method: "POST",
    onError: (m) => alert(m),
  })

  useEffect(() => {
    if (!hasHydrated || !masterAccountId) return

    getFn.fn(`/api/web/inv-items?id=${masterAccountId}`, {}, (result) => {
      setItems(result)
    })

    getPredefinedUnits.fn("", {}, (result) => {
      setPredefinedUnits(result)
    })
  }, [hasHydrated, masterAccountId])

  // ── Helpers ─────────────────────────────────────────────────────────────

  const itemTypeOptions = Array.from(
    new Set(
      items
        .map(item => item.itemType?.trim())
        .filter((type): type is string => Boolean(type))
    )
  ).map(type => ({
    value: type,
    label: type,
    count: items.filter(item => item.itemType?.trim() === type).length,
  }))

  const filtered = items.filter((item) => {
    const keyword = search.trim().toLowerCase()

    const matchesSearch = !keyword ||
      item.name.toLowerCase().includes(keyword) ||
      item.category?.toLowerCase().includes(keyword) ||
      item.itemCode.toLowerCase().includes(keyword)

    const matchesType = selectedType === "all" ||
      item.itemType?.trim() === selectedType

    return matchesSearch && matchesType
  })

  const stockBadgeClass = (stock: number) =>
    stock === 0
      ? "badge badge-error badge-sm text-white"
      : stock <= 5
        ? "badge badge-warning badge-sm"
        : "badge badge-success badge-sm text-white"

  // ── Add Item ────────────────────────────────────────────────────────────

  async function handleAdd(data: ItemForm) {
    await postFn.fn("", JSON.stringify({
      id: masterAccountId,
      ...data,
    }), (result) => {
      setItems(prev => [result, ...prev])
      addForm.reset()
      addRef.current?.close()
    })
  }

  // ── Edit Item ───────────────────────────────────────────────────────────

  function openEdit(item: InvItem) {
    setEditItem(item)

    editForm.reset({
      name: item.name,
      unit: item.unit?._id ?? "",
      category: item.category ?? "",
      ftb: item.ftb?._id ?? "",
      itemType: item.itemType ?? "",
    })

    editRef.current?.showModal()
  }

  function openEditType(typeToEdit: string) {
    setEditingType({
      oldType: typeToEdit,
      newType: typeToEdit,
    })
    editTypeRef.current?.showModal()
  }

  async function handleUpdateType(e: React.FormEvent) {
    e.preventDefault()
    const { oldType, newType } = editingType
    const trimmedOld = oldType.trim()
    const trimmedNew = newType.trim()

    if (!trimmedOld || !trimmedNew) {
      alert("Tipe tidak boleh kosong.")
      return
    }

    if (trimmedOld === trimmedNew) {
      editTypeRef.current?.close()
      return
    }

    await patchTypeFn.fn(
      "",
      JSON.stringify({
        id: masterAccountId,
        oldType: trimmedOld,
        newType: trimmedNew,
      }),
      () => {
        // Semua entity lain yang bertype sama ikut berubah
        setItems(prev =>
          prev.map(item =>
            item.itemType?.trim() === trimmedOld
              ? { ...item, itemType: trimmedNew }
              : item
          )
        )

        if (selectedType === trimmedOld) {
          setSelectedType(trimmedNew)
        }

        editTypeRef.current?.close()
        setEditingType({ oldType: "", newType: "" })
      }
    )
  }

  async function handleEdit(data: ItemForm) {
    if (!editItem) return

    const oldType = editItem.itemType?.trim()
    const newType = data.itemType?.trim()

    await putFn.fn("", JSON.stringify({
      id: masterAccountId,
      itemId: editItem._id,
      ...data,
    }), (result) => {
      setItems(prev =>
        prev.map(item => {
          if (item._id === editItem._id) {
            return result
          }
          // Semua entity lain yang bertype sama ikut berubah
          if (oldType && newType && oldType !== newType && item.itemType?.trim() === oldType) {
            return { ...item, itemType: newType }
          }
          return item
        })
      )

      if (selectedType === oldType && oldType !== newType && newType) {
        setSelectedType(newType)
      }

      editForm.reset()
      editRef.current?.close()
      setEditItem(null)
    })
  }

  // ── Stock Out ───────────────────────────────────────────────────────────

  async function handleUse(data: { qty: number; note: string }) {
    if (!selectedItem) return

    const fStock = selectedItem.ftb
      ? (
        selectedItem.currentStock * selectedItem.ftb.factorToBase - data.qty
      ) / selectedItem.ftb.factorToBase
      : selectedItem.currentStock - data.qty

    if (data.qty <= 0 || fStock < 0) {
      alert("Insufficient stock.")
      return
    }

    const param = JSON.stringify({
      id: masterAccountId,
      itemId: selectedItem._id,
      fStock,
      ...data,
    })

    await useFn.fn("", param, () => {
      setItems(prev =>
        prev.map(item =>
          item._id === selectedItem._id
            ? { ...item, currentStock: fStock }
            : item
        )
      )

      useFormRef.reset()
      useModalRef.current?.close()
      setSelectedItem(null)
    })
  }

  if (!hasHydrated) return null

  if (!loggedIn) {
    router.push("/login")
    return null
  }

  // ── Render ──────────────────────────────────────────────────────────────

  return (
    <>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-6">

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-slate-800 tracking-tight">
              Inventory Items
            </h1>
            <p className="text-slate-500 text-sm mt-1">
              Internal-use item master — office supplies, maintenance goods, etc.
            </p>
          </div>

          <button
            id="btn-add-item"
            onClick={() => addRef.current?.showModal()}
            className="flex items-center gap-2 bg-blue-700 hover:bg-blue-800 active:scale-95 transition-all text-white font-semibold px-5 py-2.5 rounded-xl shadow-lg shadow-blue-200"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="size-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Add Item
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
            <p className="text-slate-400 text-xs font-semibold uppercase tracking-widest mb-1">
              Total Items
            </p>
            <p className="text-3xl font-bold text-slate-800">
              {items.length}
            </p>
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
            <p className="text-slate-400 text-xs font-semibold uppercase tracking-widest mb-1">
              Out of Stock
            </p>
            <p className="text-3xl font-bold text-red-500">
              {items.filter(item => item.currentStock === 0).length}
            </p>
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
            <p className="text-slate-400 text-xs font-semibold uppercase tracking-widest mb-1">
              Low Stock (≤5)
            </p>
            <p className="text-3xl font-bold text-amber-500">
              {items.filter(item => item.currentStock > 0 && item.currentStock <= 5).length}
            </p>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">

          {/* Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-6 py-4 border-b border-slate-100">
            <span className="text-slate-600 font-medium text-sm">
              {filtered.length} item{filtered.length !== 1 ? "s" : ""}
            </span>

            <input
              type="search"
              placeholder="Search name, category, code…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="text-black border border-slate-200 rounded-xl px-4 py-2 text-sm w-full sm:w-64 focus:outline-none focus:ring-2 focus:ring-blue-300"
            />
          </div>

          {/* Item Type Filters */}
          <div className="flex flex-wrap items-center gap-2 px-6 py-4 border-b border-slate-100">
            <button
              onClick={() => setSelectedType("all")}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${selectedType === "all"
                  ? "bg-blue-700 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
            >
              All ({items.length})
            </button>

            {itemTypeOptions.map(type => (
              <div
                key={type.value}
                className={`inline-flex items-center rounded-full text-xs font-semibold transition-colors ${selectedType === type.value
                    ? "bg-blue-700 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
              >
                <button
                  onClick={() => setSelectedType(type.value)}
                  className="pl-3 pr-1.5 py-1.5"
                >
                  {type.label} ({type.count})
                </button>
                <button
                  title={`Edit tipe "${type.value}"`}
                  onClick={(e) => {
                    e.stopPropagation()
                    openEditType(type.value)
                  }}
                  className={`pr-2.5 pl-1 py-1.5 transition-colors ${selectedType === type.value
                      ? "text-blue-200 hover:text-white"
                      : "text-slate-400 hover:text-blue-600"
                    }`}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5">
                    <path d="m5.433 13.917 1.262-3.155A4 4 0 0 1 7.58 9.42l6.92-6.918a2.121 2.121 0 0 1 3 3l-6.92 6.918c-.383.383-.84.685-1.343.886l-3.154 1.262a.5.5 0 0 1-.65-.65Z" />
                    <path d="M3.5 5.75c0-.69.56-1.25 1.25-1.25H10A.75.75 0 0 0 10 3H4.75A2.75 2.75 0 0 0 2 5.75v9.5A2.75 2.75 0 0 0 4.75 18h9.5A2.75 2.75 0 0 0 17 15.25V10a.75.75 0 0 0-1.5 0v5.25c0 .69-.56 1.25-1.25 1.25h-9.5c-.69 0-1.25-.56-1.25-1.25v-9.5Z" />
                  </svg>
                </button>
              </div>
            ))}
          </div>

          {/* Table Content */}
          {getFn.loading ? (
            <div className="flex justify-center items-center py-20">
              <span className="loading loading-spinner loading-lg text-blue-600" />
            </div>
          ) : getFn.error || getFn.noResult ? (
            <div className="text-center py-16 text-slate-400">
              <p className="font-medium">
                {getFn.message || "No items found"}
              </p>
              <p className="text-xs mt-1 text-slate-300">
                Add your first inventory item using the button above.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table w-full text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-3 text-left">Code</th>
                    <th className="px-6 py-3 text-left">Name</th>
                    <th className="px-6 py-3 text-left">Category</th>
                    <th className="px-6 py-3 text-left">Unit</th>
                    <th className="px-6 py-3 text-center">Current Stock</th>
                    <th className="px-6 py-3 text-left">Added</th>
                    <th className="px-6 py-3 text-center">Type</th>
                    <th className="px-6 py-3 text-center">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-50">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center py-10 text-slate-400 text-sm">
                        No items match your filter.
                      </td>
                    </tr>
                  ) : (
                    filtered.map(item => (
                      <tr key={item._id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4 font-mono text-slate-400 text-xs">
                          {item.itemCode}
                        </td>

                        <td className="px-6 py-4 font-semibold text-slate-800">
                          {item.name}
                        </td>

                        <td className="px-6 py-4">
                          {item.category ? (
                            <span className="bg-blue-50 text-blue-700 text-xs font-medium px-2.5 py-1 rounded-full">
                              {item.category}
                            </span>
                          ) : (
                            <span className="text-slate-300 text-xs">—</span>
                          )}
                        </td>

                        <td className="px-6 py-4 text-slate-500">
                          {item.unit?.symbol}
                        </td>

                        <td className="px-6 py-4 text-center">
                          <span className={`${stockBadgeClass(item.currentStock)} font-bold text-sm px-3 py-1 rounded-full`}>
                            {item.currentStock}
                            {item.ftb && (
                              <> ({item.currentStock * item.ftb.factorToBase} {item.ftb.symbol})</>
                            )}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-slate-400 text-xs">
                          {new Date(item.createdAt).toLocaleDateString("id-ID")}
                        </td>

                        <td className="px-6 py-4 text-center">
                          {item.itemType ? (
                            <button
                              type="button"
                              onClick={() => openEditType(item.itemType)}
                              title={`Edit tipe "${item.itemType}" (semua entity lain bertipe sama ikut berubah)`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 transition-colors group cursor-pointer"
                            >
                              <span>{item.itemType}</span>
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 20 20"
                                fill="currentColor"
                                className="w-3 h-3 text-slate-400 group-hover:text-blue-600 transition-colors"
                              >
                                <path d="m5.433 13.917 1.262-3.155A4 4 0 0 1 7.58 9.42l6.92-6.918a2.121 2.121 0 0 1 3 3l-6.92 6.918c-.383.383-.84.685-1.343.886l-3.154 1.262a.5.5 0 0 1-.65-.65Z" />
                                <path d="M3.5 5.75c0-.69.56-1.25 1.25-1.25H10A.75.75 0 0 0 10 3H4.75A2.75 2.75 0 0 0 2 5.75v9.5A2.75 2.75 0 0 0 4.75 18h9.5A2.75 2.75 0 0 0 17 15.25V10a.75.75 0 0 0-1.5 0v5.25c0 .69-.56 1.25-1.25 1.25h-9.5c-.69 0-1.25-.56-1.25-1.25v-9.5Z" />
                              </svg>
                            </button>
                          ) : (
                            <span className="text-slate-300 text-xs">—</span>
                          )}
                        </td>

                        <td className="px-6 py-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              id={`btn-edit-${item.itemCode}`}
                              onClick={() => openEdit(item)}
                              className="bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-xs px-3 py-1.5 rounded-lg transition-all"
                            >
                              Edit
                            </button>

                            <button
                              id={`btn-use-${item.itemCode}`}
                              onClick={() => {
                                setSelectedItem(item)
                                useModalRef.current?.showModal()
                              }}
                              disabled={item.currentStock <= 0}
                              className="bg-slate-100 hover:bg-slate-200 disabled:opacity-30 text-slate-600 font-semibold text-xs px-3 py-1.5 rounded-lg transition-all"
                            >
                              Stock out
                            </button>
                          </div>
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

      {/* Add Item Modal */}
      <dialog ref={addRef} id="modal-add-item" className="modal">
        <div className="modal-box rounded-2xl max-w-md p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="bg-blue-100 text-blue-700 p-2 rounded-xl">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="size-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621.504-1.125 1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-800">Add New Item</h2>
              <p className="text-slate-400 text-xs">
                Initial stock will be 0. Use Procurement Logs to add stock.
              </p>
            </div>
          </div>

          <form onSubmit={addForm.handleSubmit(handleAdd)} className="flex flex-col gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1">
                Item Name <span className="text-red-500">*</span>
              </label>
              <input
                id="input-item-name"
                {...addForm.register("name", { required: true })}
                className="text-black w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
                placeholder="e.g. A4 Paper, Marker Pen, Cleaning Fluid"
              />
              {addForm.formState.errors.name && (
                <p className="text-red-500 text-xs mt-1">Name is required.</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1">
                Unit <span className="text-red-500">*</span>
              </label>
              <select
                id="input-item-unit"
                {...addForm.register("unit", { required: true })}
                className="text-black w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
              >
                <option value="">Select Unit</option>
                {predefinedUnits.map(unit => (
                  <option key={unit._id} value={unit._id}>
                    {unit.name} ({unit.symbol})
                  </option>
                ))}
              </select>
              {addForm.formState.errors.unit && (
                <p className="text-red-500 text-xs mt-1">Unit is required.</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1">
                Factor to Base <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <select
                id="input-item-factor-to-base"
                {...addForm.register("ftb")}
                className="text-black w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
              >
                <option value="">None</option>
                {predefinedUnits.map(unit => (
                  <option key={unit._id} value={unit._id}>
                    {unit.name} ({unit.symbol})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1">
                Type <span className="text-red-500">*</span>
              </label>

              <Controller
                name="itemType"
                control={addForm.control}
                rules={{ required: "Item type is required." }}
                render={({ field }) => (
                  <CreatableSelect
                    instanceId="input-item-type"
                    options={itemTypeOptions}
                    value={field.value ? { value: field.value, label: field.value } : null}
                    onChange={option => field.onChange(option?.value ?? "")}
                    onBlur={field.onBlur}
                    placeholder="Select or create a type..."
                    formatCreateLabel={input => `Create "${input}"`}
                    noOptionsMessage={() => "No existing type found"}
                    isClearable
                    styles={selectStyles}
                  />
                )}
              />

              {addForm.formState.errors.itemType && (
                <p className="text-red-500 text-xs mt-1">
                  {addForm.formState.errors.itemType.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1">
                Category <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="input-item-category"
                {...addForm.register("category")}
                className="text-black w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
                placeholder="e.g. Office Supplies, Maintenance, Cleaning"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  addRef.current?.close()
                  addForm.reset()
                }}
                className="flex-1 border border-slate-200 text-slate-600 font-semibold rounded-xl py-2.5 hover:bg-slate-50 transition-colors text-sm"
              >
                Cancel
              </button>

              <button
                id="btn-submit-add-item"
                type="submit"
                disabled={postFn.loading}
                className="flex-1 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-semibold rounded-xl py-2.5 transition-colors text-sm shadow-lg shadow-blue-200"
              >
                {postFn.loading ? <span className="loading loading-spinner loading-xs" /> : "Save Item"}
              </button>
            </div>
          </form>
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>close</button>
        </form>
      </dialog>

      {/* Stock Out Modal */}
      <dialog ref={useModalRef} id="modal-use-item" className="modal">
        <div className="modal-box rounded-2xl max-w-md p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="bg-amber-100 text-amber-700 p-2 rounded-xl">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="size-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 16.875h3.375m0 0h3.375m-3.375 0V13.5m0 3.375v3.375M6.75 6.75h2.25v2.25H6.75V6.75zm3 0h2.25v2.25h-2.25V6.75zm3 0h2.25v2.25h-2.25V6.75zm-6 3h2.25v2.25H6.75v-2.25zm3 0h2.25v2.25h-2.25v-2.25zm3 0h2.25v2.25h-2.25v-2.25zm-6 3h2.25v2.25H6.75v-2.25zm3 0h2.25v2.25h-2.25v-2.25z" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-800">Use Item</h2>
              <p className="text-slate-400 text-xs">
                Decrement stock for {selectedItem?.name}.
              </p>
            </div>
          </div>

          <form onSubmit={useFormRef.handleSubmit(handleUse)} className="flex flex-col gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1">
                Quantity to Use <span className="text-red-500">*</span>
              </label>

              <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 mb-2">
                <p className="text-xs text-blue-700">
                  Stock usage must be in {selectedItem?.ftb?.symbol ?? selectedItem?.unit?.symbol}
                </p>
              </div>

              <input
                id="input-use-qty"
                type="number"
                step="any"
                min="0.000001"
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-black text-sm"
                placeholder="Enter quantity in base unit"
                {...useFormRef.register("qty", {
                  required: true,
                  min: 0.000001,
                  valueAsNumber: true,
                  max: selectedItem?.currentStock
                    ? selectedItem.currentStock * (selectedItem.ftb?.factorToBase ?? 1)
                    : undefined,
                })}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1">
                Note / Reason <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <textarea
                id="input-use-note"
                {...useFormRef.register("note")}
                className="w-full text-black border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300 h-24 resize-none"
                placeholder="What is this item being used for?"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  useModalRef.current?.close()
                  useFormRef.reset()
                  setSelectedItem(null)
                }}
                className="flex-1 border border-slate-200 text-slate-600 font-semibold rounded-xl py-2.5 hover:bg-slate-50 transition-colors text-sm"
              >
                Cancel
              </button>

              <button
                id="btn-submit-use-item"
                type="submit"
                disabled={useFn.loading}
                className="flex-1 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-semibold rounded-xl py-2.5 transition-colors text-sm shadow-lg shadow-amber-200"
              >
                {useFn.loading ? <span className="loading loading-spinner loading-xs" /> : "Confirm Usage"}
              </button>
            </div>
          </form>
        </div>

        <form method="dialog" className="modal-backdrop">
          <button onClick={() => setSelectedItem(null)}>close</button>
        </form>
      </dialog>

      {/* Edit Item Modal */}
      <dialog ref={editRef} id="modal-edit-item" className="modal">
        <div className="modal-box rounded-2xl max-w-md p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="bg-emerald-100 text-emerald-700 p-2 rounded-xl">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="size-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-800">Edit Item</h2>
              <p className="text-slate-400 text-xs">
                Update details for {editItem?.name}.
              </p>
            </div>
          </div>

          <form onSubmit={editForm.handleSubmit(handleEdit)} className="flex flex-col gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1">
                Item Name <span className="text-red-500">*</span>
              </label>
              <input
                id="input-edit-item-name"
                {...editForm.register("name", { required: true })}
                className="text-black w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300"
                placeholder="e.g. A4 Paper, Marker Pen, Cleaning Fluid"
              />
              {editForm.formState.errors.name && (
                <p className="text-red-500 text-xs mt-1">Name is required.</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1">
                Unit <span className="text-red-500">*</span>
              </label>
              <select
                id="input-edit-item-unit"
                {...editForm.register("unit", { required: true })}
                className="text-black w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm"
              >
                <option value="">Select Unit</option>
                {predefinedUnits.map(unit => (
                  <option key={unit._id} value={unit._id}>
                    {unit.name} ({unit.symbol})
                  </option>
                ))}
              </select>
              {editForm.formState.errors.unit && (
                <p className="text-red-500 text-xs mt-1">Unit is required.</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1">
                Factor to Base
              </label>
              <select
                id="input-edit-item-ftb"
                {...editForm.register("ftb")}
                className="text-black w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm"
              >
                <option value="">None</option>
                {predefinedUnits.map(unit => (
                  <option key={unit._id} value={unit._id}>
                    {unit.name} ({unit.symbol})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1">
                Type <span className="text-red-500">*</span>
              </label>

              <Controller
                name="itemType"
                control={editForm.control}
                rules={{ required: "Item type is required." }}
                render={({ field }) => (
                  <CreatableSelect
                    instanceId="edit-input-item-type"
                    options={itemTypeOptions}
                    value={field.value ? { value: field.value, label: field.value } : null}
                    onChange={option => field.onChange(option?.value ?? "")}
                    onBlur={field.onBlur}
                    placeholder="Select or create a type..."
                    formatCreateLabel={input => `Create "${input}"`}
                    noOptionsMessage={() => "No existing type found"}
                    isClearable
                    styles={selectStyles}
                  />
                )}
              />

              {editForm.formState.errors.itemType && (
                <p className="text-red-500 text-xs mt-1">
                  {editForm.formState.errors.itemType.message}
                </p>
              )}
              <p className="text-slate-400 text-xs mt-1">
                Catatan: Mengubah tipe item ini akan otomatis mengubah seluruh item lain yang bertipe sama.
              </p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1">
                Category <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="input-edit-item-category"
                {...editForm.register("category")}
                className="text-black w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300"
                placeholder="e.g. Office Supplies, Maintenance, Cleaning"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  editRef.current?.close()
                  editForm.reset()
                  setEditItem(null)
                }}
                className="flex-1 border border-slate-200 text-slate-600 font-semibold rounded-xl py-2.5 hover:bg-slate-50 transition-colors text-sm"
              >
                Cancel
              </button>

              <button
                id="btn-submit-edit-item"
                type="submit"
                disabled={putFn.loading}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold rounded-xl py-2.5 transition-colors text-sm shadow-lg shadow-emerald-200"
              >
                {putFn.loading ? <span className="loading loading-spinner loading-xs" /> : "Save Changes"}
              </button>
            </div>
          </form>
        </div>

        <form method="dialog" className="modal-backdrop">
          <button onClick={() => setEditItem(null)}>close</button>
        </form>
      </dialog>

      {/* Edit Type Modal */}
      <dialog ref={editTypeRef} id="modal-edit-item-type" className="modal">
        <div className="modal-box rounded-2xl max-w-md p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="bg-purple-100 text-purple-700 p-2 rounded-xl">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="size-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-800">Edit Entity Type</h2>
              <p className="text-slate-400 text-xs">
                Ubah nama tipe untuk semua item/entity terkait.
              </p>
            </div>
          </div>

          <form onSubmit={handleUpdateType} className="flex flex-col gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1">
                Tipe Saat Ini
              </label>
              <input
                type="text"
                value={editingType.oldType}
                disabled
                className="w-full bg-slate-100 text-slate-500 border border-slate-200 rounded-xl px-4 py-2.5 text-sm cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-600 mb-1">
                Tipe Baru <span className="text-red-500">*</span>
              </label>
              <input
                id="input-new-type-name"
                type="text"
                required
                value={editingType.newType}
                onChange={(e) => setEditingType(prev => ({ ...prev, newType: e.target.value }))}
                placeholder="Contoh: external"
                className="text-black w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-300"
              />
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mt-2.5">
                <p className="text-xs text-amber-800">
                  ⚠️ <strong>Perhatian:</strong> Semua entity lain yang bertipe &ldquo;{editingType.oldType}&rdquo; ({items.filter(i => i.itemType?.trim() === editingType.oldType.trim()).length} item) akan otomatis ikut berubah menjadi &ldquo;{editingType.newType.trim() || "..."}&rdquo;.
                </p>
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  editTypeRef.current?.close()
                  setEditingType({ oldType: "", newType: "" })
                }}
                className="flex-1 border border-slate-200 text-slate-600 font-semibold rounded-xl py-2.5 hover:bg-slate-50 transition-colors text-sm"
              >
                Batal
              </button>

              <button
                id="btn-submit-edit-type"
                type="submit"
                disabled={patchTypeFn.loading}
                className="flex-1 bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white font-semibold rounded-xl py-2.5 transition-colors text-sm shadow-lg shadow-purple-200"
              >
                {patchTypeFn.loading ? <span className="loading loading-spinner loading-xs" /> : "Simpan Perubahan"}
              </button>
            </div>
          </form>
        </div>

        <form method="dialog" className="modal-backdrop">
          <button onClick={() => setEditingType({ oldType: "", newType: "" })}>close</button>
        </form>
      </dialog>
    </>
  )
}

const selectStyles = {
  control: (base: any, state: any) => ({
    ...base,
    minHeight: "42px",
    borderRadius: "12px",
    borderColor: state.isFocused ? "#93c5fd" : "#e2e8f0",
    boxShadow: state.isFocused ? "0 0 0 2px #bfdbfe" : "none",
    "&:hover": { borderColor: "#93c5fd" },
  }),
  valueContainer: (base: any) => ({
    ...base,
    padding: "2px 12px",
  }),
  input: (base: any) => ({ ...base, color: "#000" }),
  singleValue: (base: any) => ({ ...base, color: "#000" }),
  placeholder: (base: any) => ({
    ...base,
    color: "#94a3b8",
    fontSize: "14px",
  }),
  menu: (base: any) => ({
    ...base,
    zIndex: 50,
    borderRadius: "12px",
    overflow: "hidden",
  }),
  option: (base: any, state: any) => ({
    ...base,
    fontSize: "14px",
    cursor: "pointer",
    backgroundColor: state.isFocused ? "#eff6ff" : "white",
    color: "#334155",
  }),
}
