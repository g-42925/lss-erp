import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/auth/requireSuperAdmin";
import { FEATURE_CATALOG } from "@/lib/features/catalog";
import { syncFeatureCatalog } from "@/lib/auth/access";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireSuperAdmin(request);
    if ("response" in auth) return auth.response;

    await connectToDatabase();
    await syncFeatureCatalog();

    return NextResponse.json({
      noResult: false,
      message: 'Features seeded successfully',
      result: FEATURE_CATALOG,
      error: false
    });
  } catch (error) {
    return NextResponse.json({ noResult: true, message: (error as Error).message, result: null, error: true });
  }
}
