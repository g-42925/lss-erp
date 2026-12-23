import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { computeAccess } from "@/lib/auth/access";
import { findUserById, getUserRoleId, isSuperAdminUser } from "@/lib/auth/identity";

export async function GET(request: NextRequest) {
  try {
    const session = getSession(request);
    if (!session) {
      return NextResponse.json(
        { noResult: true, message: "Unauthorized", result: null, error: true },
        { status: 401 }
      );
    }

    await connectToDatabase();
    const user = await findUserById(session.uid);
    if (!user || String(user.masterAccountId) !== String(session.masterAccountId)) {
      return NextResponse.json(
        { noResult: true, message: "Unauthorized", result: null, error: true },
        { status: 401 }
      );
    }

    const superAdmin = isSuperAdminUser(user)
    const access = await computeAccess({
      isSuperAdmin: superAdmin,
      roleId: getUserRoleId(user),
    });

    return NextResponse.json({
      noResult: false,
      message: "",
      result: { ...access, isSuperAdmin: superAdmin },
      error: false,
    });
  } catch (error) {
    return NextResponse.json({ noResult: true, message: (error as Error).message, result: null, error: true });
  }
}
