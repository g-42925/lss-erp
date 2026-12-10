"use client";

import { use, useEffect, useState } from "react";
import useAuth from "@/store/auth";
import {
  VoucherPrintCard,
  PrintableVoucherData,
  PrintableCompanyData,
  PrintableBankAccount,
} from "@/components/finance/VoucherPrintCard";

export default function PrintVoucherBank({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const masterAccountId = useAuth((s) => s.masterAccountId);
  const hasHydrated = useAuth((s) => s._hasHydrated);

  const [voucher, setVoucher] = useState<PrintableVoucherData | null>(null);
  const [company, setCompany] = useState<PrintableCompanyData | null>(null);
  const [bankAccount, setBankAccount] = useState<PrintableBankAccount | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!hasHydrated || !masterAccountId) return;
    (async () => {
      setLoading(true);
      try {
        const [vRes, cRes] = await Promise.all([
          fetch(`/api/web/voucher-bank/${id}`),
          fetch(`/api/web/companies?id=${masterAccountId}`),
        ]);
        const vData = await vRes.json();
        const cData = await cRes.json();
        if (!vData.error) {
          setVoucher(vData.result);
          if (vData.result?.companyBankAccountId) {
            try {
              const baRes = await fetch(`/api/web/bank-accounts?id=${masterAccountId}`);
              const baData = await baRes.json();
              const matched = (baData.result ?? []).find(
                (b: PrintableBankAccount) => b._id === vData.result.companyBankAccountId
              );
              setBankAccount(matched ?? null);
            } catch {
              /* silent */
            }
          }
        }
        if (!cData.error && cData.result?.length > 0) {
          setCompany(cData.result[0]);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [id, hasHydrated, masterAccountId]);

  if (!hasHydrated || loading) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "60vh",
          fontFamily: "Arial, sans-serif",
          fontSize: "14px",
          color: "#555",
        }}
      >
        Loading...
      </div>
    );
  }

  if (!voucher) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "60vh",
          fontFamily: "Arial, sans-serif",
          fontSize: "14px",
          color: "#e00",
        }}
      >
        Voucher tidak ditemukan.
      </div>
    );
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');

        * {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
        }

        body {
          background: #f3f4f6;
          font-family: 'Inter', Arial, sans-serif;
        }

        .voucher-root {
          width: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 20px;
          min-height: 100vh;
        }

        .voucher-wrapper-inner {
          width: 100%;
          max-width: 210mm;
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        .toolbar {
          display: flex;
          gap: 10px;
          margin-bottom: 15px;
          width: 100%;
          max-width: 210mm;
        }

        .voucher-page {
          width: 100%;
          max-width: 210mm;
          background: white;
          box-shadow: 0 4px 20px rgba(0,0,0,0.08);
          border-radius: 6px;
          padding: 12mm 14mm;
          display: flex;
          flex-direction: column;
        }

        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          html, body {
            background: white !important;
            width: 100% !important;
            height: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .voucher-root {
            padding: 0 !important;
            width: 100% !important;
            background: white !important;
            display: block !important;
          }
          .voucher-wrapper-inner {
            width: 100% !important;
            max-width: 100% !important;
            display: block !important;
          }
          .toolbar {
            display: none !important;
          }
          .voucher-page {
            box-shadow: none !important;
            border-radius: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            box-sizing: border-box !important;
            page-break-after: avoid;
            page-break-inside: avoid;
          }
        }
      `}</style>

      <div className="voucher-root">
        <div className="voucher-wrapper-inner">
          <div className="toolbar">
            <button
              onClick={() => window.history.back()}
              style={{
                padding: "6px 14px",
                background: "white",
                border: "1px solid #d1d5db",
                borderRadius: "4px",
                cursor: "pointer",
                fontSize: "12px",
                fontFamily: "inherit",
              }}
            >
              ← Kembali
            </button>
            <button
              onClick={() => window.print()}
              style={{
                padding: "6px 14px",
                background: "#2563eb",
                color: "white",
                border: "none",
                borderRadius: "4px",
                cursor: "pointer",
                fontSize: "12px",
                fontFamily: "inherit",
                fontWeight: 600,
              }}
            >
              🖨️ Print / Save PDF
            </button>
          </div>

          <VoucherPrintCard
            voucher={voucher}
            kind="bank"
            company={company}
            bankAccount={bankAccount}
          />
        </div>
      </div>
    </>
  );
}
