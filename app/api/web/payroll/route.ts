import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Companie from "@/models/Companie";
import BankAccount from "@/models/BankAccount";
import Cashflow from "@/models/Cashflow";
import Coa from "@/models/Coa";
import { ABSENSI_API_URL } from "@/lib/constants";

function extractErrorMessage(text: string, fallback: string) {
	const match = text.match(/<p>(.*?)<\/p>/i);
	if (match?.[1]) return match[1].replace(/<[^>]+>/g, "").trim();
	return fallback;
}

async function fetchPayrollFromApi(month: number, erpId: string) {
	const target = `${ABSENSI_API_URL}/payroll/${month}/${encodeURIComponent(erpId)}`;
	let lastError: unknown = null;

	for (let attempt = 0; attempt < 2; attempt++) {
		try {
			const res = await fetch(target, {
				method: "GET",
				headers: { Accept: "application/json" },
				cache: "no-store",
				signal: AbortSignal.timeout(15000),
			});
			const text = await res.text();
			if (!res.ok) {
				throw new Error(extractErrorMessage(text, `API absensi mengembalikan status ${res.status}`));
			}
			try {
				return JSON.parse(text);
			} catch {
				throw new Error("API absensi mengembalikan respon tidak valid (bukan JSON)");
			}
		} catch (e: unknown) {
			lastError = e;
			const message = e instanceof Error ? e.message : "";
			const retryable = message.includes("aborted") || message.includes("timeout") || message.includes("fetch failed") || message.includes("status 5");
			if (attempt === 1 || !retryable) break;
		}
	}
	throw lastError instanceof Error ? lastError : new Error("Gagal mengambil data payroll dari API absensi");
}

export async function GET(request: NextRequest) {
	try {
		await connectToDatabase();

		const url = new URL(request.url);
		const id = url.searchParams.get("id");
		const monthParam = url.searchParams.get("month");
		const yearParam = url.searchParams.get("year");

		if (!id) {
			return NextResponse.json(
				{
					noResult: true,
					message: "Missing masterAccountId",
					result: null,
					error: true,
				},
				{ status: 400 },
			);
		}

		const month = Number(monthParam);
		const year = Number(yearParam);
		if (
			!Number.isInteger(month) ||
			month < 1 ||
			month > 12 ||
			!Number.isInteger(year) ||
			year < 2000 ||
			year > 2100
		) {
			return NextResponse.json(
				{
					noResult: true,
					message: "Parameter bulan (1-12) dan tahun (2000-2100) wajib valid",
					result: null,
					error: true,
				},
				{ status: 400 },
			);
		}

		const company = await Companie.findOne({ masterAccountId: id }).lean();
		if (!company) {
			return NextResponse.json(
				{
					noResult: true,
					message: "Company not found",
					result: null,
					error: true,
				},
				{ status: 404 },
			);
		}

		if (company.payrollSource === "api") {
			if (!company.payrollErpId) {
				return NextResponse.json(
					{
						noResult: true,
						message: "erpId belum diatur. Simpan erpId terlebih dahulu di pengaturan payroll.",
						result: null,
						error: true,
					},
					{ status: 400 },
				);
			}

			let payload: any;
			try {
				payload = await fetchPayrollFromApi(month, company.payrollErpId);
			} catch (e: unknown) {
				return NextResponse.json(
					{
						noResult: true,
						message: e instanceof Error ? e.message : "Gagal mengambil data payroll dari API absensi",
						result: null,
						error: true,
					},
					{ status: 502 },
				);
			}

			const rawEmployees: any[] = Array.isArray(payload?.employees) ? payload.employees : [];
			const employees = rawEmployees.map((emp) => ({
				pegawai_id: emp.pegawai_id,
				company_id: emp.company_id,
				id_pegawai: emp.id_pegawai,
				nik: emp.nik,
				nama_pegawai: emp.nama_pegawai,
				nomor_pegawai: emp.nomor_pegawai,
				email_pegawai: emp.email_pegawai,
				jenis_kelamin: emp.jenis_kelamin,
				foto_pegawai: emp.foto_pegawai,
				jumlah_cuti: emp.jumlah_cuti,
				salary: Number(emp.salary) || 0,
				status_pegawai: emp.status_pegawai,
				salary_config: emp.salary_config,
				startWorkingAt: emp.startWorkingAt,
				endWorkingAt: emp.endWorkingAt,
				plus: Array.isArray(emp.plus) ? emp.plus : [],
				minus: Array.isArray(emp.minus) ? emp.minus : [],
				totalPlus: Number(emp.totalPlus) || 0,
				totalMinus: Number(emp.totalMinus) || 0,
				income: Number(emp.income) || 0,
				thp: Number(emp.thp) || 0,
			}));

			const totalPlus = employees.reduce((sum, emp) => sum + emp.totalPlus, 0);
			const totalMinus = employees.reduce((sum, emp) => sum + emp.totalMinus, 0);
			const totalIncome = employees.reduce((sum, emp) => sum + emp.income, 0);
			const thpGrandTotal = Number(payload?.thpGrandTotal) || employees.reduce((sum, emp) => sum + emp.thp, 0);

			return NextResponse.json({
				noResult: employees.length === 0,
				message: "success",
				result: {
					source: "api",
					transactions: [],
					employees,
					period: payload?.period ?? null,
					summary: {
						count: employees.length,
						totalIn: totalIncome,
						totalOut: thpGrandTotal,
						totalInitial: 0,
						netCashflow: totalIncome - thpGrandTotal,
						totalPlus,
						totalMinus,
						thpGrandTotal,
					},
					filter: { month, year },
				},
				error: false,
			});
		}

		const startDate = new Date(Date.UTC(year, month - 1, 1));
		const endDate = new Date(Date.UTC(year, month, 1));

		const entries = await Cashflow.find({
			companyId: company._id,
			payroll: true,
			date: { $gte: startDate, $lt: endDate },
		})
			.populate("bankAccountId", "bank accountNumber accountName")
			.populate({ path: "coaId", model: Coa, select: "accountCode accountName category" })
			.sort({ date: -1, time: -1, createdAt: -1 })
			.lean();

		const transactions = entries.map((entry: any) => {
			const bankAccount = entry.bankAccountId;
			const coa = entry.coaId;
			return {
				_id: entry._id.toString(),
				date: entry.date,
				time: entry.time ?? null,
				amount: entry.amount,
				type: entry.type,
				accountType: entry.accountType,
				reference: entry.reference ?? null,
				from: entry.from ?? null,
				to: entry.to ?? null,
				method: entry.accountType === "Bank" ? bankAccount?.bank || "Bank" : "Cash",
				bankAccount: bankAccount
					? {
							_id: bankAccount._id.toString(),
							bank: bankAccount.bank,
							accountNumber: bankAccount.accountNumber ?? null,
						}
					: null,
				nonCashDst: entry.accountType === "Bank" ? entry.nonCashDst ?? null : null,
				coaId: coa ? coa._id.toString() : null,
				coa: coa
					? {
							_id: coa._id.toString(),
							accountCode: coa.accountCode,
							accountName: coa.accountName,
							category: coa.category,
						}
					: null,
				payroll: Boolean(entry.payroll),
			};
		});

		let totalIn = 0;
		let totalOut = 0;
		let totalInitial = 0;
		for (const tx of transactions) {
			if (tx.type === "in") totalIn += tx.amount;
			else if (tx.type === "out") totalOut += tx.amount;
			else if (tx.type === "initial") totalInitial += tx.amount;
		}

		return NextResponse.json({
			noResult: transactions.length === 0,
			message: "success",
			result: {
				source: "cashflow",
				transactions,
				employees: [],
				summary: {
					count: transactions.length,
					totalIn,
					totalOut,
					totalInitial,
					netCashflow: totalIn - totalOut,
				},
				filter: { month, year },
			},
			error: false,
		});
	} catch (error: unknown) {
		console.error("Payroll API Error:", error);
		return NextResponse.json(
			{
				noResult: true,
				message: error instanceof Error ? error.message : "Something went wrong",
				result: null,
				error: true,
			},
			{ status: 500 },
		);
	}
}
