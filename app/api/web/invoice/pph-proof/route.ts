import { connectToDatabase } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import crypto from "crypto";
import mongoose from "mongoose";
import Invoice from "@/models/Invoice";
import Companie from "@/models/Companie";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

function createS3Client() {
  return new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT!,
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY!,
      secretAccessKey: process.env.S3_SECRET_KEY!,
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    await connectToDatabase();

    const formData = await request.formData();
    const invoiceId = formData.get("invoiceId") as string | null;
    const file = formData.get("file") as File | null;

    if (!invoiceId || !mongoose.Types.ObjectId.isValid(invoiceId)) {
      return NextResponse.json(
        {
          noResult: true,
          message: "invoiceId tidak valid",
          result: null,
          error: true,
        },
        { status: 400 }
      );
    }

    if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) {
      return NextResponse.json(
        {
          noResult: true,
          message: "File bukti potong PPh wajib dipilih",
          result: null,
          error: true,
        },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        {
          noResult: true,
          message: "Ukuran file maksimal 10 MB",
          result: null,
          error: true,
        },
        { status: 400 }
      );
    }

    const invoice = await Invoice.findById(invoiceId);
    if (!invoice) {
      return NextResponse.json(
        {
          noResult: true,
          message: "Invoice tidak ditemukan",
          result: null,
          error: true,
        },
        { status: 404 }
      );
    }

    const company = await Companie.findById(invoice.companyId);
    const rootDir = company?.email
      ? company.email.split("@")[0]
      : String(invoice.companyId);

    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");

    let safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    if (!safeName.includes(".")) {
      const mimeTypes: Record<string, string> = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
        "application/pdf": "pdf",
      };
      if (mimeTypes[file.type]) {
        safeName = `${safeName}.${mimeTypes[file.type]}`;
      }
    }

    const uniqueFileName = `${crypto.randomUUID()}-${safeName}`;
    const key = `${rootDir}_pph-proofs_${year}_${month}/${uniqueFileName}`;

    const buffer = Buffer.from(await file.arrayBuffer());
    const s3 = createS3Client();

    await s3.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET!,
        Key: key,
        Body: buffer,
        ContentType: file.type || "application/octet-stream",
      })
    );

    const cdnBase = (process.env.S3_CDN || "https://cdn.lerynpest.com/")
      .trim()
      .replace(/['";]+$/g, "")
      .replace(/\/+$/, "");
    const cdnUrl = `${cdnBase}/${key}`;

    const updatedInvoice = await Invoice.findByIdAndUpdate(
      invoiceId,
      {
        pphProofFile: cdnUrl,
        pphProofFileName: file.name,
        pphProofUploadedAt: new Date(),
      },
      { new: true }
    );

    return NextResponse.json({
      noResult: false,
      message: "Bukti potong PPh berhasil diupload",
      result: updatedInvoice,
      error: false,
    });
  } catch (e: unknown) {
    const baseMsg = e instanceof Error ? e.message : "Gagal mengupload bukti potong PPh";
    return NextResponse.json(
      {
        noResult: true,
        message: `${baseMsg} (bucket: ${process.env.S3_BUCKET || "(unset)"}, endpoint: ${process.env.S3_ENDPOINT || "(unset)"})`,
        result: null,
        error: true,
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await connectToDatabase();

    const url = new URL(request.url);
    const invoiceId = url.searchParams.get("invoiceId");

    if (!invoiceId || !mongoose.Types.ObjectId.isValid(invoiceId)) {
      return NextResponse.json(
        {
          noResult: true,
          message: "invoiceId tidak valid",
          result: null,
          error: true,
        },
        { status: 400 }
      );
    }

    const updatedInvoice = await Invoice.findByIdAndUpdate(
      invoiceId,
      {
        pphProofFile: "",
        pphProofFileName: "",
        pphProofUploadedAt: null,
      },
      { new: true }
    );

    if (!updatedInvoice) {
      return NextResponse.json(
        {
          noResult: true,
          message: "Invoice tidak ditemukan",
          result: null,
          error: true,
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      noResult: false,
      message: "Bukti potong PPh berhasil dihapus",
      result: updatedInvoice,
      error: false,
    });
  } catch (e: unknown) {
    return NextResponse.json(
      {
        noResult: true,
        message: e instanceof Error ? e.message : "Gagal menghapus bukti potong PPh",
        result: null,
        error: true,
      },
      { status: 500 }
    );
  }
}

