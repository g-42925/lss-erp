import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { computeAccess } from "@/lib/auth/access";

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
    const user = await User.findById(session.uid);
    if (!user || String(user.masterAccountId) !== String(session.masterAccountId)) {
      return NextResponse.json(
        { noResult: true, message: "Unauthorized", result: null, error: true },
        { status: 401 }
      );
    }

    const access = await computeAccess({
      isSuperAdmin: Boolean(user.isSuperAdmin),
      roleId: user.roleId,
    });

    return NextResponse.json({
      noResult: false,
      message: "",
      result: access,
      error: false,
    });
  } catch (error) {
    return NextResponse.json({ noResult: true, message: (error as Error).message, result: null, error: true });
  }
}
