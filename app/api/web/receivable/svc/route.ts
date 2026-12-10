import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";

import Invoice from '@/models/Invoice'
import Companie from '@/models/Companie'

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase()

    const url = new URL(request.url);
    const id = url.searchParams.get("id")
    const type = url.searchParams.get("type")

    const cmp = await Companie.findOne({
      masterAccountId: id
    })

    const invoices = await Invoice.aggregate([
      {
        $match: {
          companyId: cmp._id,
          invoiceType: type,
        }
      },
      {
        $lookup: {
          from: 'serviceorders',
          localField: 'salesOrderId',
          foreignField: '_id',
          as: 'order'
        }
      },
      {
        $unwind: '$order'
      },
      {
        $lookup: {
          from: "products",
          localField: 'productId',
          foreignField: '_id',
          as: 'product'
        }
      },
      {
        $unwind: {
          path: '$product',
          preserveNullAndEmptyArrays: true
        }
      },
      {
        $lookup: {
          from: 'customers',
          localField: 'order.customerId',
          foreignField: '_id',
          as: 'order.customer'
        }
      },

      {
        $unwind: {
          path: '$order.customer',
          preserveNullAndEmptyArrays: true
        }
      },
      {
        $addFields: {
          'order.customCustomer': {
            $ifNull: ['$snapshot.order.customCustomer', '$order.customCustomer']
          },
          'order.customer': {
            $ifNull: ['$snapshot.order.customer', '$order.customer']
          }
        }
      },
      {
        $addFields: {
          value: {
            $cond: {
              if: {
                $and: [
                  { $eq: ["$order.contractType", "one time"] },
                  { $eq: ["$order.frequency", "once"] }
                ]
              },
              then: "$order.price",
              else: {
                $subtract: [
                  "$order.price",
                  {
                    $multiply: [
                      {
                        $divide: [
                          "$order.price",
                          "$order.qty"
                        ]
                      },
                      "$missing"
                    ]
                  }
                ]
              }
            }
          }
        }
      },
      {
        $match: { $expr: { $lt: ["$payAmount", "$value"] } } // filter payAmount < value
      },
      {
        $project: {
          'p': 0
        }
      }
    ])

    return NextResponse.json({
      noResult: false,
      message: 'success',
      result: invoices,
      error: false
    })
  }
  catch (e: unknown) {
    return NextResponse.json({
      noResult: true,
      message: e instanceof Error ? e.message : "Something went wrong",
      result: null,
      error: true
    })
  }
}

export async function PUT(request: NextRequest) {
  try {
    await connectToDatabase()

    const body = await request.json()
    const { id, payAmount, date, method, action, historyDate, historyAmount } = body

    if (action === 'revert') {
      if (!id || !historyDate || typeof historyAmount !== 'number') {
        return NextResponse.json({
          noResult: true,
          message: 'Invalid data for revert',
          error: true
        })
      }

      await Invoice.findOneAndUpdate(
        { _id: id, "paymentHistory.date": new Date(historyDate) },
        {
          $set: { "paymentHistory.$.reverted": true },
          $inc: { payAmount: -historyAmount }
        },
        { strict: false }
      )

      return NextResponse.json({
        noResult: false,
        message: 'Payment reverted successfully',
        error: false
      })
    }

    if (!id || typeof payAmount !== 'number' || !method) {
      return NextResponse.json({
        noResult: true,
        message: 'Invalid data',
        error: true
      })
    }

    await Invoice.findByIdAndUpdate(id, {
      $inc: { payAmount: payAmount },
      $push: { paymentHistory: { amount: payAmount, method: method, date: date, reverted: false } }
    }, { strict: false })

    return NextResponse.json({
      noResult: false,
      message: 'success',
      error: false
    })
  }
  catch (e: unknown) {
    return NextResponse.json({
      noResult: true,
      message: e instanceof Error ? e.message : "Something went wrong",
      error: true
    })
  }
}