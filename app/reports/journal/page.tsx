/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
"use client"

import { useState, useEffect, useCallback, useMemo } from "react";
import useAuth from "@/store/auth";
import * as XLSX from "xlsx";

// -- Typings --
type CoaInfo = {
	_id: string;
	accountCode: string;
	accountName: string;
	category?: string;
};

type CashflowTransaction = {
	_id: string;
	date: string;
	amount: number;
	method: string;
	reference: string;
	source: string;
	type: 'in' | 'out' | 'initial';
	bankAccountId?: string;
	to?: string;
	from?: string;
	balance?: number;
	voucherId?: string;
	voucherNumber?: string;
	voucherSequence?: string | number;
	cashVoucherId?: string;
	cashVoucherNumber?: string;
	bankVoucherId?: string;
	bankVoucherNumber?: string;
	time?: string;
	nonCashDstAccountNumber?: string;
	nonCashDstDescription?: string;
	nonCashDst?: {
		accountNumber?: string;
		description?: string;
	} | null;
	coaId?: string | null;
	coa?: CoaInfo | null;
};

type JournalEntryLine = {
	accountCode: string;
	accountName: string;
	debit: number;
	credit: number;
};

type JournalEntry = {
	_id: string;
	entryNumber: string;
	date: string;
	time?: string;
	reference: string;
	voucherNumber?: string | null;
	source: string;
	type: 'in' | 'out' | 'initial';
	debitLine: JournalEntryLine;
	creditLine: JournalEntryLine;
	memo: string;
	amount: number;
	coa?: CoaInfo | null;
	tx: CashflowTransaction;
};

type BankAccount = {
	_id: string;
	bank: string;
	accountNumber: string;
	accountName: string;
};

type JournalTab =
	| { key: 'cash'; kind: 'cash'; label: string }
	| { key: string; kind: 'bank'; bankAccountId: string; bank: BankAccount; label: string };

// -- Helpers --
const IDR = (v: number) =>
	new Intl.NumberFormat("id-ID", {
		style: "currency",
		currency: "IDR",
		minimumFractionDigits: 0,
		maximumFractionDigits: 2,
	}).format(v);

function utcToIndonesiaTime(date: string) {
	return new Date(date).toLocaleTimeString('en-GB', {
		timeZone: 'Asia/Jakarta',
		hour: '2-digit',
		minute: '2-digit',
		hour12: false,
	});
}

function getFullDateTime(t: CashflowTransaction): number {
	const d = new Date(t.date);
	if (isNaN(d.getTime())) return 0;
	if (t.time && typeof t.time === 'string') {
		const parts = t.time.trim().replace('.', ':').split(':');
		const hh = parseInt(parts[0], 10);
		const mm = parts.length > 1 ? parseInt(parts[1], 10) : 0;
		if (!isNaN(hh)) {
			d.setHours(hh, isNaN(mm) ? 0 : mm, 0, 0);
		}
	}
	return d.getTime();
}

function sortTransactionsChronologically(txs: CashflowTransaction[]): CashflowTransaction[] {
	return [...txs].sort((a, b) => {
		const diff = getFullDateTime(a) - getFullDateTime(b);
		if (diff === 0) {
			if (a.type === 'initial') return -1;
			if (b.type === 'initial') return 1;
			return 0;
		}
		return diff;
	});
}

const buildJournalEntry = (
	t: CashflowTransaction,
	chronologicalIndex: number,
	bankAccounts: BankAccount[],
	fallbackBank?: BankAccount,
): JournalEntry => {
	const amount = Number(t.amount || 0);
	const methodLower = (t.method || '').toLowerCase();
	const isCash = methodLower.includes('cash') || methodLower === 'tunai';

	const matchedBank = t.bankAccountId
		? bankAccounts.find((b) => b._id === t.bankAccountId)
		: fallbackBank;
	const bankSuffix = matchedBank
		? `${matchedBank.bank} - ${matchedBank.accountNumber}`
		: t.method || 'Bank';

	const cashOrBankAccount = isCash
		? { accountCode: '1110', accountName: 'Kas Tunai' }
		: { accountCode: '1120', accountName: `Bank ${bankSuffix}` };

	const refClean = t.reference ? t.reference.split('-')[0] : '-';
	const voucherNo = t.voucherNumber || t.cashVoucherNumber || t.bankVoucherNumber || null;
	const dstNote = t.nonCashDst?.accountNumber
		? ` · Rek. Tujuan: ${t.nonCashDst.accountNumber}${t.nonCashDst.description ? ` (${t.nonCashDst.description})` : ''}`
		: '';
	const isTransfer = Boolean(t.reference?.toLowerCase().includes('transfer'));

	let debitAccount: { accountCode: string; accountName: string };
	let creditAccount: { accountCode: string; accountName: string };
	let memo = '';

	if (t.type === 'initial') {
		debitAccount = cashOrBankAccount;
		creditAccount = { accountCode: '3100', accountName: 'Modal / Saldo Awal' };
		memo = `Saldo awal ${cashOrBankAccount.accountName}${t.reference ? ` — ${t.reference}` : ''}`;
	} else if (t.source === 'Sales Invoice') {
		debitAccount = cashOrBankAccount;
		creditAccount = { accountCode: '1130', accountName: 'Piutang Usaha' };
		memo = `Pembayaran Invoice ${refClean}${t.from ? ` — ${t.from}` : ''}`;
	} else if (t.source === 'Purchase Payment') {
		debitAccount = { accountCode: '2110', accountName: 'Hutang Usaha' };
		creditAccount = cashOrBankAccount;
		memo = `Pembayaran hutang ${t.reference || '-'}${t.to ? ` — ${t.to}` : ''}`;
	} else if (t.source === 'Log') {
		debitAccount = { accountCode: '5110', accountName: 'Pembelian' };
		creditAccount = cashOrBankAccount;
		memo = `Pembelian ${t.reference || '-'}${t.to ? ` — ${t.to}` : ''}`;
	} else if (t.source === 'Refund') {
		if (t.type === 'in') {
			debitAccount = cashOrBankAccount;
			creditAccount = { accountCode: '5120', accountName: 'Retur Pembelian' };
			memo = `Refund ${t.reference || '-'}${t.from ? ` — ${t.from}` : ''}`;
		} else {
			debitAccount = { accountCode: '4120', accountName: 'Retur Penjualan' };
			creditAccount = cashOrBankAccount;
			memo = `Refund ${t.reference || '-'}${t.to ? ` — ${t.to}` : ''}`;
		}
	} else if (t.type === 'in') {
		debitAccount = cashOrBankAccount;
		creditAccount = t.coa
			? { accountCode: t.coa.accountCode, accountName: t.coa.accountName }
			: {
				accountCode: '1190',
				accountName: isTransfer ? 'Mutasi Antar Kas/Bank' : 'Penerimaan Lain-lain',
			};
		memo = `${t.reference || 'Penerimaan kas'}${t.from ? ` — ${t.from}` : ''}`;
	} else {
		debitAccount = t.coa
			? { accountCode: t.coa.accountCode, accountName: t.coa.accountName }
			: {
				accountCode: isTransfer ? '1190' : '6100',
				accountName: isTransfer ? 'Mutasi Antar Kas/Bank' : 'Beban Operasional',
			};
		creditAccount = cashOrBankAccount;
		memo = `${t.reference || 'Pengeluaran kas'}${t.to ? ` — ${t.to}` : ''}`;
	}

	return {
		_id: t._id,
		entryNumber: `GJ-${String(chronologicalIndex + 1).padStart(4, '0')}`,
		date: t.date,
		time: t.time,
		reference: t.reference || '-',
		voucherNumber: voucherNo,
		source: t.source,
		type: t.type,
		debitLine: { ...debitAccount, debit: amount, credit: 0 },
		creditLine: { ...creditAccount, debit: 0, credit: amount },
		memo: `${memo}${dstNote}`,
		amount,
		coa: t.coa ?? null,
		tx: t,
	};
};

function journalEntriesToExcelRows(entries: JournalEntry[]): Record<string, string | number>[] {
	const rows: Record<string, string | number>[] = [];
	for (const entry of entries) {
		const dateStr = new Date(entry.date).toLocaleString('id-ID', {
			day: '2-digit',
			month: '2-digit',
			year: 'numeric',
		});
		const coaLabel = entry.coa ? `${entry.coa.accountCode} - ${entry.coa.accountName}` : '-';
		rows.push({
			'No. Jurnal': entry.entryNumber,
			'Tanggal': dateStr,
			'Referensi': entry.reference,
			'No. Voucher': entry.voucherNumber || '-',
			'Sumber': entry.source,
			'COA': coaLabel,
			'Kode Akun': entry.debitLine.accountCode,
			'Nama Akun': entry.debitLine.accountName,
			'Keterangan': entry.memo,
			'Debit (IDR)': entry.debitLine.debit,
			'Kredit (IDR)': 0,
		});
		rows.push({
			'No. Jurnal': entry.entryNumber,
			'Tanggal': dateStr,
			'Referensi': entry.reference,
			'No. Voucher': entry.voucherNumber || '-',
			'Sumber': entry.source,
			'COA': coaLabel,
			'Kode Akun': entry.creditLine.accountCode,
			'Nama Akun': `    ${entry.creditLine.accountName}`,
			'Keterangan': entry.memo,
			'Debit (IDR)': 0,
			'Kredit (IDR)': entry.creditLine.credit,
		});
	}
	return rows;
}

export default function GeneralJournalReportPage() {
	const hasHydrated = useAuth(s => s._hasHydrated);
	const loggedIn = useAuth(s => s.loggedIn);
	const masterAccountId = useAuth(s => s.masterAccountId);

	const [activeTabKey, setActiveTabKey] = useState<string>('cash');
	const [startDate, setStartDate] = useState('');
	const [endDate, setEndDate] = useState('');
	const [search, setSearch] = useState('');
	const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

	const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
	const [banksLoaded, setBanksLoaded] = useState(false);
	const [transactions, setTransactions] = useState<CashflowTransaction[]>([]);
	const [loading, setLoading] = useState(false);
	const [exportingAll, setExportingAll] = useState(false);
	const [error, setError] = useState('');

	const fetchBankAccounts = useCallback(async () => {
		if (!masterAccountId) return;
		try {
			const res = await fetch(`/api/web/bank-accounts?id=${masterAccountId}`);
			const data = await res.json();
			if (!data.error) {
				setBankAccounts(data.result || []);
			}
		} catch {
			// ignore
		} finally {
			setBanksLoaded(true);
		}
	}, [masterAccountId]);

	useEffect(() => {
		if (hasHydrated && loggedIn && masterAccountId) {
			fetchBankAccounts();
		}
	}, [hasHydrated, loggedIn, masterAccountId, fetchBankAccounts]);

	// Build tabs: Cash tab + 1 tab per Bank Account (or fallback Bank tab if no bank accounts)
	const tabs: JournalTab[] = useMemo(() => {
		const list: JournalTab[] = [
			{ key: 'cash', kind: 'cash', label: 'Journal Cash (Tunai)' },
		];
		if (bankAccounts.length > 0) {
			for (const b of bankAccounts) {
				list.push({
					key: `bank:${b._id}`,
					kind: 'bank',
					bankAccountId: b._id,
					bank: b,
					label: `Journal Bank · ${b.bank} (${b.accountNumber})`,
				});
			}
		} else {
			list.push({
				key: 'bank:all',
				kind: 'bank',
				bankAccountId: '',
				bank: { _id: '', bank: 'Bank', accountNumber: '', accountName: 'Semua Rekening' },
				label: 'Journal Bank',
			});
		}
		return list;
	}, [bankAccounts]);

	const activeTab = useMemo(
		() => tabs.find((t) => t.key === activeTabKey) || tabs[0],
		[tabs, activeTabKey],
	);

	// Keep activeTabKey valid if bankAccounts updates
	useEffect(() => {
		if (!tabs.some((t) => t.key === activeTabKey)) {
			setActiveTabKey('cash');
		}
	}, [tabs, activeTabKey]);

	const fetchJournalTransactions = useCallback(async () => {
		if (!masterAccountId || !banksLoaded) return;
		setLoading(true);
		setError('');
		try {
			const params = new URLSearchParams({
				id: masterAccountId,
				mode: activeTab.kind,
			});
			if (startDate) params.append('startDate', startDate);
			if (endDate) params.append('endDate', endDate);
			if (activeTab.kind === 'bank' && activeTab.bankAccountId) {
				params.append('bankAccountId', activeTab.bankAccountId);
			}
			if (search.trim()) params.append('search', search.trim());

			const res = await fetch(`/api/web/finance/reports/cashflow?${params.toString()}`);
			const json = await res.json();

			if (json.error) {
				setError(json.message || 'Gagal memuat data jurnal');
				setTransactions([]);
			} else {
				const txs = sortTransactionsChronologically(json.result?.transactions || []);
				setTransactions(txs);
			}
		} catch (e: any) {
			setError(e.message || 'Terjadi kesalahan saat memuat data');
			setTransactions([]);
		} finally {
			setLoading(false);
		}
	}, [masterAccountId, banksLoaded, activeTab, startDate, endDate, search]);

	useEffect(() => {
		if (hasHydrated && loggedIn && masterAccountId && banksLoaded) {
			fetchJournalTransactions();
		}
	}, [hasHydrated, loggedIn, masterAccountId, banksLoaded, fetchJournalTransactions]);

	const chronologicalJournalEntries = useMemo(() => {
		const fallbackBank = activeTab.kind === 'bank' && activeTab.bankAccountId ? activeTab.bank : undefined;
		return transactions.map((t, idx) =>
			buildJournalEntry(t, idx, bankAccounts, fallbackBank),
		);
	}, [transactions, bankAccounts, activeTab]);

	const displayedJournalEntries = useMemo(
		() => (sortOrder === 'desc' ? [...chronologicalJournalEntries].reverse() : chronologicalJournalEntries),
		[chronologicalJournalEntries, sortOrder],
	);

	const totalJournalDebit = useMemo(
		() => chronologicalJournalEntries.reduce((sum, entry) => sum + entry.debitLine.debit, 0),
		[chronologicalJournalEntries],
	);

	const totalJournalCredit = useMemo(
		() => chronologicalJournalEntries.reduce((sum, entry) => sum + entry.creditLine.credit, 0),
		[chronologicalJournalEntries],
	);

	function exportActiveTabToExcel() {
		if (displayedJournalEntries.length === 0) {
			return alert('Tidak ada data untuk diexport');
		}
		const rows = journalEntriesToExcelRows(displayedJournalEntries);
		const worksheet = XLSX.utils.json_to_sheet(rows);
		const workbook = XLSX.utils.book_new();
		const sheetName = activeTab.kind === 'cash'
			? 'Journal Cash'
			: activeTab.bankAccountId
				? `${activeTab.bank.bank} ${activeTab.bank.accountNumber}`.slice(0, 31)
				: 'Journal Bank';
		XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
		const slug = activeTab.kind === 'cash'
			? 'cash'
			: activeTab.bankAccountId
				? `bank-${activeTab.bank.bank}-${activeTab.bank.accountNumber}`.toLowerCase().replace(/[^a-z0-9-]+/g, '-')
				: 'bank';
		XLSX.writeFile(workbook, `general-journal-${slug}-${new Date().toISOString().slice(0, 10)}.xlsx`);
	}

	async function exportAllJournalsToExcel() {
		if (!masterAccountId) return;
		setExportingAll(true);
		try {
			const workbook = XLSX.utils.book_new();
			let addedSheets = 0;

			for (const tab of tabs) {
				const params = new URLSearchParams({
					id: masterAccountId,
					mode: tab.kind,
				});
				if (startDate) params.append('startDate', startDate);
				if (endDate) params.append('endDate', endDate);
				if (tab.kind === 'bank' && tab.bankAccountId) {
					params.append('bankAccountId', tab.bankAccountId);
				}
				if (search.trim()) params.append('search', search.trim());

				const res = await fetch(`/api/web/finance/reports/cashflow?${params.toString()}`);
				const json = await res.json();
				if (json.error) continue;

				const txs = sortTransactionsChronologically(json.result?.transactions || []);
				const fallbackBank = tab.kind === 'bank' && tab.bankAccountId ? tab.bank : undefined;
				const entries = txs.map((t, idx) => buildJournalEntry(t, idx, bankAccounts, fallbackBank));
				const ordered = sortOrder === 'desc' ? [...entries].reverse() : entries;
				const rows = journalEntriesToExcelRows(ordered);

				const worksheet = XLSX.utils.json_to_sheet(
					rows.length > 0
						? rows
						: [{ 'No. Jurnal': '-', 'Tanggal': '-', 'Referensi': '-', 'No. Voucher': '-', 'Sumber': '-', 'COA': '-', 'Kode Akun': '-', 'Nama Akun': 'Tidak ada transaksi', 'Keterangan': '-', 'Debit (IDR)': 0, 'Kredit (IDR)': 0 }],
				);
				const rawName = tab.kind === 'cash'
					? 'Journal Cash'
					: tab.bankAccountId
						? `${tab.bank.bank}-${tab.bank.accountNumber}`
						: 'Journal Bank';
				const safeSheetName = rawName.replace(/[\\/*?:[\]]/g, '').slice(0, 31) || `Sheet${addedSheets + 1}`;
				XLSX.utils.book_append_sheet(workbook, worksheet, safeSheetName);
				addedSheets++;
			}

			if (addedSheets === 0) {
				alert('Tidak ada data untuk diexport');
				return;
			}
			XLSX.writeFile(workbook, `general-journal-all-${new Date().toISOString().slice(0, 10)}.xlsx`);
		} catch (e: any) {
			alert('Gagal export semua jurnal: ' + (e?.message || 'Unknown error'));
		} finally {
			setExportingAll(false);
		}
	}

	if (!hasHydrated || !loggedIn) return null;

	const cashTab = tabs[0];
	const bankTabs = tabs.slice(1);

	return (
		<div className="min-h-screen bg-slate-50/50 text-slate-800 p-6 font-sans print:hidden">
			<div className="max-w-[1400px] mx-auto space-y-6">

				{/* Sticky Section: Header, Journal Tabs, Filter Bar & Summary Cards */}
				<div className="relative lg:sticky lg:top-0 lg:z-20 backdrop-blur-md -mt-6 pt-6 pb-2 space-y-4">
					{/* Header */}
					<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
						<div>
							<h1 className="text-2xl font-bold text-slate-900 tracking-tight">General Journal Report</h1>
							<p className="text-xs text-slate-500 mt-0.5">
								Jurnal Umum terpisah untuk Kas Tunai dan masing-masing Rekening Bank Perusahaan
							</p>
						</div>

						<div className="flex items-center gap-2.5 flex-wrap">
							<button
								type="button"
								onClick={exportActiveTabToExcel}
								disabled={loading || displayedJournalEntries.length === 0}
								className="bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 px-4 py-2 rounded-xl text-sm font-semibold transition-all shadow-sm active:scale-95 disabled:opacity-50 flex items-center gap-2"
							>
								<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-4 h-4 text-emerald-600">
									<path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
								</svg>
								<span>Export Excel</span>
							</button>

							{tabs.length > 1 && (
								<button
									type="button"
									onClick={exportAllJournalsToExcel}
									disabled={loading || exportingAll}
									className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-md shadow-indigo-600/20 transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2"
								>
									<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-4 h-4">
										<path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m.75 12 3 3m0 0 3-3m-3 3v-6m-1.5-9H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
									</svg>
									<span>{exportingAll ? 'Mengexport...' : 'Export Semua (Multi-Sheet)'}</span>
								</button>
							)}
						</div>
					</div>

					{/* Separated Journal Switcher: Cash vs Each Bank */}
					<div className="bg-white rounded-2xl p-3.5 shadow-sm border border-slate-200/80 space-y-3">
						<div className="flex flex-wrap items-center gap-2">
							{/* Cash Journal Tab */}
							<button
								type="button"
								onClick={() => setActiveTabKey(cashTab.key)}
								className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 border ${activeTab.key === cashTab.key
									? 'bg-emerald-50 border-emerald-200 text-emerald-700 shadow-sm'
									: 'bg-slate-50/70 border-slate-200/70 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
									}`}
							>
								<span className="w-2 h-2 rounded-full bg-emerald-500"></span>
								<span>Journal Cash (Tunai)</span>
							</button>

							<div className="h-6 w-px bg-slate-200 hidden sm:block mx-1"></div>

							{/* Per-Bank Journal Tabs (button if <= 1 bank, dropdown if > 1 bank) */}
							{bankTabs.length > 1 ? (
								<div className="relative inline-flex items-center">
									<span
										className={`w-2 h-2 rounded-full absolute left-3.5 pointer-events-none ${activeTab.kind === 'bank' ? 'bg-indigo-500' : 'bg-slate-400'
											}`}
									></span>
									<select
										aria-label="Pilih Rekening Bank"
										value={activeTab.kind === 'bank' ? activeTab.key : ''}
										onChange={(e) => {
											if (e.target.value) setActiveTabKey(e.target.value);
										}}
										className={`appearance-none pl-7 pr-9 py-2 rounded-xl text-sm font-semibold transition-all border cursor-pointer focus:outline-indigo-500 max-w-full sm:max-w-[360px] truncate ${activeTab.kind === 'bank'
											? 'bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm'
											: 'bg-slate-50/70 border-slate-200/70 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
											}`}
									>
										<option value="" disabled>
											Journal Bank ({bankTabs.length} Rekening)
										</option>
										{bankTabs.map((bt) => (
											<option key={bt.key} value={bt.key}>
												{bt.kind === 'bank' && bt.bankAccountId
													? `Bank ${bt.bank.bank} — ${bt.bank.accountNumber}${bt.bank.accountName ? ` (${bt.bank.accountName})` : ''}`
													: 'Journal Bank'}
											</option>
										))}
									</select>
									<svg
										xmlns="http://www.w3.org/2000/svg"
										fill="none"
										viewBox="0 0 24 24"
										strokeWidth="2"
										stroke="currentColor"
										className={`w-4 h-4 absolute right-3 pointer-events-none ${activeTab.kind === 'bank' ? 'text-indigo-600' : 'text-slate-400'
											}`}
									>
										<path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
									</svg>
								</div>
							) : (
								<div className="flex flex-wrap items-center gap-2">
									{bankTabs.map((bt) => {
										const isSelected = activeTab.key === bt.key;
										return (
											<button
												key={bt.key}
												type="button"
												onClick={() => setActiveTabKey(bt.key)}
												className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 border ${isSelected
													? 'bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm'
													: 'bg-slate-50/70 border-slate-200/70 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
													}`}
											>
												<span className="w-2 h-2 rounded-full bg-indigo-500"></span>
												<span>
													{bt.kind === 'bank' && bt.bankAccountId
														? `Bank ${bt.bank.bank} — ${bt.bank.accountNumber}`
														: 'Journal Bank'}
												</span>
												{bt.kind === 'bank' && bt.bankAccountId && bt.bank.accountName && (
													<span className="text-[11px] font-normal opacity-75 hidden md:inline">
														({bt.bank.accountName})
													</span>
												)}
											</button>
										);
									})}
								</div>
							)}
						</div>

						{/* Filter Row */}
						<div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 hidden">
							{/* Date Range */}
							<div className="flex items-center gap-2 shrink-0 hidden">
								<input
									type="date"
									value={startDate}
									onChange={(e) => setStartDate(e.target.value)}
									className="border border-slate-200 rounded-xl px-3.5 py-2 text-sm font-medium focus:outline-indigo-500 bg-slate-50/50 text-slate-700 min-w-[140px]"
								/>
								<span className="text-slate-400 text-xs font-medium">s/d</span>
								<input
									type="date"
									value={endDate}
									onChange={(e) => setEndDate(e.target.value)}
									className="border border-slate-200 rounded-xl px-3.5 py-2 text-sm font-medium focus:outline-indigo-500 bg-slate-50/50 text-slate-700 min-w-[140px]"
								/>
							</div>

							{/* Search Input */}
							<div className="relative flex-1 min-w-[240px] hidden">
								<input
									type="text"
									value={search}
									onChange={(e) => setSearch(e.target.value)}
									placeholder="Cari customer, invoice, referensi..."
									className="w-full border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-sm focus:outline-indigo-500 bg-slate-50/50 text-slate-700 placeholder:text-slate-400"
								/>
								<svg
									className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
									fill="none"
									stroke="currentColor"
									viewBox="0 0 24 24"
								>
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
								</svg>
							</div>

							{/* Sort Button */}
							<button
								type="button"
								onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
								className="border border-slate-200 bg-slate-50/50 hover:bg-slate-100 text-slate-700 px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 shrink-0 ml-auto"
								title="Urutan Transaksi"
							>
								<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.8" stroke="currentColor" className="w-4 h-4 text-slate-500">
									<path strokeLinecap="round" strokeLinejoin="round" d="M3 7.5L7.5 3m0 0L12 7.5M7.5 3v13.5m13.5 0L16.5 21m0 0L12 16.5m4.5 4.5V7.5" />
								</svg>
								<span>{sortOrder === 'asc' ? 'Terlama' : 'Terbaru'}</span>
							</button>
						</div>
					</div>

					{/* Summary Cards */}
					{error ? (
						<div className="bg-rose-50 text-rose-600 p-4 rounded-xl border border-rose-100 text-xs font-semibold">
							Error: {error}
						</div>
					) : (
						<div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
							<div className="bg-indigo-50/60 border border-indigo-100 rounded-2xl p-4 relative overflow-hidden">
								<div className="w-14 h-14 bg-indigo-500/10 rounded-full absolute -right-3 -top-3"></div>
								<p className="text-indigo-800/70 text-[11px] font-bold uppercase tracking-wider mb-0.5 relative z-10">
									Total Entri — {activeTab.kind === 'cash' ? 'Cash' : activeTab.bank.bank}
								</p>
								<p className="text-2xl font-extrabold text-indigo-700 relative z-10">
									{chronologicalJournalEntries.length} Entri
								</p>
							</div>
							<div className="bg-emerald-50/60 border border-emerald-100 rounded-2xl p-4 relative overflow-hidden">
								<div className="w-14 h-14 bg-emerald-500/10 rounded-full absolute -right-3 -top-3"></div>
								<p className="text-emerald-800/70 text-[11px] font-bold uppercase tracking-wider mb-0.5 relative z-10">
									Total Debit
								</p>
								<p className="text-2xl font-extrabold text-emerald-700 relative z-10">
									{IDR(totalJournalDebit)}
								</p>
							</div>
							<div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 relative overflow-hidden">
								<div className="w-14 h-14 bg-slate-500/10 rounded-full absolute -right-3 -top-3"></div>
								<p className="text-slate-600 text-[11px] font-bold uppercase tracking-wider mb-0.5 relative z-10 flex items-center gap-2">
									<span>Total Kredit</span>
									{totalJournalDebit === totalJournalCredit && (
										<span className="text-[10px] font-bold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
											Balanced
										</span>
									)}
								</p>
								<p className="text-2xl font-extrabold text-slate-800 relative z-10">
									{IDR(totalJournalCredit)}
								</p>
							</div>
						</div>
					)}
				</div>

				{/* General Journal Table */}
				<div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
					<div className="overflow-x-auto">
						<table className="w-full text-left text-xs">
							<thead className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
								<tr>
									<th className="p-3.5 whitespace-nowrap w-[120px]">Tanggal</th>
									<th className="p-3.5 whitespace-nowrap w-[180px]">No. Jurnal</th>
									<th className="p-3.5 whitespace-nowrap w-[240px]">AKUN</th>
									<th className="p-3.5 whitespace-nowrap w-[280px]">Sumber Dana</th>
									<th className="p-3.5">Keterangan</th>
									<th className="p-3.5 whitespace-nowrap text-right w-[160px]">Debit (Rp)</th>
									<th className="p-3.5 whitespace-nowrap text-right w-[160px]">Kredit (Rp)</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-slate-200">
								{loading ? (
									<tr>
										<td colSpan={7} className="p-8 text-center text-slate-400 font-medium">
											Memuat data jurnal umum...
										</td>
									</tr>
								) : displayedJournalEntries.length === 0 ? (
									<tr>
										<td colSpan={7} className="p-8 text-center text-slate-400">
											Belum ada entri jurnal pada periode ini.
										</td>
									</tr>
								) : (
									displayedJournalEntries.map((entry, idx) => (
										<tr key={entry._id + idx} className="hover:bg-slate-50/60 transition-colors align-top">
											<td className="p-3.5 whitespace-nowrap font-medium text-slate-700">
												{new Date(entry.date).toLocaleDateString("id-ID", {
													day: "2-digit",
													month: "2-digit",
													year: "numeric",
												})}
												{entry.time && entry.source !== "Sales Invoice" && (
													<span className="block text-[10px] font-normal text-slate-400 mt-0.5">
														{entry.time}
													</span>
												)}
												{entry.source === "Sales Invoice" && (
													<span className="block text-[10px] font-normal text-slate-400 mt-0.5">
														{utcToIndonesiaTime(entry.date)}
													</span>
												)}
											</td>
											<td className="p-3.5 whitespace-nowrap">
												<span className="font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md text-[11px]">
													{entry.entryNumber}
												</span>
												<div
													className="mt-1.5 text-[11px] font-medium text-slate-700 truncate max-w-[165px]"
													title={entry.reference}
												>
													{entry.reference}
												</div>
												{entry.voucherNumber && (
													<span className="block text-[10px] text-slate-400 mt-0.5">
														Voucher: {entry.voucherNumber}
													</span>
												)}
												<span
													className={`inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${entry.source === 'Manual Entry'
														? 'bg-amber-100 text-amber-700'
														: entry.source === 'Purchase Payment'
															? 'bg-violet-100 text-violet-700'
															: entry.source === 'Log'
																? 'bg-blue-100 text-blue-700'
																: 'bg-slate-100 text-slate-600'
														}`}
												>
													{entry.source}
												</span>
											</td>
											<td className="p-3.5">
												{entry.coa ? (
													<div className="flex flex-col items-start gap-1">
														<span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200">
															<span>{entry.coa.accountName}</span>
														</span>
													</div>
												) : (
													<span className="inline-block text-[11px] font-medium text-slate-400">
														-
													</span>
												)}
											</td>
											<td className="p-3.5">
												{/* Debit Line (Flush Left) */}
												<div className="flex items-center gap-2 font-semibold text-slate-800">
													<span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
														DR
													</span>
													{entry.coa ? (
														<span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
															{entry.coa.accountCode}
														</span>
													) : (
														<></>
													)}
													<span>{entry.debitLine.accountName}</span>
												</div>
												{/* Credit Line (Indented) */}
												<div className="flex items-center gap-2 font-semibold text-slate-700 pl-7 mt-1.5">
													<span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
														CR
													</span>
													{entry.coa ? (
														<span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
															{entry.coa.accountCode}
														</span>
													) : (
														<></>
													)}
													<span>{entry.creditLine.accountName}</span>
												</div>
											</td>
											<td className="p-3.5 text-slate-600">
												<div className="text-[11px] leading-relaxed">
													{entry.memo}
												</div>
											</td>
											<td className="p-3.5 text-right font-mono whitespace-nowrap">
												<div className="font-bold text-emerald-700">
													{entry.debitLine.debit.toLocaleString('id-ID')}
												</div>
												<div className="text-slate-300 mt-1.5">-</div>
											</td>
											<td className="p-3.5 text-right font-mono whitespace-nowrap">
												<div className="text-slate-300">-</div>
												<div className="font-bold text-rose-700 mt-1.5">
													{entry.creditLine.credit.toLocaleString('id-ID')}
												</div>
											</td>
										</tr>
									))
								)}
							</tbody>
							{!loading && displayedJournalEntries.length > 0 && (
								<tfoot className="bg-slate-50 border-t-2 border-slate-200 font-bold text-xs">
									<tr>
										<td colSpan={5} className="p-3.5 text-right uppercase tracking-wider text-slate-600">
											Total General Journal
										</td>
										<td className="p-3.5 text-right font-mono text-emerald-700 whitespace-nowrap">
											{totalJournalDebit.toLocaleString('id-ID')}
										</td>
										<td className="p-3.5 text-right font-mono text-rose-700 whitespace-nowrap">
											{totalJournalCredit.toLocaleString('id-ID')}
										</td>
									</tr>
								</tfoot>
							)}
						</table>
					</div>
				</div>

			</div>
		</div>
	);
}

