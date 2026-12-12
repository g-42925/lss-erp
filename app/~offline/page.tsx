import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
	title: "Offline — Leryn ERP",
	robots: { index: false, follow: false },
}

export default function OfflinePage() {
	return (
		<main className="flex min-h-[70vh] items-center justify-center p-6">
			<section className="w-full max-w-md rounded-xl border border-gray-300 bg-white p-6 text-center">
				<h1 className="text-xl font-semibold text-black">Sedang offline</h1>
				<p className="mt-2 text-sm text-gray-800">
					Halaman ini belum tersimpan di perangkat. Draft yang dibuat saat offline tetap aman
					dan akan tersinkron setelah koneksi kembali.
				</p>
				<Link href="/" className="btn btn-sm btn-primary mt-4">
					Kembali ke beranda
				</Link>
			</section>
		</main>
	)
}
