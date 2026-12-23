/* eslint-disable @typescript-eslint/no-explicit-any */
"use client"

import Link from "next/link";
import { useSearchParams, useRouter } from 'next/navigation';
import { useEffect, useState, Suspense } from "react";
import useAuth from "@/store/auth";
import useFetch from "@/hooks/useFetch";
import { useForm } from "react-hook-form"


export default function Add() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <AddContent />
    </Suspense>
  )
}

function AddContent() {
  const [file, setFile] = useState<File | null>(null)
  const [fileName, setFileName] = useState<string>('')
  const [previewUrl, setPreviewUrl] = useState('')
  const hasHydrated = useAuth((s) => s._hasHydrated)
  const masterAccountId = useAuth((state) => state.masterAccountId)
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([])
  const [units, setUnits] = useState<{ _id: string; name: string }[]>([])
  const [packagings, setPackagings] = useState<any[]>([])
  const searchParams = useSearchParams();
  const router = useRouter()
  const productForm = useForm()
  const conversionType = productForm.watch("conversionType")
  const conversionRatioX = productForm.watch("conversionRatioX");
  const [isStandardConversion, setIsStandardConversion] = useState(false);

  useEffect(() => {
    if (!conversionRatioX) return;
    const x = conversionRatioX.toLowerCase();

    let targetUnit = "";
    let val = 1;

    if (x === "kg" || x === "kilogram") {
      targetUnit = "Gram";
      val = 1000;
    } else if (x === "liter" || x === "l" || x === "litre") {
      targetUnit = "Mililiter";
      val = 1000;
    }

    if (targetUnit) {
      productForm.setValue("conversionRatioY", targetUnit);
      productForm.setValue("conversionType", "value");
      productForm.setValue("conversionValue", val);
      setIsStandardConversion(true);
    } else {
      setIsStandardConversion(false);
    }
  }, [conversionRatioX, productForm]);

  const getProductFn = useFetch<any, any>({
    url: '',
    method: 'GET',
    onError: (m) => {
      alert(m)
    }
  })

  const getUnitsFn = useFetch<any[], any>({
    url: '',
    method: 'GET',
    onError: (m) => {
      alert(m)
    }
  })

  const getPackagingsFn = useFetch<any[], any>({
    url: '',
    method: 'GET',
    onError: (m) => {
      alert(m)
    }
  })

  const getCategoriesFn = useFetch<any[], any>({
    url: '',
    method: 'GET',
    onError: (m) => {
      alert(m)
    }
  })

  const updateProductFn = useFetch<any, FormData>({
    url: `/api/web/products`,
    method: 'PUT',
    onError: (m) => {
      alert(m)
    }
  })

  async function setPreview(e: any) {
    const file = e.target.files[0]
    setPreviewUrl(URL.createObjectURL(file))
    setFile(file)
    setFileName(file.name)
  }

  async function handleSubmit(data: any) {
    const formData = new FormData();

    if (file) formData.append("file", file as any)

    formData.append("id", masterAccountId)

    Object.keys(data).forEach((key) => {
      formData.append(key, data[key])
    })

    updateProductFn.fn(`/api/web/products`, formData, () => {
      router.push(
        '/products/list'
      )
    })

  }

  useEffect(() => {
    if (hasHydrated) {
      const id = searchParams.get('id');
      const url = `/api/web/categories?id=${masterAccountId}`
      const url2 = `/api/web/unit?id=${masterAccountId}`
      const url3 = `/api/web/products?xid=${id}`
      const urlPackaging = `/api/web/packaging?id=${masterAccountId}`

      getCategoriesFn.fn(url, JSON.stringify({}), (r) => {
        setCategories(r)
      })
      getUnitsFn.fn(url2, JSON.stringify({}), (r) => {
        setUnits(r)
      })
      getPackagingsFn.fn(urlPackaging, JSON.stringify({}), (r) => {
        setPackagings(r)
      })

      getProductFn.fn(url3, JSON.stringify({}), (r) => {
        setPreviewUrl(r.image)

        productForm.reset({
          xId: r._id,
          purchaseUnit: r.purchaseUnit,
          category: r.category,
          barcodeType: r.barcodeType,
          productName: r.productName,
          productId: r.productId,
          description: r.description,
          applicableTax: r.applicableTax,
          sellingPriceTaxType: r.sellingPriceTaxType,
          conversionType: r.conversionType || 'value',
          conversionValue: r.conversionValue,
          packagingId: r.packagingId,
          conversionRatioX: r.conversionRatioX,
          conversionRatioY: r.conversionRatioY,
          sellingPrice: r.sellingPrice,
          image: r.image,
          discountType: r.discountType,
          discountValue: r.discountValue,
          reorderPoint: r.reorderPoint ?? 0,
          safetyStock: r.safetyStock ?? 0,
        })
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [masterAccountId])

  //if(categories.length < 1 || units.length < 1) return; 

  return (
    <>
      <div className="h-full p-3 md:p-6 flex flex-col gap-3 text-black">
        <span className="page-title">Edit product</span>
        <div className="bg-white h-full border-t-4 border-blue-900 flex flex-col lg:flex-row p-3 sm:p-6 gap-6 lg:divide-x relative">
          <form onSubmit={productForm.handleSubmit(handleSubmit)} className="flex flex-1 flex-col gap-3 p-0 sm:p-6 min-w-0">
            {
              updateProductFn.error
                ?
                <div className="bg-red-900 text-white p-3 rounded-md">
                  product upload failed
                </div>
                :
                <></>
            }
            <div className="flex flex-col sm:flex-row gap-3">
              <fieldset className="fieldset flex-1">
                <legend className="fieldset-legend">Product name</legend>
                <input {...productForm.register("productName")} type="text" className="input w-full" placeholder="Type here" />
              </fieldset>
              <fieldset className="fieldset flex-1 hidden">
                <legend className="fieldset-legend">Barcode type</legend>
                <select {...productForm.register("barcodeType")} className="select w-full">
                  <option>UPC</option>
                  <option>EAN-13</option>
                  <option>EAN-8</option>
                  <option>CODE 128</option>
                  <option>CODE 39</option>
                  <option>ITF</option>
                  <option>QR Code</option>
                </select>
              </fieldset>
              <fieldset className="fieldset flex-1">
                <legend className="fieldset-legend">Category</legend>
                <select {...productForm.register("category")} className="select w-full">
                  {
                    categories.map((c) => {
                      return (
                        <option key={c.id} value={c.name}>{c.name}</option>
                      )
                    })
                  }
                </select>
              </fieldset>
            </div>
            <div className="flex flex-col sm:flex-row gap-6">
              <fieldset className="fieldset flex-1">
                <legend className="fieldset-legend">Description</legend>
                <textarea {...productForm.register("description")} className="textarea w-full" placeholder="Bio"></textarea>
              </fieldset>
              <div className="flex-1 flex flex-col gap-3">
                <fieldset className="fieldset flex-1">
                  <legend className="fieldset-legend">Product Image</legend>
                  <div className="w-full flex flex-col justify-center items-center h-[80px] border-2 border-dashed border-gray-400 overflow-hidden">
                    <input onChange={(e) => setPreview(e)} type="file" className="h-full w-full opacity-0" />
                    {fileName == '' ? <span className="absolute">upload here</span> : <span className="absolute overflow-hidden ellipsis">{fileName}</span>}
                  </div>
                </fieldset>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <fieldset className="fieldset flex-1">
                <legend className="fieldset-legend">From</legend>
                <select {...productForm.register("conversionRatioX")} className="select w-full">
                  {
                    units.map((c) => {
                      return (
                        <option key={c._id}>{c.name}</option>
                      )
                    })
                  }
                </select>
              </fieldset>
              <fieldset className={`fieldset flex-1 ${isStandardConversion ? 'hidden' : ''}`}>
                <legend className="fieldset-legend">To</legend>
                <select {...productForm.register("conversionRatioY")} className="select w-full">
                  {
                    units.map((c) => {
                      return (
                        <option key={c._id}>{c.name}</option>
                      )
                    })
                  }
                </select>
              </fieldset>
            </div>
            <div className="flex flex-col lg:flex-row gap-3">
              <fieldset className="fieldset flex-1">
                <legend className="fieldset-legend">Conversion Type</legend>
                <div className="flex gap-2 w-full mt-2 items-center">
                  <label className="flex items-center gap-2 cursor-pointer bg-white px-3 py-2 rounded-md border text-black text-sm">
                    <input {...productForm.register("conversionType")} type="radio" value="value" className="radio radio-sm" />
                    Conversion Value
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer bg-white px-3 py-2 rounded-md border text-black text-sm">
                    <input {...productForm.register("conversionType")} type="radio" value="packaging" className="radio radio-sm" />
                    Packaging Options
                  </label>
                </div>
              </fieldset>
              {conversionType === "value" && !isStandardConversion && (
                <fieldset className="fieldset flex-1">
                  <legend className="fieldset-legend">Conversion Value (Multiplier/Weight)</legend>
                  <input {...productForm.register("conversionValue")} step="any" type="number" className="input w-full" placeholder="e.g. 1.5" />
                </fieldset>
              )}
              {conversionType === "packaging" && (
                <fieldset className="fieldset flex-1">
                  <legend className="fieldset-legend">Select Packaging</legend>
                  <select {...productForm.register("packagingId")} className="select w-full">
                    <option value="">Select an option...</option>
                    {
                      packagings.map((p) => {
                        return (
                          <option key={p._id} value={p._id}>{p.name} (Qty: {p.qty})</option>
                        )
                      })
                    }
                  </select>
                </fieldset>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <fieldset className="fieldset flex-1 hidden">
                <legend className="fieldset-legend">Sale unit</legend>
                <select {...productForm.register("saleUnit")} className="select w-full">
                  {
                    units.map((c) => {
                      return (
                        <option key={c._id}>{c.name}</option>
                      )
                    })
                  }
                </select>
              </fieldset>
              <fieldset className="fieldset flex-1">
                <legend className="fieldset-legend">Applicable tax</legend>
                <select {...productForm.register("applicableTax")} className="select w-full">
                  <option>PPN11</option>
                </select>
              </fieldset>
              <fieldset className="fieldset flex-1">
                <legend className="fieldset-legend">Discount type</legend>
                <select {...productForm.register("discountType")} className="select w-full">
                  <option>fixed</option>
                  <option>percentage</option>
                  <option>none</option>
                </select>
              </fieldset>
              <fieldset className="fieldset flex-1">
                <legend className="fieldset-legend">Selling price tax type</legend>
                <select {...productForm.register("sellingPriceTaxType")} className="select w-full">
                  <option>Excluded</option>
                  <option>Included</option>
                </select>
              </fieldset>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <fieldset className="fieldset flex-1 hidden">
                <legend className="fieldset-legend">Product type</legend>
                <input value="good" {...productForm.register("productType")} type="text" className="input w-full" placeholder="Type here" />
              </fieldset>
              <fieldset className="fieldset flex-1">
                <legend className="fieldset-legend">Price</legend>
                <input {...productForm.register("sellingPrice")} type="text" className="input w-full" placeholder="Type here" />
              </fieldset>
              <fieldset className="fieldset flex-1">
                <legend className="fieldset-legend">Discount value</legend>
                <input {...productForm.register("discountValue")} type="text" className="input w-full" placeholder="Type here" />
              </fieldset>
            </div>
            {/* ── Stock Level Alerts ── */}
            <div className="flex flex-col sm:flex-row gap-3 p-3 rounded-lg bg-amber-50 border border-amber-200">
              <fieldset className="fieldset flex-1">
                <legend className="fieldset-legend">Reorder Point</legend>
                <input
                  {...productForm.register("reorderPoint")}
                  type="number"
                  min="0"
                  step="any"
                  className="input w-full"
                  placeholder="Stok minimum sebelum order ulang"
                />
                <p className="text-xs text-amber-700 mt-1">⚠ Peringatan muncul saat stok ≤ nilai ini</p>
              </fieldset>
              <fieldset className="fieldset flex-1">
                <legend className="fieldset-legend">Safety Stock</legend>
                <input
                  {...productForm.register("safetyStock")}
                  type="number"
                  min="0"
                  step="any"
                  className="input w-full"
                  placeholder="Stok darurat minimum"
                />
                <p className="text-xs text-red-700 mt-1">🚨 Peringatan kritis saat stok ≤ nilai ini</p>
              </fieldset>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <button disabled={updateProductFn.loading} type="submit" className={`flex-1 p-3 rounded-full bg-black relative text-white w-full ${updateProductFn.loading ? 'cursor-not-allowed bg-red-900' : ''}`}>
                Submit
              </button>
              <button disabled={updateProductFn.loading} type="submit" className="p-3 rounded-full bg-black relative text-white">
                <Link href="/products/list">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="size-6">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                  </svg>
                </Link>
              </button>
              <button disabled={updateProductFn.loading} type="submit" className="p-3 rounded-full bg-black relative text-white">
                <Link href="/products/add/service">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="size-6">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
                  </svg>
                </Link>
              </button>
            </div>
          </form>
          {
            previewUrl != ''
              ?
              <div className="w-1/4 flex flex-col justify-center items-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="rounded-md" src={previewUrl} alt="Preview" />
              </div>
              :
              <></>
          }
        </div>
      </div>

      <div className="modal">
        <div className="modal-box p-0 bg-transparent shadow-none">
          <label htmlFor="lightbox-modal" className="btn btn-sm btn-circle absolute right-2 top-2 z-50">✕</label>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img id="lightbox-image" src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSgVfHORQFLyUf_rNove-xUmxIskDeMJ63REz_YIMQ6S0vCyQdkBvJos4igKspvCgpqnpy8h0xM--1uckzZIxDgyoHy37-MowkF-YzvVx8&s=10" className="w-full max-w-3xl mx-auto" alt="Lightbox Modal" />
        </div>
      </div>
    </>
  )
}