"use client"
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react-hooks/exhaustive-deps */
import useAuth from "@/store/auth"
import useFetch from '@/hooks/useFetch'
import Link from "next/link";
import Swal from "sweetalert2";
import * as Dialog from "@radix-ui/react-dialog";
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { useRef, useEffect, useState, useMemo, Suspense } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { AddInvoiceIcon } from '@hugeicons/core-free-icons'
import { Delete01Icon } from '@hugeicons/core-free-icons';
import { Edit03Icon } from '@hugeicons/core-free-icons';
import { AddCircleHalfDotIcon } from '@hugeicons/core-free-icons';
import { ArrowLeftRightIcon } from '@hugeicons/core-free-icons';
import BonFakturModal from '@/components/BonFakturModal';

export default function ProductOrderView({ showTitle = true }: { showTitle?: boolean }) {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <OrderContent showTitle={showTitle} />
    </Suspense>
  )
}

function OrderContent({ showTitle = true }: { showTitle?: boolean }) {
  const loggedIn = useAuth((state) => state.loggedIn)
  const isSuperAdmin = useAuth((state) => state.isSuperAdmin)
  const userId = useAuth((state) => state.userId)
  const userName = useAuth((state) => state.name)
  const companyName = useAuth((state) => state.companyName)
  const masterAccountId = useAuth((state) => state.masterAccountId)
  const hasHydrated = useAuth((s) => s._hasHydrated)
  const [searchTerm, setSearchTerm] = useState("")
  const [filterPickupDate, setFilterPickupDate] = useState("")
  const [filterOrderNumber, setFilterOrderNumber] = useState("")
  const modalRef = useRef<HTMLDialogElement>(null)
  const cartRef = useRef<HTMLDialogElement>(null)
  const customRef = useRef<HTMLDialogElement>(null)
  const orderCartModalRef = useRef<HTMLDialogElement>(null)
  const editOrderModalRef = useRef<HTMLDialogElement>(null)
  const markUnavailableModalRef = useRef<HTMLDialogElement>(null)
  const refundModalRef = useRef<HTMLDialogElement>(null)
  const voidModalRef = useRef<HTMLDialogElement>(null)
  const taxInvoiceModalRef = useRef<HTMLDialogElement>(null)
  const editTaxInvoiceModalRef = useRef<HTMLDialogElement>(null)
  const adjustmentModalRef = useRef<HTMLDialogElement>(null)
  const [taxInvoiceNumber, setTaxInvoiceNumber] = useState<string>("")
  const [selectedOrder, setSelectedOrder] = useState<any>(null)
  const [adjustmentTargetOrder, setAdjustmentTargetOrder] = useState<any>(null)
  const [unavailableTargetOrder, setUnavailableTargetOrder] = useState<any>(null)
  const [voidTargetOrder, setVoidTargetOrder] = useState<any>(null)
  const [voidApprovalCode, setVoidApprovalCode] = useState<string>("")
  const [unavailablePid, setUnavailablePid] = useState<string>("")
  const [unavailableQty, setUnavailableQty] = useState<number>(1)
  const [refundTargetOrderId, setRefundTargetOrderId] = useState<string>("")
  const [refundTargetItem, setRefundTargetItem] = useState<any>(null)
  const [refundMaxQty, setRefundMaxQty] = useState<number>(0)
  const [refundInputQty, setRefundInputQty] = useState<number>(1)
  const [refundApprovalCode, setRefundApprovalCode] = useState<string>("")
  const [refundReason, setRefundReason] = useState<string>("defective")
  const [refundReasonNote, setRefundReasonNote] = useState<string>("")
  const [refundPaymentMethod, setRefundPaymentMethod] = useState<string>("Cash")
  const [refundBankAccountId, setRefundBankAccountId] = useState<string>("")
  const [editingCart, setEditingCart] = useState<any[]>([])
  const [editingDiscountType, setEditingDiscountType] = useState("none")
  const [editingDiscountValue, setEditingDiscountValue] = useState(0)
  const [editingItemTaxes, setEditingItemTaxes] = useState<Record<string, string[]>>({})
  const [editingApprovalCode, setEditingApprovalCode] = useState("")
  const [cart, setCart] = useState<any[]>([])
  const [discount, setDiscount] = useState<string>("0")
  const [directSellMode, setDirectSellMode] = useState<boolean>(false)
  const [customerName, setCustomerName] = useState<string>("")
  const [customerAddress, setCustomerAddress] = useState<string>("")
  const [debt, setDebt] = useState<string>('no')
  const [payTerm, setPayTerm] = useState<string>('')
  const [payAmt, setPayAmt] = useState<number>(0)
  const [paymentMethod, setPaymentMethod] = useState<string>('cash')
  const [pickupDate, setPickupDate] = useState<string>('')
  const [attachment, setAttachment] = useState<File | null>(null)
  const [contract, setContract] = useState<File | null>(null)
  const [attachmentFileName, setAttachmentFileName] = useState<string>("")
  const [contractFileName, setContractFileName] = useState<string>("")
  const [orders, setOrders] = useState<any[]>([])
  const [unAvailableList, setUnAvailableList] = useState<any[]>([])
  const [openDialog, setOpenDialog] = useState(false);
  const [bonFakturOrder, setBonFakturOrder] = useState<any>(null);
  const [taxEditApprovalCode, setTaxEditApprovalCode] = useState<string>("")


  const newOrderForm = useForm<any>({
    defaultValues: {
      payTerm: '',
      pickupDate: '',
      debt: 'no',
    }
  })

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0]
    setPayTerm((prev) => prev || today)
    setPickupDate((prev) => prev || today)
    newOrderForm.setValue('payTerm', today)
    newOrderForm.setValue('pickupDate', today)
  }, [])


  const watchDebt = newOrderForm.watch('debt')
  const watchProduct = newOrderForm.watch('product')
  const watchWarehouseId = newOrderForm.watch('warehouseId')
  const watchBatchId = newOrderForm.watch('batchId')



  function getCartItemId(c: any): string {
    return c.productId || c.product?.split('/')[0] || ''
  }

  function getCartItemName(c: any): string {
    if (c.productName) return c.productName
    const pid = getCartItemId(c)
    if (pid) {
      const p = getProductsFn?.result?.find((prod: any) => prod._id === pid)
      if (p?.productName) return p.productName
    }
    return c.product?.split('/')[1] || 'Unknown Product'
  }

  function getCartItemUnitPrice(c: any): number {
    if (c.unitPrice !== undefined && Number(c.unitPrice) > 0) return Number(c.unitPrice)
    const pid = getCartItemId(c)
    if (pid) {
      const p = getProductsFn?.result?.find((prod: any) => prod._id === pid)
      if (p) {
        const factor = Number(p.ftb?.factorToBase) || Number(p.conversionValue) || 0
        const pPrice = Number(factor > 0 ? (p.smallestUnitPrice || (Number(p.sellingPrice) / factor)) : p.sellingPrice) || 0
        if (pPrice > 0) return pPrice
      }
    }
    const splitPrice = Number(c.product?.split('/')[3]) || 0
    if (splitPrice > 0) return splitPrice
    return Number(c.unitCost) || 0
  }

  function getCartItemGross(c: any): number {
    const price = getCartItemUnitPrice(c)
    const qty = Number(c.qty) || 0
    return price * qty
  }

  function getCartItemNet(c: any): number {
    const gross = getCartItemGross(c)
    const qty = Number(c.qty) || 0
    if (c.discountType === 'percent' || c.discountType === 'percentage') {
      const _discount = Number(c.discountValue) || 0
      return Math.max(0, gross - ((_discount / 100) * gross))
    }
    if (c.discountType === 'fixed') {
      const _discount = (Number(c.discountValue) || 0) * qty
      return Math.max(0, gross - _discount)
    }
    return gross
  }

  function getCartItemSubTotal(c: any): number {
    const net = getCartItemNet(c)
    const itemTax = (c.taxes || []).reduce(
      (tSum: number, t: any) => tSum + net * ((Number(t.taxValue) || 0) / 100),
      0
    )
    return net + itemTax
  }

  function getOrderDiscountAmount(cart: any[], d: string): number {
    const totalNet = cart.reduce((sum, c) => sum + getCartItemNet(c), 0)
    const parsedD = parseFloat(d) || 0
    if (d.includes("%")) {
      return Math.round(totalNet * (parsedD / 100))
    }
    return Math.round(parsedD)
  }

  function getItemTaxableAmount(c: any, cartItems: any[] = cart, d: string = discount): number {
    const itemNet = getCartItemNet(c)
    const totalNet = cartItems.reduce((sum, item) => sum + getCartItemNet(item), 0)
    if (totalNet <= 0) return 0
    const orderSubtotal = getSubTotal(cartItems, d)
    return Math.max(0, itemNet * (orderSubtotal / totalNet))
  }

  function resolveProductTaxes(prodObj: any): Array<{ taxName: string; taxValue: number; taxType: 'exclusive' | 'inclusive' }> {
    const applicableTax = String(prodObj?.applicableTax || '').trim()
    const sPTT = String(prodObj?.sellingPriceTaxType || '').trim().toLowerCase()
    if (!applicableTax || applicableTax.toLowerCase() === 'none' || applicableTax.toLowerCase() === 'no') {
      return []
    }
    const taxType: 'exclusive' | 'inclusive' =
      (sPTT === 'exclusive' || sPTT === 'excluded') ? 'exclusive' : 'inclusive'

    const taxesList: any[] = Array.isArray(getTaxesFn?.result) ? getTaxesFn.result : []
    const lower = applicableTax.toLowerCase()
    let matched: any = undefined

    if (lower === 'ppn12') {
      matched = taxesList.find((t: any) => /ppn.*12|12.*ppn/i.test(String(t.name || '')) || Number(t.value) === 12)
      if (!matched) {
        return [{ taxName: 'PPN 12%', taxValue: 12, taxType }]
      }
    } else if (lower === 'ppn' || lower === 'ppn11') {
      matched = taxesList.find((t: any) => (/ppn/i.test(String(t.name || '')) && !/12/.test(String(t.name || ''))) || Number(t.value) === 11)
      if (!matched) {
        return [{ taxName: 'PPN 11%', taxValue: 11, taxType }]
      }
    } else {
      matched = taxesList.find((t: any) => new RegExp(applicableTax, 'i').test(String(t.name || '')))
    }

    if (!matched) return []
    return [{ taxName: matched.name, taxValue: Number(matched.value) || 0, taxType }]
  }

  function calcItemTaxAmount(taxableAmount: number, t: any): number {
    const rate = Number(t?.taxValue) || 0
    if (rate <= 0 || taxableAmount <= 0) return 0
    if (t?.taxType === 'inclusive') {
      return taxableAmount * (rate / (100 + rate))
    }
    return taxableAmount * (rate / 100)
  }

  const orderTaxesSummary = useMemo(() => {
    const summary: Record<string, number> = {};

    cart.forEach((c) => {
      if (!c.taxes || c.taxes.length === 0) return;

      const taxableAmount = getItemTaxableAmount(c, cart, discount);

      c.taxes.forEach((t: any) => {
        const taxAmt = calcItemTaxAmount(taxableAmount, t);
        if (!summary[t.taxName]) summary[t.taxName] = 0;
        summary[t.taxName] += taxAmt;
      });
    });

    return Object.keys(summary).map(name => ({ taxName: name, taxValue: Math.round(summary[name]) }));
  }, [discount, cart]);

  const tax = useMemo(() => {
    return orderTaxesSummary.reduce((a, b) => a + b.taxValue, 0);
  }, [orderTaxesSummary])

  const exclusiveTax = useMemo(() => {
    const summary: Record<string, number> = {};
    cart.forEach((c) => {
      if (!c.taxes || c.taxes.length === 0) return;
      const taxableAmount = getItemTaxableAmount(c, cart, discount);
      c.taxes.forEach((t: any) => {
        if (t?.taxType === 'inclusive') return;
        const taxAmt = calcItemTaxAmount(taxableAmount, t);
        if (!summary[t.taxName]) summary[t.taxName] = 0;
        summary[t.taxName] += taxAmt;
      });
    });
    return Object.values(summary).reduce((a, b) => a + Math.round(b), 0);
  }, [discount, cart])

  const hasAnyCustomPayAmount = useMemo(() => cart.some((c) => c.hasCustomPayAmount), [cart])

  const computedPayAmount = useMemo(() => {
    if (!hasAnyCustomPayAmount) return 0

    return Math.round(
      cart.reduce((sum, c) => {
        if (c.hasCustomPayAmount) {
          return sum + (Number(c.payAmount) || 0)
        }
        if (debt === 'yes') {
          return sum
        }
        const afterOrderDiscount = getItemTaxableAmount(c, cart, discount)
        const itemTax = (c.taxes || []).reduce(
          (tSum: number, t: any) => tSum + (t?.taxType === 'inclusive' ? 0 : Math.round(calcItemTaxAmount(afterOrderDiscount, t))),
          0
        )
        return sum + afterOrderDiscount + itemTax
      }, 0)
    )
  }, [cart, discount, debt, hasAnyCustomPayAmount])

  const _total = useMemo(() => {
    return Math.max(0, Math.round(getSubTotal(cart, discount) + exclusiveTax))
  }, [discount, cart, exclusiveTax])

  const total = useMemo(() => {
    return Math.max(0, Math.round(getSubTotal(cart, discount) + exclusiveTax))
  }, [discount, cart, exclusiveTax])

  const payAmount = useMemo(() => tax > 0 ? total : _total
    , [total, _total])

  const cartSummary = useMemo(() => {
    const totalItemQty = cart.reduce((sum, c) => sum + (Number(c.qty) || 0), 0)
    const totalModal = Math.round(
      cart.reduce((sum, c) => sum + Number(c.totalCost ?? (Number(c.unitCost || 0) * Number(c.qty || 0))), 0)
    )
    const totalItem = Math.round(cart.reduce((sum, c) => sum + getCartItemGross(c), 0))
    const totalDiscount = getTotalDiscount(cart, discount)
    const subtotal = Math.max(0, Math.round(totalItem - totalDiscount))
    const dpp = subtotal
    const totalTax = tax
    const grandTotal = Math.max(0, Math.round(dpp + exclusiveTax))
    const sellingPrice = Math.max(0, Math.round(grandTotal - totalTax))
    const profit = sellingPrice - totalModal

    return {
      totalItemQty,
      totalModal,
      totalItem,
      subtotal,
      totalDiscount,
      dpp,
      totalTax,
      total: grandTotal,
      sellingPrice,
      profit,
    }
  }, [cart, discount, tax, exclusiveTax])


  const getCustomersFn = useFetch<any, any>({
    url: `/api/web/customers?id=${masterAccountId}`,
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

  const refundFn = useFetch<any, any>({
    url: '/api/web/refund',
    method: 'POST',
    onError: (m) => alert(m)
  })

  const getRefundsFn = useFetch<any[], any>({
    url: '',
    method: 'GET',
    onError: () => { }
  })

  function openOrderCartModal(order: any) {
    setSelectedOrder(order)
    orderCartModalRef.current?.showModal()
  }

  function openEditOrderModal(order: any) {
    setSelectedOrder(order)
    setEditingCart(order.cart?.map((item: any) => ({ productId: item.productId, qty: item.qty })) || [])
    setEditingDiscountType(order.discountType || "none")
    setEditingDiscountValue(order.discountValue || 0)

    // Build per-product taxes map
    const taxMap: Record<string, string[]> = {}
    order.cart?.forEach((item: any) => {
      const prodId = (item.productId?._id || item.productId)?.toString()
      const taxKeys = item.taxes?.filter((t: any) => t.taxName && t.taxValue)
        .map((t: any) => `${t.taxName}|${t.taxValue}`) || []
      taxMap[prodId] = taxKeys.length ? taxKeys : ['no']
    })
    setEditingItemTaxes(taxMap)

    setEditingApprovalCode("")
    editOrderModalRef.current?.showModal()
  }

  const editOrderFn = useFetch<any, any>({
    url: '/api/web/order',
    method: 'PUT',
    onError: (m) => alert(m)
  })

  const voidOrderFn = useFetch<any, any>({
    url: '/api/web/order',
    method: 'PATCH',
    onError: (m) => alert(m)
  })

  const updateTaxInvoiceFn = useFetch<any, any>({
    url: '/api/web/order/tax-invoice',
    method: 'PUT',
    onError: (m) => alert(m)
  })

  function openVoidModal(order: any) {
    setVoidTargetOrder(order)
    setVoidApprovalCode("")
    voidModalRef.current?.showModal()
  }

  function openTaxInvoiceModal(order: any) {
    setSelectedOrder(order)
    setTaxInvoiceNumber(order.taxInvoiceNumber || "")
    taxInvoiceModalRef.current?.showModal()
  }

  function openEditTaxInvoiceModal(order: any) {
    setSelectedOrder(order)
    setTaxInvoiceNumber(order.taxInvoiceNumber || "")
    editTaxInvoiceModalRef.current?.showModal()
  }

  function submitTaxInvoiceModal(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedOrder) return

    updateTaxInvoiceFn.fn('', JSON.stringify({
      orderId: selectedOrder._id,
      taxInvoiceNumber
    }), (_) => {
      taxInvoiceModalRef.current?.close()
      const url4 = '/api/web/order?id=' + masterAccountId + "&type=" + (searchParams.get("type") || "good")
      getOrdersFn.fn(url4, JSON.stringify({}), (_) => { })
    })
  }

  function editTaxInvoiceModal(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedOrder) return
    if (!taxEditApprovalCode) {
      alert("Kode approval wajib diisi")
      return
    }

    console.log({
      orderId: selectedOrder._id,
      taxInvoiceNumber,
      approvalCode: taxEditApprovalCode,
    })
    updateTaxInvoiceFn.fn('', JSON.stringify({
      orderId: selectedOrder._id,
      taxInvoiceNumber,
      approvalCode: taxEditApprovalCode,
    }), (_) => {
      editTaxInvoiceModalRef.current?.close()
      const url4 = '/api/web/order?id=' + masterAccountId + "&type=" + (searchParams.get("type") || "good")
      getOrdersFn.fn(url4, JSON.stringify({}), (_) => { })
    })
  }

  function submitVoidOrder(e: React.FormEvent) {
    e.preventDefault()
    if (!voidTargetOrder) return
    if (!voidApprovalCode) {
      alert("Kode approval wajib diisi")
      return
    }
    const payload = {
      _id: voidTargetOrder._id,
      approvalCode: voidApprovalCode,
      voidingUserId: userId,
    }
    voidOrderFn.fn('', JSON.stringify(payload), () => {
      Swal.fire({
        title: "Order Dinyatakan VOID",
        text: `Order ${voidTargetOrder.salesOrderNumber} berhasil di-void. Delivery log terkait juga telah di-void dan stok batch dikembalikan.`,
        icon: "success",
        timer: 2500,
        showConfirmButton: false,
      })
      voidModalRef.current?.close()
      // Refresh orders list
      const url4 = `/api/web/order?id=${masterAccountId}&type=good`
      getOrdersFn.fn(url4, JSON.stringify({}), (_) => { })
    })
  }

  function submitEditOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!editingApprovalCode) {
      alert("Approval code required");
      return;
    }

    // items must be valid
    for (const c of editingCart) {
      if (!c.qty || c.qty <= 0) {
        alert("Quantity must be more than 0");
        return;
      }

      const originalItem = selectedOrder.cart.find((oItem: any) => (oItem.productId?._id || oItem.productId)?.toString() === c.productId);
      const productDetails = getProductsFn.result?.find((p: any) => p._id?.toString() === c.productId);

      // The maximum allowable boundary is just the remaining stock (since pending orders might not deduct stock until active).
      const maxAllowed = productDetails ? productDetails.remain : Infinity;

      if (c.qty > maxAllowed) {
        const prodName = productDetails?.productName || 'Unknown Product';
        alert(`Gagal: Quantity untuk produk "${prodName}" melebihi batas stok tersedia maksimal yaitu ${maxAllowed} unit.`);
        return;
      }
    }

    // Build per-product taxes for payload
    const itemsWithTaxes = editingCart.map(c => {
      const prodId = (c.productId?._id || c.productId)?.toString()
      const taxKeys = editingItemTaxes[prodId] || ['no']
      const taxes = taxKeys.filter(t => t !== 'no').map(t => {
        const [name, value] = t.split('|')
        return { taxName: name, taxValue: parseFloat(value) }
      })
      return { ...c, taxes }
    })

    const payload = {
      _id: selectedOrder._id,
      items: itemsWithTaxes,
      discountType: editingDiscountType,
      discountValue: editingDiscountValue,
      approvalCode: editingApprovalCode,
      editingUserId: userId
    }

    editOrderFn.fn('', JSON.stringify(payload), (res) => {
      alert("Order edited successfully!");
      editOrderModalRef.current?.close();

      // refresh orders list
      const url4 = `/api/web/order?id=${masterAccountId}&type=good`
      getOrdersFn.fn(url4, JSON.stringify({}), (_) => { })
    });
  }

  function getDeliveredQty(orderId: string, productId: string) {
    const order = getOrdersFn.result.find((o: any) => o._id === orderId)
    return order.delivered.items.find((i: any) => i.productId == productId).qty
  }

  function initiateRefund(orderId: string, item: any) {
    const deliveredQty = getDeliveredQty(orderId, item.productId);

    let alreadyRefundedQty = 0;
    if (getRefundsFn.result) {
      const prodIdStr = typeof item.productId === 'string'
        ? item.productId
        : item.productId?._id?.toString() || item.productId?.toString();

      const orderRefunds = getRefundsFn.result.filter((r: any) => {
        const rOrderId = r.salesOrderId?._id?.toString() || r.salesOrderId?.toString() || r.salesOrderNumber;
        const rProdId = r.productId?._id?.toString() || r.productId?.toString();
        // Since we don't always have _id for salesOrderId fully populated identically, 
        // fallback to comparing the raw strings matching.
        return (rOrderId === orderId.toString() || r.salesOrderNumber === selectedOrder?.salesOrderNumber) && rProdId === prodIdStr;
      });

      alreadyRefundedQty = orderRefunds.reduce((sum: number, r: any) => sum + (r.qty || 0), 0);
    }

    const availableToRefund = deliveredQty - alreadyRefundedQty;

    if (!deliveredQty || availableToRefund <= 0) {
      alert(`Tidak ada kuantitas yang dapat direfund.\nDikirim: ${deliveredQty}\nSudah Direfund: ${alreadyRefundedQty}`);
      return;
    }
    setRefundTargetOrderId(orderId);
    setRefundTargetItem(item);
    setRefundMaxQty(availableToRefund);
    setRefundInputQty(1);
    setRefundApprovalCode("");
    setRefundReason("defective");
    setRefundReasonNote("");
    setRefundPaymentMethod("Cash");
    setRefundBankAccountId("");
    refundModalRef.current?.showModal();
  }

  function submitRefundModal(e: React.FormEvent) {
    e.preventDefault();
    if (!refundTargetItem || !refundTargetOrderId) return;

    if (isNaN(refundInputQty) || refundInputQty <= 0 || refundInputQty > refundMaxQty) {
      alert("Invalid quantity.");
      return;
    }

    if (!refundApprovalCode) {
      alert("Approval code is required.");
      return;
    }

    if (refundPaymentMethod === "Bank" && !refundBankAccountId) {
      alert("Pilih rekening bank untuk pengembalian dana.");
      return;
    }

    // Per-unit base subtotal (after per-item discount, stored in item.subTotal)
    const perUnitSubtotal = refundTargetItem.subTotal / refundTargetItem.qty;

    // Order-level discount per unit
    let perUnitOrderDiscount = 0;
    const orderDiscountType = selectedOrder?.discountType;
    const orderDiscountValue = selectedOrder?.discountValue || 0;
    if (orderDiscountType === 'percent' && orderDiscountValue > 0) {
      // Proportional percent discount applies uniformly per unit
      perUnitOrderDiscount = perUnitSubtotal * (orderDiscountValue / 100);
    }
    else if (orderDiscountType === 'fixed' && orderDiscountValue > 0) {
      // Fixed discount distributed proportionally across all cart items
      const allItemsSubtotal = (selectedOrder?.cart || []).reduce((s: number, c: any) => s + (c.subTotal || 0), 0);
      const proportion = allItemsSubtotal > 0 ? refundTargetItem.subTotal / allItemsSubtotal : 0;
      perUnitOrderDiscount = (orderDiscountValue * proportion) / refundTargetItem.qty;
    }

    // Per-unit tax (sum of stored taxAmount for all taxes on this item, divided by qty)
    const totalTaxOnItem = (refundTargetItem.taxes || []).reduce((s: number, t: any) => s + (t.taxAmount || 0), 0);
    const perUnitTax = totalTaxOnItem / refundTargetItem.qty;

    // Taxable base per unit after order-level discount
    const perUnitTaxable = perUnitSubtotal - perUnitOrderDiscount;

    // Refund amount = (taxable base + tax) × returned qty
    const refundAmount = Math.round((perUnitTaxable + perUnitTax) * refundInputQty);

    const params = {
      orderId: refundTargetOrderId,
      productId: refundTargetItem.productId,
      warehouseId: refundTargetItem.warehouseId,
      qty: refundInputQty,
      refundAmount: refundAmount,
      reason: refundReason,
      reasonNote: refundReasonNote,
      approvalCode: refundApprovalCode,
      paymentMethod: refundPaymentMethod,
      bankAccountId: refundPaymentMethod === "Bank" ? refundBankAccountId : undefined,
      creatorId: userId,
      creatorName: userName
    }

    if (refundInputQty > refundMaxQty) {
      alert('invalid quantity')
    }
    else {
      refundFn.fn('', JSON.stringify(params), () => {
        alert(`Refund berhasil! Nominal refund: ${refundAmount.toLocaleString('id-ID')}. Log refund dan cashflow keluar telah dibuat.`);

        // Refresh refunds so next attempt will compute correctly
        const url7 = `/api/web/refund?id=${masterAccountId}`
        getRefundsFn.fn(url7, JSON.stringify({}), (_) => { })

        refundModalRef.current?.close();
        orderCartModalRef.current?.close();
      })
    }
  }

  const directSellFn = useFetch<any, any>({
    url: '/api/web/csale',
    method: 'POST',
    onError: (m) => {
      alert(m)
    }
  })
  const getLocationsFn = useFetch<any, any>({
    url: '',
    method: 'GET',
    onError: (m) => {
      alert(m)
    }
  })
  const getOrdersFn = useFetch<any, any>({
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
  const getDSaleStockFn = useFetch<any, any>({
    url: `/api/web/csale`,
    method: 'GET',
    onError: (m) => {
      alert(m)
    }
  })

  const selectedProductObj = useMemo(() => {
    if (!watchProduct) return null
    const pid = watchProduct.split('/')[0]
    return getProductsFn?.result?.find((p: any) => p._id === pid)
  }, [watchProduct, getProductsFn?.result])

  const selectedProductAvgCost = useMemo(() => {
    if (!selectedProductObj) return 0
    const totalQty = (selectedProductObj.remain || 0) + (selectedProductObj.allocated || 0)
    if (totalQty > 0 && selectedProductObj.stockValue) {
      return Math.round(selectedProductObj.stockValue / totalQty)
    }
    return Math.round(selectedProductObj.unitCostStock || 0)
  }, [selectedProductObj])

  const availableBatches = useMemo(() => {
    if (!watchWarehouseId || !getDSaleStockFn?.result) return []
    const wh = getDSaleStockFn.result.find((w: any) => String(w._id) === String(watchWarehouseId))
    return (wh?.batches || []).filter((b: any) => Number(b.freeQty ?? (b.accumulative - b.outQty - (b.reserved || 0))) > 0)
  }, [watchWarehouseId, getDSaleStockFn?.result])

  const groupedPoBatches = useMemo(() => {
    const map = new Map<string, { key: string; unitCost: number | null; totalFreeQty: number; batchIds: string[]; poNumbers: string[] }>()
    for (const b of availableBatches) {
      const freeQty = Number(b.freeQty ?? (b.accumulative - b.outQty - (b.reserved || 0)))
      const costVal = b.unitCost !== undefined && b.unitCost !== null ? Number(b.unitCost) : null
      const key = `cost:${costVal !== null ? costVal : 'none'}`
      const poLabel = b.purchaseOrderNumber || b.batchNumber
      const existing = map.get(key)
      if (existing) {
        existing.totalFreeQty += freeQty
        existing.batchIds.push(b._id)
        if (poLabel && !existing.poNumbers.includes(poLabel)) {
          existing.poNumbers.push(poLabel)
        }
      } else {
        map.set(key, {
          key,
          unitCost: costVal,
          totalFreeQty: freeQty,
          batchIds: [b._id],
          poNumbers: poLabel ? [poLabel] : [],
        })
      }
    }
    return Array.from(map.values())
  }, [availableBatches])

  const selectedBatchGroup = useMemo(() => {
    if (!watchBatchId || groupedPoBatches.length === 0) return null
    return groupedPoBatches.find((g) => g.key === String(watchBatchId)) || null
  }, [watchBatchId, groupedPoBatches])

  useEffect(() => {
    if (selectedProductObj?.isUncertainCost) {
      if (groupedPoBatches.length === 1 && !watchBatchId) {
        newOrderForm.setValue('batchId', groupedPoBatches[0].key)
      }
    } else {
      newOrderForm.setValue('batchId', '')
    }
    newOrderForm.setValue('itemPayAmount', '')
  }, [selectedProductObj, groupedPoBatches, watchBatchId])

  const getTaxesFn = useFetch<any[], any>({
    url: '',
    method: 'GET',
    onError: (m) => {
      alert(m)
    }
  })

  const activateInvoiceFn = useFetch<any, any>({
    url: '/api/web/invoice/product',
    method: 'PUT',
    onError: (m) => {
      alert(m)
    }
  })
  const bankAccountFn = useFetch<any, any>({
    url: '',
    method: 'GET',
    onError: (m) => {
      alert(m)
    }
  })
  const getCompaniesFn = useFetch<any, any>({
    url: '',
    method: 'GET'
  })
  function activateInvoice(x: any, son: string) {

    // Build a set of unavailable product IDs with their quantities
    const unavailableMap: Record<string, number> = {}
    unAvailableList.forEach((u: any) => {
      unavailableMap[u.id] = parseFloat(u.qty)
    })

    // Recalculate cart after removing unavailable quantities
    const effectiveCart = x.cart.map((c: any) => {
      const pid = (c.productId?._id || c.productId)?.toString()
      const unavailableQty = unavailableMap[pid] || 0
      const effectiveQty = Math.max(0, c.qty - unavailableQty)
      const unitPrice = c.subTotal / c.qty
      const effectiveSubTotal = unitPrice * effectiveQty
      return { ...c, qty: effectiveQty, subTotal: effectiveSubTotal }
    }).filter((c: any) => c.qty > 0)

    const overallSubtotal = effectiveCart.reduce((acc: number, c: any) => acc + c.subTotal, 0)

    // Recalculate discount
    let discountAmount = 0
    if (x.discountType === 'percent') {
      discountAmount = overallSubtotal * (x.discountValue / 100)
    } else if (x.discountType === 'fixed') {
      discountAmount = x.discountValue || 0
    }

    const subtotalAfterDiscount = overallSubtotal - discountAmount

    // Recalculate tax based on effective cart
    let totalTaxValue = 0
    effectiveCart.forEach((c: any) => {
      let taxableAmount = c.subTotal
      if (x.discountType === 'percent') {
        taxableAmount = c.subTotal - (c.subTotal * (x.discountValue / 100))
      } else if (x.discountType === 'fixed') {
        const proportion = overallSubtotal !== 0 ? c.subTotal / overallSubtotal : 0
        taxableAmount = c.subTotal - (x.discountValue * proportion)
      }
      if (c.taxes && c.taxes.length > 0) {
        c.taxes.forEach((t: any) => {
          totalTaxValue += taxableAmount * (t.taxValue / 100)
        })
      }
    })

    const newTotal = subtotalAfterDiscount + totalTaxValue

    // Calculate unavailable amount for reference
    const unavailableItems = x.cart.filter((c: any) => {
      const pid = (c.productId?._id || c.productId)?.toString()
      return unavailableMap[pid] !== undefined
    })
    const totalUnavailable = unavailableItems.reduce((acc: number, c: any) => {
      const pid = (c.productId?._id || c.productId)?.toString()
      const unavailableQty = unavailableMap[pid] || 0
      const unitPrice = c.subTotal / c.qty
      return acc + (unitPrice * unavailableQty)
    }, 0)

    const unavalaibleList = unAvailableList.map((u: any) => ({
      productId: u.id,
      qty: u.qty,
    }))

    const params = {
      salesOrderNumber: son,
      status: 'active',
      unavailable: totalUnavailable,
      unavailableList: unavalaibleList,
      // Corrected financial values after adjustment
      total: Math.round(newTotal),
      taxValue: Math.round(totalTaxValue),
      discountType: x.discountType,
      discountValue: x.discountValue,
    }

    activateInvoiceFn.fn(``, JSON.stringify(params), (r) => {
      alert("Invoice activated successfully")
    })
  }

  async function addToCart(data: any) {
    const _id = String(data.product || '').split('/')[0]
    const prodObj = getProductsFn?.result?.find((p: any) => p._id === _id)
    if (!prodObj) {
      alert('Produk tidak ditemukan. Silakan pilih produk yang valid.')
      return
    }

    const name = prodObj.productName
    const limit = directSellMode ? (prodObj.remain ?? 0) : (prodObj.allocated ?? 0)
    const factor = Number(prodObj.ftb?.factorToBase) || Number(prodObj.conversionValue) || 0
    const unitPrice = Number(factor > 0
      ? (prodObj.smallestUnitPrice || (Number(prodObj.sellingPrice) / factor))
      : prodObj.sellingPrice) || 0
    const discountType = prodObj.discountType || 'none'
    const rawDiscountValue = Number(prodObj.discountValue) || 0
    const discountValue = (discountType === 'fixed' && factor > 0)
      ? rawDiscountValue / factor
      : rawDiscountValue

    const taxes = resolveProductTaxes(prodObj)

    const prodTotalQty = (prodObj?.remain || 0) + (prodObj?.allocated || 0)
    const avgCost = prodTotalQty > 0 && prodObj?.stockValue
      ? Math.round(prodObj.stockValue / prodTotalQty)
      : Math.round(prodObj?.unitCostStock || 0)

    let unitCost = avgCost
    let isCostOverridden = false
    let customUnitPrice: number | undefined = undefined
    let itemPayAmount: number | undefined = undefined
    let hasCustomPayAmount = false
    let selectedBatchId: string | undefined = undefined
    let selectedBatchIds: string[] | undefined = undefined
    let selectedPoNumber: string | undefined = undefined

    const qtyNum = parseInt(data.qty) || 0
    if (qtyNum <= 0) {
      alert('Masukkan jumlah (qty) yang valid.')
      return
    }

    if (prodObj?.isUncertainCost) {
      if (groupedPoBatches.length > 0) {
        const chosenGroup = groupedPoBatches.find((g) => g.key === String(data.batchId))
        if (!chosenGroup) {
          alert('Harap pilih harga Purchase Order (PO) yang akan dijual.')
          return
        }
        if (qtyNum > chosenGroup.totalFreeQty) {
          alert(`Stok pada harga PO ${chosenGroup.poNumbers.join(', ')} hanya tersisa ${chosenGroup.totalFreeQty}.`)
          return
        }
        selectedBatchId = chosenGroup.batchIds[0]
        selectedBatchIds = chosenGroup.batchIds
        selectedPoNumber = chosenGroup.poNumbers.join(', ')
        unitCost = chosenGroup.unitCost !== null ? chosenGroup.unitCost : avgCost
        isCostOverridden = true
      } else {
        unitCost = avgCost
        isCostOverridden = true
      }

      const rawItemPay = data.itemPayAmount
      const parsedItemPay = Number(rawItemPay)
      if (rawItemPay === undefined || rawItemPay === '' || Number.isNaN(parsedItemPay) || parsedItemPay <= 0) {
        alert('Harga jual wajib diisi dan tidak boleh kosong atau 0.')
        return
      }
      customUnitPrice = parsedItemPay
      itemPayAmount = parsedItemPay * qtyNum
      hasCustomPayAmount = true
    }

    const resolvedUnitPrice = prodObj?.isUncertainCost && customUnitPrice !== undefined
      ? customUnitPrice
      : (unitPrice > 0 ? unitPrice : 0)

    const item = {
      product: _id,
      productId: _id,
      productName: name,
      unitPrice: resolvedUnitPrice,
      qty: qtyNum,
      batches: data.batches,
      batchId: selectedBatchId,
      batchIds: selectedBatchIds,
      purchaseOrderNumber: selectedPoNumber,
      price: qtyNum * resolvedUnitPrice,
      discountType,
      discountValue,
      taxes,
      debt: data.debt,
      warehouseId: data.warehouseId,
      unitCost,
      totalCost: unitCost * qtyNum,
      isCostOverridden,
      isUncertainCost: Boolean(prodObj?.isUncertainCost),
      payAmount: itemPayAmount,
      hasCustomPayAmount
    }

    if (qtyNum > Number(limit)) {
      alert('stock not enough')
    }
    else {
      const index = cart.findIndex(c => getCartItemId(c) === _id && (c.purchaseOrderNumber || '') === (selectedPoNumber || '') && (c.batchId || '') === (selectedBatchId || ''))

      if (index !== -1) {
        const newCart = [...cart]
        newCart[index] = {
          ...item
        }
        setCart(newCart)
      }
      else {
        setCart(
          [
            item,
            ...cart
          ]
        )
      }
    }


  }

  function submit(data: any) {
    const formData = new FormData()
    formData.append("id", masterAccountId)
    formData.append("contract", contract as any)
    formData.append("attachment", attachment as any)
    formData.append("productType", "good")
    formData.append("userId", userId)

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

  async function attachmentSubmit(e: any) {
    const file = e.target.files[0]
    setAttachment(file)
    setAttachmentFileName(file.name)
  }

  async function contractSubmit(e: any) {
    const file = e.target.files[0]
    setContract(file)
    setContractFileName(file.name)
  }

  async function onProdChg(e: any) {
    newOrderForm.setValue('warehouseId', '')
    newOrderForm.setValue('batchId', '')
    const prodId = String(e.target.value || '').split('/')[0]
    if (!prodId || prodId === 'Available Product:') return
    const locationId = useAuth.getState().locationId;
    const locQuery = locationId && locationId !== 'null' && locationId !== 'undefined'
      ? `&locationId=${locationId}`
      : ''
    const url = `/api/web/csale?prod=${prodId}${locQuery}`

    getDSaleStockFn.fn(url, JSON.stringify({}), result => { })
  }

  function cartToggle(dst: string) {
    if (dst === "toCart") {
      customRef.current?.close()
      cartRef.current?.showModal()
    }
    else {
      cartRef.current?.close()
      customRef.current?.showModal()
    }
  }


  function removeFromCart(indexToRemove: number) {
    setCart((prev) => prev.filter((_, idx) => idx !== indexToRemove))
  }

  function getTotalDiscount(cart: any[], d: string) {
    const itemDiscounts = cart.map((c) => {
      const gross = getCartItemGross(c)
      const qty = Number(c.qty) || 0
      if (c.discountType === 'percent' || c.discountType === 'percentage') {
        const disc = Number(c.discountValue) || 0
        return (disc / 100) * gross
      }
      if (c.discountType === 'fixed') {
        const disc = Number(c.discountValue) || 0
        return disc * qty
      }
      return 0
    })

    const _discount = itemDiscounts.reduce((a, b) => a + b, 0)
    const orderDiscount = getOrderDiscountAmount(cart, d)
    return Math.round(_discount + orderDiscount)
  }

  function getSubTotal(cart: any[], d: string = discount) {
    const totalNet = cart.reduce((sum, c) => sum + getCartItemNet(c), 0)
    const orderDiscount = getOrderDiscountAmount(cart, d)
    return Math.max(0, Math.round(totalNet - orderDiscount))
  }

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
  }


  function done(fDiscount: number) {
    const discountType = discount.includes("%") ? 'percent' : 'fixed'
    const _payAmt = payAmt > 0 ? payAmt : (hasAnyCustomPayAmount ? computedPayAmount : 0)

    const _cart = cart.map((c) => {
      const productId = getCartItemId(c)
      const qty = c.qty
      const cSubtotal = getCartItemNet(c)
      const taxableAmount = getItemTaxableAmount(c, cart, discount)

      const exactTaxes = (c.taxes || []).map((t: any) => ({
        taxName: t.taxName,
        taxValue: t.taxValue,
        taxAmount: Math.round(calcItemTaxAmount(taxableAmount, t))
      }))

      return {
        productId,
        qty,
        subTotal: cSubtotal, // per-item subtotal after per-item discount (not the grand total)
        unitCost: c.unitCost ?? 0,
        totalCost: (c.unitCost ?? 0) * Number(qty || 0),
        isCostOverridden: Boolean(c.isCostOverridden),
        batchId: c.batchId || undefined,
        batchIds: c.batchIds || undefined,
        purchaseOrderNumber: c.purchaseOrderNumber || undefined,
        payAmount: c.hasCustomPayAmount ? Number(c.payAmount || 0) : undefined,
        taxes: exactTaxes,
        warehouseId: c.warehouseId
      }
    })

    const customCustomer = {
      name: customerName,
      address: customerAddress
    }

    const params = JSON.stringify({
      id: masterAccountId,
      cart: _cart,
      discountType,
      discountValue: fDiscount,
      tax,
      taxes: orderTaxesSummary,
      total: payAmount,
      debt,
      payTerm,
      pickupDate,
      payAmount: _payAmt,
      paymentMethod,
      customCustomer,
      userId
    })


    directSellFn.fn('', params, async r => {
      window.location.href = `/sales/order`
      // const saleDate = r.saleDate
      // const salesOrderNumber = r.salesOrderNumber
      // const [{ productId, qty }] = r.cart // (productId)
      // const _product = await fetch(`/api/web/product?_id=${productId}`)
      // const response = await _product.json()
      // const product = r.cart.length > 1 ? 'various item' : response.result
      // const variousItem = cart.length > 1 ? true : false
      // const quantity = variousItem ? '?' : qty
      // const total = r.total
      // const discountType = r.discountType
      // const discountValue = r.discountValue
      // const taxValue = r.taxValue
      // const payTerm = r.payTerm

      // const result = {
      //   _id: r._id,
      //   saleDate,
      //   salesOrderNumber,
      //   cart: r.cart,
      //   product,
      //   variousItem,
      //   quantity,
      //   total,
      //   discountType,
      //   discountValue,
      //   taxValue,
      //   payTerm,
      //   pickupDate,
      //   customCustomer
      // }

      // getOrdersFn.reset(
      //   [
      //     result,
      //     ...getOrdersFn.result
      //   ]
      // )

      // setDirectSellMode(
      //   false
      // )

    })
  }

  const filteredOrders = useMemo(() => {
    if (!getOrdersFn.result) return [];

    return getOrdersFn.result.filter((order: any) => {
      const matchesSearch = searchTerm === "" ||
        (order.salesOrderNumber?.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (order.customCustomer?.name?.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (order.customer?.bussinessName?.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (order.product?.productName?.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchesOrderNumber = filterOrderNumber === "" ||
        order.salesOrderNumber?.toLowerCase().includes(filterOrderNumber.toLowerCase());

      const matchesPickupDate = filterPickupDate === "" ||
        (order.pickupDate && new Date(order.pickupDate).toISOString().split('T')[0] === filterPickupDate);

      return matchesSearch && matchesOrderNumber && matchesPickupDate;
    });
  }, [getOrdersFn.result, searchTerm, filterOrderNumber, filterPickupDate]);

  function onCustomerChg(e: any) {
    setCustomerName(e.target.value)
    const customer = getCustomersFn.result?.find((customer: any) => customer.bussinessName === e.target.value)
    if (customer) setCustomerAddress(customer.address)
  }

  const searchParams = useSearchParams()
  const qNumber = searchParams.get("qNumber")

  useEffect(() => {
    if (hasHydrated && qNumber) {
      const url = `/api/web/quotations?qNumber=${qNumber}&type=good`
      fetch(url)
        .then(res => res.json())
        .then(data => {
          if (data.result && data.result.length > 0) {
            const q = data.result[0]
            setDirectSellMode(true)
            setCustomerName(q.customer?.bussinessName || "")
            setCustomerAddress(q.customer?.address || "")
            setDiscount(q.discountType === "percent" ? `${q.discountValue}%` : `${q.discountValue}`)

            const prefilledCart = q.cart.map((item: any) => {
              // We need to find the product object for this cart item
              // But for the Direct Sale form, it expects a string like "id/name/limit/price/discountType/discountValue"
              // We'll try to find it in getProductsFn.result
              const p = getProductsFn.result?.find((prod: any) => prod._id === item.productId)
              if (p) {
                return {
                  product: p._id,
                  productId: p._id,
                  productName: p.productName,
                  unitPrice: Number(p.sellingPrice) || 0,
                  qty: item.qty,
                  price: item.subTotal,
                  discountType: q.discountType,
                  discountValue: q.discountValue,
                  taxes: item.taxes || [],
                  warehouseId: item.warehouseId
                }
              }
              return null
            }).filter((i: any) => i !== null)

            setCart(prefilledCart)
          }
        })
    }
  }, [hasHydrated, qNumber, getProductsFn.result])

  function openAdjustmentModal(order: any) {
    setAdjustmentTargetOrder(order)
    adjustmentModalRef.current?.showModal()
  }

  function openUnavailableModal(order: any) {
    setUnavailableTargetOrder(order)
    if (order.cart && order.cart.length > 0) {
      setUnavailablePid(order.cart[0].productId)
    }
    setUnavailableQty(1)
    markUnavailableModalRef.current?.showModal()
  }

  function submitUnavailable(e: React.FormEvent) {
    e.preventDefault()
    if (!unavailableTargetOrder) return

    const selectedCartItem = unavailableTargetOrder.cart.find((c: any) => c.productId === unavailablePid)
    if (!selectedCartItem) {
      alert("Please select a valid product.")
      return
    }

    if (unavailableQty > selectedCartItem.qty || unavailableQty <= 0) {
      Swal.fire({
        title: "Error",
        text: "Gagal: Jumlah tidak valid atau melebihi jumlah pesanan",
        icon: "error",
        confirmButtonText: "OK"
      })
      return
    }

    const existingIndex = unAvailableList.findIndex((c: any) => c.id === unavailablePid)
    if (existingIndex !== -1) {
      const newUnAvailableList = [...unAvailableList]
      newUnAvailableList[existingIndex] = { qty: unavailableQty.toString(), id: unavailablePid }
      setUnAvailableList(newUnAvailableList)
    } else {
      setUnAvailableList([
        ...unAvailableList,
        { qty: unavailableQty.toString(), id: unavailablePid }
      ])
    }

    markUnavailableModalRef.current?.close()
    Swal.fire({
      title: "Success",
      text: "Produk ditandai ke daftar unavailable.",
      icon: "success",
      timer: 1500,
      showConfirmButton: false
    })
  }

  function addUnvailable(order: any) {
    openUnavailableModal(order)
  }

  function remove(id: string) {
    setUnAvailableList(unAvailableList.filter((item: any) => item.id !== id))
  }


  useEffect(() => {
    if (hasHydrated) {
      const url4 = `/api/web/order?id=${masterAccountId}&type=good`
      const url = `/api/web/products?id=${masterAccountId}&type=good`
      const url2 = `/api/web/location?id=${masterAccountId}`
      const url3 = `/api/web/tax?id=${masterAccountId}`
      const url5 = `/api/web/bank-accounts?id=${masterAccountId}`
      const url6 = `/api/web/customers?id=${masterAccountId}`
      const url7 = `/api/web/refund?id=${masterAccountId}`
      const url8 = `/api/web/companies?id=${masterAccountId}`

      getProductsFn.fn(url, JSON.stringify({}), _ => { })
      getLocationsFn.fn(url2, JSON.stringify({}), _ => { })
      getOrdersFn.fn(url4, JSON.stringify({}), (_) => { })
      getTaxesFn.fn(url3, JSON.stringify({}), (_) => { })
      bankAccountFn.fn(url5, JSON.stringify({}), (_) => { })
      getCustomersFn.fn(url6, JSON.stringify({}), (_) => { })
      getRefundsFn.fn(url7, JSON.stringify({}), (_) => { })
      getCompaniesFn.fn(url8, JSON.stringify({}), (_) => { })
    }
  }, [masterAccountId])

  return directSellMode ? (
    <>
      <div className="h-full p-6 flex flex-col gap- text-black">
        <div className="bg-white flex-1 min-h-0 overflow-y-auto border-t-4 border-blue-900 flex flex-col lg:flex-row relative lg:divide-x">
          <div className="flex flex-col gap-3 divide-y p-3">
            <form className="flex flex-col p-6 gap-3">
              <div className="flex flex-row items-center gap-3">
                <label className="w-[70px]">Customer</label>
                <input
                  placeholder="quantity"
                  type="text"
                  value={customerName}
                  className="input flex-1"
                  list="customers"
                  onChange={(e) => onCustomerChg(e)}
                />
                <datalist id="customers">
                  {getCustomersFn.result?.map((customer: any) => (
                    <option key={customer._id} value={customer.bussinessName} />
                  ))}
                </datalist>
              </div>
              <div className="flex flex-row items-center gap-3">
                <label className="w-[70px]">Address</label>
                <input
                  placeholder="address"
                  type="text"
                  value={customerAddress}
                  className="input flex-1"
                  onChange={(e) => setCustomerAddress(e.target.value)}
                />
              </div>
              <div className="flex flex-row items-center gap-3">
                <label className="w-[70px]">Discount</label>
                <input
                  value={discount}
                  placeholder="discount value" {...newOrderForm.register("discount", { onChange: (e) => setDiscount(e.target.value === '' ? '0' : e.target.value) })}
                  type="text" className="input flex-1"
                />
              </div>
              <div className={`flex flex-row items-center gap-3`}>
                <label className="w-[85px]">Payment Method</label>
                <select {...newOrderForm.register('paymentMethod', { onChange: (e) => setPaymentMethod(e.target.value) })} className="select w-full">
                  <option>Cash</option>
                  {bankAccountFn.result?.map((bankAccount: any) => (
                    <option value={`transfer to ${bankAccount.bank}`} key={bankAccount._id}>transfer to {bankAccount.bank} ({bankAccount.accountName})</option>
                  ))}
                </select>
              </div>
              <div className={`flex flex-row items-center gap-3 ${watchDebt === 'yes' ? '' : 'hidden'}`}>
                <label className="w-[70px]">Pay term</label>
                <label className="input flex-1">
                  <input {...newOrderForm.register('payTerm', { onChange: (e) => setPayTerm(e.target.value) })} type="date" placeholder="pay term" />
                </label>
              </div>
              <div className={`flex flex-row items-center gap-3`}>
                <label className="w-[70px]">Pickup date</label>
                <label className="input flex-1">
                  <input {...newOrderForm.register('pickupDate', { onChange: (e) => setPickupDate(e.target.value) })} type="date" placeholder="pickup date" />
                </label>
              </div>
              {!(selectedProductObj?.isUncertainCost || cart.some((c: any) => c.isUncertainCost)) && (
                <div className={`flex flex-col gap-1`}>
                  <div className={`flex flex-row items-center gap-3`}>
                    <label className="w-[70px]">Pay Amount</label>
                    <input
                      placeholder={hasAnyCustomPayAmount ? `${computedPayAmount} (dari nominal per produk)` : `${payAmount} (default: full total)`}
                      {...newOrderForm.register("payAmount", { onChange: (e) => setPayAmt(parseInt(e.target.value) || 0) })}
                      type="number"
                      className="input flex-1"
                      min={0}
                    />
                  </div>
                  {hasAnyCustomPayAmount && payAmt === 0 && (
                    <p className="text-[11px] text-blue-700 ml-[82px]">
                      Menggunakan nominal pembayaran spesifik produk: Rp {computedPayAmount.toLocaleString("id-ID")}
                    </p>
                  )}
                </div>
              )}
            </form>
            <form className="flex-1 flex flex-col gap-3 p-6" onSubmit={newOrderForm.handleSubmit(addToCart)}>
              <div className="flex flex-row items-center gap-3">
                <label className="w-[85px]">Product</label>
                <select {...newOrderForm.register('product', { onChange: onProdChg })} className="select w-full">
                  <option value="">Available Product:</option>
                  {
                    getProductsFn?.result?.map((p: any) => {
                      return (
                        <option key={p._id} value={p._id}>{p.productName}</option>
                      )
                    })
                  }
                </select>
              </div>
              <div className="flex flex-row items-center gap-3">
                <label className="w-[85px]">Warehouse</label>
                <select {...newOrderForm.register('warehouseId')} className="select w-full">
                  <option value="">Available Warehouse:</option>
                  {
                    getDSaleStockFn?.result?.map((l: any) => {
                      let displayAvailable: string | number = l.available;
                      const factor = Number(selectedProductObj?.ftb?.factorToBase) || Number(selectedProductObj?.conversionValue) || 0;
                      const unitSym = (typeof selectedProductObj?.unit === 'object' ? selectedProductObj?.unit?.symbol : '') || selectedProductObj?.conversionRatioX || '';
                      const baseSym = (typeof selectedProductObj?.ftb === 'object' ? selectedProductObj?.ftb?.symbol : '') || '';
                      if (selectedProductObj && factor > 0) {
                        displayAvailable = `${l.available / factor} ${unitSym}`.trim();
                        if (baseSym && baseSym !== unitSym) {
                          displayAvailable += ` (${l.available} ${baseSym})`;
                        }
                      }
                      return (
                        <option key={l._id} value={l._id} >{l.name} ({displayAvailable})</option>
                      )
                    })
                  }
                </select>
              </div>
              <div className="flex flex-row items-center gap-3">
                <label className="w-[70px]">
                  Qty
                  {selectedProductObj && (
                    <span className="block text-[11px] text-slate-400 font-normal">
                      ({(typeof selectedProductObj?.ftb === 'object' ? selectedProductObj?.ftb?.symbol : '') ||
                        (typeof selectedProductObj?.unit === 'object' ? selectedProductObj?.unit?.symbol : '') ||
                        selectedProductObj?.conversionRatioY ||
                        selectedProductObj?.conversionRatioX ||
                        'pcs'})
                    </span>
                  )}
                </label>
                <input placeholder="quantity" {...newOrderForm.register("qty")} type="text" className="input flex-1" />
              </div>
              {selectedProductObj && (() => {
                const factor = Number(selectedProductObj.ftb?.factorToBase) || Number(selectedProductObj.conversionValue) || 0
                const unitPrice = Number(factor > 0
                  ? (selectedProductObj.smallestUnitPrice || (Number(selectedProductObj.sellingPrice) / factor))
                  : selectedProductObj.sellingPrice) || 0
                const discType = selectedProductObj.discountType || 'none'
                const rawDiscVal = Number(selectedProductObj.discountValue) || 0
                const discVal = (discType === 'fixed' && factor > 0) ? rawDiscVal / factor : rawDiscVal
                const isPercent = discType === 'percent' || discType === 'percentage'
                const hasDisc = (isPercent || discType === 'fixed') && discVal > 0
                const netUnitPrice = isPercent
                  ? Math.max(0, unitPrice - (unitPrice * discVal) / 100)
                  : discType === 'fixed'
                    ? Math.max(0, unitPrice - discVal)
                    : unitPrice
                const appTax = String(selectedProductObj.applicableTax || 'none')
                const hasTax = appTax && appTax.toLowerCase() !== 'none' && appTax.toLowerCase() !== 'no'
                const resolvedTaxes = resolveProductTaxes(selectedProductObj)
                const taxLabelStr = appTax.toLowerCase() === 'ppn'
                  ? 'PPN 11%'
                  : appTax.toLowerCase() === 'ppn12'
                    ? 'PPN 12%'
                    : appTax.toUpperCase()
                const taxModeStr = String(selectedProductObj.sellingPriceTaxType || 'inclusive').toLowerCase() === 'exclusive'
                  ? 'Exclusive (+pajak)'
                  : 'Inclusive'
                return (
                  <div className="px-3 py-2 rounded-lg bg-blue-50/70 border border-blue-200 text-xs text-slate-700 flex flex-col gap-1">
                    {hasDisc && (
                      <div className="flex justify-between items-center text-emerald-700">
                        <span>Diskon Varian:</span>
                        <span className="font-semibold">
                          {isPercent ? `${discVal}%` : `Rp ${Math.round(discVal).toLocaleString("id-ID")}`}
                        </span>
                      </div>
                    )}
                    {hasTax && (
                      <div className="flex justify-between items-center text-amber-800">
                        <span>Pajak Varian:</span>
                        <span className="font-semibold">
                          {resolvedTaxes.length > 0
                            ? `${resolvedTaxes.map((t) => `${t.taxName} (${t.taxValue}%)`).join(', ')}`
                            : `${taxLabelStr} — ${taxModeStr}`}
                        </span>
                      </div>
                    )}
                  </div>
                )
              })()}
              {selectedProductObj && (
                selectedProductObj.isUncertainCost ? (
                  <div className="flex flex-col gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200">
                    {watchWarehouseId && (
                      <div className="flex flex-row items-center gap-3">
                        <label className="w-[110px] text-xs font-semibold text-amber-900">Pilih Harga PO</label>
                        {groupedPoBatches.length > 0 ? (
                          <select
                            {...newOrderForm.register("batchId")}
                            className="select select-sm flex-1 bg-white"
                          >
                            <option value="">-- Pilih Harga PO --</option>
                            {groupedPoBatches.map((g) => {
                              const costStr = g.unitCost !== null
                                ? `Rp ${g.unitCost.toLocaleString("id-ID")}`
                                : "Modal belum tercatat"
                              return (
                                <option key={g.key} value={g.key}>
                                  {costStr} — {g.poNumbers.join(', ')} (Stok: {g.totalFreeQty})
                                </option>
                              )
                            })}
                          </select>
                        ) : (
                          <span className="text-xs text-red-600 font-medium">Tidak ada batch PO aktif dengan stok tersedia di gudang ini.</span>
                        )}
                      </div>
                    )}
                    <div className="flex flex-row items-center gap-3">
                      <label className="w-[110px] text-xs font-semibold text-amber-900">Harga jual</label>
                      <input
                        type="number"
                        min={1}
                        required
                        placeholder="Masukkan harga jual (> 0)"
                        {...newOrderForm.register("itemPayAmount", {
                          required: "Harga jual tidak boleh kosong",
                          min: { value: 1, message: "Harga jual harus lebih dari 0" }
                        })}
                        className="input input-sm flex-1 bg-white"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 flex justify-between items-center">
                    <span>Modal (Cost Average Weight):</span>
                    <span className="font-semibold text-slate-800">Rp {selectedProductAvgCost.toLocaleString("id-ID")} / unit</span>
                  </div>
                )
              )}
              <div className="flex flex-row gap-2 mt-6">
                <button type="submit" className="bg-black p-3 rounded-md text-white w-full">
                  add
                </button>
                <button onClick={() => done(getTotalDiscount(cart, discount))} type="button" className="bg-black p-3 rounded-md text-white w-full">
                  done
                </button>
                <button onClick={() => setDirectSellMode(false)} type="button" className="bg-red-900 p-3 rounded-md text-white w-full">
                  cancel
                </button>
              </div>
            </form>

          </div>

          <div className="flex-1 flex flex-col divide-y p-6">
            <div className="p-3">
              <p className="py-4 font-bold text-red-900">Please review your order once more</p>
              <ul className="flex flex-col gap-2">
                {
                  cart.map((c, idx) => {
                    const qtyNum = Number(c.qty || 0)
                    const grossPrice = getCartItemGross(c)
                    const netPrice = getCartItemNet(c)
                    const itemDiscount = Math.max(0, grossPrice - netPrice)
                    const taxableAmount = getItemTaxableAmount(c, cart, discount)
                    const itemTaxes = Array.isArray(c.taxes) ? c.taxes : []
                    const itemTaxAmount = itemTaxes.reduce(
                      (tSum: number, t: any) => tSum + Math.round(calcItemTaxAmount(taxableAmount, t)),
                      0
                    )
                    const itemExclusiveTax = itemTaxes.reduce(
                      (tSum: number, t: any) => tSum + (t?.taxType === 'inclusive' ? 0 : Math.round(calcItemTaxAmount(taxableAmount, t))),
                      0
                    )
                    const totalCost = Number(c.totalCost ?? (Number(c.unitCost || 0) * qtyNum))
                    const itemDefaultTotal = taxableAmount + itemExclusiveTax
                    const orderTotalForShare = Math.max(0, Math.round(getSubTotal(cart, discount) + exclusiveTax))
                    const itemPaid = payAmt > 0
                      ? (cart.length === 1
                        ? payAmt
                        : (orderTotalForShare > 0 ? payAmt * (itemDefaultTotal / orderTotalForShare) : payAmt / cart.length))
                      : (c.hasCustomPayAmount ? (Number(c.payAmount) || 0) : itemDefaultTotal)
                    const totalTaxRate = itemTaxes.reduce(
                      (rSum: number, t: any) => rSum + (Number(t?.taxValue) || 0),
                      0
                    )
                    const estRevenueExclTax = totalTaxRate > 0
                      ? itemPaid / (1 + totalTaxRate / 100)
                      : itemPaid
                    const estProfit = estRevenueExclTax - totalCost
                    return (
                      <li key={getCartItemId(c) || idx} className="text-sm border-b border-slate-100 pb-1.5">
                        <div className="flex justify-between items-center font-medium gap-2">
                          <span>{`${getCartItemName(c)} @ ${c.qty}`}</span>
                          <div className="flex items-center gap-2">
                            <span>
                              Rp {Math.round(grossPrice).toLocaleString("id-ID")}
                              {itemTaxes.length > 0 && (
                                <span className="ml-1.5 text-xs text-amber-700 font-normal">
                                  (+{itemTaxes.map((t: any) => `${t.taxName} ${t.taxValue}%`).join(', ')})
                                </span>
                              )}
                            </span>
                          </div>
                        </div>
                        <div className="flex justify-between items-center text-xs text-slate-500 mt-0.5">
                          <span className="flex items-center gap-2">
                            <span></span>
                          </span>
                        </div>
                      </li>
                    )
                  })
                }
              </ul>
            </div>
            <div className="p-3 flex flex-col gap-1 text-sm">
              <p className="flex justify-between">
                <span>Total discount :</span>
                <span>Rp {getTotalDiscount(cart, discount).toLocaleString("id-ID")}</span>
              </p>
              <p className="flex justify-between">
                <span>Total Item :</span>
                <span>Rp {cartSummary.totalItem.toLocaleString("id-ID")}</span>
              </p>
              <p className="flex justify-between">
                <span>Subtotal :</span>
                <span>Rp {cartSummary.subtotal.toLocaleString("id-ID")}</span>
              </p>
              <p className="flex justify-between">
                <span>Total tax :</span>
                <span>Rp {tax.toLocaleString("id-ID")}</span>
              </p>
              <p className="flex justify-between font-bold text-base pt-1 border-t border-slate-200 mt-1">
                <span>Total :</span>
                <span>Rp {(tax > 0 ? total : _total).toLocaleString("id-ID")}</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  )
    :
    (
      <>
        <div className="h-full p-3 md:p-6 flex flex-col gap-3 text-black print:hidden">
          {showTitle && <span className="page-title">Product Order</span>}
          <div className="bg-white flex-1 min-h-0 overflow-y-auto border-t-4 border-blue-900 flex flex-col p-6 gap-6 relative">
            <div className="flex flex-col sm:flex-row gap-2 items-start sm:items-center">
              <span className="self-center">All order</span>
              <div className="ml-auto flex flex-row gap-2">
                <input
                  type="date"
                  placeholder="Filter by Pickup Date"
                  className="toolbar-search"
                  value={filterPickupDate}
                  onChange={(e) => setFilterPickupDate(e.target.value)}
                />
                <input
                  type="text"
                  placeholder="Filter Order Number"
                  className="toolbar-search"
                  value={filterOrderNumber}
                  onChange={(e) => setFilterOrderNumber(e.target.value)}
                />
                <button onClick={() => setDirectSellMode(true)} className="bg-black text-white p-3 rounded-full">
                  <HugeiconsIcon
                    icon={AddCircleHalfDotIcon}
                    color="white"
                    size={24}
                  />
                </button>
                <Link href="/sales/order?type=service" className="bg-black text-white rounded-full p-3 inline-flex items-center justify-center">
                  <HugeiconsIcon icon={ArrowLeftRightIcon} color="white" size={24} />
                </Link>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 items-start sm:items-center">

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
                  <div className="overflow-x-auto w-full min-h-[400px] pb-32">
                    <table className="table text-center whitespace-nowrap">
                      <thead>
                        <tr>
                          <th>Sale Date</th>
                          <th>Order Number</th>
                          <th>Product</th>
                          <th>Customer</th>
                          <th>Price</th>
                          <th>Discount</th>
                          <th>Tax</th>
                          <th>Pay Term</th>
                          <th>Pickup date</th>
                          <th>...</th>
                        </tr>
                      </thead>
                      <tbody>
                        {
                          filteredOrders.map((x: any, index: number) => {
                            return (
                              <tr key={index} className={x.void ? 'opacity-50 bg-red-50' : ''}>
                                <td>
                                  <div className="flex items-center gap-2">
                                    {new Date(x.saleDate).toLocaleDateString("id-ID")}
                                    {x.void && (
                                      <span className="badge badge-error badge-xs text-white font-bold tracking-wider">VOID</span>
                                    )}
                                  </div>
                                </td>
                                <td>
                                  <div className="flex flex-col items-center justify-center gap-1.5">
                                    <div className="flex items-center gap-2 whitespace-nowrap">
                                      <span className="font-medium text-gray-800">{x.salesOrderNumber}</span>
                                    </div>
                                    {x.taxInvoiceNumber && <div className="text-[11px] font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md border border-gray-200">FP: {x.taxInvoiceNumber}</div>}
                                  </div>
                                </td>
                                <td>
                                  {x.variousItem ? (
                                    <div className="dropdown dropdown-hover dropdown-right dropdown-end z-[100]">
                                      <div tabIndex={0} role="button" className="font-bold text-[11px] bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-full border border-indigo-200 cursor-pointer hover:bg-indigo-100 transition-colors inline-block whitespace-nowrap shadow-sm">
                                        {(x.cart?.length || 0)} Items
                                      </div>
                                      <ul tabIndex={0} className="dropdown-content z-[110] menu p-3 shadow-2xl bg-white rounded-xl w-64 text-left border border-gray-100 ml-2 mt-[-20px] max-h-[300px] flex-nowrap overflow-y-auto">
                                        <li className="menu-title text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 border-b border-gray-100 pb-2 px-1">Isi Keranjang</li>
                                        {x.cart?.map((c: any, i: number) => {
                                          const pId = c.productId?._id || c.productId
                                          const prodName = c.productId?.productName || getProductsFn.result?.find((p: any) => p._id === pId)?.productName || 'Unknown Product'
                                          return (
                                            <li key={i} className="py-1">
                                              <div className="flex justify-between items-start gap-2 p-1.5 hover:bg-gray-50 rounded-lg pointer-events-none">
                                                <span className="text-xs font-semibold text-gray-700 whitespace-normal leading-tight">{prodName}</span>
                                                <span className="text-[10px] font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded-md mt-0.5 whitespace-nowrap border border-blue-100">x{c.qty}</span>
                                              </div>
                                            </li>
                                          )
                                        })}
                                      </ul>
                                    </div>
                                  ) : (
                                    <span className="font-medium text-gray-700 whitespace-normal block min-w-[120px] max-w-[160px]">{x.product?.productName || '-'}</span>
                                  )}
                                </td>
                                <td>{x.customCustomer ? x.customCustomer.name : (x.customer?.bussinessName || '-')}</td>
                                <td>{Number(x.total).toLocaleString("id-ID")}</td>
                                <td>{x.discountType === "percent" ? Math.round(x.total * (x.discountValue / 100)).toLocaleString("id-ID") : Number(x.discountValue).toLocaleString("id-ID")}</td>
                                <td>{Number(x.taxValue).toLocaleString("id-ID")}</td>
                                <td>{x.payTerm ? new Date(x.payTerm).toLocaleDateString("id-ID") : '-'}</td>
                                <td>{x.pickupDate ? new Date(x.pickupDate).toLocaleDateString("id-ID") : '-'}</td>
                                <td>
                                  <div className="dropdown dropdown-left dropdown-bottom z-50">
                                    <div tabIndex={0} role="button" className="btn btn-sm btn-ghost btn-circle relative">
                                      {x.adjustment && x.adjustment.length > 0 && (
                                        <div className="absolute top-0 right-0 w-2.5 h-2.5 bg-amber-500 rounded-full border border-white"></div>
                                      )}
                                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-5">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 12.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 18.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Z" />
                                      </svg>
                                    </div>
                                    <ul tabIndex={0} className="dropdown-content menu p-2 shadow-2xl bg-base-100 rounded-box w-56 flex flex-col gap-1 border border-base-300 z-[100] text-sm">
                                      <li>
                                        <button onClick={() => openEditOrderModal(x)} className="flex items-center gap-3">
                                          <HugeiconsIcon icon={Edit03Icon} size={18} />
                                          <span className="font-semibold text-gray-700">Edit Order</span>
                                        </button>
                                      </li>
                                      <li>
                                        {
                                          x.taxInvoiceNumber ? (
                                            <button onClick={() => openEditTaxInvoiceModal(x)} className="flex items-center gap-3">
                                              <HugeiconsIcon icon={Edit03Icon} size={18} />
                                              <span className="font-semibold text-gray-700">Edit Faktur Pajak</span>
                                            </button>
                                          ) : (
                                            <button onClick={() => openTaxInvoiceModal(x)} className="flex items-center gap-3">
                                              <HugeiconsIcon icon={Edit03Icon} size={18} />
                                              <span className="font-semibold text-gray-700">Input Faktur Pajak</span>
                                            </button>
                                          )
                                        }
                                      </li>
                                      <li>
                                        <button onClick={() => openOrderCartModal(x)} className="flex items-center gap-3">
                                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-5">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 0 0-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 0 0-16.536-1.84M7.5 14.25 5.106 5.272M6 20.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm12.75 0a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z" />
                                          </svg>
                                          <span className="font-semibold text-gray-700">Refund</span>
                                        </button>
                                      </li>
                                      {x.adjustment && x.adjustment.length > 0 && (
                                        <li className="hidden">
                                          <button onClick={() => openAdjustmentModal(x)} className="flex items-center gap-3 text-amber-600 hover:text-amber-700 hover:bg-amber-50">
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-5">
                                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                            </svg>
                                            <span className="font-semibold">Info Adjustment</span>
                                            <span className="badge badge-sm badge-warning">{x.adjustment.length}</span>
                                          </button>
                                        </li>
                                      )}
                                      <li className="hidden">
                                        <button onClick={() => addUnvailable(x)} className="flex items-center gap-3 text-red-600 hover:text-red-700 hover:bg-red-50">
                                          <HugeiconsIcon icon={Delete01Icon} size={18} />
                                          <span className="font-semibold">Mark Unavailable</span>
                                        </button>
                                      </li>
                                      <li className="hidden">
                                        <button onClick={() => activateInvoice(x, x.salesOrderNumber)} className="flex items-center gap-3 text-blue-600 hover:text-blue-700 hover:bg-blue-50">
                                          {activateInvoiceFn.loading ? <span className="loading loading-spinner loading-xs"></span> : <HugeiconsIcon icon={AddInvoiceIcon} size={18} />}
                                          <span className="font-semibold">Activate Invoice</span>
                                        </button>
                                      </li>
                                      <li>
                                        <button onClick={() => setBonFakturOrder(x)} className="flex items-center gap-3 text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50">
                                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-[18px]">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M6.72 13.829c-.24.03-.48.062-.72.096m.72-.096a42.415 42.415 0 0 1 10.56 0m-10.56 0L6.34 18m10.94-4.171c.24.03.48.062.72.096m-.72-.096L17.66 18m0 0 .229 2.523a1.125 1.125 0 0 1-1.12 1.227H7.231c-.662 0-1.18-.568-1.12-1.227L6.34 18m11.318 0h1.091A2.25 2.25 0 0 0 21 15.75V9.456c0-1.081-.768-2.015-1.837-2.175a48.055 48.055 0 0 0-1.913-.247M6.34 18H5.25A2.25 2.25 0 0 1 3 15.75V9.456c0-1.081.768-2.015 1.837-2.175a48.041 48.041 0 0 1 1.913-.247m10.5 0a48.536 48.536 0 0 0-10.5 0m10.5 0V3.375c0-.621-.504-1.125-1.125-1.125h-8.25c-.621 0-1.125.504-1.125 1.125v3.659M18 10.5h.008v.008H18V10.5Zm-3 0h.008v.008H15V10.5Z" />
                                          </svg>
                                          <span className="font-semibold">Buat Bon Faktur</span>
                                        </button>
                                      </li>
                                      {!x.void && (
                                        <li>
                                          <button
                                            onClick={() => openVoidModal(x)}
                                            className="flex items-center gap-3 text-orange-600 hover:text-orange-700 hover:bg-orange-50"
                                          >
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-[18px]">
                                              <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 0 0 5.636 5.636m12.728 12.728A9 9 0 0 1 5.636 5.636m12.728 12.728L5.636 5.636" />
                                            </svg>
                                            <span className="font-semibold">Void Order</span>
                                          </button>
                                        </li>
                                      )}
                                    </ul>
                                  </div>
                                </td>
                              </tr>
                            )
                          })
                        }
                      </tbody>
                    </table>
                  </div>
            }
            <button onClick={() => setOpenDialog(true)} className="bg-black p-3 text-white rounded-full absolute bottom-10 right-10">
              <HugeiconsIcon icon={AddInvoiceIcon} />
            </button>
          </div>
        </div>
        {/* bagian yang saya tandai */}

        <dialog id="my_modal_3" ref={cartRef} className="modal text-black">
          <div className="modal-box flex flex-col gap-3">
            <h3 className="text-lg font-bold">Cart!</h3>
            <p className="py-4">Please review your order once more</p>
            <ul className="flex flex-col gap-2">
              {
                cart.map((c, idx) => {
                  const qtyNum = Number(c.qty) || 0
                  const itemGross = Math.round(getCartItemGross(c))
                  const isNonCostAvg = Boolean(c.isUncertainCost)
                  return (
                    <li key={c._id || getCartItemId(c) || idx} className="flex items-center justify-between gap-2 text-sm">
                      <span>{`${getCartItemName(c)} @ ${qtyNum}`}</span>
                      <div className="flex items-center gap-2">
                        <label className="text-xs text-slate-500">Harga jual:</label>
                        <input
                          type="number"
                          min={isNonCostAvg ? 1 : 0}
                          required={isNonCostAvg}
                          value={itemGross}
                          onChange={(e) => {
                            const rawVal = e.target.value
                            const parsedVal = Number(rawVal)
                            if (isNonCostAvg && (rawVal === '' || Number.isNaN(parsedVal) || parsedVal <= 0)) {
                              return
                            }
                            const nextTotalPrice = Math.max(0, parsedVal || 0)
                            const nextUnitPrice = qtyNum > 0 ? nextTotalPrice / qtyNum : 0
                            setCart((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                    ...item,
                                    unitPrice: nextUnitPrice,
                                    price: nextTotalPrice,
                                    payAmount: item.hasCustomPayAmount ? nextTotalPrice : item.payAmount,
                                  }
                                  : item
                              )
                            )
                          }}
                          className="w-36 border border-slate-300 px-2 py-1 rounded text-right"
                        />
                      </div>
                    </li>
                  )
                })
              }
            </ul>
            <p>===============================</p>
            <div className="flex flex-col gap-1 text-sm">
              <p className="flex justify-between">
                <span>Total Item :</span>
                <span>Rp {cartSummary.totalItem.toLocaleString("id-ID")} ({cartSummary.totalItemQty})</span>
              </p>
              <p className="flex justify-between">
                <span>Subtotal :</span>
                <span>Rp {cartSummary.subtotal.toLocaleString("id-ID")}</span>
              </p>
              <p className="flex justify-between">
                <span>Total Discount :</span>
                <span>Rp {cartSummary.totalDiscount.toLocaleString("id-ID")}</span>
              </p>
              <p className="flex justify-between">
                <span>DPP :</span>
                <span>Rp {cartSummary.dpp.toLocaleString("id-ID")}</span>
              </p>
              <p className="flex justify-between">
                <span>Total Tax :</span>
                <span>Rp {cartSummary.totalTax.toLocaleString("id-ID")}</span>
              </p>
              <p className="flex justify-between font-bold text-base pt-1 border-t border-slate-200 mt-1">
                <span>Total :</span>
                <span>Rp {cartSummary.total.toLocaleString("id-ID")}</span>
              </p>
              <p className="flex justify-between">
                <span>Selling Price :</span>
                <span>Rp {cartSummary.sellingPrice.toLocaleString("id-ID")}</span>
              </p>
              <p className="flex justify-between">
                <span>Total Modal :</span>
                <span>Rp {cartSummary.totalModal.toLocaleString("id-ID")}</span>
              </p>
              <p className="flex justify-between font-semibold text-emerald-700 pt-1 border-t border-slate-200 mt-1">
                <span>Profit :</span>
                <span>Rp {cartSummary.profit.toLocaleString("id-ID")}</span>
              </p>
            </div>
            <form>
              <input
                value={discount === '0' ? '' : discount}
                onChange={(e) => {
                  if (e.target.value === '') {
                    setDiscount('0')
                  }
                  else {
                    setDiscount(e.target.value)
                  }
                }}
                type="text"
                className="w-[300px] border-2 border-black p-3 rounded-md"
                placeholder="discount value"
              />
            </form>
            <div className="modal-action">
              <button className="btn" onClick={() => cartToggle("toPreorder")}>Back</button>
              <button className="btn">Order</button>
            </div>
          </div>
        </dialog>
        {/* akhir darir bagian yang saya tandai */}

        <dialog ref={customRef} id="my_modal_2" className="modal h-full text-black">
          <form onSubmit={newOrderForm.handleSubmit(addToCart)} className="modal-box w-11/12 max-w-2xl flex flex-col gap-3">
            <h3 className="text-lg font-bold">Preorder</h3>
            <div className="flex flex-row items-center gap-3">
              <label className="w-[85px]">Product</label>
              <select {...newOrderForm.register('product', { onChange: onProdChg })} className="select w-full">
                <option>Available Product:</option>
                {
                  getProductsFn?.result?.map((p: any) => {
                    return (
                      <option key={p._id} value={p._id}>{p.productName}</option>
                    )
                  })
                }
              </select>
            </div>
            <div className="flex flex-row items-center gap-3">
              <label className="w-[85px]">Location</label>
              <select {...newOrderForm.register('locationId')} className="select w-full">
                <option>Available Location:</option>
                {
                  getDSaleStockFn?.result?.map((l: any) => {
                    return (
                      <option key={l._id} value={l._id}>{l.name} ({l.allocated})</option>
                    )
                  })
                }
              </select>
            </div>
            <div className="flex flex-row items-center gap-3">
              <label className="w-[70px]">Qty</label>
              <input placeholder="quantity" {...newOrderForm.register("qty")} type="text" className="input flex-1" />
            </div>
            <div className="flex flex-row items-center gap-3">
              <label className="w-[85px]">Tax</label>
              <select multiple {...newOrderForm.register('ppn')} className="w-full h-28 overflow-y-auto border border-gray-300 rounded-lg p-2 bg-white text-sm">
                <option value="no">no tax</option>
                {
                  getTaxesFn?.result?.map((t: any) => {
                    return <option key={t._id} value={`${t.name}|${t.value}`}>{t.name} ({t.value}%)</option>
                  })
                }
              </select>
            </div>
            {addOrderFn.noResult || addOrderFn.error ? <label className="input-validator text-red-900" htmlFor="role">something went wrong</label> : <></>}
            <div className="flex flex-row gap-3 modal-action">
              <button className="btn bg-red-900 text-white">Add to cart</button>
              <button type="button" onClick={() => cartToggle("toCart")} className="btn bg-red-900 text-white">Cart</button>
            </div>
          </form>
        </dialog>
        <dialog ref={orderCartModalRef} className="modal text-black">
          <div className="modal-box w-11/12 max-w-5xl flex flex-col gap-3">
            <h3 className="text-lg font-bold">Order Cart: {selectedOrder?.salesOrderNumber}</h3>
            <div className="overflow-x-auto">
              <table className="table table-zebra w-full text-center">
                <thead>
                  <tr>
                    <th>Product Name</th>
                    <th>Qty</th>
                    <th>Subtotal</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder?.cart && selectedOrder.cart.length > 0
                    ? selectedOrder.cart.map((item: any, idx: number) => {
                      const prodId = item.productId?._id || item.productId
                      const whId = item.warehouseId?._id || item.warehouseId
                      const prodName =
                        item.productId?.productName ||
                        getProductsFn.result?.find((p: any) => p._id?.toString() === prodId?.toString())?.productName ||
                        'Unknown'
                      const locName =
                        getDSaleStockFn.result?.find((l: any) => l._id?.toString() === whId?.toString())?.name ||
                        'Unknown'
                      const refundItem = {
                        productId: prodId,
                        warehouseId: whId,
                        qty: item.qty,
                        subTotal: item.subTotal,
                        taxes: item.taxes || []
                      }
                      return (
                        <tr key={idx}>
                          <td>{prodName}</td>
                          <td>{item.qty}</td>
                          <td>{item.subTotal}</td>
                          <td>
                            <button
                              className="bg-red-800 text-white px-3 py-1 rounded-md text-sm"
                              onClick={() => initiateRefund(selectedOrder._id, refundItem)}
                            >
                              {refundFn.loading ? 'Refunding...' : 'Refund'}
                            </button>
                          </td>
                        </tr>
                      )
                    })
                    : selectedOrder?.product && typeof selectedOrder.product === 'object'
                      ? (
                        <tr>
                          <td>{selectedOrder.product.productName || 'Unknown'}</td>
                          <td>-</td>
                          <td>{selectedOrder.quantity ?? '-'}</td>
                          <td>{selectedOrder.total ?? '-'}</td>
                          <td>
                            <button
                              className="bg-red-800 text-white px-3 py-1 rounded-md text-sm"
                              onClick={() => initiateRefund(selectedOrder._id, {
                                productId: selectedOrder.product._id,
                                warehouseId: null,
                                qty: selectedOrder.quantity,
                                subTotal: selectedOrder.total,
                                taxes: []
                              })}
                            >
                              {refundFn.loading ? 'Refunding...' : 'Refund Log'}
                            </button>
                          </td>
                        </tr>
                      )
                      : (
                        <tr>
                          <td colSpan={5} className="text-center text-gray-500 py-4">No cart data available for this order.</td>
                        </tr>
                      )
                  }
                </tbody>
              </table>
            </div>
            <div className="modal-action">
              <button type="button" className="btn" onClick={() => orderCartModalRef.current?.close()}>Close</button>
            </div>
          </div>
        </dialog>

        <dialog ref={editOrderModalRef} className="modal text-black">
          <div className="modal-box w-11/12 max-w-4xl p-0 overflow-hidden rounded-2xl shadow-2xl flex flex-col" style={{ maxHeight: '90vh' }}>

            {/* Header */}
            <div className="bg-gradient-to-r from-slate-800 to-slate-900 px-6 py-5 flex items-center justify-between flex-shrink-0">
              <div>
                <h3 className="text-white text-xl font-bold tracking-tight">Edit Sales Order</h3>
                <p className="text-slate-400 text-sm mt-0.5">
                  {selectedOrder?.salesOrderNumber} &nbsp;·&nbsp; {selectedOrder?.cart?.length || 0} item(s)
                </p>
              </div>
              <button
                type="button"
                onClick={() => editOrderModalRef.current?.close()}
                className="text-slate-400 hover:text-white transition-colors p-1 rounded-lg hover:bg-slate-700"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="size-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={submitEditOrder} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto">

                {/* Discount section */}
                <div className="px-6 py-4 border-b border-gray-100 bg-amber-50">
                  <p className="text-xs font-bold text-amber-700 uppercase tracking-widest mb-3">Order-Level Discount</p>
                  <div className="flex flex-row gap-3 items-end">
                    <div className="flex flex-col gap-1 w-40">
                      <label className="text-xs font-semibold text-gray-600">Type</label>
                      <select
                        className="select select-bordered select-sm bg-white"
                        value={editingDiscountType}
                        onChange={e => setEditingDiscountType(e.target.value)}
                      >
                        <option value="none">No Discount</option>
                        <option value="fixed">Fixed (Rp)</option>
                        <option value="percent">Percentage (%)</option>
                      </select>
                    </div>
                    <div className="flex flex-col gap-1 flex-1 max-w-[180px]">
                      <label className="text-xs font-semibold text-gray-600">
                        Value {editingDiscountType === 'percent' ? '(%)' : editingDiscountType === 'fixed' ? '(Rp)' : ''}
                      </label>
                      <input
                        type="number"
                        className="input input-bordered input-sm bg-white"
                        min={0}
                        disabled={editingDiscountType === 'none'}
                        value={editingDiscountValue}
                        onChange={e => setEditingDiscountValue(parseInt(e.target.value) || 0)}
                      />
                    </div>
                    {editingDiscountType !== 'none' && editingDiscountValue > 0 && (
                      <div className="pb-1">
                        <span className="badge badge-warning badge-sm font-semibold">
                          {editingDiscountType === 'percent' ? `${editingDiscountValue}% off` : `Rp ${editingDiscountValue.toLocaleString('id-ID')} off`}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Products section */}
                <div className="px-6 py-4">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">Products</p>
                  <div className="flex flex-col gap-3">
                    {selectedOrder?.cart && selectedOrder.cart.length > 0
                      ? selectedOrder.cart.map((item: any, idx: number) => {
                        const prodId = (item.productId?._id || item.productId)?.toString()
                        const productDetails = getProductsFn.result?.find((p: any) => p._id?.toString() === prodId?.toString())
                        const prodName =
                          item.productId?.productName ||
                          productDetails?.productName ||
                          'Unknown'
                        const currentQty = editingCart.find(c => c.productId === prodId)?.qty || item.qty
                        const selectedTaxes = editingItemTaxes[prodId] || ['no']
                        const hasTax = selectedTaxes.some(t => t !== 'no')

                        return (
                          <div key={idx} className="bg-gray-50 border border-gray-200 rounded-xl p-4 hover:border-slate-400 transition-colors">
                            <div className="flex items-center gap-2 mb-3">
                              <div className="w-8 h-8 bg-slate-700 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                                {idx + 1}
                              </div>
                              <span className="font-semibold text-gray-800 text-sm">{prodName}</span>
                            </div>
                            <div className="flex flex-col gap-3">
                              <div className="flex flex-col gap-1">
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                                  Quantity <span className="lowercase text-[10px] bg-red-100 text-red-700 px-1.5 py-0.5 rounded-md ml-1 border border-red-200">Max: {productDetails ? productDetails.remain : '∞'}</span>
                                </label>
                                <div className="flex flex-col gap-1">
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      className="w-8 h-8 rounded-lg bg-white border border-gray-300 flex items-center justify-center text-gray-600 hover:bg-gray-100 font-bold transition-colors disabled:opacity-50"
                                      disabled={currentQty <= 1}
                                      onClick={() => {
                                        const newCart = [...editingCart];
                                        const c = newCart.find(c => c.productId === prodId);
                                        if (c && c.qty > 1) { c.qty = c.qty - 1; setEditingCart(newCart); }
                                      }}
                                    >−</button>
                                    <input
                                      className="input input-sm border-2 border-gray-300 bg-white text-center font-bold w-20 focus:border-slate-500"
                                      type="number"
                                      min={1}
                                      max={productDetails ? productDetails.remain : undefined}
                                      value={currentQty}
                                      onChange={(e) => {
                                        const val = parseInt(e.target.value) || 0;
                                        const maxQ = productDetails ? productDetails.remain : Infinity;

                                        const finalVal = val > maxQ ? maxQ : val;

                                        const newCart = [...editingCart];
                                        const c = newCart.find(c => c.productId === prodId);
                                        if (c) c.qty = finalVal;
                                        setEditingCart(newCart);
                                      }}
                                    />
                                    <button
                                      type="button"
                                      className="w-8 h-8 rounded-lg bg-white border border-gray-300 flex items-center justify-center text-gray-600 hover:bg-gray-100 font-bold transition-colors disabled:opacity-50"
                                      disabled={productDetails && currentQty >= productDetails.remain}
                                      onClick={() => {
                                        const maxQ = productDetails ? productDetails.remain : Infinity;
                                        if (currentQty >= maxQ) return;

                                        const newCart = [...editingCart];
                                        const c = newCart.find(c => c.productId === prodId);
                                        if (c) { c.qty = c.qty + 1; setEditingCart(newCart); }
                                      }}
                                    >+</button>
                                  </div>
                                </div>
                              </div>
                              <div className="flex flex-col gap-1.5">
                                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Taxes</label>
                                <div className="flex flex-row flex-wrap gap-1.5">
                                  {/* No Tax chip */}
                                  <button
                                    type="button"
                                    onClick={() => setEditingItemTaxes(prev => ({ ...prev, [prodId]: ['no'] }))}
                                    className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${!hasTax
                                      ? 'bg-gray-700 text-white border-gray-700'
                                      : 'bg-white text-gray-400 border-gray-300 hover:border-gray-500 hover:text-gray-600'
                                      }`}
                                  >
                                    No Tax
                                  </button>
                                  {/* Tax option chips */}
                                  {getTaxesFn?.result?.map((t: any) => {
                                    const key = `${t.name}|${t.value}`
                                    const isActive = selectedTaxes.includes(key)
                                    return (
                                      <button
                                        key={t._id}
                                        type="button"
                                        onClick={() => {
                                          const current = (editingItemTaxes[prodId] || ['no']).filter(x => x !== 'no')
                                          const next = isActive
                                            ? current.filter(x => x !== key)
                                            : [...current, key]
                                          setEditingItemTaxes(prev => ({
                                            ...prev,
                                            [prodId]: next.length ? next : ['no']
                                          }))
                                        }}
                                        className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${isActive
                                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                          : 'bg-white text-gray-500 border-gray-300 hover:border-blue-400 hover:text-blue-600'
                                          }`}
                                      >
                                        {t.name} <span className={`ml-0.5 ${isActive ? 'text-blue-200' : 'text-gray-400'}`}>{t.value}%</span>
                                      </button>
                                    )
                                  })}
                                </div>
                              </div>
                            </div>
                          </div>
                        )
                      })
                      : (
                        <div className="text-center text-gray-400 py-8 bg-gray-50 rounded-xl border border-dashed border-gray-300">
                          <p className="text-sm">No cart items available.</p>
                        </div>
                      )
                    }
                  </div>
                </div>
              </div>

              {/* Footer: Approval + Actions */}
              <div className="flex-shrink-0 border-t border-gray-200 bg-gray-50 px-6 py-4">
                <div className="flex flex-col gap-3">
                  {editOrderFn.error && (
                    <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-lg px-4 py-2">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-4 text-red-500 flex-shrink-0">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
                      </svg>
                      <p className="text-red-700 text-sm font-medium">{editOrderFn.message}</p>
                    </div>
                  )}
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 bg-white border-2 border-slate-300 rounded-xl px-4 py-2 flex-1 focus-within:border-slate-600 transition-colors">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-5 text-slate-500 flex-shrink-0">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
                      </svg>
                      <input
                        type="password"
                        value={editingApprovalCode}
                        onChange={e => setEditingApprovalCode(e.target.value)}
                        placeholder="Approval code required"
                        className="bg-transparent outline-none flex-1 text-sm font-medium placeholder:text-gray-400"
                        required
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm px-5"
                      onClick={() => editOrderModalRef.current?.close()}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={editOrderFn.loading || !editingApprovalCode}
                      className="btn btn-sm px-6 bg-slate-800 hover:bg-slate-700 text-white border-none disabled:opacity-50"
                    >
                      {editOrderFn.loading
                        ? <><span className="loading loading-spinner loading-xs"></span> Saving…</>
                        : <>
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="size-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                          </svg>
                          Save Changes
                        </>
                      }
                    </button>
                  </div>
                </div>
              </div>
            </form>
          </div>
        </dialog>

        {/* Mark Unavailable Modal */}
        <dialog ref={markUnavailableModalRef} className="modal text-black">
          <div className="modal-box w-11/12 max-w-lg p-0 overflow-hidden rounded-2xl shadow-2xl flex flex-col">
            <div className="bg-gradient-to-r from-red-800 to-red-900 px-6 py-5 flex items-center justify-between">
              <div>
                <h3 className="text-white text-xl font-bold tracking-tight">Tandai Unavailable</h3>
                <p className="text-red-200 text-sm mt-0.5">Pilih produk yang stoknya tidak tersedia</p>
              </div>
              <button
                type="button"
                onClick={() => markUnavailableModalRef.current?.close()}
                className="text-red-200 hover:text-white transition-colors p-1 rounded-lg hover:bg-red-800"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="size-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={submitUnavailable} className="p-6 flex flex-col gap-5 bg-white">

              {/* ── Panel Adjustment dari Warehouse ─────────────────────── */}
              {(() => {
                const rawAdj: any[] = unavailableTargetOrder?.adjustment || []
                if (rawAdj.length === 0) return null

                // Aggregate per productId
                const adjMap: Record<string, { qty: number; deliveries: string[] }> = {}
                rawAdj.forEach((a: any) => {
                  const pid = (a.productId?._id || a.productId)?.toString()
                  if (!pid) return
                  if (!adjMap[pid]) adjMap[pid] = { qty: 0, deliveries: [] }
                  adjMap[pid].qty += a.qty
                  if (a.deliveryNumber && !adjMap[pid].deliveries.includes(a.deliveryNumber)) {
                    adjMap[pid].deliveries.push(a.deliveryNumber)
                  }
                })

                return (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 overflow-hidden">
                    <div className="flex items-center gap-2 px-4 py-3 bg-amber-100 border-b border-amber-200">
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="size-4 text-amber-600 flex-shrink-0">
                        <path fillRule="evenodd" d="M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003ZM12 8.25a.75.75 0 0 1 .75.75v3.75a.75.75 0 0 1-1.5 0V9a.75.75 0 0 1 .75-.75Zm0 8.25a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Z" clipRule="evenodd" />
                      </svg>
                      <p className="text-xs font-bold text-amber-800 uppercase tracking-widest">Informasi Adjustment dari Warehouse</p>
                    </div>
                    <div className="flex flex-col divide-y divide-amber-100">
                      {Object.entries(adjMap).map(([pid, info]) => {
                        const prodName = getProductsFn.result?.find((p: any) => p._id?.toString() === pid)?.productName || 'Unknown Product'
                        return (
                          <div key={pid} className="flex items-center justify-between gap-3 px-4 py-3">
                            <div className="flex flex-col min-w-0">
                              <p className="text-sm font-semibold text-gray-800 truncate">{prodName}</p>
                              <p className="text-xs text-amber-700 mt-0.5">
                                Kurang: <span className="font-bold">{info.qty} unit</span>
                                {info.deliveries.length > 0 && (
                                  <span className="text-gray-400 ml-1">· {info.deliveries.join(', ')}</span>
                                )}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setUnavailablePid(pid)
                                setUnavailableQty(info.qty)
                              }}
                              className="flex-shrink-0 text-xs font-bold px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white transition-colors shadow-sm"
                            >
                              Terapkan
                            </button>
                          </div>
                        )
                      })}
                    </div>
                    <p className="text-[10px] text-amber-600 px-4 py-2 border-t border-amber-200 bg-amber-50/50">
                      Klik “Terapkan” untuk mengisi form secara otomatis dari data warehouse.
                    </p>
                  </div>
                )
              })()}
              {/* ─────────────────────────────────────────────────────── */}

              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-gray-700">Pilih Produk</label>
                <div className="relative">
                  <select
                    className="select select-bordered w-full bg-gray-50 border-gray-300 focus:border-red-500 font-medium text-gray-800"
                    value={unavailablePid}
                    onChange={(e) => setUnavailablePid(e.target.value)}
                    required
                  >
                    {unavailableTargetOrder?.cart?.map((c: any) => {
                      const prodName = getProductsFn.result?.find((p: any) => p._id === c.productId)?.productName || 'Unknown Product'
                      return (
                        <option key={c.productId} value={c.productId}>
                          {prodName} (Maks order: {c.qty})
                        </option>
                      )
                    })}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-gray-700">Jumlah Stok Kosong</label>
                <div className="relative flex items-center">
                  <input
                    type="number"
                    className="input input-bordered w-full bg-gray-50 border-gray-300 focus:border-red-500 font-bold text-gray-900"
                    value={unavailableQty}
                    min={1}
                    onChange={(e) => setUnavailableQty(parseInt(e.target.value) || 1)}
                    required
                  />
                  <div className="absolute right-4 text-xs font-bold text-gray-400 uppercase tracking-widest">
                    Units
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Jumlah ini akan dimasukkan ke daftar order yang tidak dapat dipenuhi (saat aktivasi invoice).
                </p>
              </div>

              <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  className="btn btn-ghost hover:bg-gray-100 text-gray-700 font-semibold"
                  onClick={() => markUnavailableModalRef.current?.close()}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn bg-red-600 hover:bg-red-700 text-white font-semibold shadow-md shadow-red-200 border-none px-6"
                >
                  Konfirmasi
                </button>
              </div>
            </form>
          </div>
        </dialog>
        <Dialog.Root open={openDialog} onOpenChange={setOpenDialog}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100]" />

            <Dialog.Content className="fixed z-[101] top-1/2 left-1/2 w-11/12 max-w-md -translate-x-1/2 -translate-y-1/2 bg-white rounded-2xl shadow-2xl p-0 overflow-hidden flex flex-col">

              {/* Header */}
              <div className="bg-gradient-to-r from-red-800 to-red-900 px-6 py-5 flex items-center justify-between">
                <div>
                  <Dialog.Title className="text-white text-xl font-bold tracking-tight">
                    Unavailable Items List
                  </Dialog.Title>
                  <p className="text-red-200 text-sm mt-0.5">Daftar pesanan batal / habis stok</p>
                </div>
                <Dialog.Close asChild>
                  <button className="text-red-200 hover:text-white transition-colors p-1 rounded-lg hover:bg-red-800">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="size-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                    </svg>
                  </button>
                </Dialog.Close>
              </div>

              {
                unAvailableList.length > 0 ? (
                  <>
                    <div className="max-h-[350px] overflow-y-auto p-4 flex flex-col gap-3 bg-gray-50">
                      {unAvailableList.map(item => {
                        const prodName = getProductsFn.result?.find((p: any) => p._id === item.id)?.productName || 'Unknown Product'
                        return (
                          <div key={item.id} className="flex justify-between items-center bg-white border border-gray-200 rounded-xl px-4 py-3 shadow-sm hover:border-red-200 transition-all">
                            <div className="flex flex-col">
                              <p className="text-sm font-bold text-gray-800">{prodName}</p>
                              <div className="flex gap-1 items-center mt-1">
                                <span className="bg-red-50 text-red-700 text-xs font-bold px-2 py-0.5 rounded border border-red-100">
                                  {item.qty} Unit
                                </span>
                                <span className="text-xs text-gray-400 font-medium">tdk tersedia</span>
                              </div>
                            </div>
                            <button
                              onClick={() => remove(item.id)}
                              title="Hapus dari daftar"
                              className="text-gray-400 hover:text-red-600 hover:bg-red-50 p-2 rounded-lg transition-colors"
                            >
                              <HugeiconsIcon icon={Delete01Icon} size={20} strokeWidth={2} />
                            </button>
                          </div>
                        )
                      })}
                    </div>

                    <div className="px-6 py-4 bg-white border-t border-gray-200 flex justify-end">
                      <Dialog.Close asChild>
                        <button className="btn btn-ghost border-gray-300 font-semibold text-gray-700 hover:bg-gray-100">
                          Tutup
                        </button>
                      </Dialog.Close>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center p-12 bg-gray-50">
                    <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-sm border border-gray-100 mb-4 text-gray-300">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-8">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                    </div>
                    <p className="text-base font-bold text-gray-700">Tidak ada item</p>
                    <p className="text-sm text-gray-500 text-center mt-1">
                      Belum ada target produk yang ditandai sebagai unavailable.
                    </p>
                    <Dialog.Close asChild>
                      <button className="btn btn-sm btn-ghost mt-6 text-gray-500 border border-gray-200">Kembali</button>
                    </Dialog.Close>
                  </div>
                )
              }

            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>

        {/* Refund Modal */}
        <dialog ref={refundModalRef} className="modal text-black">
          <div className="modal-box w-11/12 max-w-sm p-0 overflow-hidden rounded-2xl shadow-2xl flex flex-col">
            <div className="bg-gradient-to-r from-red-800 to-red-900 px-6 py-5 flex items-center justify-between">
              <div>
                <h3 className="text-white text-xl font-bold tracking-tight">Proses Refund</h3>
                <p className="text-red-200 text-sm mt-0.5">Pengembalian barang dan dana</p>
              </div>
              <button
                type="button"
                onClick={() => refundModalRef.current?.close()}
                className="text-red-200 hover:text-white transition-colors p-1 rounded-lg hover:bg-red-800"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="size-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={submitRefundModal} className="p-6 flex flex-col gap-5 bg-white">
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-gray-700">Jumlah Unit Refund</label>
                <div className="relative flex items-center">
                  <input
                    type="number"
                    className="input input-bordered w-full bg-gray-50 border-gray-300 focus:border-red-500 font-bold text-gray-900"
                    value={refundInputQty}
                    min={1}
                    max={refundMaxQty}
                    onChange={(e) => setRefundInputQty(parseInt(e.target.value) || 1)}
                    required
                  />
                  <div className="absolute right-4 text-xs font-bold text-gray-400 uppercase tracking-widest">
                    Max: {refundMaxQty}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-gray-700">Alasan Retur</label>
                <select
                  className="select select-bordered w-full bg-white border-gray-300 focus:border-red-500 font-medium text-gray-900"
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  required
                >
                  <option value="defective">Barang cacat / rusak</option>
                  <option value="wrong_item">Barang salah kirim</option>
                  <option value="damaged">Rusak saat pengiriman</option>
                  <option value="expired">Kedaluwarsa</option>
                  <option value="changed_mind">Berubah pikiran</option>
                  <option value="other">Lainnya</option>
                </select>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-gray-700">Metode Pengembalian Dana</label>
                <select
                  className="select select-bordered w-full bg-white border-gray-300 focus:border-red-500 font-medium text-gray-900"
                  value={refundPaymentMethod}
                  onChange={(e) => setRefundPaymentMethod(e.target.value)}
                  required
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank">Bank Transfer</option>
                </select>
              </div>

              {refundPaymentMethod === "Bank" && (
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-gray-700">Rekening Pengeluaran</label>
                  <select
                    className="select select-bordered w-full bg-white border-gray-300 focus:border-red-500 font-medium text-gray-900"
                    value={refundBankAccountId}
                    onChange={(e) => setRefundBankAccountId(e.target.value)}
                    required
                  >
                    <option value="">Pilih rekening...</option>
                    {(bankAccountFn.result || []).map((ba: any) => (
                      <option key={ba._id} value={ba._id}>
                        {ba.bankName ? `${ba.bankName} - ` : ''}{ba.accountNumber} ({ba.accountName})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-gray-700">Catatan Retur (opsional)</label>
                <input
                  type="text"
                  className="input input-bordered w-full bg-gray-50 border-gray-300 focus:border-red-500 text-gray-900"
                  value={refundReasonNote}
                  onChange={(e) => setRefundReasonNote(e.target.value)}
                  placeholder="Detail kondisi barang..."
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-gray-700">Kode Approval (Admin/Manager)</label>
                <div className="relative flex items-center">
                  <input
                    type="password"
                    className="input input-bordered w-full bg-white border-2 border-red-300 focus:border-red-500 font-medium text-gray-900 pr-10"
                    value={refundApprovalCode}
                    onChange={(e) => setRefundApprovalCode(e.target.value)}
                    placeholder="Masukkan kode..."
                    required
                  />
                  <div className="absolute right-3 text-red-500">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
                    </svg>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-2 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  className="btn btn-ghost hover:bg-gray-100 text-gray-700 font-semibold"
                  onClick={() => refundModalRef.current?.close()}
                  disabled={refundFn.loading}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn bg-red-800 hover:bg-red-900 text-white font-semibold shadow-md shadow-red-200 border-none px-6"
                  disabled={refundFn.loading || refundInputQty <= 0 || refundInputQty > refundMaxQty || !refundApprovalCode}
                >
                  {refundFn.loading ? <span className="loading loading-spinner loading-sm"></span> : 'Proses'}
                </button>
              </div>
            </form>
          </div>
        </dialog>

        {/* Void Order Modal */}
        <dialog ref={voidModalRef} className="modal text-black backdrop-blur-sm">
          <div className="modal-box w-11/12 max-w-sm p-0 overflow-hidden rounded-2xl shadow-2xl flex flex-col">
            <div className="bg-gradient-to-r from-orange-600 to-orange-700 px-6 py-5 flex items-center justify-between">
              <div>
                <h3 className="text-white text-xl font-bold tracking-tight">Void Order</h3>
                <p className="text-orange-200 text-sm mt-0.5">Batalkan order dan kembalikan stok</p>
              </div>
              <button
                type="button"
                onClick={() => voidModalRef.current?.close()}
                className="text-orange-200 hover:text-white transition-colors p-1 rounded-lg hover:bg-orange-800"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="size-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={submitVoidOrder} className="p-6 flex flex-col gap-5 bg-white">
              <div className="bg-orange-50 border border-orange-200 text-orange-800 p-4 rounded-xl text-sm mb-2 font-medium">
                <strong className="block text-base mb-1">Perhatian!</strong>
                Order <b>{voidTargetOrder?.salesOrderNumber}</b> akan dibatalkan. Delivery log akan di-void dan stok akan dikembalikan ke gudang. Proses ini tidak dapat dibatalkan.
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-gray-700">Kode Approval (Admin/Manager)</label>
                <div className="relative flex items-center">
                  <input
                    type="password"
                    className="input input-bordered w-full bg-white border-2 border-orange-300 focus:border-orange-500 font-medium text-gray-900 pr-10"
                    value={voidApprovalCode}
                    onChange={(e) => setVoidApprovalCode(e.target.value)}
                    placeholder="Masukkan kode..."
                    required
                  />
                  <div className="absolute right-3 text-orange-500">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
                    </svg>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-2 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  className="btn btn-ghost hover:bg-gray-100 text-gray-700 font-semibold"
                  onClick={() => voidModalRef.current?.close()}
                  disabled={voidOrderFn.loading}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn bg-orange-600 hover:bg-orange-700 text-white font-semibold shadow-md shadow-orange-200 border-none px-6"
                  disabled={voidOrderFn.loading || !voidApprovalCode}
                >
                  {voidOrderFn.loading ? <span className="loading loading-spinner loading-sm"></span> : 'Void Order'}
                </button>
              </div>
            </form>
          </div>
        </dialog>
        <dialog ref={editTaxInvoiceModalRef} className="modal text-black backdrop-blur-sm">
          <div className="modal-box w-full max-w-md">
            <h3 className="font-bold text-lg text-gray-800 mb-4">Edit Faktur Pajak</h3>
            {updateTaxInvoiceFn.error && (
              <div className="mb-4 bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-200">
                {updateTaxInvoiceFn.error}
              </div>
            )}
            <form onSubmit={editTaxInvoiceModal} className="flex flex-col gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Nomor Faktur Pajak
                </label>
                <input
                  type="text"
                  placeholder="Masukkan nomor faktur pajak"
                  className="input input-bordered w-full border-gray-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-sm"
                  value={taxInvoiceNumber}
                  onChange={(e) => setTaxInvoiceNumber(e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Kode Approval (Admin/Manager)
                </label>
                <input
                  type="password"
                  placeholder="Masukkan kode approval"
                  className="input input-bordered w-full border-gray-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-sm"
                  onChange={(e) => setTaxEditApprovalCode(e.target.value)}
                />
              </div>


              <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => editTaxInvoiceModalRef.current?.close()}
                  className="btn btn-ghost hover:bg-gray-100 text-gray-700 font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateTaxInvoiceFn.loading}
                  className="btn bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-md border-none px-6"
                >
                  {updateTaxInvoiceFn.loading ? (
                    <span className="loading loading-spinner loading-sm"></span>
                  ) : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </dialog>
        <dialog ref={taxInvoiceModalRef} className="modal text-black backdrop-blur-sm">
          <div className="modal-box w-full max-w-md">
            <h3 className="font-bold text-lg text-gray-800 mb-4">Input Faktur Pajak</h3>
            {updateTaxInvoiceFn.error && (
              <div className="mb-4 bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-200">
                {updateTaxInvoiceFn.error}
              </div>
            )}
            <form onSubmit={submitTaxInvoiceModal} className="flex flex-col gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Nomor Faktur Pajak
                </label>
                <input
                  type="text"
                  placeholder="Masukkan nomor faktur pajak"
                  className="input input-bordered w-full border-gray-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-sm"
                  value={taxInvoiceNumber}
                  onChange={(e) => setTaxInvoiceNumber(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => taxInvoiceModalRef.current?.close()}
                  className="btn btn-ghost hover:bg-gray-100 text-gray-700 font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateTaxInvoiceFn.loading}
                  className="btn bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-md border-none px-6"
                >
                  {updateTaxInvoiceFn.loading ? (
                    <span className="loading loading-spinner loading-sm"></span>
                  ) : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </dialog>

        <dialog ref={adjustmentModalRef} className="modal text-black backdrop-blur-sm">
          <div className="modal-box w-11/12 max-w-lg p-0 overflow-hidden rounded-2xl shadow-2xl flex flex-col">
            <div className="bg-gradient-to-r from-amber-600 to-amber-700 px-6 py-5 flex items-center justify-between">
              <div>
                <h3 className="text-white text-xl font-bold tracking-tight">Informasi Adjustment</h3>
                <p className="text-amber-200 text-sm mt-0.5">Rincian kekurangan produk dari pengiriman gudang</p>
              </div>
              <button
                type="button"
                onClick={() => adjustmentModalRef.current?.close()}
                className="text-amber-200 hover:text-white transition-colors p-1 rounded-lg hover:bg-amber-800"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="size-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-6 bg-white">
              <div className="flex flex-col gap-3">
                {
                  (() => {
                    const rawAdj: any[] = adjustmentTargetOrder?.adjustment || []
                    if (rawAdj.length === 0) return (
                      <div className="text-center text-gray-500 py-4">Tidak ada data adjustment.</div>
                    )

                    const adjMap: Record<string, { qty: number; deliveries: string[] }> = {}
                    rawAdj.forEach((a: any) => {
                      const pid = (a.productId?._id || a.productId)?.toString()
                      if (!pid) return
                      if (!adjMap[pid]) adjMap[pid] = { qty: 0, deliveries: [] }
                      adjMap[pid].qty += a.qty
                      if (a.deliveryNumber && !adjMap[pid].deliveries.includes(a.deliveryNumber)) {
                        adjMap[pid].deliveries.push(a.deliveryNumber)
                      }
                    })

                    return Object.entries(adjMap).map(([pid, info]) => {
                      const prodName = getProductsFn.result?.find((p: any) => p._id?.toString() === pid)?.productName || 'Unknown Product'
                      return (
                        <div key={pid} className="flex justify-between items-start gap-4 p-4 border border-amber-200 bg-amber-50 rounded-xl shadow-sm">
                          <div className="flex flex-col">
                            <span className="text-sm font-bold text-gray-800">{prodName}</span>
                            {info.deliveries.length > 0 && (
                              <span className="text-xs text-amber-700 mt-1">
                                Delivery: <span className="font-semibold">{info.deliveries.join(', ')}</span>
                              </span>
                            )}
                          </div>
                          <div className="flex flex-col items-end">
                            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Kurang</span>
                            <span className="text-sm font-bold bg-amber-600 text-white px-3 py-1 rounded-lg">
                              {info.qty} Unit
                            </span>
                          </div>
                        </div>
                      )
                    })
                  })()
                }
              </div>

              <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => adjustmentModalRef.current?.close()}
                  className="btn btn-ghost hover:bg-gray-100 text-gray-700 font-semibold"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    adjustmentModalRef.current?.close()
                    openUnavailableModal(adjustmentTargetOrder)
                  }}
                  className="btn bg-amber-600 hover:bg-amber-700 text-white font-semibold shadow-md shadow-amber-200 border-none px-6"
                >
                  Mark Unavailable
                </button>
              </div>
            </div>
          </div>
        </dialog>
        <BonFakturModal
          order={bonFakturOrder}
          products={getProductsFn.result || []}
          company={getCompaniesFn.result?.[0] || null}
          fallbackCompanyName={companyName}
          cashierName={userName}
          onClose={() => setBonFakturOrder(null)}
        />
      </>
    )
}