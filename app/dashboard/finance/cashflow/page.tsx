/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
"use client"

import { NumericFormat } from "react-number-format";
import { useState, useEffect, useCallback } from "react";
import useAuth from "@/store/auth";
import * as XLSX from "xlsx";
import { VoucherPrintCard, PrintableVoucherData } from "@/components/finance/VoucherPrintCard";

// -- Typings --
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
	nonCashDstAccountNumber: string;
	nonCashDstDescription: string;
	nonCashDst?: {
		accountNumber?: string;
		description?: string;
	} | null;
	coaId?: string | null;
	coa?: Coa | null;
	payroll?: boolean;
};

type Coa = {
	_id: string;
	accountCode: string;
	accountName: string;
	category: string;
};

type Summary = {
	totalIn: number;
	totalOut: number;
	initialBalance: number;
	netCashflow: number;
	finalBalance: number;
};

type BankAccount = {
	_id: string;
	bank: string;
	accountNumber: string;
	accountName: string;
};

// -- Helpers --
const IDR = (v: number) =>
	new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(v);

const getCurrentTime = () => {
	const now = new Date();
	return now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });
};

const fixBySequence = (voucherNumber: string, sequence?: number | string) => {
	if (sequence === undefined || sequence === null) return voucherNumber;
	return `${voucherNumber}-${sequence}`;
};

export default function CashflowReportPage() {
	const hasHydrated = useAuth(s => s._hasHydrated);
	const loggedIn = useAuth(s => s.loggedIn);
	const masterAccountId = useAuth(s => s.masterAccountId);

	const [mode, setMode] = useState<'cash' | 'bank'>('cash');
	const [startDate, setStartDate] = useState('');
	const [endDate, setEndDate] = useState('');
	const [bankAccountId, setBankAccountId] = useState('');
	const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
	const [coas, setCoas] = useState<Coa[]>([]);
	const [company, setCompany] = useState<any>(null);

	const [transactions, setTransactions] = useState<CashflowTransaction[]>([]);
	const [cashVouchers, setCashVouchers] = useState<any[]>([]);
	const [bankVouchers, setBankVouchers] = useState<any[]>([]);
	const [summary, setSummary] = useState<Summary>({ totalIn: 0, totalOut: 0, initialBalance: 0, netCashflow: 0, finalBalance: 0 }); const [loading, setLoading] = useState(false);
	const [error, setError] = useState('');

	const [isCashOut, setIsCashOut] = useState(false);
	const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

	const [selectedReference, setSelectedReference] = useState('');
	const [search, setSearch] = useState('');

	// Modal kaitkan voucher
	const [voucherPickerTx, setVoucherPickerTx] = useState<CashflowTransaction | null>(null);
	const [voucherPickerId, setVoucherPickerId] = useState('');
	const [voucherPickerSearch, setVoucherPickerSearch] = useState('');
	const [voucherSaving, setVoucherSaving] = useState(false);
	const [voucherError, setVoucherError] = useState('');

	// Modal Add state
	const [showModal, setShowModal] = useState(false);
	const [addSaving, setAddSaving] = useState(false);
	const [modalData, setModalData] = useState({
		type: 'in', // 'in', 'out', 'initial'
		amount: '',
		reference: '',
		date: new Date().toISOString().split('T')[0],
		time: getCurrentTime(),
		accountType: 'cash',
		bankAccountId: '',
		from: '',
		to: '',
		nonCashDstAccountNumber: '',
		nonCashDstDescription: '',
		coaId: '',
		payroll: false
	});

	function getInitialModalData(currentMode: string) {
		return {
			type: 'in',
			amount: '',
			reference: '',
			date: new Date().toISOString().split('T')[0],
			time: getCurrentTime(),
			accountType: currentMode,
			bankAccountId: '',
			from: '',
			to: '',
			nonCashDstAccountNumber: '',
			nonCashDstDescription: '',
			coaId: '',
			payroll: false,
		};
	}

	// Modal Edit state
	const [showEditModal, setShowEditModal] = useState(false);
	const [editData, setEditData] = useState({
		_id: '',
		type: 'in',
		amount: '',
		reference: '',
		date: new Date().toISOString().split('T')[0],
		time: getCurrentTime(),
		accountType: 'cash',
		bankAccountId: '',
		from: '',
		to: '',
		nonCashDstAccountNumber: '',
		nonCashDstDescription: '',
		coaId: '',
		payroll: false,
		source: 'Manual Entry'
	});
	const [editSaving, setEditSaving] = useState(false);
	const [payrollTogglingId, setPayrollTogglingId] = useState<string | null>(null);

	// Modal Delete state
	const [deleteModalOpen, setDeleteModalOpen] = useState(false);
	const [deleteTargetTx, setDeleteTargetTx] = useState<any>(null);
	const [deleteApprovalCode, setDeleteApprovalCode] = useState('');
	const [deleteLoading, setDeleteLoading] = useState(false);
	const [deleteError, setDeleteError] = useState('');

	const [selectedTxs, setSelectedTxs] = useState<CashflowTransaction[]>([]);
	const [printVouchersList, setPrintVouchersList] = useState<Array<{ voucher: PrintableVoucherData; kind: 'cash' | 'bank' }>>([]);
	const [printingSelected, setPrintingSelected] = useState(false);

	useEffect(() => {
		const handleAfterPrint = () => setPrintVouchersList([]);
		window.addEventListener('afterprint', handleAfterPrint);
		return () => window.removeEventListener('afterprint', handleAfterPrint);
	}, []);

	// ─── Balance validation state untuk Cash Out ────────────────────────────────
	const [cashOutBalance, setCashOutBalance] = useState<number | null>(null);
	const [cashOutBalanceLoading, setCashOutBalanceLoading] = useState(false);

	// ─── Transfer Dana state ─────────────────────────────────────────────────────
	const [showTransferModal, setShowTransferModal] = useState(false);
	const [transferSaving, setTransferSaving] = useState(false);
	const [transferBalance, setTransferBalance] = useState<number | null>(null);
	const [transferBalanceLoading, setTransferBalanceLoading] = useState(false);
	const [transferData, setTransferData] = useState({
		fromType: 'cash' as 'cash' | 'bank',
		fromBankAccountId: '',
		toType: 'bank' as 'cash' | 'bank',
		toBankAccountId: '',
		amount: '',
		date: new Date().toISOString().split('T')[0],
		time: getCurrentTime(),
		reference: '',
	});

	const fetchCashOutBalance = async (accountType: string, bankAccId: string, date: string) => {
		if (!masterAccountId) return;
		setCashOutBalanceLoading(true);
		try {
			const params = new URLSearchParams({
				id: masterAccountId,
				paymentMethod: accountType === 'bank' ? 'transfer' : 'Cash',
			});
			if (accountType === 'bank' && bankAccId) params.set('bankAccountId', bankAccId);
			if (date) params.set('date', date);
			const res = await fetch(`/api/web/finance/balance?${params}`);
			const json = await res.json();
			if (!json.error) setCashOutBalance(json.result ?? 0);
			else setCashOutBalance(null);
		} catch {
			setCashOutBalance(null);
		} finally {
			setCashOutBalanceLoading(false);
		}
	};

	const fetchTransferBalance = async (fromType: string, fromBankAccId: string, date: string) => {
		if (!masterAccountId) return;
		setTransferBalanceLoading(true);
		try {
			const params = new URLSearchParams({
				id: masterAccountId,
				paymentMethod: fromType === 'bank' ? 'transfer' : 'Cash',
			});
			if (fromType === 'bank' && fromBankAccId) params.set('bankAccountId', fromBankAccId);
			if (date) params.set('date', date);
			const res = await fetch(`/api/web/finance/balance?${params}`);
			const json = await res.json();
			if (!json.error) setTransferBalance(json.result ?? 0);
			else setTransferBalance(null);
		} catch {
			setTransferBalance(null);
		} finally {
			setTransferBalanceLoading(false);
		}
	};


	const fetchBankAccounts = useCallback(async () => {
		if (!masterAccountId) return;
		try {
			const res = await fetch(`/api/web/bank-accounts?id=${masterAccountId}`);
			const data = await res.json();
			if (!data.error) setBankAccounts(data.result || []);
		}
		catch (e) { }
	}, [masterAccountId]);

	const fetchCoas = useCallback(async () => {
		if (!masterAccountId) return;
		try {
			const res = await fetch(`/api/web/finance/accounting/coa?id=${masterAccountId}`);
			const data = await res.json();
			if (!data.error) setCoas(data.result || []);
		}
		catch (e) { }
	}, [masterAccountId]);

	const fetchCompany = useCallback(async () => {
		if (!masterAccountId) return;
		try {
			const res = await fetch(`/api/web/companies?id=${masterAccountId}`);
			const data = await res.json();
			if (!data.error && data.result && data.result.length > 0) {
				setCompany(data.result[0]);
			}
		} catch (e) { }
	}, [masterAccountId]);



	const fetchCashflow = useCallback(async () => {
		if (!masterAccountId) return;
		setLoading(true);
		setError('');
		try {
			const params = new URLSearchParams({
				id: masterAccountId,
				mode: mode,
			});
			if (startDate) params.append('startDate', startDate);
			if (endDate) params.append('endDate', endDate);
			if (mode === 'bank' && bankAccountId) params.append('bankAccountId', bankAccountId);
			if (search.trim()) params.append('search', search.trim());

			const res = await fetch(`/api/web/finance/reports/cashflow?${params.toString()}`);
			const json = await res.json();

			if (json.error) {
				setError(json.message);
			}
			else {
				const txs = json.result?.transactions || [];
				// Helper: build full datetime for proper chronological sorting.
				// Manual Cashflow entries store time as a separate "HH:MM" string,
				// while Invoice/Purchase entries embed time in the Date field.
				const getFullDateTime = (t: any): number => {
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
				};

				txs.sort((a: any, b: any) => {
					const diff = getFullDateTime(a) - getFullDateTime(b);
					if (diff === 0) {
						if (a.type === 'initial') return -1;
						if (b.type === 'initial') return 1;
						return 0;
					}
					return diff;
				});

				let currentBalance = 0;
				const txsWithBalance = txs.map((t: any) => {
					if (t.type === 'in' || t.type === 'initial') {
						currentBalance += t.amount;
					}
					else {
						currentBalance -= t.amount;
					}
					return { ...t, balance: currentBalance };
				});

				setTransactions(txsWithBalance);
				setSelectedTxs([]);
				setSummary(json.result?.summary || { totalIn: 0, totalOut: 0, initialBalance: 0, netCashflow: 0, finalBalance: 0 });
			}
		} catch (e: any) {
			setError(e.message);
		} finally {
			setLoading(false);
		}
	}, [masterAccountId, mode, startDate, endDate, bankAccountId, search]);

	const fetchVouchers = useCallback(async () => {
		if (!masterAccountId) return;
		try {
			const [cashRes, bankRes] = await Promise.all([
				fetch(`/api/web/voucher-cash?id=${masterAccountId}`),
				fetch(`/api/web/voucher-bank?id=${masterAccountId}`),
			]);
			const cashData = await cashRes.json();
			const bankData = await bankRes.json();
			if (!cashData.error) setCashVouchers(cashData.result || []);
			if (!bankData.error) setBankVouchers(bankData.result || []);
		} catch (e) { }
	}, [masterAccountId]);

	useEffect(() => {
		if (hasHydrated && loggedIn) {
			fetchCompany();
			fetchBankAccounts();
			fetchCoas();
			fetchCashflow();
			fetchVouchers();
		}
	}, [hasHydrated, loggedIn, fetchCashflow, fetchBankAccounts, fetchCoas, fetchCompany, fetchVouchers]);

	const resolveVoucherRef = (t: CashflowTransaction): { id: string; kind: 'cash' | 'bank' } | null => {
		if (t.cashVoucherId) return { id: t.cashVoucherId, kind: 'cash' };
		if (t.bankVoucherId) return { id: t.bankVoucherId, kind: 'bank' };
		if (t.voucherId) {
			if (bankVouchers.some(v => v._id === t.voucherId)) return { id: t.voucherId, kind: 'bank' };
			if (cashVouchers.some(v => v._id === t.voucherId)) return { id: t.voucherId, kind: 'cash' };
			const isBank = mode === 'bank' && !t.method?.toLowerCase().includes('cash');
			return { id: t.voucherId, kind: isBank ? 'bank' : 'cash' };
		}
		return null;
	};

	const toggleSelectTx = (t: CashflowTransaction) => {
		setSelectedTxs(prev =>
			prev.some(x => x._id === t._id)
				? prev.filter(x => x._id !== t._id)
				: [...prev, t]
		);
	};

	const handlePrintSelected = async () => {
		if (selectedTxs.length === 0) return;
		setPrintingSelected(true);
		try {
			const orderedTxs = (sortOrder === 'desc' ? [...transactions].reverse() : transactions)
				.filter(t => selectedTxs.some(x => x._id === t._id));

			const seen = new Set<string>();
			const toPrint: Array<{ voucher: PrintableVoucherData; kind: 'cash' | 'bank' }> = [];

			for (const tx of orderedTxs) {
				const ref = resolveVoucherRef(tx);
				if (!ref) continue;
				const key = `${ref.kind}:${ref.id}`;
				if (seen.has(key)) continue;
				seen.add(key);

				let voucher = (ref.kind === 'cash' ? cashVouchers : bankVouchers).find(v => v._id === ref.id);
				if (!voucher) {
					try {
						const endpoint = ref.kind === 'cash' ? `/api/web/voucher-cash/${ref.id}` : `/api/web/voucher-bank/${ref.id}`;
						const res = await fetch(endpoint);
						const data = await res.json();
						if (!data.error && data.result) {
							voucher = data.result;
						}
					} catch {
						// ignore individual fetch error
					}
				}
				if (voucher) {
					toPrint.push({ voucher, kind: ref.kind });
				}
			}

			if (toPrint.length === 0) {
				alert('Voucher untuk transaksi terpilih tidak ditemukan.');
				return;
			}

			setPrintVouchersList(toPrint);
			setTimeout(() => window.print(), 150);
		} finally {
			setPrintingSelected(false);
		}
	};

	const handlePrintInvoiceVoucher = (t: CashflowTransaction) => {
		const vId = t.bankVoucherId || t.cashVoucherId || t.voucherId;
		if (!vId) return;
		if (t.bankVoucherId || (mode === 'bank' && !t.cashVoucherId)) {
			window.open(`/finance/voucher/bank/print/${vId}`, '_blank');
		} else {
			window.open(`/finance/voucher/cash/print/${vId}`, '_blank');
		}
	};

	const isPayrollEntry = (t: CashflowTransaction) => t.source === 'Payroll';
	const isManualLikeEntry = (t: CashflowTransaction) =>
		t.source === 'Manual Entry' || t.source === 'Payroll';

	// Entri yang benar-benar dokumen Cashflow (bisa dikaitkan ke voucher dari halaman ini)
	const isCashflowEntry = (t: CashflowTransaction) =>
		(t.source === 'Manual Entry' || t.source === 'Purchase Payment' || t.source === 'Refund' || t.source === 'Payroll')
		&& (t.type === 'in' || t.type === 'out');

	const voucherOptions = (t: CashflowTransaction) => {
		const list = mode === 'cash' ? cashVouchers : bankVouchers;
		return list
			.filter((v: any) => v.type === t.type)
			.sort((a: any, b: any) => String(b.voucherNumber).localeCompare(String(a.voucherNumber), 'id', { numeric: true }));
	};

	const openVoucherPicker = (t: CashflowTransaction) => {
		setVoucherPickerTx(t);
		setVoucherPickerId(resolveVoucherRef(t)?.id || '');
		setVoucherPickerSearch('');
		setVoucherError('');
	};

	const handleVoucherLink = async (t: CashflowTransaction, voucherId: string) => {
		setVoucherSaving(true);
		setVoucherError('');
		try {
			const res = await fetch('/api/web/finance/reports/cashflow/voucher-link', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ masterAccountId, cashflowId: t._id, voucherId: voucherId || null }),
			});
			const json = await res.json();
			if (json.error) {
				setVoucherError(json.message || 'Gagal menyimpan kaitan voucher');
				return;
			}
			setVoucherPickerTx(null);
			await Promise.all([fetchCashflow(), fetchVouchers()]);
		} catch (e) {
			setVoucherError(e instanceof Error ? e.message : 'Gagal menyimpan kaitan voucher');
		} finally {
			setVoucherSaving(false);
		}
	};

	const handleAddSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!modalData.amount || Number(modalData.amount) <= 0) {
			alert('Nominal harus diisi dan lebih dari 0');
			return;
		}
		setAddSaving(true);
		try {
			const isInitial = modalData.type === 'initial';
			const additional: any = isInitial ? {} : (modalData.type === 'out' ? { to: modalData.to } : { from: modalData.from });
			const reference = isInitial && !modalData.reference ? `Saldo Awal-${selectedReference}` : `${modalData.reference}-${selectedReference}`;
			const nonCashDst = modalData.accountType === 'bank' &&
				(modalData.nonCashDstAccountNumber || modalData.nonCashDstDescription)
				? {
					accountNumber: modalData.nonCashDstAccountNumber,
					description: modalData.nonCashDstDescription
				}
				: undefined;

			const res = await fetch('/api/web/finance/reports/cashflow', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					masterAccountId,
					accountType: modalData.accountType === 'cash' ? 'Cash' : 'Bank',
					bankAccountId: modalData.accountType === 'bank' ? modalData.bankAccountId : null,
					reference: modalData.accountType === 'bank' ? reference : modalData.reference,

					type: modalData.type,
					amount: Number(modalData.amount),
					date: modalData.date,
					time: modalData.time,
					recordedBy: null,
					additional,
					nonCashDst,
					coaId: modalData.coaId || null,
					payroll: modalData.payroll
				})
			});
			const json = await res.json();
			if (json.error) {
				alert(json.message);
			}
			else {
				setShowModal(false);
				setIsCashOut(false);
				setSelectedReference('');
				fetchCashflow();
			}
		}
		catch (e: any) {
			alert("Error: " + e.message);
		}
		finally {
			setAddSaving(false);
		}
	};

	function onTransactionChange(type: 'in' | 'out' | 'initial') {
		if (type === 'out') {
			setIsCashOut(true);
			// Fetch balance ketika user memilih Cash Out
			fetchCashOutBalance(modalData.accountType, modalData.bankAccountId, modalData.date);
		}
		else {
			setIsCashOut(false);
			setCashOutBalance(null);
		}
	}

	function openEditModal(t: CashflowTransaction) {
		const accountType = mode === 'bank' ? 'bank' : 'cash';

		const sourceBankAccountId = t.bankAccountId
			? String(t.bankAccountId)
			: '';

		setEditData({
			_id: t._id,
			type: t.type,
			amount: String(t.amount),
			reference: t.type === 'initial'
				? t.reference.split('-')[0]
				: t.reference,
			date: new Date(t.date).toISOString().split('T')[0],
			time: t.time || getCurrentTime(),
			accountType,
			bankAccountId: sourceBankAccountId,
			from: t.from || '',
			to: t.to || '',
			nonCashDstAccountNumber: t.nonCashDstAccountNumber || '',
			nonCashDstDescription: t.nonCashDstDescription || '',
			coaId: t.coaId || '',
			payroll: Boolean(t.payroll),
			source: t.source
		});

		setShowEditModal(true);
	}

	async function togglePayroll(t: CashflowTransaction) {
		if (payrollTogglingId) return;
		setPayrollTogglingId(t._id);
		const accountType = mode === 'bank' ? 'bank' : 'cash';
		const nonCashDst = accountType === 'bank' &&
			(t.nonCashDstAccountNumber || t.nonCashDstDescription)
			? {
				accountNumber: t.nonCashDstAccountNumber,
				description: t.nonCashDstDescription
			}
			: null;
		const nextPayroll = !t.payroll;
		setTransactions(prev => prev.map(x => x._id === t._id ? { ...x, payroll: nextPayroll } : x));
		try {
			const res = await fetch('/api/web/finance/reports/cashflow', {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					id: t._id,
					masterAccountId,
					accountType: accountType === 'cash' ? 'Cash' : 'Bank',
					bankAccountId: accountType === 'bank' ? (t.bankAccountId || null) : null,
					type: t.type,
					amount: t.amount,
					reference: t.type === 'initial' ? t.reference.split('-')[0] : t.reference,
					date: new Date(t.date).toISOString().split('T')[0],
					time: t.time || getCurrentTime(),
					from: t.type === 'in' ? (t.from || '') : undefined,
					to: t.type === 'out' ? (t.to || '') : undefined,
					nonCashDst,
					coaId: t.coaId || null,
					payroll: nextPayroll
				})
			});
			const json = await res.json();
			if (json.error) {
				setTransactions(prev => prev.map(x => x._id === t._id ? { ...x, payroll: t.payroll } : x));
				alert(json.message);
			}
		}
		catch (e: any) {
			setTransactions(prev => prev.map(x => x._id === t._id ? { ...x, payroll: t.payroll } : x));
			alert('Error: ' + e.message);
		}
		finally {
			setPayrollTogglingId(null);
		}
	}

	// function openEditModal(t: any) {
	// 	// Determine accountType from method
	// 	const accountType = mode === 'bank' ? 'bank' : 'cash';
	// 	// Find bankAccountId: we look up by method name matching bank name
	// 	const matchedBank = bankAccounts.find(b => b.bank === t.method);
	// 	setEditData({
	// 		_id: t._id,
	// 		type: t.type,
	// 		amount: String(t.amount),
	// 		reference: t.type === 'initial' ? t.reference.split('-')[0] : t.reference,
	// 		date: new Date(t.date).toISOString().split('T')[0],
	// 		time: t.time || getCurrentTime(),
	// 		accountType,
	// 		bankAccountId: matchedBank?._id || '',
	// 		from: t.from || '',
	// 		to: t.to || '',
	// 	});
	// 	setShowEditModal(true);
	// }

	const handleEditSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setEditSaving(true);
		const nonCashDst = editData.accountType === 'bank' &&
			(editData.nonCashDstAccountNumber || editData.nonCashDstDescription)
			? {
				accountNumber: editData.nonCashDstAccountNumber,
				description: editData.nonCashDstDescription
			}
			: null;
		try {
			const res = await fetch('/api/web/finance/reports/cashflow', {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					id: editData._id,
					masterAccountId,
					accountType: editData.accountType === 'cash' ? 'Cash' : 'Bank',
					bankAccountId: editData.accountType === 'bank' ? editData.bankAccountId : null,
					type: editData.type,
					amount: Number(editData.amount),
					reference: editData.reference,
					date: editData.date,
					time: editData.time,
					from: editData.type === 'in' ? editData.from : undefined,
					to: editData.type === 'out' ? editData.to : undefined,
					nonCashDst,
					coaId: editData.coaId || null,
					payroll: editData.payroll
				})
			});
			const json = await res.json();
			if (json.error) {
				alert(json.message);
			}
			else {
				setShowEditModal(false);
				fetchCashflow();
			}
		}
		catch (e: any) {
			alert('Error: ' + e.message);
		}
		finally {
			setEditSaving(false);
		}
	};

	function openDeleteModal(t: any) {
		setDeleteTargetTx(t);
		setDeleteApprovalCode('');
		setDeleteError('');
		setDeleteModalOpen(true);
	}

	const handleDeleteSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!deleteTargetTx) return;
		if (!deleteApprovalCode.trim()) {
			setDeleteError('Kode approval supervisor wajib diisi');
			return;
		}
		setDeleteLoading(true);
		setDeleteError('');
		try {
			const res = await fetch(`/api/web/finance/reports/cashflow?id=${deleteTargetTx._id}&approvalCode=${encodeURIComponent(deleteApprovalCode.trim())}`, {
				method: 'DELETE',
			});
			const json = await res.json();
			if (json.error) {
				setDeleteError(json.message || 'Gagal menghapus entri');
			} else {
				setDeleteModalOpen(false);
				setDeleteTargetTx(null);
				setDeleteApprovalCode('');
				fetchCashflow();
			}
		} catch (err: any) {
			setDeleteError(err.message || 'Terjadi kesalahan sistem');
		} finally {
			setDeleteLoading(false);
		}
	};

	const handleTransferSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!transferData.amount || Number(transferData.amount) <= 0) {
			alert('Nominal harus diisi dan lebih dari 0');
			return;
		}
		if (transferData.fromType === transferData.toType && transferData.fromBankAccountId === transferData.toBankAccountId) {
			alert('Akun sumber dan tujuan tidak boleh sama');
			return;
		}
		setTransferSaving(true);
		try {
			const res = await fetch('/api/web/finance/reports/cashflow/transfer', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					masterAccountId,
					fromType: transferData.fromType,
					fromBankAccountId: transferData.fromType === 'bank' ? transferData.fromBankAccountId : null,
					toType: transferData.toType,
					toBankAccountId: transferData.toType === 'bank' ? transferData.toBankAccountId : null,
					amount: Number(transferData.amount),
					date: transferData.date,
					time: transferData.time,
					reference: transferData.reference || 'Transfer Dana',
				}),
			});
			const json = await res.json();
			if (json.error) {
				alert(json.message);
			} else {
				setShowTransferModal(false);
				setTransferBalance(null);
				setTransferData({
					fromType: 'cash',
					fromBankAccountId: '',
					toType: 'bank',
					toBankAccountId: '',
					amount: '',
					date: new Date().toISOString().split('T')[0],
					time: getCurrentTime(),
					reference: '',
				});
				fetchCashflow();
			}
		} catch (e: any) {
			alert('Error: ' + e.message);
		} finally {
			setTransferSaving(false);
		}
	};

	function toExcel() {
		if (transactions.length === 0) return alert('Tidak ada data untuk diexport');
		const displayList = sortOrder === 'desc' ? [...transactions].reverse() : transactions;
		const data = displayList.map(t => ({
			'Tanggal': new Date(t.date).toLocaleString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' }),
			'No. Voucher': t.voucherNumber || '-',
			'Dari': t.from || '-',
			'Kepada': t.to || '-',
			'Sumber': t.source,
			'Referensi': t.reference,
			'Akun / Metode': t.method,
			'Tipe': t.type.toUpperCase(),
			'Jumlah (IDR)': t.amount,
		}));
		const worksheet = XLSX.utils.json_to_sheet(data);
		const workbook = XLSX.utils.book_new();
		XLSX.utils.book_append_sheet(workbook, worksheet, `Cashflow ${mode.charAt(0).toUpperCase() + mode.slice(1)}`);
		XLSX.writeFile(workbook, `cashflow-${mode}-${new Date().toISOString().slice(0, 10)}.xlsx`);
	}

	function isDependOnBankId(ref: string | undefined, bankId: string | undefined) {
		let bankAccountNumber = ''

		if (bankId) bankAccountNumber = bankAccounts.filter(b => b._id === bankId)[0].accountNumber

		return ref ? ref : bankAccountNumber
	}

	function utcToIndonesiaTime(date: string) {
		return new Date(date).toLocaleTimeString("id-ID", {
			timeZone: "Asia/Jakarta",
			hour: "2-digit",
			minute: "2-digit",
			hour12: false
		})
	}

	if (!hasHydrated || !loggedIn) return null;

	return (
		<>
			<div className="min-h-screen bg-slate-50/50 text-slate-800 p-6 font-sans print:hidden">
				<div className="max-w-[1400px] mx-auto space-y-6">

					{/* Sticky Section: Header, Filter Bar & Summary Cards */}
					<div className="relative lg:sticky lg:top-0 lg:z-20 backdrop-blur-md -mt-6 pt-6 pb-2 space-y-4">
						{/* Header dengan Action Group di Kanan */}
						<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
							<div>
								<h1 className="text-2xl font-bold text-slate-900 tracking-tight">Cashflow Report</h1>
								<p className="text-xs text-slate-500 mt-0.5">Laporan Uang Keluar & Masuk Real-time</p>
							</div>

							<div className="flex items-center gap-2.5">
								<button
									type="button"
									onClick={handlePrintSelected}
									disabled={loading || printingSelected || selectedTxs.length === 0}
									className={`border px-4 py-2 rounded-xl text-sm font-semibold transition-all shadow-sm active:scale-95 disabled:opacity-50 flex items-center gap-2 ${selectedTxs.length > 0
										? 'bg-slate-900 hover:bg-slate-800 border-slate-900 text-white'
										: 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
										}`}
								>
									{printingSelected ? (
										<span className="loading loading-spinner loading-xs" />
									) : (
										<svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
											<path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
										</svg>
									)}
									<span>Print Selected ({selectedTxs.length})</span>
								</button>

								<button
									type="button"
									onClick={toExcel}
									disabled={loading || transactions.length === 0}
									className="bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 px-4 py-2 rounded-xl text-sm font-semibold transition-all shadow-sm active:scale-95 disabled:opacity-50 flex items-center gap-2"
								>
									<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-4 h-4 text-emerald-600">
										<path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
									</svg>
									<span>Export Excel</span>
								</button>



								<button
									type="button"
									onClick={() => {
										setTransferData({
											fromType: 'cash',
											fromBankAccountId: '',
											toType: 'bank',
											toBankAccountId: '',
											amount: '',
											date: new Date().toISOString().split('T')[0],
											time: getCurrentTime(),
											reference: '',
										});
										setTransferBalance(null);
										fetchTransferBalance('cash', '', new Date().toISOString().split('T')[0]);
										setShowTransferModal(true);
									}}
									className="bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-md shadow-teal-600/20 transition-all active:scale-95 flex items-center gap-1.5"
								>
									<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.8" stroke="currentColor" className="w-4 h-4">
										<path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
									</svg>
									<span>Transfer Dana</span>
								</button>

								<button
									type="button"
									onClick={() => {
										setModalData(getInitialModalData(mode));
										setIsCashOut(false);
										setSelectedReference('');
										setShowModal(true);
									}}
									className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-md shadow-indigo-600/20 transition-all active:scale-95 flex items-center gap-1.5"
								>
									<span>+ Catat Kas Manual</span>
								</button>
							</div>
						</div>

						{/* Integrated Filter Bar */}
						<div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200/80 flex flex-wrap items-center gap-3.5 transition-all">

							{/* Mode Switcher */}
							<div className="flex bg-slate-100 p-1 rounded-xl shrink-0">
								<button
									type="button"
									onClick={() => setMode('cash')}
									className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${mode === 'cash'
										? 'bg-white shadow-sm text-indigo-600 font-bold'
										: 'text-slate-600 hover:text-slate-900'
										}`}
								>
									Cash (Tunai)
								</button>
								<button
									type="button"
									onClick={() => setMode('bank')}
									className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${mode === 'bank'
										? 'bg-white shadow-sm text-indigo-600 font-bold'
										: 'text-slate-600 hover:text-slate-900'
										}`}
								>
									Bank
								</button>
							</div>

							<div className="h-6 w-px bg-slate-200 hidden lg:block"></div>

							{/* Date Range */}
							<div className="flex items-center gap-2 shrink-0">
								<input
									type="date"
									value={startDate}
									onChange={(e) => setStartDate(e.target.value)}
									className="border border-slate-200 rounded-xl px-3.5 py-2 text-sm font-medium focus:outline-indigo-500 bg-slate-50/50 text-slate-700 min-w-[140px]"
								/>
								<input
									type="date"
									value={endDate}
									onChange={(e) => setEndDate(e.target.value)}
									className="border border-slate-200 rounded-xl px-3.5 py-2 text-sm font-medium focus:outline-indigo-500 bg-slate-50/50 text-slate-700 min-w-[140px]"
								/>
							</div>

							{/* Bank Select */}
							{mode === 'bank' && (
								<select
									value={bankAccountId}
									onChange={(e) => setBankAccountId(e.target.value)}
									className="border border-slate-200 rounded-xl px-3.5 py-2 text-sm font-medium focus:outline-indigo-500 bg-slate-50/50 text-slate-700 max-w-[220px] truncate shrink-0"
								>
									<option value="">-- Semua Bank --</option>
									{bankAccounts.map((b) => (
										<option key={b._id} value={b._id}>
											{b.bank} - {b.accountName}
										</option>
									))}
								</select>
							)}

							{/* Search Input */}
							<div className="relative flex-1 min-w-[240px]">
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

						{/* Summary Cards */}
						{error ? (
							<div className="bg-rose-50 text-rose-600 p-4 rounded-xl border border-rose-100 text-xs font-semibold">
								Error: {error}
							</div>
						) : (
							<div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
								<div className="bg-emerald-50/60 border border-emerald-100 rounded-2xl p-4 relative overflow-hidden">
									<div className="w-14 h-14 bg-emerald-500/10 rounded-full absolute -right-3 -top-3"></div>
									<p className="text-emerald-800/70 text-[11px] font-bold uppercase tracking-wider mb-0.5 relative z-10">Total Uang Masuk</p>
									<p className="text-2xl font-extrabold text-emerald-700 relative z-10">{IDR(summary.totalIn)}</p>
								</div>
								<div className="bg-rose-50/60 border border-rose-100 rounded-2xl p-4 relative overflow-hidden">
									<div className="w-14 h-14 bg-rose-500/10 rounded-full absolute -right-3 -top-3"></div>
									<p className="text-rose-800/70 text-[11px] font-bold uppercase tracking-wider mb-0.5 relative z-10">Total Uang Keluar</p>
									<p className="text-2xl font-extrabold text-rose-700 relative z-10">{IDR(summary.totalOut)}</p>
								</div>
								<div className="bg-emerald-50/60 border border-emerald-100 rounded-2xl p-4 relative overflow-hidden">
									<div className="w-14 h-14 bg-emerald-500/10 rounded-full absolute -right-3 -top-3"></div>
									<p className="text-emerald-800/70 text-[11px] font-bold uppercase tracking-wider mb-0.5 relative z-10">Saldo Bersih</p>
									<p className="text-2xl font-extrabold text-emerald-700 relative z-10">{IDR(summary.netCashflow)}</p>
								</div>
							</div>
						)}
					</div>

					{/* Table */}
					<div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
						<div className="overflow-x-auto">
							<table className="w-full text-center text-xs">
								<thead className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-500">
									<tr>
										<th className="p-3.5 whitespace-nowrap">
											{(() => {
												const eligible = transactions.filter(t => resolveVoucherRef(t) !== null);
												return (
													<input
														type="checkbox"
														className="checkbox checkbox-sm"
														disabled={eligible.length === 0}
														onChange={(e) => {
															if (e.target.checked) {
																setSelectedTxs(eligible);
															} else {
																setSelectedTxs([]);
															}
														}}
														checked={eligible.length > 0 && eligible.every(t => selectedTxs.some(x => x._id === t._id))}
													/>
												);
											})()}
										</th>
										<th className="p-3.5 whitespace-nowrap">Tanggal</th>
										<th className="p-3.5 whitespace-nowrap">Dari</th>
										<th className="p-3.5 whitespace-nowrap">Kepada</th>
										<th className="p-3.5 whitespace-nowrap">Sumber</th>
										<th className="p-3.5">Referensi</th>
										<th className="p-3.5 whitespace-nowrap">Akun / Metode</th>
										<th className="p-3.5 whitespace-nowrap">Tipe</th>
										<th className="p-3.5 whitespace-nowrap text-right">Jumlah</th>
										<th className="p-3.5 whitespace-nowrap text-right">Saldo Akhir</th>
										<th className="p-3.5 whitespace-nowrap text-right">Aksi</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-slate-100">
									{loading ? (
										<tr>
											<td colSpan={10} className="p-8 text-center text-slate-400 font-medium">Memuat data transaksi...</td>
										</tr>
									) : transactions.length === 0 ? (
										<tr>
											<td colSpan={10} className="p-8 text-center text-slate-400">Belum ada transaksi pada periode ini.</td>
										</tr>
									) : (
										(sortOrder === 'desc' ? [...transactions].reverse() : transactions).map((t: any, idx: number) => (
											<tr key={t._id + idx} className="hover:bg-slate-50/60 transition-colors">
												<td className="p-3.5 whitespace-nowrap text-slate-700">
													{resolveVoucherRef(t) ? (
														<input
															type="checkbox"
															className="checkbox checkbox-sm"
															checked={selectedTxs.some(x => x._id === t._id)}
															onChange={() => toggleSelectTx(t)}
														/>
													) : null}
												</td>
												<td className="p-3.5 whitespace-nowrap font-medium text-slate-700">
													{new Date(t.date).toLocaleDateString("id-ID", { day: "2-digit", month: "2-digit", year: "numeric" })}
													{t.time && t.source != "Sales Invoice" && (
														<span className="block text-[10px] font-normal text-slate-400 mt-0.5">{t.time}</span>
													)}
													{t.source === "Sales Invoice" && (
														<span className="block text-[10px] font-normal text-slate-400 mt-0.5">{utcToIndonesiaTime(t.date)}</span>
													)}
												</td>
												{
													t.from && (
														<td>{t.from} {t.nonCashDst ? `(${t.nonCashDst?.accountNumber})` : ''}</td>
													)
												}
												{
													!t.from && (
														<td>-</td>
													)
												}
												{
													t.to && (
														<td>{t.to} {t.nonCashDst ? `(${t.nonCashDst?.accountNumber})` : ''}</td>
													)
												}
												{
													!t.to && (
														<td>-</td>
													)
												}
												<td className="p-3.5 whitespace-nowrap">
													<span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${t.source === 'Manual Entry' ? 'bg-amber-100 text-amber-700'
														: t.source === 'Purchase Payment' ? 'bg-violet-100 text-violet-700'
															: t.source === 'Log' ? 'bg-blue-100 text-blue-700'
																: 'bg-slate-100 text-slate-600'
														}`}>
														{t.source}
													</span>
												</td>
												<td className="p-3.5 font-medium text-slate-700">
													{t.type === "initial" || t.type === "Manual Entry" || t.type === "Sales Invoice" ? t.reference.split('-')[0] : t.reference.split('-')[0]}



													{t.source === 'Sales Invoice' && (t.voucherNumber || t.bankVoucherId) && (() => {
														const vId = t.voucherId || t.cashVoucherId || t.bankVoucherId;
														if (!vId) return null;
														const v = cashVouchers.find(v => v._id === vId) || bankVouchers.find(v => v._id === vId);
														const vNumber = v ? v.voucherNumber : (t.cashVoucherNumber || t.bankVoucherNumber);
														return (
															<span className="block text-[10px] text-slate-400 font-normal">
																{vNumber}
															</span>
														)
													})()}


													{
														isManualLikeEntry(t) && (t.voucherId || t.bankVoucherId) && (() => {
															const vId = t.voucherId || t.cashVoucherId || t.bankVoucherId;
															if (!vId) return null;
															const v = cashVouchers.find(v => v._id === vId) || bankVouchers.find(v => v._id === vId);
															const vNumber = v ? v.voucherNumber : (t.cashVoucherNumber || t.bankVoucherNumber);
															return vNumber ? (
																<span className="block text-[10px] text-slate-400 font-normal">
																	Voucher: {vNumber}
																</span>
															) : null;
														})()
													}

													{isManualLikeEntry(t) && t.coa && (
														<span className="block text-[10px] text-indigo-500 font-medium mt-0.5">
															COA: {t.coa.accountCode} - {t.coa.accountName}
														</span>
													)}

													{t.payroll && (
														<span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-sky-100 text-sky-700 mt-1">
															<svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
																<path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
															</svg>
															Payroll
														</span>
													)}

													{
														t.source === 'Purchase Payment' && (t.voucherId || t.bankVoucherId) && (() => {
															const vId = t.voucherId || t.cashVoucherId || t.bankVoucherId;
															if (!vId) return null;
															const v = cashVouchers.find(v => v._id === vId) || bankVouchers.find(v => v._id === vId);
															const vNumber = v ? v.voucherNumber : (t.cashVoucherNumber || t.bankVoucherNumber);
															return vNumber ? (
																<span className="block text-[10px] text-slate-400 font-normal">
																	Voucher: {vNumber}
																</span>
															) : null;
														})()
													}

												</td>
												<td className="p-3.5 font-medium text-slate-600 capitalize whitespace-nowrap">
													{`${t.method} - ${isDependOnBankId(t.reference.split('-')[1], t?.bankAccountId) || ''}`}
												</td>
												<td className="p-3.5 whitespace-nowrap">
													{t.type === 'in' && <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">IN</span>}
													{t.type === 'out' && <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">OUT</span>}
													{t.type === 'initial' && <span className="text-[10px] font-bold text-sky-600 bg-sky-50 px-2 py-0.5 rounded-full border border-sky-200">INITIAL</span>}
												</td>
												<td className={`p-3.5 font-bold text-right whitespace-nowrap ${t.type === 'in' ? 'text-emerald-600' : t.type === 'out' ? 'text-rose-600' : 'text-sky-600'}`}>
													{t.amount.toLocaleString('id-ID')}
												</td>
												<td className="p-3.5 font-bold text-right whitespace-nowrap text-slate-700">
													{(t.balance || 0).toLocaleString('id-ID')}
												</td>
												<td className="p-3.5 text-right">
													<div className="flex items-center justify-end gap-1.5">
														{/* Kaitkan Voucher button */}
														{isCashflowEntry(t) && (
															<button
																type="button"
																title={resolveVoucherRef(t) ? 'Ganti Voucher' : 'Kaitkan Voucher'}
																aria-label={resolveVoucherRef(t) ? 'Ganti Voucher' : 'Kaitkan Voucher'}
																onClick={() => openVoucherPicker(t)}
																className={`btn btn-sm btn-ghost btn-circle transition-colors ${resolveVoucherRef(t)
																	? 'text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700'
																	: 'text-slate-400 hover:bg-slate-100 hover:text-slate-600'
																	}`}
															>
																<svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
																	<path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 010 5.656l-3 3a4 4 0 01-5.656-5.656l1.5-1.5m5.656-5.656l1.5-1.5a4 4 0 015.656 5.656l-3 3a4 4 0 01-5.656 0" />
																</svg>
															</button>
														)}
														{/* Print Voucher button */}
														{(t.voucherId || t.bankVoucherId || t.cashVoucherId) && (
															<button
																type="button"
																title="Print Voucher"
																onClick={() => handlePrintInvoiceVoucher(t)}
																className="btn btn-sm btn-ghost btn-circle text-indigo-500 hover:bg-indigo-50 hover:text-indigo-700 transition-colors"
															>
																<svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
																	<path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
																</svg>
															</button>
														)}
														{isManualLikeEntry(t) && (
															<div className="dropdown dropdown-left z-50">
																<div tabIndex={0} role="button" className="btn btn-sm btn-ghost btn-circle" title="Opsi">
																	<svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-slate-400 hover:text-slate-600 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
																		<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
																	</svg>
																</div>
																<ul tabIndex={0} className="dropdown-content menu p-2 shadow-xl bg-white rounded-xl w-52 border border-slate-100 z-[100] gap-1 text-left">
																	{(t.voucherId || t.cashVoucherId || t.bankVoucherId) && (
																		<li>
																			<button
																				type="button"
																				onClick={() => {
																					const idToPrint = t.voucherId || t.cashVoucherId || t.bankVoucherId;
																					if (t.cashVoucherId || (t.voucherId && t.method.toLowerCase().includes('cash'))) {
																						window.open(`/finance/voucher/cash/print/${idToPrint}`, '_blank');
																					} else if (t.bankVoucherId || t.voucherId) {
																						window.open(`/finance/voucher/bank/print/${idToPrint}`, '_blank');
																					}
																				}}
																				className="text-indigo-600 hover:bg-indigo-50 hover:text-indigo-700 text-xs font-semibold rounded-lg flex items-center gap-2 px-3 py-2"
																			>
																				<svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
																					<path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
																				</svg>
																				Print Voucher
																			</button>
																		</li>
																	)}
																	<li>
																		<button
																			type="button"
																			onClick={() => openVoucherPicker(t)}
																			className="text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 text-xs font-semibold rounded-lg flex items-center gap-2 px-3 py-2"
																		>
																			<svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
																				<path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 010 5.656l-3 3a4 4 0 01-5.656-5.656l1.5-1.5m5.656-5.656l1.5-1.5a4 4 0 015.656 5.656l-3 3a4 4 0 01-5.656 0" />
																			</svg>
																			{resolveVoucherRef(t) ? 'Ganti Voucher' : 'Kaitkan Voucher'}
																		</button>
																	</li>
																	<li>
																		<button
																			type="button"
																			onClick={() => openEditModal(t)}
																			className="text-amber-700 hover:bg-amber-50 hover:text-amber-800 text-xs font-semibold rounded-lg flex items-center gap-2 px-3 py-2"
																		>
																			<svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
																				<path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
																			</svg>
																			Edit Entri
																		</button>
																	</li>
																	{!isPayrollEntry(t) && (
																		<li>
																			<button
																				type="button"
																				disabled={payrollTogglingId === t._id}
																				onClick={() => togglePayroll(t)}
																				className={`text-xs font-semibold rounded-lg flex items-center gap-2 px-3 py-2 disabled:opacity-50 ${t.payroll
																					? 'text-slate-600 hover:bg-slate-100 hover:text-slate-700'
																					: 'text-sky-700 hover:bg-sky-50 hover:text-sky-800'
																					}`}
																			>
																				<svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
																					<path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
																				</svg>
																				{payrollTogglingId === t._id
																					? 'Menyimpan...'
																					: t.payroll ? 'Hapus Tanda Payroll' : 'Tandai Payroll'}
																			</button>
																		</li>
																	)}
																	<li>
																		<button
																			type="button"
																			onClick={() => openDeleteModal(t)}
																			className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 text-xs font-semibold rounded-lg flex items-center gap-2 px-3 py-2"
																		>
																			<svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
																				<path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
																			</svg>
																			Hapus Entri
																		</button>
																	</li>
																</ul>
															</div>
														)}
													</div>
												</td>
											</tr>
										))
									)}
								</tbody>
							</table>
						</div>
					</div>

					{/* Modal Edit Manual Entry */}
					{showEditModal && (
						<div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/40 backdrop-blur-sm">
							<div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
								{/* Header */}
								<div className="px-4 py-3 border-b border-amber-100 bg-amber-50/60 flex items-center justify-between shrink-0">
									<div className="flex items-center gap-2">
										<span className="bg-amber-500 text-white rounded-md p-1">
											<svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
												<path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
											</svg>
										</span>
										<h2 className="text-sm font-bold text-slate-800">{editData.source === 'Payroll' ? 'Edit Entri Payroll' : 'Edit Entri Manual'}</h2>
									</div>
									<button
										type="button"
										onClick={() => setShowEditModal(false)}
										className="text-slate-400 hover:text-slate-600 bg-slate-100 p-1.5 rounded-full transition-colors"
									>
										<svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
											<path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
										</svg>
									</button>
								</div>

								<form onSubmit={handleEditSubmit} className="overflow-y-auto">
									<div className="p-4 space-y-3">
										{/* Jenis Aliran */}
										<div>
											<label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Jenis Aliran</label>
											<select
												required
												value={editData.type}
												onChange={(e) => setEditData({ ...editData, type: e.target.value })}
												className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-amber-400 bg-slate-50"
											>
												<option value="in">Uang Masuk (Cash In)</option>
												<option value="out">Uang Keluar (Cash Out)</option>
												<option value="initial">Saldo Awal</option>
											</select>
										</div>

										{/* Tipe Akun + Bank / Voucher */}
										<div className="grid grid-cols-2 gap-3">
											{editData.type !== 'initial' && (
												<div>
													<label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Tipe Akun</label>
													<select
														value={editData.accountType}
														onChange={(e) => setEditData({ ...editData, accountType: e.target.value })}
														className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-amber-400 bg-slate-50"
													>
														<option value="cash">Kas Tunai</option>
														<option value="bank">Rekening Bank</option>
													</select>
												</div>
											)}
											{editData.accountType === 'bank' && (
												<div className={editData.type === 'initial' ? 'col-span-2' : ''}>
													<label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Pilih Bank</label>
													<select
														required
														value={editData.bankAccountId}
														onChange={e =>
															setEditData(prev => ({
																...prev,
																bankAccountId: e.target.value,
															}))
														}
														className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-amber-400 bg-slate-50"
													>
														<option value="">-- Pilih Rekening --</option>

														{bankAccounts.map(b => (
															<option key={b._id} value={b._id}>
																{b.bank} — {b.accountNumber}
															</option>
														))}
													</select>
												</div>
											)}
										</div>
										{editData.accountType === 'bank' && (
											<div className="grid grid-cols-1 md:grid-cols-2 gap-3">
												<div>
													<label className="label">Destination Account Number</label>
													<input
														type="text"
														className="input input-bordered w-full"
														value={editData.nonCashDstAccountNumber}
														onChange={(e) => setEditData(prev => ({
															...prev,
															nonCashDstAccountNumber: e.target.value
														}))}
														placeholder="Account number"
													/>
												</div>

												<div>
													<label className="label">Destination Description</label>
													<input
														type="text"
														className="input input-bordered w-full"
														value={editData.nonCashDstDescription}
														onChange={(e) => setEditData(prev => ({
															...prev,
															nonCashDstDescription: e.target.value
														}))}
														placeholder="Destination description"
													/>
												</div>
											</div>
										)}
										{/* Nominal */}
										<div>
											<label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Nominal (Rp)</label>
											<NumericFormat
												thousandSeparator="."
												decimalSeparator=","
												allowedDecimalSeparators={[",", "."]}
												allowNegative={false}
												value={editData.amount}
												readOnly={editData.source === 'Payroll'}
												onValueChange={(values) => {
													if (editData.source === 'Payroll') return;
													setEditData({ ...editData, amount: values.value });
												}}
												className={`w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-bold focus:outline-amber-400 bg-slate-50 ${editData.source === 'Payroll' ? 'cursor-not-allowed text-slate-500' : ''}`}
												placeholder="Nominal"
											/>
											{editData.source === 'Payroll' && (
												<p className="mt-1 text-[10px] text-slate-400">Nominal mengikuti data payroll API dan tidak dapat diubah.</p>
											)}
										</div>

										{/* Tanggal + Jam side by side */}
										<div className="grid grid-cols-2 gap-3">
											<div>
												<label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Tanggal</label>
												<input
													type="date"
													required
													value={editData.date}
													onChange={(e) => setEditData({ ...editData, date: e.target.value })}
													className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-amber-400 bg-slate-50"
												/>
											</div>
											<div>
												<label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Jam (HH:MM)</label>
												<input
													type="text"
													inputMode="numeric"
													placeholder="HH:mm"
													maxLength={5}
													required
													value={editData.time}
													onChange={(e) => {
														const value = e.target.value.replace(/\D/g, "").slice(0, 4)

														const formatted = value.length > 2
															? `${value.slice(0, 2)}:${value.slice(2)}`
															: value

														setEditData({ ...editData, time: formatted })
													}}
													pattern="^([01]\d|2[0-3]):[0-5]\d$"
													className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
												/>
											</div>
										</div>

										{/* Referensi */}
										{editData.type !== 'initial' && (
											<div>
												<label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Referensi / Keterangan</label>
												<input
													type="text"
													required
													value={editData.reference}
													onChange={(e) => setEditData({ ...editData, reference: e.target.value })}
													className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-amber-400 bg-slate-50"
													placeholder="Contoh: Bayar Listrik Bulan Ini"
												/>
											</div>
										)}

										{/* Dari / Kepada */}
										{editData.type !== 'initial' && (
											editData.type === 'out' ? (
												<div>
													<label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Kepada</label>
													<input
														type="text"
														value={editData.to}
														onChange={(e) => setEditData({ ...editData, to: e.target.value })}
														className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-amber-400 bg-slate-50"
														placeholder="Ke Siapa"
													/>
												</div>
											) : (
												<div>
													<label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Dari</label>
													<input
														type="text"
														value={editData.from}
														onChange={(e) => setEditData({ ...editData, from: e.target.value })}
														className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-amber-400 bg-slate-50"
														placeholder="Dari Siapa"
													/>
												</div>
											)
										)}

										{/* Chart of Accounts (COA) */}
										<div>
											<label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Akun COA</label>
											<select
												value={editData.coaId}
												onChange={(e) => setEditData({ ...editData, coaId: e.target.value })}
												className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-amber-400 bg-slate-50"
											>
												<option value="">-- Pilih Akun COA (Opsional) --</option>
												{coas.map((coa) => (
													<option key={coa._id} value={coa._id}>
														{coa.accountCode} - {coa.accountName} ({coa.category})
													</option>
												))}
											</select>
										</div>

										{/* Payroll */}
										<label className="flex items-center gap-2 cursor-pointer select-none">
											<input
												type="checkbox"
												checked={editData.source === 'Payroll' ? true : editData.payroll}
												disabled={editData.source === 'Payroll'}
												onChange={(e) => setEditData({ ...editData, payroll: e.target.checked })}
												className="h-4 w-4 rounded border-slate-300 text-amber-500 focus:ring-2 focus:ring-amber-400/40 disabled:opacity-60"
											/>
											<span className="text-xs font-medium text-slate-600">Pembayaran Gaji (Payroll)</span>
										</label>
									</div>

									{/* Footer Buttons */}
									<div className="px-4 py-3 border-t border-slate-100 bg-slate-50/60 flex justify-end gap-2 shrink-0">
										<button
											type="button"
											onClick={() => setShowEditModal(false)}
											disabled={editSaving}
											className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200 transition-colors disabled:opacity-50"
										>
											Batal
										</button>
										<button
											type="submit"
											disabled={editSaving}
											className="px-5 py-2 rounded-lg text-xs text-white font-semibold bg-amber-500 hover:bg-amber-600 shadow-sm shadow-amber-500/30 disabled:opacity-60 flex items-center gap-1.5 transition-all active:scale-95"
										>
											{editSaving && <span className="loading loading-spinner loading-xs" />}
											Simpan Perubahan
										</button>
									</div>
								</form>
							</div>
						</div>
					)}

					{/* ─── Modal Transfer Dana ──────────────────────────────────────────── */}
					{showTransferModal && (
						<div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/40 backdrop-blur-sm">
							<div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-slate-100 flex flex-col max-h-[92vh]">
								{/* Header */}
								<div className="px-5 py-4 border-b border-teal-100 bg-gradient-to-r from-teal-50 to-emerald-50 flex items-center justify-between shrink-0 rounded-t-2xl">
									<div className="flex items-center gap-2.5">
										<div className="bg-teal-500 text-white rounded-lg p-1.5">
											<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-4 h-4">
												<path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
											</svg>
										</div>
										<div>
											<h2 className="text-sm font-bold text-slate-800">Transfer Dana</h2>
											<p className="text-[10px] text-slate-500">Pindahkan dana antar akun kas &amp; bank</p>
										</div>
									</div>
									<button
										type="button"
										onClick={() => setShowTransferModal(false)}
										className="text-slate-400 hover:text-slate-600 bg-slate-100 p-1.5 rounded-full transition-colors"
									>
										<svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
											<path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
										</svg>
									</button>
								</div>

								<form onSubmit={handleTransferSubmit} className="overflow-y-auto">
									<div className="p-5 space-y-4">

										{/* FROM → TO visual */}
										<div className="grid grid-cols-[1fr_auto_1fr] gap-3 items-start">
											{/* FROM */}
											<div className="space-y-2">
												<label className="block text-[10px] font-bold uppercase tracking-wider text-teal-600 mb-1">Dari (Sumber)</label>
												<select
													required
													value={transferData.fromType}
													onChange={(e) => {
														const ft = e.target.value as 'cash' | 'bank';
														setTransferData(prev => ({ ...prev, fromType: ft, fromBankAccountId: '' }));
														setTransferBalance(null);
														fetchTransferBalance(ft, '', transferData.date);
													}}
													className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-teal-400 bg-slate-50 font-semibold"
												>
													<option value="cash">💵 Kas Tunai</option>
													<option value="bank">🏦 Rekening Bank</option>
												</select>
												{transferData.fromType === 'bank' && (
													<select
														required
														value={transferData.fromBankAccountId}
														onChange={(e) => {
															const bid = e.target.value;
															setTransferData(prev => ({ ...prev, fromBankAccountId: bid }));
															setTransferBalance(null);
															if (bid) fetchTransferBalance('bank', bid, transferData.date);
														}}
														className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-teal-400 bg-slate-50 mt-1"
													>
														<option value="">-- Pilih Bank --</option>
														{bankAccounts.map(b => (
															<option key={b._id} value={b._id}>{b.bank} — {b.accountNumber}</option>
														))}
													</select>
												)}
											</div>

											{/* Arrow */}
											<div className="flex items-center justify-center pt-7">
												<div className="w-8 h-8 rounded-full bg-teal-100 border-2 border-teal-200 flex items-center justify-center">
													<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-4 h-4 text-teal-600">
														<path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
													</svg>
												</div>
											</div>

											{/* TO */}
											<div className="space-y-2">
												<label className="block text-[10px] font-bold uppercase tracking-wider text-indigo-600 mb-1">Ke (Tujuan)</label>
												<select
													required
													value={transferData.toType}
													onChange={(e) => {
														const tt = e.target.value as 'cash' | 'bank';
														setTransferData(prev => ({ ...prev, toType: tt, toBankAccountId: '' }));
													}}
													className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-indigo-400 bg-slate-50 font-semibold"
												>
													<option value="cash">💵 Kas Tunai</option>
													<option value="bank">🏦 Rekening Bank</option>
												</select>
												{transferData.toType === 'bank' && (
													<select
														required
														value={transferData.toBankAccountId}
														onChange={(e) => setTransferData(prev => ({ ...prev, toBankAccountId: e.target.value }))}
														className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-indigo-400 bg-slate-50 mt-1"
													>
														<option value="">-- Pilih Bank --</option>
														{bankAccounts.map(b => (
															<option key={b._id} value={b._id}>{b.bank} — {b.accountNumber}</option>
														))}
													</select>
												)}
											</div>
										</div>

										{/* Saldo sumber */}
										<div>
											{transferBalanceLoading ? (
												<span className="text-xs text-slate-400 flex items-center gap-1">
													<span className="loading loading-spinner loading-xs"></span> Memuat saldo sumber...
												</span>
											) : transferBalance !== null ? (
												<div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border ${Number(transferData.amount) > 0 && Number(transferData.amount) > transferBalance
													? 'bg-rose-50 border-rose-200 text-rose-700'
													: 'bg-teal-50 border-teal-200 text-teal-700'
													}`}>
													<svg xmlns="http://www.w3.org/2000/svg" className="size-3.5 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
														<path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0 1 15.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 0 1 3 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 0 0-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 0 1-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 0 0 3 15h-.75M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm3 0h.008v.008H18V10.5Zm-12 0h.008v.008H6V10.5Z" />
													</svg>
													<span>Saldo sumber tersedia: <strong>Rp {transferBalance.toLocaleString('id-ID')}</strong></span>
												</div>
											) : null}
											{transferBalance !== null && Number(transferData.amount) > 0 && Number(transferData.amount) > transferBalance && (
												<p className="text-[10px] text-rose-600 mt-1 font-medium">⚠ Jumlah transfer melebihi saldo sumber pada tanggal ini</p>
											)}
										</div>

										{/* Nominal */}
										<div>
											<label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Nominal Transfer (Rp)</label>
											<NumericFormat
												thousandSeparator="."
												decimalSeparator=","
												allowedDecimalSeparators={[",", "."]}
												allowNegative={false}
												value={transferData.amount}
												onValueChange={(values) => setTransferData(prev => ({ ...prev, amount: values.value }))}
												className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-bold focus:outline-teal-400 bg-slate-50"
												placeholder="Contoh: 1.000.000"
											/>
										</div>

										{/* Tanggal + Jam */}
										<div className="grid grid-cols-2 gap-3">
											<div>
												<label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Tanggal</label>
												<input
													type="date"
													required
													value={transferData.date}
													onChange={(e) => {
														const d = e.target.value;
														setTransferData(prev => ({ ...prev, date: d }));
														setTransferBalance(null);
														fetchTransferBalance(transferData.fromType, transferData.fromBankAccountId, d);
													}}
													className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-teal-400 bg-slate-50"
												/>
											</div>
											<div>
												<label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Jam (HH:MM)</label>
												<input
													type="time"
													required
													value={transferData.time}
													onChange={(e) => setTransferData(prev => ({ ...prev, time: e.target.value }))}
													className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-teal-400 bg-slate-50"
												/>
											</div>
										</div>

										{/* Referensi */}
										<div>
											<label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Keterangan / Referensi</label>
											<input
												type="text"
												value={transferData.reference}
												onChange={(e) => setTransferData(prev => ({ ...prev, reference: e.target.value }))}
												className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-teal-400 bg-slate-50"
												placeholder="Contoh: Transfer untuk operasional"
											/>
										</div>

									</div>

									{/* Footer */}
									<div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/60 flex justify-end gap-2 shrink-0">
										<button
											type="button"
											onClick={() => setShowTransferModal(false)}
											disabled={transferSaving}
											className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200 transition-colors disabled:opacity-50"
										>
											Batal
										</button>
										<button
											type="submit"
											disabled={transferSaving || (transferBalance !== null && Number(transferData.amount) > 0 && Number(transferData.amount) > transferBalance)}
											className="px-5 py-2 rounded-lg text-xs text-white font-semibold bg-teal-600 hover:bg-teal-700 shadow-sm shadow-teal-600/30 disabled:opacity-60 flex items-center gap-1.5 transition-all active:scale-95"
										>
											{transferSaving && <span className="loading loading-spinner loading-xs" />}
											<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-3.5 h-3.5">
												<path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
											</svg>
											Proses Transfer
										</button>
									</div>
								</form>
							</div>
						</div>
					)}

					{/* Modal Catat Kas Manual */}

					{showModal && (
						<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-3 backdrop-blur-sm">
							<div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-2xl">
								{/* Header */}
								<div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-4">
									<h2 className="text-sm font-bold text-slate-800">
										Catat Kas (Manual)
									</h2>

									<button
										type="button"
										onClick={() => setShowModal(false)}
										className="rounded-full bg-slate-100 p-1.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-600"
									>
										<svg
											xmlns="http://www.w3.org/2000/svg"
											className="h-4 w-4"
											viewBox="0 0 20 20"
											fill="currentColor"
										>
											<path
												fillRule="evenodd"
												d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
												clipRule="evenodd"
											/>
										</svg>
									</button>
								</div>

								<form
									onSubmit={handleAddSubmit}
									className="space-y-4 overflow-y-auto p-5"
								>
									{/* Jenis Aliran */}
									<div>
										<label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
											Jenis Aliran
										</label>

										<select
											required
											value={modalData.type}
											onChange={(e) => {
												setModalData({ ...modalData, type: e.target.value });
												onTransactionChange(e.target.value as 'in' | 'out' | 'initial');
											}}
											className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
										>
											<option value="in">Uang Masuk (Cash In)</option>
											<option value="out">Uang Keluar (Cash Out)</option>
											<option value="initial">Saldo Awal</option>
										</select>
									</div>

									{/* Informasi Akun */}
									<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
										{modalData.type !== 'initial' && (
											<div>
												<label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
													Tipe Akun
												</label>

												<select
													required
													value={modalData.accountType}
													onChange={(e) => {
														const newAccountType = e.target.value;

														setModalData({
															...modalData,
															accountType: newAccountType
														});

														if (modalData.type === 'out') {
															fetchCashOutBalance(
																newAccountType,
																modalData.bankAccountId,
																modalData.date
															);
														}
													}}
													className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
												>
													<option value="cash">Kas Tunai</option>
													<option value="bank">Rekening Bank</option>
												</select>
											</div>
										)}

										{modalData.accountType === 'bank' && (
											<div className={modalData.type === 'initial' ? 'sm:col-span-2' : ''}>
												<label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
													Pilih Bank
												</label>

												<select
													required
													onChange={(e) => {
														const [newBankAccountId, accountNumber] = e.target.value.split('-');

														setModalData({
															...modalData,
															bankAccountId: newBankAccountId
														});

														if (modalData.type === 'initial' || modalData.type === 'in' || modalData.type === 'out') {
															setSelectedReference(accountNumber);
														}

														if (modalData.type === 'out') {
															fetchCashOutBalance(
																modalData.accountType,
																newBankAccountId,
																modalData.date
															);
														}
													}}
													className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
												>
													<option value="">-- Pilih Bank --</option>

													{bankAccounts.map((b) => (
														<option
															key={b._id}
															value={`${b._id}-${b.accountNumber}`}
														>
															{b.accountName}
														</option>
													))}
												</select>
											</div>
										)}
									</div>

									{/* Informasi Destinasi Non-Cash */}
									{modalData.accountType === 'bank' && (
										<div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4">
											<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
												<div>
													<label className="mb-1.5 block text-[10px] font-semibold text-slate-600">
														Nomor Rekening Tujuan
													</label>

													<input
														type="text"
														value={modalData.nonCashDstAccountNumber}
														onChange={(e) => setModalData(prev => ({
															...prev,
															nonCashDstAccountNumber: e.target.value
														}))}
														className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-700 outline-none transition-all placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
														placeholder="Contoh: 1234567890"
													/>
												</div>

												<div>
													<label className="mb-1.5 block text-[10px] font-semibold text-slate-600">
														Type Rekening Tujuan
													</label>

													<input
														type="text"
														value={modalData.nonCashDstDescription}
														onChange={(e) => setModalData(prev => ({
															...prev,
															nonCashDstDescription: e.target.value
														}))}
														className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-700 outline-none transition-all placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
														placeholder="Contoh: BCA"
													/>
												</div>
											</div>
										</div>
									)}

									{/* Nominal */}
									<div>
										<label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
											Nominal (Rp)
										</label>

										<NumericFormat
											thousandSeparator="."
											decimalSeparator=","
											allowedDecimalSeparators={[",", "."]}
											allowNegative={false}
											value={modalData.amount}
											onValueChange={(values) =>
												setModalData({ ...modalData, amount: values.value })
											}
											className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
											placeholder="Contoh: 150.000 atau 150.000,50"
										/>
									</div>

									{/* Tanggal dan Jam */}
									<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
										<div>
											<label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
												Tanggal
											</label>

											<input
												type="date"
												required
												value={modalData.date}
												onChange={(e) => {
													const newDate = e.target.value;

													setModalData({ ...modalData, date: newDate });

													if (modalData.type === 'out') {
														fetchCashOutBalance(
															modalData.accountType,
															modalData.bankAccountId,
															newDate
														);
													}
												}}
												className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
											/>
										</div>

										<div>
											<label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
												Jam (HH:MM)
											</label>
											<input
												type="text"
												inputMode="numeric"
												placeholder="HH:mm"
												maxLength={5}
												required
												value={modalData.time}
												onChange={(e) => {
													const value = e.target.value.replace(/\D/g, "").slice(0, 4)

													const formatted = value.length > 2
														? `${value.slice(0, 2)}:${value.slice(2)}`
														: value

													setModalData({ ...modalData, time: formatted })
												}}
												pattern="^([01]\d|2[0-3]):[0-5]\d$"
												className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
											/>
										</div>
									</div>

									{/* Referensi */}
									{modalData.type !== 'initial' && (
										<div>
											<label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
												Referensi / Keterangan
											</label>

											<input
												type="text"
												required
												value={modalData.reference}
												onChange={(e) =>
													setModalData({ ...modalData, reference: e.target.value })
												}
												className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
												placeholder="Contoh: Bayar Listrik Bulan Ini"
											/>
										</div>
									)}

									{/* Kepada / Dari */}
									{modalData.type !== 'initial' && (
										<div>
											<label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
												{isCashOut ? 'Kepada' : 'Dari'}
											</label>

											<input
												type="text"
												value={isCashOut ? modalData.to : modalData.from}
												onChange={(e) =>
													setModalData({
														...modalData,
														[isCashOut ? 'to' : 'from']: e.target.value
													})
												}
												className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
												placeholder={isCashOut ? 'Contoh: Ke Siapa' : 'Contoh: Dari Siapa'}
											/>
										</div>
									)}

									{/* Chart of Accounts (COA) */}
									<div>
										<label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
											Akun COA
										</label>
										<select
											value={modalData.coaId}
											onChange={(e) =>
												setModalData({ ...modalData, coaId: e.target.value })
											}
											className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
										>
											<option value="">-- Pilih Akun COA (Opsional) --</option>
											{coas.map((coa) => (
												<option key={coa._id} value={coa._id}>
													{coa.accountCode} - {coa.accountName} ({coa.category})
												</option>
											))}
										</select>
									</div>

									{/* Payroll */}
									<label className="flex items-center gap-2 cursor-pointer select-none">
										<input
											type="checkbox"
											checked={modalData.payroll}
											onChange={(e) =>
												setModalData({ ...modalData, payroll: e.target.checked })
											}
											className="h-4 w-4 rounded border-slate-300 text-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
										/>
										<span className="text-xs font-medium text-slate-600">Pembayaran Gaji (Payroll)</span>
									</label>

									{/* Saldo Tersedia */}
									{isCashOut && (
										<div>
											{cashOutBalanceLoading ? (
												<span className="flex items-center gap-1.5 text-xs text-slate-400">
													<span className="loading loading-spinner loading-xs" />
													Memuat saldo...
												</span>
											) : cashOutBalance !== null ? (
												<div
													className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium ${Number(modalData.amount) > 0 &&
														Number(modalData.amount) > cashOutBalance
														? 'border-rose-200 bg-rose-50 text-rose-700'
														: 'border-emerald-200 bg-emerald-50 text-emerald-700'
														}`}
												>
													<svg
														xmlns="http://www.w3.org/2000/svg"
														className="size-3.5 shrink-0"
														fill="none"
														viewBox="0 0 24 24"
														strokeWidth="1.5"
														stroke="currentColor"
													>
														<path
															strokeLinecap="round"
															strokeLinejoin="round"
															d="M2.25 18.75a60.07 60.07 0 0 1 15.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 0 1 3 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 0 0-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 0 1-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 0 0 3 15h-.75M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm3 0h.008v.008H18V10.5Zm-12 0h.008v.008H6V10.5Z"
														/>
													</svg>

													<span>
														Saldo tersedia:{' '}
														<strong>
															Rp {cashOutBalance.toLocaleString('id-ID')}
														</strong>
													</span>
												</div>
											) : null}

											{cashOutBalance !== null &&
												Number(modalData.amount) > 0 &&
												Number(modalData.amount) > cashOutBalance && (
													<p className="mt-1.5 text-[10px] font-medium text-rose-600">
														⚠ Pengeluaran melebihi saldo tersedia pada tanggal ini
													</p>
												)}
										</div>
									)}

									{/* Actions */}
									<div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
										<button
											type="button"
											onClick={() => setShowModal(false)}
											disabled={addSaving}
											className="rounded-lg px-4 py-2.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-50"
										>
											Batal
										</button>

										<button
											type="submit"
											disabled={
												addSaving ||
												(
													isCashOut &&
													cashOutBalance !== null &&
													Number(modalData.amount) > 0 &&
													Number(modalData.amount) > cashOutBalance
												)
											}
											className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm shadow-indigo-600/30 transition-all hover:bg-indigo-700 active:scale-95 disabled:opacity-60"
										>
											{addSaving && (
												<span className="loading loading-spinner loading-xs" />
											)}
											Simpan Entri
										</button>
									</div>
								</form>
							</div>
						</div>
					)}


					{/* Modal Hapus Cashflow Manual dengan Approval Code */}
					{deleteModalOpen && deleteTargetTx && (
						<div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/40 backdrop-blur-sm">
							<div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden border border-slate-100">
								<div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-rose-50/50">
									<div className="flex items-center gap-2.5">
										<div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center">
											<svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
												<path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
											</svg>
										</div>
										<div>
											<h2 className="text-sm font-bold text-slate-800">Hapus Entri Cashflow</h2>
											<p className="text-[11px] text-slate-500">Memerlukan otorisasi kode approval supervisor</p>
										</div>
									</div>
									<button
										type="button"
										onClick={() => {
											if (!deleteLoading) {
												setDeleteModalOpen(false);
												setDeleteTargetTx(null);
												setDeleteError('');
											}
										}}
										className="text-slate-400 hover:text-slate-600 bg-white p-1.5 rounded-full border border-slate-200 transition-colors"
									>
										<svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
											<path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
										</svg>
									</button>
								</div>

								<form onSubmit={handleDeleteSubmit} className="p-5 space-y-4">
									{/* Ringkasan Transaksi */}
									<div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 space-y-2 text-xs">
										<div className="flex justify-between items-center text-slate-500">
											<span>Tanggal</span>
											<span className="font-semibold text-slate-700">
												{new Date(deleteTargetTx.date).toLocaleDateString("id-ID", { day: "2-digit", month: "2-digit", year: "numeric" })}
											</span>
										</div>
										<div className="flex justify-between items-center text-slate-500">
											<span>Referensi</span>
											<span className="font-semibold text-slate-700 truncate max-w-[200px]" title={deleteTargetTx.reference}>
												{deleteTargetTx.reference || '-'}
											</span>
										</div>
										<div className="flex justify-between items-center text-slate-500">
											<span>Tipe & Metode</span>
											<span className="font-semibold text-slate-700 uppercase">
												{deleteTargetTx.type} • {deleteTargetTx.method}
											</span>
										</div>
										<div className="flex justify-between items-center pt-1.5 border-t border-slate-200">
											<span className="font-bold text-slate-700">Nominal</span>
											<span className="text-sm font-extrabold text-rose-600">
												{IDR(deleteTargetTx.amount)}
											</span>
										</div>
									</div>

									{deleteError && (
										<div className="bg-rose-50 text-rose-700 p-3 rounded-xl border border-rose-200 text-xs font-semibold flex items-center gap-2">
											<svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0 text-rose-500" viewBox="0 0 20 20" fill="currentColor">
												<path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
											</svg>
											<span>{deleteError}</span>
										</div>
									)}

									<div>
										<label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
											Kode Approval Supervisor <span className="text-rose-500">*</span>
										</label>
										<input
											type="password"
											autoFocus
											required
											value={deleteApprovalCode}
											onChange={(e) => {
												setDeleteApprovalCode(e.target.value);
												if (deleteError) setDeleteError('');
											}}
											placeholder="Masukkan kode approval..."
											className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-mono tracking-wider focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 bg-slate-50"
										/>
										<p className="text-[11px] text-slate-400 mt-1">
											Hanya supervisor atau admin dengan kode approval valid yang dapat menghapus entri ini.
										</p>
									</div>

									<div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
										<button
											type="button"
											onClick={() => {
												setDeleteModalOpen(false);
												setDeleteTargetTx(null);
												setDeleteError('');
											}}
											disabled={deleteLoading}
											className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors disabled:opacity-50"
										>
											Batal
										</button>
										<button
											type="submit"
											disabled={deleteLoading}
											className="px-5 py-2 rounded-xl text-xs text-white font-semibold bg-rose-600 hover:bg-rose-700 shadow-sm shadow-rose-600/30 disabled:opacity-60 flex items-center gap-1.5 transition-all active:scale-95"
										>
											{deleteLoading && <span className="loading loading-spinner loading-xs" />}
											Hapus Entri
										</button>
									</div>
								</form>
							</div>
						</div>
					)}
				</div>
			</div>

			{/* Modal Kaitkan Voucher */}
			{voucherPickerTx && (() => {
				const linkedId = resolveVoucherRef(voucherPickerTx)?.id || '';
				const options = voucherOptions(voucherPickerTx);
				const q = voucherPickerSearch.trim().toLowerCase();
				const filtered = q
					? options.filter((v: any) => {
						const itemText = (v.items || [])
							.map((i: any) => `${i.description || ''} ${i.customerName || ''}`)
							.join(' ');
						return `${v.voucherNumber || ''} ${v.contactName || ''} ${v.description || ''} ${itemText}`.toLowerCase().includes(q);
					})
					: options;
				const voucherTotal = (v: any) =>
					(v.items || []).reduce((s: number, i: any) => s + (Number(i.amount) || 0), 0);
				return (
					<div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/40 backdrop-blur-sm">
						<div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
							{/* Header */}
							<div className="px-4 py-3 border-b border-emerald-100 bg-emerald-50/60 flex items-start justify-between gap-2 shrink-0 rounded-t-2xl">
								<div className="min-w-0">
									<h3 className="text-sm font-bold text-slate-800">
										{linkedId ? 'Ganti Voucher' : 'Kaitkan Voucher'}
									</h3>
									<p className="text-[11px] text-slate-500 truncate">
										{voucherPickerTx.reference} · {IDR(voucherPickerTx.amount)} · {voucherPickerTx.type === 'in' ? 'IN' : 'OUT'}
									</p>
								</div>
								<button
									type="button"
									onClick={() => setVoucherPickerTx(null)}
									disabled={voucherSaving}
									aria-label="Tutup"
									className="btn btn-sm btn-ghost btn-circle text-slate-400 hover:text-slate-600 disabled:opacity-50"
								>
									<svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
										<path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
									</svg>
								</button>
							</div>

							{/* Body */}
							<div className="p-4 overflow-y-auto space-y-3">
								<input
									type="text"
									value={voucherPickerSearch}
									onChange={(e) => setVoucherPickerSearch(e.target.value)}
									placeholder="Cari nomor voucher, nama, atau item..."
									className="input input-bordered input-sm w-full rounded-xl"
								/>

								<div className="space-y-2">
									<button
										type="button"
										onClick={() => setVoucherPickerId('')}
										className={`w-full text-left rounded-xl border p-3 transition-colors ${voucherPickerId === ''
											? 'border-slate-400 bg-slate-50 ring-1 ring-slate-400'
											: 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
											}`}
									>
										<p className="text-xs font-semibold text-slate-600">Tanpa voucher</p>
										<p className="text-[10px] text-slate-400">Lepas kaitan voucher dari entri ini</p>
									</button>

									{options.length === 0 ? (
										<div className="rounded-xl border border-dashed border-slate-200 p-6 text-center">
											<p className="text-xs font-medium text-slate-500">
												Belum ada voucher {mode === 'cash' ? 'kas' : 'bank'} bertipe {voucherPickerTx.type === 'in' ? 'IN' : 'OUT'}.
											</p>
											<p className="text-[11px] text-slate-400 mt-1">
												Buat voucher terlebih dahulu di halaman Voucher {mode === 'cash' ? 'Kas' : 'Bank'}.
											</p>
										</div>
									) : filtered.length === 0 ? (
										<div className="rounded-xl border border-dashed border-slate-200 p-6 text-center">
											<p className="text-xs font-medium text-slate-500">Voucher tidak ditemukan.</p>
										</div>
									) : (
										filtered.map((v: any) => (
											<button
												type="button"
												key={v._id}
												onClick={() => setVoucherPickerId(v._id)}
												className={`w-full text-left rounded-xl border p-3 transition-colors ${voucherPickerId === v._id
													? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500'
													: 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
													}`}
											>
												<div className="flex items-start justify-between gap-3">
													<div className="min-w-0">
														<p className="text-xs font-bold text-slate-700 truncate">{v.voucherNumber}</p>
														<p className="text-[11px] text-slate-500 truncate">{v.contactName || v.description || '-'}</p>
														<p className="text-[10px] text-slate-400">
															{new Date(v.date).toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' })}
														</p>
													</div>
													<div className="text-right shrink-0">
														<p className="text-xs font-bold text-slate-700">{IDR(voucherTotal(v))}</p>
														{linkedId === v._id && (
															<span className="text-[10px] font-semibold text-emerald-600">Terkait</span>
														)}
													</div>
												</div>
												{(v.items || []).length > 0 && (
													<ul className="mt-2 pt-2 border-t border-slate-100 space-y-1">
														{(v.items || []).map((item: any, idx: number) => (
															<li key={idx} className="flex items-start justify-between gap-3 text-[11px]">
																<span className="text-slate-600 truncate">{item.description || '-'}</span>
																<span className="text-slate-500 shrink-0 tabular-nums">{IDR(Number(item.amount) || 0)}</span>
															</li>
														))}
													</ul>
												)}
											</button>
										))
									)}
								</div>
							</div>

							{/* Footer */}
							<div className="p-4 border-t border-slate-100 shrink-0">
								{voucherError && (
									<p className="text-[11px] font-medium text-rose-600 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2 mb-2">
										{voucherError}
									</p>
								)}
								{voucherPickerId && voucherPickerId !== linkedId && (
									<p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 mb-2">
										Rincian entri ini akan ditambahkan ke voucher terpilih. Satu voucher dapat memuat beberapa entri cashflow; entri ini hanya dapat terkait ke satu voucher.
									</p>
								)}
								<div className="flex justify-end gap-2">
									<button
										type="button"
										onClick={() => setVoucherPickerTx(null)}
										disabled={voucherSaving}
										className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors disabled:opacity-50"
									>
										Batal
									</button>
									<button
										type="button"
										onClick={() => handleVoucherLink(voucherPickerTx, voucherPickerId)}
										disabled={voucherSaving || voucherPickerId === linkedId}
										className="px-5 py-2 rounded-xl text-xs text-white font-semibold bg-emerald-600 hover:bg-emerald-700 shadow-sm shadow-emerald-600/30 disabled:opacity-60 flex items-center gap-1.5 transition-all active:scale-95"
									>
										{voucherSaving && <span className="loading loading-spinner loading-xs" />}
										Simpan
									</button>
								</div>
							</div>
						</div>
					</div>
				);
			})()}

			{/* Print-only area for Print Selected vouchers */}
			{printVouchersList.length > 0 && (
				<div className="hidden print:block bg-white text-black">
					<style>{`
						@media print {
							@page {
								size: A4 portrait;
								margin: 10mm;
							}
							html, body {
								background: white !important;
								margin: 0 !important;
								padding: 0 !important;
							}
							.cashflow-print-voucher {
								width: 100%;
								page-break-inside: avoid;
								break-inside: avoid;
							}
							.cashflow-print-voucher--break {
								page-break-after: always;
								break-after: page;
							}
						}
					`}</style>
					{printVouchersList.map((pv, idx) => {
						const shouldBreak = (idx + 1) % 2 === 0 && idx < printVouchersList.length - 1;
						const bankAcc =
							pv.kind === 'bank' && pv.voucher.companyBankAccountId
								? bankAccounts.find(b => b._id === pv.voucher.companyBankAccountId) ?? null
								: null;
						return (
							<div
								key={`${pv.kind}-${pv.voucher._id ?? idx}-${idx}`}
								className={`cashflow-print-voucher ${shouldBreak ? 'cashflow-print-voucher--break' : ''}`}
								style={{
									marginBottom: shouldBreak || idx === printVouchersList.length - 1 ? 0 : '10mm',
								}}
							>
								<VoucherPrintCard
									voucher={pv.voucher}
									kind={pv.kind}
									company={company}
									bankAccount={bankAcc}
								/>
							</div>
						);
					})}
				</div>
			)}
		</>
	);
}
