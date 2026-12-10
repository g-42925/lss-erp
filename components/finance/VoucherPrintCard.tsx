"use client";

import React from "react";

export interface VoucherItem {
  description?: string;
  customerName?: string;
  amount?: number | string;
}

export interface VoucherSignature {
  name?: string;
  date?: string | Date;
}

export interface PrintableVoucherData {
  _id?: string;
  type: "in" | "out" | string;
  contactName?: string;
  voucherNumber: string;
  date: string | Date;
  items?: VoucherItem[];
  signatures?: Record<string, VoucherSignature>;
  companyBankAccountId?: string;
  externalBankName?: string;
  externalAccountNumber?: string;
}

export interface PrintableCompanyData {
  name?: string;
  logo?: string;
}

export interface PrintableBankAccount {
  _id?: string;
  bank?: string;
  accountNumber?: string;
  accountName?: string;
}

const IDR = (v: number) =>
  new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(v ?? 0);

const fmtDateSlash = (d: string | Date) => {
  if (!d) return "";
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return "";
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  const yyyy = dt.getFullYear();
  return `${mm} / ${dd} / ${yyyy}`;
};

const fmtDateLong = (d: string | Date) => {
  if (!d) return "";
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return "";
  return dt.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

function terbilang(n: number): string {
  if (!n || isNaN(n)) return "Nol Rupiah";
  const satuan = [
    "", "Satu", "Dua", "Tiga", "Empat", "Lima", "Enam", "Tujuh",
    "Delapan", "Sembilan", "Sepuluh", "Sebelas", "Dua Belas", "Tiga Belas",
    "Empat Belas", "Lima Belas", "Enam Belas", "Tujuh Belas", "Delapan Belas",
    "Sembilan Belas",
  ];

  function conv(num: number): string {
    if (num === 0) return "";
    if (num < 20) return satuan[num];
    if (num < 100)
      return (
        satuan[Math.floor(num / 10) + 8] +
        " Puluh" +
        (num % 10 ? " " + satuan[num % 10] : "")
      );
    if (num < 1000) {
      const h = Math.floor(num / 100);
      return (
        (h === 1 ? "Seratus" : satuan[h] + " Ratus") +
        (num % 100 ? " " + conv(num % 100) : "")
      );
    }
    if (num < 1_000_000) {
      const t = Math.floor(num / 1000);
      return (
        (t === 1 ? "Seribu" : conv(t) + " Ribu") +
        (num % 1000 ? " " + conv(num % 1000) : "")
      );
    }
    if (num < 1_000_000_000) {
      const m = Math.floor(num / 1_000_000);
      return conv(m) + " Juta" + (num % 1_000_000 ? " " + conv(num % 1_000_000) : "");
    }
    const b = Math.floor(num / 1_000_000_000);
    return (
      conv(b) +
      " Miliar" +
      (num % 1_000_000_000 ? " " + conv(num % 1_000_000_000) : "")
    );
  }

  return conv(Math.round(n)) + " Rupiah";
}

const Checked = () => (
  <svg width="12" height="12" viewBox="0 0 13 13" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="0.5" y="0.5" width="12" height="12" fill="#374151" stroke="#374151" />
    <path d="M2.5 6.5L5.5 9.5L10.5 3.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const Unchecked = () => (
  <svg width="12" height="12" viewBox="0 0 13 13" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="0.5" y="0.5" width="12" height="12" fill="white" stroke="#555" />
  </svg>
);

const SIG_KEYS = [
  { key: "dibukukanOleh", label: "DIBUKUKAN OLEH," },
  { key: "disetujuiOleh", label: "DISETUJUI OLEH," },
  { key: "dicekOleh", label: "DITERIMA OLEH," },
  { key: "dibuatOleh", label: "DIBUAT OLEH," },
] as const;

interface VoucherPrintCardProps {
  voucher: PrintableVoucherData;
  kind: "cash" | "bank";
  company?: PrintableCompanyData | null;
  bankAccount?: PrintableBankAccount | null;
  className?: string;
  style?: React.CSSProperties;
}

export function VoucherPrintCard({
  voucher,
  kind,
  company,
  bankAccount,
  className = "voucher-page",
  style,
}: VoucherPrintCardProps) {
  const isIn = voucher.type === "in";
  const isBank = kind === "bank";
  const items: VoucherItem[] = voucher.items ?? [];
  const total = items.reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const sigs = voucher.signatures ?? {};

  const MIN_ROWS = 3;
  const displayItems: (VoucherItem | null)[] = [...items];
  while (displayItems.length < MIN_ROWS) displayItems.push(null);

  return (
    <div className={className} style={style}>
      {/* HEADER ROW */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: "6px",
        }}
      >
        <h1
          style={{
            fontSize: "18px",
            fontWeight: 800,
            letterSpacing: "0.03em",
            lineHeight: 1.1,
          }}
        >
          {isBank ? "BUKTI VOUCHER BANK" : "BUKTI VOUCHER CASH"}
        </h1>

        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          {company?.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={company.logo}
              alt="logo"
              style={{ width: "26px", height: "26px", objectFit: "contain" }}
            />
          ) : (
            <div
              style={{
                width: "26px",
                height: "26px",
                background: "#1d4ed8",
                borderRadius: "4px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "white",
                fontSize: "8px",
                fontWeight: 700,
              }}
            >
              LR
            </div>
          )}
          <span style={{ fontWeight: 700, fontSize: "12px" }}>
            {company?.name || "PT. Leryn Jaya Mas"}
          </span>
        </div>
      </div>

      {/* TYPE CHECKBOXES */}
      <div style={{ display: "flex", gap: "16px", marginBottom: "6px" }}>
        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            fontSize: "11px",
            fontWeight: 600,
          }}
        >
          {!isIn ? <Checked /> : <Unchecked />}
          {isBank ? "BANK KELUAR" : "KAS KELUAR"}
        </label>
        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            fontSize: "11px",
            fontWeight: 600,
          }}
        >
          {isIn ? <Checked /> : <Unchecked />}
          {isBank ? "BANK MASUK" : "KAS MASUK"}
        </label>
      </div>

      {/* META INFO */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          borderTop: "1.5px solid #000",
          paddingTop: "6px",
          marginBottom: isBank ? "4px" : "8px",
          gap: "12px",
        }}
      >
        {isBank ? (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <span style={{ whiteSpace: "nowrap", fontWeight: 600, fontSize: "11px", minWidth: "80px" }}>
                {isIn ? "Diterima Dari" : "Dibayar Kepada"}
              </span>
              <span style={{ color: "#555" }}>:</span>
              <span
                style={{
                  flex: 1,
                  border: "1px dashed #000",
                  borderRadius: "2px",
                  padding: "3px 8px",
                  minHeight: "22px",
                  fontSize: "11px",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                {voucher.contactName}
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <span style={{ whiteSpace: "nowrap", fontWeight: 600, fontSize: "11px", minWidth: "80px" }}>
                Bank
              </span>
              <span style={{ color: "#555" }}>:</span>
              <span
                style={{
                  flex: 1,
                  border: "1px dashed #000",
                  borderRadius: "2px",
                  padding: "3px 8px",
                  minHeight: "22px",
                  fontSize: "11px",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                {isIn
                  ? bankAccount
                    ? `${bankAccount.bank} – ${bankAccount.accountName}`
                    : "-"
                  : voucher.externalBankName || "-"}
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <span style={{ whiteSpace: "nowrap", fontWeight: 600, fontSize: "11px", minWidth: "80px" }}>
                No. Rekening
              </span>
              <span style={{ color: "#555" }}>:</span>
              <span
                style={{
                  flex: 1,
                  border: "1px dashed #000",
                  borderRadius: "2px",
                  padding: "3px 8px",
                  minHeight: "22px",
                  fontSize: "11px",
                  fontFamily: "monospace",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                {isIn
                  ? bankAccount?.accountNumber || "-"
                  : voucher.externalAccountNumber || "-"}
              </span>
            </div>
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              flex: 1,
            }}
          >
            <span style={{ whiteSpace: "nowrap", fontWeight: 600, fontSize: "11px" }}>
              {isIn ? "Diterima Dari" : "Dibayar Kepada"}
            </span>
            <span style={{ color: "#555" }}>:</span>
            <span
              style={{
                flex: 1,
                border: "1px dashed #000",
                borderRadius: "2px",
                padding: "3px 8px",
                minHeight: "22px",
                fontSize: "11px",
                display: "flex",
                alignItems: "center",
              }}
            >
              {voucher.contactName}
            </span>
          </div>
        )}

        <div style={{ flexShrink: 0 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              marginBottom: "4px",
            }}
          >
            <span style={{ fontWeight: 600, fontSize: "11px", minWidth: "24px" }}>No.</span>
            <span style={{ color: "#555" }}>:</span>
            <span
              style={{
                border: "1px dashed #000",
                borderRadius: "2px",
                padding: "3px 8px",
                minWidth: "140px",
                minHeight: "22px",
                fontFamily: "monospace",
                fontSize: "11px",
                display: "flex",
                alignItems: "center",
              }}
            >
              {voucher.voucherNumber}
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: isBank ? "4px" : 0 }}>
            <span style={{ fontWeight: 600, fontSize: "11px", minWidth: "24px" }}>Tgl.</span>
            <span style={{ color: "#555" }}>:</span>
            <span
              style={{
                border: "1px dashed #000",
                borderRadius: "2px",
                padding: "3px 8px",
                minWidth: "140px",
                minHeight: "22px",
                fontSize: "11px",
                display: "flex",
                alignItems: "center",
              }}
            >
              {fmtDateSlash(voucher.date)}
            </span>
          </div>
          {isBank && (
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <span style={{ fontWeight: 600, fontSize: "11px", minWidth: "24px" }}>Bank</span>
              <span style={{ color: "#555" }}>:</span>
              <span
                style={{
                  border: "1px dashed #000",
                  borderRadius: "2px",
                  padding: "3px 8px",
                  minWidth: "140px",
                  minHeight: "22px",
                  fontSize: "11px",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                {isIn
                  ? bankAccount?.bank || "–"
                  : voucher.externalBankName || "–"}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ITEMS TABLE */}
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          fontSize: "11px",
          tableLayout: "fixed",
          marginBottom: "0",
          marginTop: isBank ? "8px" : 0,
        }}
      >
        <colgroup>
          <col style={{ width: "40px" }} />
          <col />
          <col style={{ width: "150px" }} />
          <col style={{ width: "150px" }} />
        </colgroup>
        <thead>
          <tr>
            {["No.", "Keterangan", isBank ? "Nama Customer" : "Customer", "Jumlah"].map((h) => (
              <th
                key={h}
                style={{
                  border: "1px solid #000",
                  padding: "5px 8px",
                  textAlign: "center",
                  fontWeight: 700,
                  background: "#fff",
                }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {displayItems.map((item, idx) => {
            const hasData = item !== null;
            return (
              <tr key={idx} style={{ height: "24px" }}>
                <td
                  style={{
                    border: "1px solid #000",
                    padding: "4px 8px",
                    textAlign: "center",
                    verticalAlign: "middle",
                    color: "#374151",
                  }}
                >
                  {hasData ? idx + 1 : ""}
                </td>
                <td
                  style={{
                    border: "1px solid #000",
                    padding: "4px 8px",
                    verticalAlign: "middle",
                    color: hasData && item.description ? "#111" : "#000",
                  }}
                >
                  {hasData ? item.description || "-" : ""}
                </td>
                <td
                  style={{
                    border: "1px solid #000",
                    padding: "4px 8px",
                    verticalAlign: "middle",
                    color: hasData && item.description ? "#111" : "#000",
                  }}
                >
                  {item?.customerName ?? ""}
                </td>
                <td
                  style={{
                    border: "1px solid #000",
                    padding: "4px 8px",
                    textAlign: "right",
                    verticalAlign: "middle",
                  }}
                >
                  {hasData ? (
                    <>
                      <span style={{ fontWeight: 600, marginRight: "4px" }}>Rp.</span>
                      {IDR(Number(item.amount) || 0)}
                    </>
                  ) : (
                    <>
                      <span style={{ fontWeight: 600, marginRight: "4px", color: "#888" }}>Rp.</span>
                      <span style={{ color: "#888" }}>0,00</span>
                    </>
                  )}
                </td>
              </tr>
            );
          })}

          {/* TERBILANG row */}
          <tr>
            <td
              colSpan={3}
              style={{
                border: "1px solid #000",
                padding: "6px 8px",
                verticalAlign: "middle",
              }}
            >
              <span style={{ fontWeight: 800, fontSize: "11px", marginRight: "8px" }}>
                TERBILANG
              </span>
              <span style={{ fontStyle: "italic", color: "#4b5563", fontSize: "10.5px" }}>
                {terbilang(total)}
              </span>
            </td>
            <td
              style={{
                border: "1px solid #000",
                padding: "6px 8px",
                textAlign: "right",
                fontWeight: 700,
                fontSize: "11px",
                whiteSpace: "nowrap",
                verticalAlign: "middle",
              }}
            >
              Rp. {IDR(total)}
            </td>
          </tr>
        </tbody>
      </table>

      {/* SIGNATURES TABLE */}
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          fontSize: "10.5px",
          marginTop: 0,
        }}
      >
        <tbody>
          <tr>
            {SIG_KEYS.map(({ key, label }) => {
              const sig = sigs[key] ?? {};
              return (
                <td
                  key={key}
                  style={{
                    border: "1px solid #000",
                    borderTop: "none",
                    padding: "6px 6px 8px",
                    verticalAlign: "top",
                    width: "25%",
                    textAlign: "center",
                  }}
                >
                  <p
                    style={{
                      fontWeight: 700,
                      fontSize: "10.5px",
                      marginBottom: "28px",
                      textAlign: "center",
                    }}
                  >
                    {label}
                  </p>

                  <p
                    style={{
                      fontSize: "10px",
                      textAlign: "left",
                      marginBottom: "2px",
                    }}
                  >
                    <span style={{ fontWeight: 500 }}>Nama: </span>
                    <span
                      style={{
                        borderBottom: "1px solid #000",
                        display: "inline-block",
                        minWidth: "60px",
                        paddingLeft: "2px",
                      }}
                    >
                      {sig.name || ""}
                    </span>
                  </p>
                  <p style={{ fontSize: "10px", textAlign: "left" }}>
                    <span style={{ fontWeight: 500 }}>Tgl.: </span>
                    <span
                      style={{
                        borderBottom: "1px solid #000",
                        display: "inline-block",
                        minWidth: "60px",
                        paddingLeft: "2px",
                      }}
                    >
                      {sig.date ? fmtDateLong(sig.date) : ""}
                    </span>
                  </p>
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

