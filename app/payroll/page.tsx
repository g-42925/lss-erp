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

interface PayrollEmployee {
  pegawai_id: number;
  id_pegawai: string | null;
  nik: string | null;
  nama_pegawai: string;
  nomor_pegawai: string | null;
  email_pegawai: string | null;
  salary: number;
  status_pegawai: string | null;
  plus: { name?: string; nominal?: number; amount?: number; [key: string]: any }[];
  minus: { name?: string; nominal?: number; amount?: number; [key: string]: any }[];
  totalPlus: number;
  totalMinus: number;
  income: number;
  thp: number;
}

interface PayrollSummary {
  count: number;
  totalIn: number;
  totalOut: number;
  totalInitial: number;
  netCashflow: number;
  totalPlus?: number;
  totalMinus?: number;
  thpGrandTotal?: number;
}

interface PayrollResponse {
  noResult: boolean;
  message: string;
  result: {
    source?: "cashflow" | "api";
    transactions: PayrollTransaction[];
    employees?: PayrollEmployee[];
    period?: string | null;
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

  const [source, setSource] = useState<"cashflow" | "api">("cashflow");
  const [erpId, setErpId] = useState("");
  const [savedErpId, setSavedErpId] = useState("");
  const [activeSource, setActiveSource] = useState<"cashflow" | "api">("cashflow");
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState("");
  const [settingsError, setSettingsError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [employees, setEmployees] = useState<PayrollEmployee[]>([]);
  const [period, setPeriod] = useState<string | null>(null);

  useEffect(() => {
    if (!hasHydrated || !masterAccountId) return;

    const controller = new AbortController();
    setSettingsLoading(true);
    fetch(`/api/web/payroll/settings?id=${encodeURIComponent(masterAccountId)}`, { signal: controller.signal })
      .then(async (res) => {
        const json = await res.json();
        if (json.error || !json.result) throw new Error(json.message || "Gagal memuat pengaturan payroll");
        setSource(json.result.source);
        setActiveSource(json.result.source);
        setErpId(json.result.erpId || "");
        setSavedErpId(json.result.erpId || "");
      })
      .catch((e: any) => {
        if (e?.name === "AbortError") return;
        setSettingsError(e?.message || "Gagal memuat pengaturan payroll");
      })
      .finally(() => {
        if (!controller.signal.aborted) setSettingsLoading(false);
      });

    return () => controller.abort();
  }, [hasHydrated, masterAccountId]);

  async function saveSettings() {
    if (!masterAccountId) return;
    setSavingSettings(true);
    setSettingsMessage("");
    setSettingsError("");
    try {
      const res = await fetch("/api/web/payroll/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: masterAccountId, source, erpId: erpId.trim() }),
      });
      const json = await res.json();
      if (json.error || !json.result) throw new Error(json.message || "Gagal menyimpan pengaturan payroll");
      setSource(json.result.source);
      setActiveSource(json.result.source);
      setErpId(json.result.erpId || "");
      setSavedErpId(json.result.erpId || "");
      setSettingsMessage("Pengaturan tersimpan");
      setReloadKey((k) => k + 1);
    } catch (e: any) {
      setSettingsError(e?.message || "Gagal menyimpan pengaturan payroll");
    } finally {
      setSavingSettings(false);
    }
  }

  useEffect(() => {
    if (!hasHydrated || !masterAccountId || settingsLoading) return;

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
        setEmployees(json.result.employees || []);
        setPeriod(json.result.period ?? null);
        setActiveSource(json.result.source || "cashflow");
        setSummary(json.result.summary);
      })
      .catch((e: any) => {
        if (e?.name === "AbortError") return;
        setTransactions([]);
        setEmployees([]);
        setPeriod(null);
        setSummary({ count: 0, totalIn: 0, totalOut: 0, totalInitial: 0, netCashflow: 0 });
        setError(e?.message || "Gagal memuat data payroll");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [hasHydrated, masterAccountId, selectedMonth, selectedYear, settingsLoading, reloadKey]);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return transactions;
    return transactions.filter((tx) =>
      [tx.reference, tx.from, tx.to, tx.method, tx.coa?.accountCode, tx.coa?.accountName, tx.nonCashDst?.description]
        .some((value) => String(value || "").toLowerCase().includes(q)),
    );
  }, [transactions, search]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((emp) =>
      [emp.nama_pegawai, emp.nik, emp.id_pegawai, emp.nomor_pegawai, emp.email_pegawai]
        .some((value) => String(value || "").toLowerCase().includes(q)),
    );
  }, [employees, search]);

  if (!hasHydrated) return null;

  return (
    <div className="min-h-full p-6 flex flex-col gap-4">
      <div className="bg-white border-t-4 border-blue-900 rounded-b-xl shadow-sm flex flex-col flex-1">
        <div className="p-5 flex flex-col gap-3 border-b border-gray-100">
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <label className="flex flex-col gap-1 text-xs text-gray-600 w-full sm:w-56">
              Sumber Data Payroll
              <select
                value={source}
                onChange={(e) => {
                  setSource(e.target.value as "cashflow" | "api");
                  setSettingsMessage("");
                  setSettingsError("");
                }}
                className="select select-bordered select-sm text-black bg-white w-full"
                disabled={settingsLoading || savingSettings}
              >
                <option value="cashflow">Cashflow (tanda payroll)</option>
                <option value="api">API Absensi</option>
              </select>
            </label>

            {source === "api" && (
              <label className="flex flex-col gap-1 text-xs text-gray-600 w-full sm:w-64">
                ERP ID
                <input
                  type="text"
                  value={erpId}
                  onChange={(e) => {
                    setErpId(e.target.value);
                    setSettingsMessage("");
                    setSettingsError("");
                  }}
                  placeholder="Masukkan ERP ID perusahaan"
                  className="input input-bordered input-sm text-black bg-white w-full"
                  disabled={savingSettings}
                />
              </label>
            )}

            <button
              type="button"
              onClick={saveSettings}
              disabled={settingsLoading || savingSettings || (source === "api" && !erpId.trim())}
              className="btn btn-sm btn-primary text-white w-full sm:w-auto"
            >
              {savingSettings ? "Menyimpan..." : "Simpan Pengaturan"}
            </button>

            {settingsMessage && <span className="text-xs text-green-700">{settingsMessage}</span>}
            {settingsError && <span className="text-xs text-red-600">{settingsError}</span>}
          </div>
          {source === "api" && savedErpId && (
            <p className="text-xs text-gray-500">
              ERP ID tersimpan: <span className="font-medium text-gray-700">{savedErpId}</span>
              {erpId.trim() !== savedErpId && " (belum disimpan)"}
            </p>
          )}
        </div>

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
            <span className="text-sm text-gray-500">
              {activeSource === "api"
                ? `${filteredEmployees.length} pegawai`
                : `${filteredTransactions.length} transaksi`}
            </span>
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

        {!loading && !error && activeSource === "api" && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-5 border-b border-gray-100">
              <SummaryCard title="Total Plus" value={formatRp(summary.totalPlus ?? 0)} color="green" />
              <SummaryCard title="Total Minus" value={formatRp(summary.totalMinus ?? 0)} color="red" />
              <SummaryCard title="Total Income" value={formatRp(summary.totalIn)} color="blue" />
              <SummaryCard title="THP Grand Total" value={formatRp(summary.thpGrandTotal ?? summary.totalOut)} color="purple" />
            </div>
            {period && <p className="px-5 pt-3 text-xs text-gray-500">Periode: {period}</p>}
            <div className="overflow-x-auto">
              <table className="table table-zebra text-black w-full text-sm min-w-[820px]">
                <thead className="bg-gray-50 text-gray-700">
                  <tr>
                    <th className="w-10">#</th>
                    <th>Pegawai</th>
                    <th className="text-right">Gaji</th>
                    <th className="text-right">Plus</th>
                    <th className="text-right">Minus</th>
                    <th className="text-right">Income</th>
                    <th className="text-right">THP</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEmployees.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center py-10 text-gray-400">
                        Tidak ada data pegawai untuk periode ini.
                      </td>
                    </tr>
                  )}
                  {filteredEmployees.map((emp, idx) => (
                    <tr key={`${emp.pegawai_id}-${emp.id_pegawai ?? idx}`} className="hover">
                      <td className="text-gray-400">{idx + 1}</td>
                      <td>
                        <p className="text-xs font-medium text-gray-800">{emp.nama_pegawai}</p>
                        <p className="text-xs text-gray-400">
                          {[emp.id_pegawai, emp.nik].filter(Boolean).join(" · ") || "-"}
                        </p>
                      </td>
                      <td className="text-right">{formatRp(emp.salary)}</td>
                      <td className="text-right text-green-700">{formatRp(emp.totalPlus)}</td>
                      <td className="text-right text-red-700">{formatRp(emp.totalMinus)}</td>
                      <td className="text-right">{formatRp(emp.income)}</td>
                      <td className="text-right font-semibold">{formatRp(emp.thp)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {!loading && !error && activeSource !== "api" && (
          <div className="overflow-x-auto">
            <table className="table table-zebra text-black w-full text-sm min-w-[820px]">
              <thead className="bg-gray-50 text-gray-700">
                <tr>
                  <th className="w-10">#</th>
                  <th>Tanggal</th>
                  <th>Keterangan</th>
                  <th>Metode</th>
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
                    <td>
                      {tx.reference || "-"}
                    </td>
                    <td>
                      <p className="text-xs text-gray-700">{tx.method}</p>
                      {tx.bankAccount?.accountNumber && (
                        <p className="text-xs text-gray-400">{tx.bankAccount.accountNumber}</p>
                      )}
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
