"use client"
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useMemo, useRef, useState } from "react";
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
  plus: { name?: string; nominal?: number; amount?: number;[key: string]: any }[];
  minus: { name?: string; nominal?: number; amount?: number;[key: string]: any }[];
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
    recorded?: { total: boolean; employeeIds: number[] };
    filter: { month: number; year: number };
  } | null;
  error: boolean;
}

interface BankAccountOption {
  _id: string;
  bank: string;
  accountNumber?: string;
  accountName?: string;
}

interface CoaOption {
  _id: string;
  accountCode: string;
  accountName: string;
  category?: string;
}

function todayLocalDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function currentLocalTime() {
  return new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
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
  const [recorded, setRecorded] = useState<{ total: boolean; employeeIds: number[] }>({ total: false, employeeIds: [] });
  const [showRecordModal, setShowRecordModal] = useState(false);
  const [banks, setBanks] = useState<BankAccountOption[]>([]);
  const [coas, setCoas] = useState<CoaOption[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [submittingRecord, setSubmittingRecord] = useState(false);
  const [recordError, setRecordError] = useState("");
  const [recordMode, setRecordMode] = useState<"total" | "employee">("total");
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<number[]>([]);
  const [recordDate, setRecordDate] = useState(todayLocalDate());
  const [recordTime, setRecordTime] = useState(currentLocalTime());
  const [recordAccountType, setRecordAccountType] = useState<"Cash" | "Bank">("Cash");
  const [recordBankAccountId, setRecordBankAccountId] = useState("");
  const [nonCashAccountNumber, setNonCashAccountNumber] = useState("");
  const [nonCashDescription, setNonCashDescription] = useState("");
  const [recordCoaId, setRecordCoaId] = useState("");
  const [recordReference, setRecordReference] = useState("");
  const recordDialogRef = useRef<HTMLDivElement>(null);
  const submittingRecordRef = useRef(false);
  submittingRecordRef.current = submittingRecord;

  useEffect(() => {
    if (!showRecordModal) return;
    const previous = document.activeElement as HTMLElement | null;
    const node = recordDialogRef.current;
    const focusables = () =>
      Array.from(
        node?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
        ) || [],
      ).filter((el) => el.offsetParent !== null);
    focusables()[0]?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (!submittingRecordRef.current) setShowRecordModal(false);
        return;
      }
      if (e.key !== "Tab") return;
      const list = focusables();
      if (list.length === 0) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus?.();
    };
  }, [showRecordModal]);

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
        setRecorded(json.result.recorded || { total: false, employeeIds: [] });
      })
      .catch((e: any) => {
        if (e?.name === "AbortError") return;
        setTransactions([]);
        setEmployees([]);
        setPeriod(null);
        setSummary({ count: 0, totalIn: 0, totalOut: 0, totalInitial: 0, netCashflow: 0 });
        setRecorded({ total: false, employeeIds: [] });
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

  const recordedEmployeeSet = useMemo(() => new Set(recorded.employeeIds.map((id) => Number(id))), [recorded]);
  const unrecordedEmployees = useMemo(
    () => employees.filter((emp) => !recordedEmployeeSet.has(Number(emp.pegawai_id))),
    [employees, recordedEmployeeSet],
  );
  const hasAnyRecorded = recorded.total || recorded.employeeIds.length > 0;
  const selectedEmployees = useMemo(
    () => employees.filter((emp) => selectedEmployeeIds.includes(Number(emp.pegawai_id))),
    [employees, selectedEmployeeIds],
  );
  const recordTargetEmployees = recordMode === "total" ? unrecordedEmployees : selectedEmployees;
  const recordTotalAmount = useMemo(
    () => recordTargetEmployees.reduce((sum, emp) => sum + (Number(emp.thp) || 0), 0),
    [recordTargetEmployees],
  );
  const canOpenRecord = !recorded.total && unrecordedEmployees.length > 0;

  async function openRecordModal() {
    setRecordError("");
    setRecordMode(recorded.employeeIds.length > 0 ? "employee" : "total");
    setSelectedEmployeeIds(unrecordedEmployees.map((emp) => Number(emp.pegawai_id)));
    setRecordDate(todayLocalDate());
    setRecordTime(currentLocalTime());
    setRecordAccountType("Cash");
    setRecordBankAccountId("");
    setNonCashAccountNumber("");
    setNonCashDescription("");
    setRecordCoaId("");
    setRecordReference("");
    setShowRecordModal(true);
    if (!masterAccountId) return;
    setOptionsLoading(true);
    try {
      const [bankRes, coaRes] = await Promise.all([
        fetch(`/api/web/bank-accounts?id=${encodeURIComponent(masterAccountId)}`).then((r) => r.json()),
        fetch(`/api/web/finance/accounting/coa?id=${encodeURIComponent(masterAccountId)}`).then((r) => r.json()),
      ]);
      setBanks(Array.isArray(bankRes?.result) ? bankRes.result : []);
      setCoas(Array.isArray(coaRes?.result) ? coaRes.result : []);
    } catch {
      setRecordError("Gagal memuat daftar rekening/COA");
    } finally {
      setOptionsLoading(false);
    }
  }

  function toggleEmployee(id: number) {
    setSelectedEmployeeIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function submitRecord() {
    if (!masterAccountId) return;
    if (recordMode === "total" && hasAnyRecorded) {
      setRecordError("Sebagian data payroll periode ini sudah tercatat; gunakan mode per pegawai untuk sisanya");
      return;
    }
    if (recordMode === "employee" && selectedEmployeeIds.length === 0) {
      setRecordError("Pilih minimal satu pegawai");
      return;
    }
    if (recordAccountType === "Bank" && !recordBankAccountId) {
      setRecordError("Pilih rekening bank");
      return;
    }
    setSubmittingRecord(true);
    setRecordError("");
    try {
      const res = await fetch("/api/web/payroll/record", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          masterAccountId,
          month: Number(selectedMonth),
          year: Number(selectedYear),
          mode: recordMode,
          employeeIds: recordMode === "employee" ? selectedEmployeeIds : undefined,
          date: recordDate,
          time: recordTime,
          accountType: recordAccountType,
          bankAccountId: recordAccountType === "Bank" ? recordBankAccountId : undefined,
          nonCashDst: recordAccountType === "Bank" && (nonCashAccountNumber.trim() || nonCashDescription.trim())
            ? { accountNumber: nonCashAccountNumber.trim(), description: nonCashDescription.trim() }
            : undefined,
          coaId: recordCoaId || undefined,
          reference: recordReference.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (json.error) throw new Error(json.message || "Gagal mencatat payroll ke cashflow");
      setShowRecordModal(false);
      setReloadKey((k) => k + 1);
    } catch (e: any) {
      setRecordError(e?.message || "Gagal mencatat payroll ke cashflow");
    } finally {
      setSubmittingRecord(false);
    }
  }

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
            {activeSource === "api" && (
              <button
                type="button"
                onClick={openRecordModal}
                disabled={!canOpenRecord || loading}
                className="btn btn-sm btn-primary text-white"
                title={!canOpenRecord ? "Data payroll periode ini sudah dicatat di cashflow" : undefined}
              >
                {!canOpenRecord ? "Sudah Dicatat di Cashflow" : "Catat ke Cashflow"}
              </button>
            )}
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
                    <th className="text-center">Cashflow</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEmployees.length === 0 && (
                    <tr>
                      <td colSpan={8} className="text-center py-10 text-gray-400">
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
                      <td className="text-center">
                        {recordedEmployeeSet.has(Number(emp.pegawai_id)) || recorded.total ? (
                          <span className="badge badge-success badge-sm text-white">Tercatat</span>
                        ) : (
                          <span className="text-xs text-gray-400">-</span>
                        )}
                      </td>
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

      {showRecordModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-3 sm:p-4">
          <div
            ref={recordDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="record-payroll-title"
            className="bg-white rounded-xl shadow-xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 shrink-0">
              <h2 id="record-payroll-title" className="font-semibold text-gray-900">Catat Payroll ke Cashflow</h2>
              <button
                type="button"
                onClick={() => setShowRecordModal(false)}
                disabled={submittingRecord}
                className="btn btn-ghost btn-sm text-gray-500"
                aria-label="Tutup"
              >
                ✕
              </button>
            </div>

            <div className="p-4 flex flex-col gap-4 text-sm overflow-y-auto flex-1 min-h-0">
              <div className="text-xs text-gray-500">
                Nominal yang dicatat adalah <span className="font-semibold text-gray-700">THP</span> dari API Absensi untuk periode {MONTHS.find((m) => m.key === selectedMonth)?.month} {selectedYear}.
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs text-gray-600">Mode Pencatatan</span>
                <div className="flex flex-col sm:flex-row gap-2">
                  <label className={`flex items-center gap-2 border rounded-lg px-3 py-2 cursor-pointer ${recordMode === "total" ? "border-blue-900 bg-blue-50" : "border-gray-200"} ${hasAnyRecorded ? "opacity-50 cursor-not-allowed" : ""}`}>
                    <input
                      type="radio"
                      name="recordMode"
                      checked={recordMode === "total"}
                      disabled={hasAnyRecorded}
                      onChange={() => setRecordMode("total")}
                      className="radio radio-sm"
                    />
                    <span>Total (1 transaksi)</span>
                  </label>
                  <label className={`flex items-center gap-2 border rounded-lg px-3 py-2 cursor-pointer ${recordMode === "employee" ? "border-blue-900 bg-blue-50" : "border-gray-200"}`}>
                    <input
                      type="radio"
                      name="recordMode"
                      checked={recordMode === "employee"}
                      onChange={() => setRecordMode("employee")}
                      className="radio radio-sm"
                    />
                    <span>Per pegawai ({unrecordedEmployees.length} tersedia)</span>
                  </label>
                </div>
              </div>

              {recordMode === "employee" && (
                <div className="border border-gray-200 rounded-lg overflow-hidden flex flex-col">
                  <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-gray-50 border-b border-gray-200 text-xs text-gray-600">
                    <span>{selectedEmployeeIds.length} dari {unrecordedEmployees.length} dipilih</span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setSelectedEmployeeIds(unrecordedEmployees.map((emp) => Number(emp.pegawai_id)))}
                        disabled={unrecordedEmployees.length === 0}
                        className="btn btn-ghost btn-xs text-blue-900"
                      >
                        Pilih semua
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedEmployeeIds([])}
                        disabled={selectedEmployeeIds.length === 0}
                        className="btn btn-ghost btn-xs text-gray-600"
                      >
                        Kosongkan
                      </button>
                    </div>
                  </div>
                  <div className="max-h-56 sm:max-h-64 overflow-y-auto">
                    {unrecordedEmployees.length === 0 ? (
                      <p className="p-3 text-xs text-gray-500">Semua pegawai sudah tercatat di cashflow.</p>
                    ) : (
                      unrecordedEmployees.map((emp) => {
                        const id = Number(emp.pegawai_id);
                        return (
                          <label key={id} className="flex items-center gap-2 px-3 py-1.5 border-b border-gray-100 last:border-b-0 cursor-pointer hover:bg-gray-50 min-h-9">
                            <input
                              type="checkbox"
                              checked={selectedEmployeeIds.includes(id)}
                              onChange={() => toggleEmployee(id)}
                              className="checkbox checkbox-sm"
                            />
                            <span className="flex-1 text-xs text-gray-800 break-words">{emp.nama_pegawai}</span>
                            <span className="text-xs font-medium text-gray-700 tabular-nums whitespace-nowrap">{formatRp(emp.thp)}</span>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs text-gray-600">
                  Tanggal
                  <input
                    type="date"
                    value={recordDate}
                    onChange={(e) => setRecordDate(e.target.value)}
                    className="input input-bordered input-sm text-black bg-white w-full"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-gray-600">
                  Jam
                  <input
                    type="time"
                    value={recordTime}
                    onChange={(e) => setRecordTime(e.target.value)}
                    className="input input-bordered input-sm text-black bg-white w-full"
                  />
                </label>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs text-gray-600">Metode Pengeluaran</span>
                <div className="flex gap-2">
                  <label className={`flex items-center gap-2 border rounded-lg px-3 py-2 cursor-pointer ${recordAccountType === "Cash" ? "border-blue-900 bg-blue-50" : "border-gray-200"}`}>
                    <input
                      type="radio"
                      name="recordAccountType"
                      checked={recordAccountType === "Cash"}
                      onChange={() => setRecordAccountType("Cash")}
                      className="radio radio-sm"
                    />
                    <span>Cash</span>
                  </label>
                  <label className={`flex items-center gap-2 border rounded-lg px-3 py-2 cursor-pointer ${recordAccountType === "Bank" ? "border-blue-900 bg-blue-50" : "border-gray-200"}`}>
                    <input
                      type="radio"
                      name="recordAccountType"
                      checked={recordAccountType === "Bank"}
                      onChange={() => setRecordAccountType("Bank")}
                      className="radio radio-sm"
                    />
                    <span>Bank</span>
                  </label>
                </div>
              </div>

              {recordAccountType === "Bank" && (
                <>
                  <label className="flex flex-col gap-1 text-xs text-gray-600">
                    Rekening Bank
                    <select
                      value={recordBankAccountId}
                      onChange={(e) => setRecordBankAccountId(e.target.value)}
                      disabled={optionsLoading}
                      className="select select-bordered select-sm text-black bg-white w-full"
                    >
                      <option value="">{optionsLoading ? "Memuat..." : "Pilih rekening"}</option>
                      {banks.map((bank) => (
                        <option key={bank._id} value={bank._id}>
                          {[bank.bank, bank.accountNumber, bank.accountName].filter(Boolean).join(" - ")}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1 text-xs text-gray-600">
                      No. Rekening Tujuan (opsional)
                      <input
                        type="text"
                        value={nonCashAccountNumber}
                        onChange={(e) => setNonCashAccountNumber(e.target.value)}
                        placeholder="Jika transfer ke rekening lain"
                        className="input input-bordered input-sm text-black bg-white w-full"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs text-gray-600">
                      Keterangan Tujuan (opsional)
                      <input
                        type="text"
                        value={nonCashDescription}
                        onChange={(e) => setNonCashDescription(e.target.value)}
                        placeholder="Nama penerima / keterangan"
                        className="input input-bordered input-sm text-black bg-white w-full"
                      />
                    </label>
                  </div>
                </>
              )}

              <label className="flex flex-col gap-1 text-xs text-gray-600">
                COA Beban Gaji (opsional)
                <select
                  value={recordCoaId}
                  onChange={(e) => setRecordCoaId(e.target.value)}
                  disabled={optionsLoading}
                  className="select select-bordered select-sm text-black bg-white w-full"
                >
                  <option value="">{optionsLoading ? "Memuat..." : "Tanpa COA"}</option>
                  {coas.map((coa) => (
                    <option key={coa._id} value={coa._id}>
                      {coa.accountCode} - {coa.accountName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs text-gray-600">
                Referensi (opsional)
                <input
                  type="text"
                  value={recordReference}
                  onChange={(e) => setRecordReference(e.target.value)}
                  placeholder="Contoh: Gaji Desember 2026"
                  className="input input-bordered input-sm text-black bg-white w-full"
                />
              </label>

              <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 flex items-center justify-between">
                <span className="text-xs text-gray-600">
                  Total akan dicatat ({recordTargetEmployees.length} {recordMode === "total" ? "pegawai" : "pegawai dipilih"})
                </span>
                <span className="font-bold text-gray-900">{formatRp(recordTotalAmount)}</span>
              </div>

              {recordError && (
                <div role="alert" className="text-xs text-red-700 whitespace-pre-line bg-red-50 border border-red-200 rounded-lg p-2">
                  {recordError}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 px-4 py-3 border-t border-gray-100 shrink-0">
              <button
                type="button"
                onClick={() => setShowRecordModal(false)}
                disabled={submittingRecord}
                className="btn btn-sm btn-ghost text-gray-600"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={submitRecord}
                disabled={submittingRecord || recordTotalAmount <= 0 || (recordMode === "employee" && selectedEmployeeIds.length === 0)}
                className="btn btn-sm btn-primary text-white"
              >
                {submittingRecord ? "Menyimpan..." : "Catat ke Cashflow"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
