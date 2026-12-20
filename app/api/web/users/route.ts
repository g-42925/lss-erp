import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";



import User from "@/models/User";
import CryptoJS from "crypto-js";
import { requireSuperAdmin } from "@/lib/auth/requireSuperAdmin";

// export const GET = withPermissionCheck(async (request:NextRequest) => {})


export async function POST(request: NextRequest) {
  const auth = await requireSuperAdmin(request)
  if ("response" in auth) return auth.response
  try {
    await connectToDatabase()
    const params = await request.json()
    const pwd = params.password
    const _pwd = CryptoJS.MD5(pwd).toString()

    const result = await User.create({
      ...params,
      password: _pwd,
    })

    return NextResponse.json(
      {
        noResult: false,
        message: "",
        result: result,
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

export async function DELETE(request: NextRequest) {
  const auth = await requireSuperAdmin(request)
  if ("response" in auth) return auth.response
  const url = new URL(request.url);
  const id = url.searchParams.get("id")?.trim();
  try {
    await connectToDatabase()
    await User.findByIdAndDelete(id);
    return NextResponse.json(
      {
        noResult: false,
        message: "",
        result: id,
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

export async function GET(request: NextRequest) {
  const auth = await requireSuperAdmin(request)
  if ("response" in auth) return auth.response
  const url = new URL(request.url);
  const id = url.searchParams.get("id");

  try {
    await connectToDatabase()
    const users = await User.find({
      masterAccountId: id,
      isSuperAdmin: false
    })

    return NextResponse.json(
      {
        noResult: false,
        message: "",
        result: users,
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


export async function PUT(req: NextRequest) {
  const auth = await requireSuperAdmin(req)
  if ("response" in auth) return auth.response
  const body = await req.json();
  const { _id, ...rest } = body

  if (rest.password == rest.prevPassword) {
    delete rest.prevPassword
  }
  else {
    rest.password = CryptoJS.MD5(rest.password).toString()
    delete rest.prevPassword
  }

  try {
    await connectToDatabase()
    const result = await User.findByIdAndUpdate(
      _id, rest
    )
    return NextResponse.json(
      {
        noResult: false,
        message: "",
        result: result,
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

