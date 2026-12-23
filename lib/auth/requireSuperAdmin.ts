import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { getSession } from "@/lib/auth/session";
import { findUserById, isSuperAdminUser } from "@/lib/auth/identity";

export async function requireSuperAdmin(
  request: NextRequest
): Promise<{ user: any } | { response: NextResponse }> {
  const session = getSession(request);
  if (!session) {
    return {
      response: NextResponse.json(
        { noResult: true, message: "Unauthorized", result: null, error: true },
        { status: 401 }
      ),
    };
  }

  await connectToDatabase();
  const user = await findUserById(session.uid);
  if (!user || String(user.masterAccountId) !== String(session.masterAccountId)) {
    return {
      response: NextResponse.json(
        { noResult: true, message: "Unauthorized", result: null, error: true },
        { status: 401 }
      ),
    };
  }

  if (!isSuperAdminUser(user)) {
    return {
      response: NextResponse.json(
        { noResult: true, message: "Forbidden", result: null, error: true },
        { status: 403 }
      ),
    };
  }

  return { user };
}
