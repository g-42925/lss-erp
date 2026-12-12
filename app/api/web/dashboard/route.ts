import { NextRequest, NextResponse } from 'next/server'
import { connectToDatabase } from '@/lib/mongodb'
import Order from '@/models/Order'
import ServiceOrder from '@/models/ServiceOrder'
import Purchase from '@/models/Purchase'
import Batche from '@/models/Batche'
import Product from '@/models/Product'
import Customer from '@/models/Customer'
import Companie from '@/models/Companie'
import Invoice from '@/models/Invoice'
import Cashflow from '@/models/Cashflow'

export async function GET(req: NextRequest) {
  try {
    await connectToDatabase()

    const { searchParams } = new URL(req.url)
    const masterAccountId = searchParams.get('id')
    if (!masterAccountId) {
      return NextResponse.json({ error: true, message: 'Missing id' }, { status: 400 })
    }

    // ── Resolve company using masterAccountId (same pattern as all other routes) ──
    const company = await Companie.findOne({ masterAccountId })
    if (!company) {
      return NextResponse.json({ error: true, message: 'Company not found' }, { status: 404 })
    }
    const cid = company._id  // This is a proper ObjectId from Mongoose

    const now = new Date()

    // --- Date ranges ---
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59)
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0)
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59)
    const in10Days = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000)
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1)

    // ── 1. Revenue this month vs last month (Sales Orders) ──
    const [salesThisMonth, salesLastMonth] = await Promise.all([
      Order.aggregate([
        { $match: { companyId: cid, saleDate: { $gte: startOfMonth, $lte: endOfMonth } } },
        { $group: { _id: null, total: { $sum: '$total' }, count: { $sum: 1 } } }
      ]),
      Order.aggregate([
        { $match: { companyId: cid, saleDate: { $gte: startOfLastMonth, $lte: endOfLastMonth } } },
        { $group: { _id: null, total: { $sum: '$total' }, count: { $sum: 1 } } }
      ])
    ])

    // ── 2. Service Revenue ──
    const [serviceThisMonth, serviceLastMonth] = await Promise.all([
      ServiceOrder.aggregate([
        { $match: { companyId: cid, date: { $gte: startOfMonth, $lte: endOfMonth } } },
        { $group: { _id: null, total: { $sum: '$price' }, count: { $sum: 1 } } }
      ]),
      ServiceOrder.aggregate([
        { $match: { companyId: cid, date: { $gte: startOfLastMonth, $lte: endOfLastMonth } } },
        { $group: { _id: null, total: { $sum: '$price' }, count: { $sum: 1 } } }
      ])
    ])

    // ── 2.5 Invoice Revenue (base price only: tanpa PPN, tanpa potongan PPh) ──
    // Untuk service: harga dasar setelah dikurangi missing qty
    // Untuk produk: order.total
    const baseRevenuePipeline = (dateMatch: object) => Invoice.aggregate([
      { $match: { companyId: cid, ...dateMatch, status: 'active', void: { $ne: true } } },
      {
        $lookup: {
          from: 'orders',
          localField: 'salesOrderId',
          foreignField: '_id',
          as: 'order'
        }
      },
      {
        $lookup: {
          from: 'serviceorders',
          localField: 'salesOrderId',
          foreignField: '_id',
          as: 'serviceOrder'
        }
      },
      {
        $addFields: {
          orderDoc: { $arrayElemAt: ['$order', 0] },
          svcOrderDoc: { $arrayElemAt: ['$serviceOrder', 0] }
        }
      },
      {
        $addFields: {
          orderTotal: { $ifNull: ['$orderDoc.total', 0] },
          isOneTimeService: {
            $and: [
              { $eq: ['$svcOrderDoc.contractType', 'One Time'] },
              { $eq: ['$svcOrderDoc.frequency', 'Once'] }
            ]
          },
          svcPrice: { $ifNull: ['$price', { $ifNull: ['$svcOrderDoc.price', 0] }] },
          svcQty: { $ifNull: ['$qty', { $ifNull: ['$svcOrderDoc.qty', 1] }] }
        }
      },
      {
        $addFields: {
          missingQty: { $ifNull: ['$missing', 0] },
          svcUnitPrice: {
            $divide: ['$svcPrice', { $cond: [{ $eq: ['$svcQty', 0] }, 1, '$svcQty'] }]
          }
        }
      },
      {
        $addFields: {
          // harga dasar service: price - (price/qty * missing), tanpa pajak apapun
          svcBaseTotal: {
            $cond: [
              '$isOneTimeService',
              '$svcPrice',
              { $subtract: ['$svcPrice', { $multiply: ['$svcUnitPrice', '$missingQty'] }] }
            ]
          }
        }
      },
      {
        $addFields: {
          serviceTotal: {
            $cond: [{ $ne: ['$svcOrderDoc', null] }, '$svcBaseTotal', 0]
          }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: { $add: ['$orderTotal', '$serviceTotal'] } },
          count: { $sum: 1 }
        }
      }
    ])

    const [invoiceRevenueThisMonth, invoiceRevenueLastMonth] = await Promise.all([
      baseRevenuePipeline({ date: { $gte: startOfMonth, $lte: endOfMonth } }),
      baseRevenuePipeline({ date: { $gte: startOfLastMonth, $lte: endOfLastMonth } }),
    ])

    // ── 3. Purchase Spend ──
    const [purchasesThisMonth, purchasesLastMonth] = await Promise.all([
      Purchase.aggregate([
        {
          $match: {
            companyId: cid,
            date: { $gte: startOfMonth, $lte: endOfMonth },
            status: { $in: ['approved', 'ordered', 'completed'] }
          }
        },
        { $group: { _id: null, total: { $sum: '$finalPrice' }, count: { $sum: 1 } } }
      ]),
      Purchase.aggregate([
        {
          $match: {
            companyId: cid,
            date: { $gte: startOfLastMonth, $lte: endOfLastMonth },
            status: { $in: ['approved', 'ordered', 'completed'] }
          }
        },
        { $group: { _id: null, total: { $sum: '$finalPrice' }, count: { $sum: 1 } } }
      ])
    ])

    const [outstandingInvoices] = await Invoice.aggregate([
      {
        $match: {
          companyId: cid,
          paid: false,
          status: 'active',
          void: { $ne: true }
        }
      },
      {
        $lookup: {
          from: 'orders',
          localField: 'salesOrderId',
          foreignField: '_id',
          as: 'order'
        }
      },
      {
        $lookup: {
          from: 'serviceorders',
          localField: 'salesOrderId',
          foreignField: '_id',
          as: 'serviceOrder'
        }
      },
      {
        $addFields: {
          orderDoc: { $arrayElemAt: ['$order', 0] },
          svcOrderDoc: { $arrayElemAt: ['$serviceOrder', 0] }
        }
      },
      {
        $addFields: {
          orderTotal: { $ifNull: ['$orderDoc.total', 0] },
          isOneTimeService: {
            $and: [
              { $eq: ['$svcOrderDoc.contractType', 'One Time'] },
              { $eq: ['$svcOrderDoc.frequency', 'Once'] }
            ]
          },
          svcPrice: { $ifNull: ['$price', { $ifNull: ['$svcOrderDoc.price', 0] }] },
          svcQty: { $ifNull: ['$qty', { $ifNull: ['$svcOrderDoc.qty', 1] }] }
        }
      },
      {
        $addFields: {
          missingQty: { $ifNull: ['$missing', 0] },
          svcUnitPrice: { $divide: ['$svcPrice', { $cond: [{ $eq: ['$svcQty', 0] }, 1, '$svcQty'] }] }
        }
      },
      {
        $addFields: {
          svcBaseTotal: {
            $cond: [
              '$isOneTimeService',
              '$svcPrice',
              { $subtract: ['$svcPrice', { $multiply: ['$svcUnitPrice', '$missingQty'] }] }
            ]
          },
          svcTaxTotal: {
            $subtract: [
              {
                $reduce: {
                  input: { $ifNull: ['$taxes', { $ifNull: ['$svcOrderDoc.taxes', []] }] },
                  initialValue: 0,
                  in: {
                    $add: [
                      '$$value',
                      {
                        $cond: [
                          { $eq: ['$$this.isPPh', false] },
                          '$$this.taxValue',
                          0
                        ]
                      }
                    ]
                  }
                }
              },
              { $ifNull: ['$pphDeduction', 0] }
            ]
          }
        }
      },
      {
        $addFields: {
          serviceTotal: {
            $cond: [
              { $ne: ['$svcOrderDoc', null] },
              { $add: ['$svcBaseTotal', '$svcTaxTotal'] },
              0
            ]
          }
        }
      },
      {
        $addFields: {
          invoiceTotal: { $add: ['$orderTotal', '$serviceTotal'] }
        }
      },
      {
        $group: {
          _id: null,
          total: {
            $sum: {
              $subtract: ['$invoiceTotal', { $ifNull: ['$payAmount', 0] }]
            }
          }
        }
      }
    ])



    // ── 4. Outstanding Invoices ──
    // const [outstandingInvoices] = await Invoice.aggregate([
    //   { $match: { companyId: cid, paid: false, status: 'active' } },
    //   { $group: { _id: null, total: { $sum: '$payAmount' }, count: { $sum: 1 } } }
    // ])

    // ── 5. Total Debts ──
    // const totalDebts = await Debt.aggregate([
    //   { $match: { companyId: cid } },
    //   { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }
    // ])

    const [totalDebts] = await Purchase.aggregate([
      { $match: { companyId: cid, status: { $ne: 'void' } } },
      { $match: { $expr: { $lt: ["$payAmount", "$finalPrice"] } } },
      { $addFields: { debt: { $subtract: ["$finalPrice", "$payAmount"] } } },
      {
        $group: {
          _id: null,
          total: {
            $sum: {
              $subtract: ["$finalPrice", "$payAmount"]
            }
          },
          count: { $sum: 1 }
        }
      }
    ])

    const [totalVendorDebts] = await Invoice.aggregate([
      { 
        $match: { 
          companyId: cid,
          invoiceType: 'vendor_manual',
          void: { $ne: true }
        }
      },
      {
        $lookup: {
          from: 'invoices',
          let: { manualInvoiceNumber: '$invoiceNumber' },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ['$vendorInvoiceNumber', '$$manualInvoiceNumber'] },
                void: { $ne: true }
              }
            }
          ],
          as: 'relatedInvoices'
        }
      },
      {
        $lookup: {
          from: 'vendors',
          localField: 'vendorId',
          foreignField: '_id',
          as: 'vendor'
        }
      },
      { $unwind: { path: '$vendor', preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: 'taxes',
          localField: 'vendor.taxes',
          foreignField: '_id',
          as: 'vendorTaxes'
        }
      },
      {
        $addFields: {
          vendorPaid: { $ifNull: ['$vendorPaid', 0] },
          baseVendorAmount: {
            $cond: {
              if: { $gt: [{ $size: { $ifNull: ['$relatedInvoices', []] } }, 0] },
              then: { $sum: '$relatedInvoices.debt' },
              else: { $ifNull: ['$debt', 0] }
            }
          }
        }
      },
      // PPN menambah hutang, PPh mengurangi hutang (sama dengan modul hutang)
      {
        $addFields: {
          taxRatePct: {
            $reduce: {
              input: { $ifNull: ['$vendorTaxes', []] },
              initialValue: 0,
              in: {
                $cond: [
                  '$$this.isPPh',
                  { $subtract: ['$$value', '$$this.value'] },
                  { $add: ['$$value', '$$this.value'] }
                ]
              }
            }
          }
        }
      },
      {
        $addFields: {
          totalVendorAmount: {
            $add: [
              '$baseVendorAmount',
              { $divide: [{ $multiply: ['$baseVendorAmount', '$taxRatePct'] }, 100] }
            ]
          }
        }
      },
      {
        $match: { $expr: { $gt: ['$totalVendorAmount', '$vendorPaid'] } }
      },
      {
        $group: {
          _id: null,
          total: {
            $sum: {
              $subtract: ['$totalVendorAmount', '$vendorPaid']
            }
          },
          count: { $sum: 1 }
        }
      }
    ])


    // ── 6. Expiring batches (next 30 days) ──
    const expiringBatches = await Batche.aggregate([
      {
        $match: {
          expiryDate: { $lte: in10Days },
          status: 'ACTIVE',
          qty: { $gt: 0 }
        }
      },
      { $group: { _id: null, count: { $sum: 1 }, totalQty: { $sum: '$qty' } } }
    ])

    // ── 7. Expired batches ──
    const expiredBatches = await Batche.aggregate([
      {
        $match: {
          expiryDate: { $lt: now },
          status: { $in: ['ACTIVE', 'EXPIRED'] },
          qty: { $gt: 0 }
        }
      },
      { $group: { _id: null, count: { $sum: 1 }, totalQty: { $sum: '$qty' } } }
    ])

    // ── 8. Today Revenue & Orders (from Invoices) ──
    const [todayInvoiceData] = await Invoice.aggregate([
      {
        $match: {
          companyId: cid,
          date: { $gte: startOfToday, $lte: endOfToday },
          status: 'active',
          void: { $ne: true }
        }
      },
      {
        $lookup: {
          from: 'orders',
          localField: 'salesOrderId',
          foreignField: '_id',
          as: 'order'
        }
      },
      {
        $lookup: {
          from: 'serviceorders',
          localField: 'salesOrderId',
          foreignField: '_id',
          as: 'serviceOrder'
        }
      },
      {
        $addFields: {
          orderTotal: { $ifNull: [{ $arrayElemAt: ['$order.total', 0] }, 0] },
          serviceTotal: { $ifNull: [{ $arrayElemAt: ['$serviceOrder.price', 0] }, 0] }
        }
      },
      {
        $group: {
          _id: null,
          total: {
            $sum: { $add: ['$orderTotal', '$serviceTotal'] }
          },
          count: { $sum: 1 }
        }
      }
    ])

    // ── 9. Purchase status breakdown this month ──
    const purchaseStatusBreakdown = await Purchase.aggregate([
      {
        $match: {
          companyId: cid,
          date: { $gte: startOfMonth, $lte: endOfMonth }
        }
      },
      { $group: { _id: '$status', count: { $sum: 1 }, total: { $sum: { $ifNull: ['$finalPrice', '$estimatedPrice'] } } } }
    ])

    // ── 10. Monthly revenue trend (last 6 months) ──
    const [monthlyTrend, monthlyServiceTrend] = await Promise.all([
      Order.aggregate([
        { $match: { companyId: cid, saleDate: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { year: { $year: '$saleDate' }, month: { $month: '$saleDate' } },
            revenue: { $sum: '$total' },
            orders: { $sum: 1 }
          }
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } }
      ]),
      Invoice.aggregate([
        {
          $match: {
            companyId: cid,
            invoiceType: 'service',
            status: 'active',
            void: { $ne: true },
            date: { $gte: sixMonthsAgo }
          }
        },
        {
          $lookup: {
            from: 'serviceorders',
            localField: 'salesOrderId',
            foreignField: '_id',
            as: 'serviceOrder'
          }
        },
        {
          $addFields: {
            svcOrderDoc: { $arrayElemAt: ['$serviceOrder', 0] }
          }
        },
        {
          $addFields: {
            svcPrice: { $ifNull: ['$price', { $ifNull: ['$svcOrderDoc.price', 0] }] },
            svcQty: { $ifNull: ['$qty', { $ifNull: ['$svcOrderDoc.qty', 1] }] },
            isOneTimeService: {
              $and: [
                { $eq: ['$svcOrderDoc.contractType', 'One Time'] },
                { $eq: ['$svcOrderDoc.frequency', 'Once'] }
              ]
            }
          }
        },
        {
          $addFields: {
            missingQty: { $ifNull: ['$missing', 0] },
            svcUnitPrice: {
              $divide: ['$svcPrice', { $cond: [{ $eq: ['$svcQty', 0] }, 1, '$svcQty'] }]
            }
          }
        },
        {
          $addFields: {
            svcBaseTotal: {
              $cond: [
                '$isOneTimeService',
                '$svcPrice',
                { $subtract: ['$svcPrice', { $multiply: ['$svcUnitPrice', '$missingQty'] }] }
              ]
            }
          }
        },
        {
          $group: {
            _id: { year: { $year: '$date' }, month: { $month: '$date' } },
            revenue: { $sum: '$svcBaseTotal' },
            orders: { $sum: 1 }
          }
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } }
      ])
    ])

    // ── 11. Top 5 products by revenue this month ──
    const topProducts = await Order.aggregate([
      { $match: { companyId: cid, saleDate: { $gte: startOfMonth, $lte: endOfMonth } } },
      { $unwind: '$cart' },
      {
        $group: {
          _id: '$cart.productId',
          totalRevenue: { $sum: '$cart.subTotal' },
          totalQty: { $sum: '$cart.qty' }
        }
      },
      { $sort: { totalRevenue: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'products',
          localField: '_id',
          foreignField: '_id',
          as: 'product'
        }
      },
      { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          productName: { $ifNull: ['$product.productName', 'Unknown'] },
          totalRevenue: 1,
          totalQty: 1
        }
      }
    ])

    // ── 12. Master data counts (using productOf / customerOf instead of companyId) ──
    const [totalCustomers, totalProducts, pendingPurchases] = await Promise.all([
      Customer.countDocuments({ customerOf: cid }),
      Product.countDocuments({ productOf: cid }),
      Purchase.countDocuments({ companyId: cid, status: 'requested' })
    ])

    // ── 13. Recent Sales Orders (last 5) ──
    const recentOrders = await Order.find({ companyId: cid })
      .sort({ saleDate: -1 })
      .limit(5)
      .populate('customerId', 'bussinessName name')
      .lean()

    // ── 14. Low stock batches (qty ≤ 10) ──
    const lowStockBatches = await Batche.aggregate([
      {
        $match: {
          status: 'ACTIVE',
          qty: { $gt: 0, $lte: 10 }
        }
      },
      {
        $lookup: {
          from: 'products',
          localField: 'productId',
          foreignField: '_id',
          as: 'product'
        }
      },
      { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          batchNumber: 1,
          qty: 1,
          productName: { $ifNull: ['$product.productName', 'Unknown'] },
          expiryDate: 1
        }
      },
      { $limit: 5 }
    ])

    const [totalPurchase] = await Purchase.aggregate([
      {
        $match: {
          companyId: cid,
          status: { $in: ['approved', 'ordered', 'completed'] }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$finalPrice' },
          count: { $sum: 1 }
        }
      }
    ])

    // ── 14. Total Pengeluaran: akumulasi cashflow keluar (Cash + Bank) ──
    // Sumbernya sama dengan module cashflow report: seluruh entri Cashflow
    // bertipe 'out' (semua rekening bank ikut, tanpa filter bankAccountId)
    // ditambah uang muka PO yang tercatat sebagai Log initial dan tampil
    // sebagai "out" di report cash/bank. Pembayaran lanjutan hanya tersimpan
    // di Cashflow (Log-nya initial: false), jadi tidak terhitung dua kali.
    const [cashflowOut] = await Cashflow.aggregate([
      {
        $match: {
          companyId: cid,
          type: 'out',
          accountType: { $in: ['Cash', 'Bank'] }
        }
      },
      {
        $group: {
          _id: null,
          totalExpense: { $sum: { $abs: '$amount' } },
          cashTotal: {
            $sum: { $cond: [{ $eq: ['$accountType', 'Cash'] }, { $abs: '$amount' }, 0] }
          },
          bankTotal: {
            $sum: { $cond: [{ $eq: ['$accountType', 'Bank'] }, { $abs: '$amount' }, 0] }
          },
          count: { $sum: 1 }
        }
      }
    ])

    const [purchaseDownPayments] = await Purchase.aggregate([
      { $match: { companyId: cid } },
      {
        $lookup: {
          from: 'logs',
          localField: '_id',
          foreignField: 'purchaseId',
          as: 'logs'
        }
      },
      { $unwind: '$logs' },
      { $match: { 'logs.initial': true, 'logs.amount': { $gt: 0 } } },
      {
        $group: {
          _id: null,
          total: { $sum: '$logs.amount' }
        }
      }
    ])

    const totalExpense =
      (cashflowOut?.totalExpense ?? 0) + (purchaseDownPayments?.total ?? 0)


    // ── 15. Total Invoice Count (all-time) ──
    const totalInvoiceCount = await Invoice.countDocuments({
      companyId: cid,
      status: 'active',
      void: { $ne: true }
    })

    // ── 16. Total Revenue (all-time) - base price only: tanpa PPN, tanpa potongan PPh ──
    const [totalRevenueData] = await baseRevenuePipeline({})

    // ── Build response ──
    const revenueThisMonth = invoiceRevenueThisMonth[0]?.total ?? 0
    const revenueLastMonth = invoiceRevenueLastMonth[0]?.total ?? 0
    const revenueChange = revenueLastMonth === 0 ? 100 : ((revenueThisMonth - revenueLastMonth) / revenueLastMonth) * 100

    const purchaseSpendThisMonth = purchasesThisMonth[0]?.total ?? 0
    const purchaseSpendLastMonth = purchasesLastMonth[0]?.total ?? 0
    const purchaseChange = purchaseSpendLastMonth === 0 ? 0 : ((purchaseSpendThisMonth - purchaseSpendLastMonth) / purchaseSpendLastMonth) * 100

    const orderCountThisMonth = invoiceRevenueThisMonth[0]?.count ?? 0
    const orderCountLastMonth = invoiceRevenueLastMonth[0]?.count ?? 0
    const orderCountChange = orderCountLastMonth === 0 ? 100 : ((orderCountThisMonth - orderCountLastMonth) / orderCountLastMonth) * 100

    return NextResponse.json({
      error: false,
      data: {
        revenueThisMonth,
        revenueLastMonth,
        revenueChange,
        orderCountThisMonth,
        orderCountLastMonth,
        orderCountChange,
        purchaseSpendThisMonth,
        purchaseSpendLastMonth,
        purchaseChange,
        outstandingReceivable: outstandingInvoices?.total ?? 0,
        outstandingReceivableCount: outstandingInvoices?.total ?? 0,
        totalDebt: (totalDebts?.total ?? 0) + (totalVendorDebts?.total ?? 0),
        totalDebtCount: (totalDebts?.count ?? 0) + (totalVendorDebts?.count ?? 0),
        todayRevenue: todayInvoiceData?.total ?? 0,
        todayOrders: todayInvoiceData?.count ?? 0,
        expiringCount: expiringBatches[0]?.count ?? 0,
        expiringQty: expiringBatches[0]?.totalQty ?? 0,
        expiredCount: expiredBatches[0]?.count ?? 0,
        expiredQty: expiredBatches[0]?.totalQty ?? 0,
        totalPurchase: totalPurchase?.total ?? 0,
        totalExpense,
        totalCustomers,
        totalProducts,
        pendingPurchases,
        totalInvoiceCount,
        totalRevenue: totalRevenueData?.total ?? 0,
        purchaseStatusBreakdown,
        monthlyTrend,
        monthlyServiceTrend,
        topProducts,
        recentOrders,
        lowStockBatches,
      }
    })
  }
  catch (err: unknown) {
    console.error('[dashboard]', err)
    return NextResponse.json({ error: true, message: (err as Error).message }, { status: 500 })
  }
}
