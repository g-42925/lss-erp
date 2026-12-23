import { ABSENSI_API_URL } from "./constants";

export interface PayrollEmployee {
	pegawai_id: number;
	company_id?: number;
	id_pegawai: string | null;
	nik: string | null;
	nama_pegawai: string;
	nomor_pegawai: string | null;
	email_pegawai: string | null;
	jenis_kelamin?: string | null;
	foto_pegawai?: string | null;
	jumlah_cuti?: number;
	salary: number;
	status_pegawai: string | null;
	salary_config?: unknown;
	startWorkingAt?: string | null;
	endWorkingAt?: string | null;
	plus: any[];
	minus: any[];
	totalPlus: number;
	totalMinus: number;
	income: number;
	thp: number;
}

function extractErrorMessage(text: string, fallback: string) {
	const match = text.match(/<p>(.*?)<\/p>/i);
	if (match?.[1]) return match[1].replace(/<[^>]+>/g, "").trim();
	return fallback;
}

export async function fetchPayrollFromApi(month: number, erpId: string) {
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

export function normalizePayrollEmployees(payload: any): PayrollEmployee[] {
	const rawEmployees: any[] = Array.isArray(payload?.employees) ? payload.employees : [];
	return rawEmployees.map((emp) => ({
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
		salary: Math.round(Number(emp.salary) || 0),
		status_pegawai: emp.status_pegawai,
		salary_config: emp.salary_config,
		startWorkingAt: emp.startWorkingAt,
		endWorkingAt: emp.endWorkingAt,
		plus: Array.isArray(emp.plus) ? emp.plus : [],
		minus: Array.isArray(emp.minus) ? emp.minus : [],
		totalPlus: Math.round(Number(emp.totalPlus) || 0),
		totalMinus: Math.round(Number(emp.totalMinus) || 0),
		income: Math.round(Number(emp.income) || 0),
		thp: Math.round(Number(emp.thp) || 0),
	}));
}

// Nominal yang dicatat ke cashflow selalu THP, baik per pegawai maupun total.
export function sumThp(employees: Pick<PayrollEmployee, "thp">[]) {
	return employees.reduce((sum, emp) => sum + Math.round(Number(emp.thp) || 0), 0);
}

export function payrollPeriodPrefix(month: number, year: number) {
	return `${year}-${String(month).padStart(2, "0")}`;
}

export function payrollTotalRef(month: number, year: number) {
	return `${payrollPeriodPrefix(month, year)}:total`;
}

export function payrollEmployeeRef(month: number, year: number, pegawaiId: number | string) {
	return `${payrollPeriodPrefix(month, year)}:${pegawaiId}`;
}

export const PAYROLL_MONTH_NAMES = [
	"Januari",
	"Februari",
	"Maret",
	"April",
	"Mei",
	"Juni",
	"Juli",
	"Agustus",
	"September",
	"Oktober",
	"November",
	"Desember",
];

export function payrollPeriodLabel(month: number, year: number) {
	return `${PAYROLL_MONTH_NAMES[month - 1] ?? month} ${year}`;
}
