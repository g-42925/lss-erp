import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";

import Companie from "@/models/Companie";
import Product from "@/models/Product";
import { generateContractNumber } from "@/lib/contracts/contractNumber";

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();

    const url = new URL(request.url);
    const masterAccountId = url.searchParams.get("id");
    const productId = url.searchParams.get("productId");

    if (!masterAccountId) {
      throw new Error("Master account ID is required");
    }

    if (!productId) {
      throw new Error("Product ID is required");
    }

    const [company, product] = await Promise.all([
      Companie.findOne({ masterAccountId }).lean<{
        _id: unknown;
        invoiceCode?: string;
      } | null>(),
      Product.findById(productId).lean<{
        alias?: string;
        productId?: string;
      } | null>(),
    ]);

    if (!company) {
      throw new Error("Company not found");
    }

    if (!product) {
      throw new Error("Product not found");
    }

    const contractNumber = await generateContractNumber(company, product);

    return NextResponse.json({
      noResult: false,
      message: "",
      result: { contractNumber },
      error: false,
    });
  } catch (e: unknown) {
    return NextResponse.json({
      noResult: true,
      message: e instanceof Error ? e.message : "Something went wrong",
      result: null,
      error: true,
    });
  }
}
