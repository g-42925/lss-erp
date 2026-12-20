import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";

import Companie from '@/models/Companie'
import User from '@/models/User'
import CryptoJS from "crypto-js";
import { attachSessionCookie, createSessionToken } from "@/lib/auth/session";
import { computeAccess } from "@/lib/auth/access";

export async function POST(request: NextRequest) {
  try {
    await connectToDatabase()
    const params = await request.json()
    const password = params.password
    const pwd = CryptoJS.MD5(password)

    const r = await User.findOne({
      email: params.email,
      password: pwd.toString()
    })

    if (!r) {
      return NextResponse.json({
        noResult: true,
        message: "no account found",
        result: null
      });
    }

    const company = await Companie.findOne({
      masterAccountId: r.masterAccountId
    })

    const access = await computeAccess({
      isSuperAdmin: Boolean(r.isSuperAdmin),
      roleId: r.roleId,
    })

    if (!company) {
      return NextResponse.json({
        noResult: true,
        message: "Perusahaan untuk akun ini tidak ditemukan",
        result: null
      });
    }

    const token = createSessionToken({
      uid: String(r._id),
      masterAccountId: String(r.masterAccountId),
      companyId: String(company._id),
    })

    const response = NextResponse.json({
      noResult: false,
      message: "",
      result: {
        ...r._doc,
        pages: access.pages,
        featureLinks: access.featureLinks,
        superAdminOnlyLinks: access.superAdminOnlyLinks,
        company: company
      }
    });

    return attachSessionCookie(response, token);

  }
  catch (e: unknown) {
    console.log(e)
    return NextResponse.json(
      {
        noResult: true,
        message: e instanceof Error ? e.message : "Something went wrong",
        result: null
      }
    )
  }
}
