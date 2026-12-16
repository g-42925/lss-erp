"use client"
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useMemo, useState } from "react";
import useAuth from "@/store/auth";

interface PayrollTransaction {
  _id: string;
  date: string;
  time: string | null;
  amount: number;
  type: "in" | "out" | "initial";
  accountType: "Cash" | "Bank";
  reference: string | null;
  from: string | null;
  to: string | null;
  method: string;
  bankAccount: { _id: string; bank: string; accountNumber: string | null } | null;
  nonCashDst: { accountNumber?: string; description?: string } | null;
  coaId: string | null;
  coa: { _id: string; accountCode: string; accountName: string; category: string } | null;
  payroll: boolean;
}

interface PayrollSummary {
  count: number;
  totalIn: number;
  totalOut: number;
  totalInitial: number;
  netCashflow: number;
}

interface PayrollResponse {
  noResult: boolean;
  message: string;
  result: {
    transactions: PayrollTransaction[];
    summary: PayrollSummary;
    filter: { month: number; year: number };
  } | null;
  error: boolean;
}

const MONTHS = [
  { key: "1", month: "Januari" },
  { key: "2", month: "Februari" },
  { key: "3", month: "Maret" },
  { key: "4", month: "April" },
  { key: "5", month: "Mei" },
  { key: "6", month: "Juni" },
  { key: "7", month: "Juli" },
  { key: "8", month: "Agustus" },
  { key: "9", month: "September" },
  { key: "10", month: "Oktober" },
  { key: "11", month: "November" },
  { key: "12", month: "Desember" },
];

function formatRp(value: number | undefined | null) {
  if (value === undefined || value === null || isNaN(Number(value))) return "Rp 0";
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value));
}

function formatDate(date: string) {
  const d = new Date(date);
  if (isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
}

function typeLabel(type: PayrollTransaction["type"]) {
  if (type === "in") return "Masuk";
  if (type === "out") return "Keluar";
  return "Saldo Awal";
}

function SummaryCard({ title, value, color }: { title: string; value: string; color: "blue" | "green" | "red" | "purple" }) {
  const colorMap = {
    blue: "bg-blue-50 text-blue-900 border-blue-200",
    green: "bg-green-50 text-green-900 border-green-200",
    red: "bg-red-50 text-red-900 border-red-200",
    purple: "bg-purple-50 text-purple-900 border-purple-200",
  };
  return (
    <div className={`flex flex-col gap-1 p-4 rounded-xl border ${colorMap[color]}`}>
      <p className="text-xs opacity-70 font-medium">{title}</p>
      <p className="text-lg font-bold leading-tight">{value}</p>
    </div>
  );
}

export default function PayrollPage() {
  const hasHydrated = useAuth((s) => s._hasHydrated);
  const masterAccountId = useAuth((s) => s.masterAccountId);

  const currentYear = new Date().getFullYear();
  const currentMonth = String(new Date().getMonth() + 1);

  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonth);
  const [selectedYear, setSelectedYear] = useState<string>(String(currentYear));
  const [search, setSearch] = useState("");
  const [transactions, setTransactions] = useState<PayrollTransaction[]>([]);
  const [summary, setSummary] = useState<PayrollSummary>({ count: 0, totalIn: 0, totalOut: 0, totalInitial: 0, netCashflow: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!hasHydrated || !masterAccountId) return;

    const controller = new AbortController();
    const params = new URLSearchParams({
      id: masterAccountId,
      month: selectedMonth,
      year: selectedYear,
    });

    setLoading(true);
    setError("");

    fetch(`/api/web/payroll?${params.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        const json: PayrollResponse = await res.json();
        if (json.error || !json.result) {
          throw new Error(json.message || "Gagal memuat data payroll");
        }
        setTransactions(json.result.transactions || []);
        setSummary(json.result.summary);
      })
      .catch((e: any) => {
        if (e?.name === "AbortError") return;
        setTransactions([]);
        setSummary({ count: 0, totalIn: 0, totalOut: 0, totalInitial: 0, netCashflow: 0 });
        setError(e?.message || "Gagal memuat data payroll");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [hasHydrated, masterAccountId, selectedMonth, selectedYear]);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return transactions;
    return transactions.filter((tx) =>
      [tx.reference, tx.from, tx.to, tx.method, tx.coa?.accountCode, tx.coa?.accountName, tx.nonCashDst?.description]
        .some((value) => String(value || "").toLowerCase().includes(q)),
    );
  }, [transactions, search]);

  if (!hasHydrated) return null;

  return (
    <div className="min-h-full p-6 flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Payroll</h1>
        <p className="text-sm text-gray-500">Data penggajian dari entri cashflow dengan tanda payroll</p>
      </div>

      <div className="bg-white border-t-4 border-blue-900 rounded-b-xl shadow-sm flex flex-col flex-1">
        <div className="p-5 flex flex-col sm:flex-row gap-3 border-b border-gray-100">
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="select select-bordered select-sm text-black bg-white w-full sm:w-32"
          >
            {Array.from({ length: 11 }, (_, i) => currentYear - 5 + i).map((y) => (
              <option key={y} value={String(y)}>{y}</option>
            ))}
          </select>

          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="select select-bordered select-sm text-black bg-white w-full sm:w-56"
          >
            {MONTHS.map((m) => (
              <option key={m.key} value={m.key}>{m.month}</option>
            ))}
          </select>

          <div className="relative flex-1 max-w-sm">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
              <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari referensi, tujuan, akun..."
              className="input input-bordered input-sm pl-9 w-full text-black bg-white"
            />
          </div>

          <div className="sm:ml-auto flex items-center gap-2">
            <span className="text-sm text-gray-500">{filteredTransactions.length} transaksi</span>
          </div>
        </div>

        {loading && (
          <div className="flex-1 flex flex-col justify-center items-center py-24 gap-3">
            <span className="loading loading-spinner loading-lg text-blue-900"></span>
            <span className="text-gray-500 text-sm">Memuat data payroll...</span>
          </div>
        )}

        {!loading && error && (
          <div className="flex-1 flex flex-col justify-center items-center py-24 gap-2">
            <p className="text-red-600 font-medium">Gagal memuat data</p>
            <p className="text-gray-500 text-sm">{error}</p>
          </div>
        )}

        {!loading && !error && (
          <div className="overflow-x-auto">
            <table className="table table-zebra text-black w-full text-sm min-w-[820px]">
              <thead className="bg-gray-50 text-gray-700">
                <tr>
                  <th className="w-10">#</th>
                  <th>Tanggal</th>
                  <th>Referensi</th>
                  <th>Keterangan</th>
                  <th>Metode</th>
                  <th className="text-center">Tipe</th>
                  <th className="text-right">Jumlah</th>
                </tr>
              </thead>
              <tbody>
                {filteredTransactions.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-center py-10 text-gray-400">
                      Tidak ada transaksi payroll untuk periode ini.
                    </td>
                  </tr>
                )}
                {filteredTransactions.map((tx, idx) => (
                  <tr key={tx._id} className="hover">
                    <td className="text-gray-400">{idx + 1}</td>
                    <td>
                      <p className="text-xs text-gray-700">{formatDate(tx.date)}</p>
                      <p className="text-xs text-gray-400">{tx.time || "-"}</p>
                    </td>
                    <td className="text-xs text-gray-700">{tx.reference || "-"}</td>
                    <td>
                      <p className="text-xs text-gray-700">{tx.type === "out" ? tx.to || tx.from || "-" : tx.from || tx.to || "-"}</p>
                      {tx.nonCashDst?.description && (
                        <p className="text-xs text-gray-400">{tx.nonCashDst.description}</p>
                      )}
                    </td>
                    <td>
                      <p className="text-xs text-gray-700">{tx.method}</p>
                      {tx.bankAccount?.accountNumber && (
                        <p className="text-xs text-gray-400">{tx.bankAccount.accountNumber}</p>
                      )}
                    </td>
                    <td className="text-center">
                      <span className={`badge badge-sm ${tx.type === "out" ? "badge-error" : tx.type === "in" ? "badge-success" : "badge-ghost"}`}>
                        {typeLabel(tx.type)}
                      </span>
                    </td>
                    <td className={`text-right font-semibold ${tx.type === "out" ? "text-red-700" : tx.type === "in" ? "text-green-700" : "text-gray-700"}`}>
                      {formatRp(tx.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
