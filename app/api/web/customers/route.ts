import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";

import Companie from "@/models/Companie"
import Customer from "@/models/Customer"
import ServiceOrder from "@/models/ServiceOrder"

export async function POST(request: NextRequest) {
  const body = await request.json()
  try {
    await connectToDatabase()

    const company = await Companie.find({
      masterAccountId: body.masterAccountId,
    })

    const customer = await Customer.create(
      {
        ...body,
        customerOf: company[0]._id,
        addedOn: new Date(),
        active: 'yes'
      }
    )

    return NextResponse.json(
      {
        noResult: false,
        message: "",
        result: customer,
        error: false
      }
    )
  }
  catch (e: unknown) {
    return NextResponse.json(
      {
        noResult: true,
        message: e instanceof Error ? e.message : "Something went wrong",
        result: null,
        error: true
      }
    )
  }
}

export async function PUT(request: NextRequest) {
  const body = await request.json()
  const { _id, ...rest } = body

  console.log('=====================')
  console.log(rest)
  console.log('=====================')


  try {
    await connectToDatabase()
    await Customer.findByIdAndUpdate(
      _id,
      {
        bussinessName: rest.bussinessName,
        name: rest.bussinessName,
        companyName: rest.companyName,
        mobile: rest.mobile,
        address: rest.address,
        active: rest.active,
        taxType: rest.taxType,
        taxNumber: rest.taxNumber,
        district: rest.district,
        city: rest.city,
        province: rest.province,
        village: rest.village,
      }
    )

    const serviceOrderSyncSet: Record<string, string> = {}
    if (typeof rest.bussinessName === "string") {
      serviceOrderSyncSet["customCustomer.name"] = rest.bussinessName
    }
    if (typeof rest.address === "string") {
      serviceOrderSyncSet["customCustomer.address"] = rest.address
    }

    if (Object.keys(serviceOrderSyncSet).length > 0) {
      await ServiceOrder.updateMany(
        { customerId: _id },
        { $set: serviceOrderSyncSet }
      )
    }

    return NextResponse.json(
      {
        noResult: false,
        message: "",
        result: body,
        error: false
      }
    );
  }
  catch (e: unknown) {
    return NextResponse.json(
      {
        noResult: true,
        message: e instanceof Error ? e.message : "Something went wrong",
        result: null,
        error: true
      }
    )
  }
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id");

  try {
    await connectToDatabase()
    const company = await Companie.find({
      masterAccountId: id
    })

    const customer = await Customer.find(
      {
        customerOf: company[0]._id
      }
    )

    return NextResponse.json(
      {
        noResult: false,
        message: "",
        result: customer,
        error: false
      }
    )
  }
  catch (e: unknown) {
    return NextResponse.json(
      {
        noResult: true,
        message: e instanceof Error ? e.message : "Something went wrong",
        result: null,
        error: true
      }
    )
  }
}