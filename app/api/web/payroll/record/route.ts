import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Companie from "@/models/Companie";
import BankAccount from "@/models/BankAccount";
import Coa from "@/models/Coa";
import Cashflow from "@/models/Cashflow";
import { getAvailableBalance } from "@/lib/finance/balance";
import {
	fetchPayrollFromApi,
	normalizePayrollEmployees,
	payrollEmployeeRef,
	payrollPeriodLabel,
	payrollTotalRef,
	sumThp,
} from "@/lib/payroll";

function fail(message: string, status = 400) {
	return NextResponse.json({ error: true, message, result: null }, { status });
}

export async function POST(request: NextRequest) {
	try {
		await connectToDatabase();
		const body = await request.json();
		const {
			masterAccountId,
			month: monthRaw,
			year: yearRaw,
			mode,
			employeeIds,
			date,
			time,
			accountType,
			bankAccountId,
			nonCashDst,
			coaId,
			reference,
		} = body ?? {};

		if (!masterAccountId) return fail("Missing masterAccountId");
		const month = Number(monthRaw);
		const year = Number(yearRaw);
		if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2000 || year > 2100) {
			return fail("Parameter bulan (1-12) dan tahun (2000-2100) wajib valid");
		}
		if (mode !== "total" && mode !== "employee") {
			return fail("Mode pencatatan harus 'total' atau 'employee'");
		}
		if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(new Date(date).getTime())) {
			return fail("Tanggal tidak valid (format YYYY-MM-DD)");
		}
		if (typeof time !== "string" || !/^\d{2}:\d{2}$/.test(time)) {
			return fail("Jam tidak valid (format HH:MM)");
		}
		if (accountType !== "Cash" && accountType !== "Bank") {
			return fail("Metode pengeluaran harus Cash atau Bank");
		}
		const isCash = accountType === "Cash";

		if (!isCash) {
			if (!bankAccountId) return fail("Rekening bank wajib dipilih untuk metode Bank");
		}

		const company = await Companie.findOne({ masterAccountId }).lean();
		if (!company) return fail("Company not found", 404);
		if (company.payrollSource !== "api" || !company.payrollErpId) {
			return fail("Sumber data payroll perusahaan bukan API Absensi atau ERP ID belum diatur");
		}

		if (!isCash) {
			const bankAccount = await BankAccount.findOne({ _id: bankAccountId, addedBy: company._id }).lean();
			if (!bankAccount) return fail("Rekening bank tidak ditemukan");
		}

		if (coaId) {
			const coa = await Coa.findOne({ _id: coaId, companyId: company._id }).lean();
			if (!coa) return fail("COA tidak ditemukan");
		}

		let payload: any;
		try {
			payload = await fetchPayrollFromApi(month, company.payrollErpId);
		} catch (e: unknown) {
			return fail(e instanceof Error ? e.message : "Gagal mengambil data payroll dari API absensi", 502);
		}
		const employees = normalizePayrollEmployees(payload);
		if (employees.length === 0) return fail("Data payroll dari API absensi kosong");

		const periodLabel = payrollPeriodLabel(month, year);
		let entriesToCreate: Array<{
			ref: string;
			label: string;
			amount: number;
		}> = [];

		if (mode === "total") {
			const amount = sumThp(employees);
			if (amount <= 0) return fail("Total THP payroll bernilai 0");
			entriesToCreate = [
				{
					ref: payrollTotalRef(month, year),
					label: `Payroll ${periodLabel} (${employees.length} pegawai)`,
					amount,
				},
			];
		} else {
			const selectedIds = Array.isArray(employeeIds) ? [...new Set(employeeIds.map((v: unknown) => Number(v)))] : [];
			if (selectedIds.length === 0) return fail("Pilih minimal satu pegawai");
			const selectedEmployees = employees.filter((emp) => selectedIds.includes(Number(emp.pegawai_id)));
			if (selectedEmployees.length !== selectedIds.length) {
				return fail("Sebagian pegawai yang dipilih tidak ada di data payroll API");
			}
			entriesToCreate = selectedEmployees.map((emp) => ({
				ref: payrollEmployeeRef(month, year, emp.pegawai_id),
				label: `Payroll ${periodLabel} - ${emp.nama_pegawai}`,
				amount: Math.round(Number(emp.thp) || 0),
			}));
			if (entriesToCreate.some((entry) => entry.amount <= 0)) {
				return fail("Ada pegawai terpilih dengan THP 0; batalkan pilihannya terlebih dahulu");
			}
		}

		const totalAmount = entriesToCreate.reduce((sum, entry) => sum + entry.amount, 0);

		const existing = await Cashflow.find({
			companyId: company._id,
			payrollRef: { $in: entriesToCreate.map((entry) => entry.ref) },
		})
			.select("payrollRef")
			.lean();
		if (existing.length > 0) {
			return fail(
				`Data payroll ${periodLabel} sudah pernah dicatat di cashflow (${existing.length} entri). Hapus entri lama terlebih dahulu bila ingin mencatat ulang.`,
				409,
			);
		}

		const balance = await getAvailableBalance(company._id, isCash ? "Cash" : "transfer", isCash ? undefined : bankAccountId, date);
		if (balance < totalAmount) {
			return fail(
				`Saldo ${isCash ? "Cash" : "Bank"} tidak mencukupi pada tanggal tersebut.\nSaldo tersedia: Rp ${balance.toLocaleString("id-ID")}\nJumlah payroll (THP): Rp ${totalAmount.toLocaleString("id-ID")}`,
			);
		}

		const baseReference = typeof reference === "string" ? reference.trim() : "";
		const dst = nonCashDst && (nonCashDst.accountNumber || nonCashDst.description)
			? {
				accountNumber: String(nonCashDst.accountNumber || ""),
				description: String(nonCashDst.description || ""),
			}
			: undefined;

		const docs = entriesToCreate.map((entry) => ({
			companyId: company._id,
			accountType,
			bankAccountId: isCash ? null : bankAccountId,
			type: "out",
			amount: entry.amount,
			date: new Date(date),
			time,
			reference: baseReference ? `${baseReference} - ${entry.label}` : entry.label,
			from: "Payroll",
			to: entry.label.replace(`Payroll ${periodLabel}`, "").replace(/^ - /, "") || "Semua Pegawai",
			recordedBy: null,
			payroll: true,
			source: "payroll_api",
			payrollRef: entry.ref,
			...(dst ? { nonCashDst: dst } : {}),
			...(coaId ? { coaId } : {}),
		}));

		try {
			await Cashflow.insertMany(docs, { ordered: true });
		} catch (e: any) {
			if (e?.code === 11000) {
				return fail(`Data payroll ${periodLabel} sudah pernah dicatat di cashflow`, 409);
			}
			throw e;
		}

		return NextResponse.json({
			error: false,
			message: `Berhasil mencatat ${docs.length} entri payroll ${periodLabel} ke cashflow (total THP Rp ${totalAmount.toLocaleString("id-ID")})`,
			result: {
				count: docs.length,
				totalAmount,
				recordedRefs: entriesToCreate.map((entry) => entry.ref),
			},
		});
	} catch (e: unknown) {
		console.error("Payroll Record Error:", e);
		return NextResponse.json(
			{
				error: true,
				message: e instanceof Error ? e.message : "Gagal mencatat payroll ke cashflow",
				result: null,
			},
			{ status: 500 },
		);
	}
}
