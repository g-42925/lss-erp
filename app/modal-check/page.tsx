/* eslint-disable @typescript-eslint/no-explicit-any */
const IDR = (n: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(n) || 0);

const options = [
  {
    _id: 'v1',
    voucherNumber: 'VCH-2026-0001',
    contactName: 'PT Sentosa Abadi',
    description: 'Pembelian bahan baku gudang pusat',
    date: '2026-12-10',
    items: [
      { description: 'Semen Portland 50kg — 20 sak', customerName: 'PT Sentosa Abadi', amount: 1850000 },
      { description: 'Pasir pasang 5 m3', customerName: 'CV Mitra Bangun', amount: 1250000 },
    ],
  },
  {
    _id: 'v2',
    voucherNumber: 'VCH-2026-0002',
    contactName: 'CV Mitra Bangun',
    description: 'Pelunasan termin kedua',
    date: '2026-12-11',
    items: [],
  },
];

export default function ModalCheck() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
        <div className="px-4 py-3 border-b border-emerald-100 bg-emerald-50/60 flex items-start justify-between gap-2 shrink-0 rounded-t-2xl">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-800">Kaitkan Voucher</h3>
            <p className="text-[11px] text-slate-500 truncate">TRX-2026-0123 · {IDR(3100000)} · OUT</p>
          </div>
          <button type="button" aria-label="Tutup" className="btn btn-sm btn-ghost btn-circle text-slate-400 hover:text-slate-600">
            x
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3">
          <input
            type="text"
            defaultValue=""
            placeholder="Cari nomor voucher, nama, atau item..."
            className="input input-bordered input-sm w-full rounded-xl"
          />

          <div className="space-y-2">
            <button type="button" className="w-full text-left rounded-xl border p-3 transition-colors border-slate-200 hover:border-slate-300 hover:bg-slate-50">
              <p className="text-xs font-semibold text-slate-600">Tanpa voucher</p>
              <p className="text-[10px] text-slate-400">Lepas kaitan voucher dari entri ini</p>
            </button>

            {options.map((v, i) => (
              <button
                type="button"
                key={v._id}
                className={`w-full text-left rounded-xl border p-3 transition-colors ${i === 0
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
                    <p className="text-xs font-bold text-slate-700">{IDR(v.items.reduce((s, x) => s + x.amount, 0))}</p>
                  </div>
                </div>
                {v.items.length > 0 && (
                  <ul className="mt-2 pt-2 border-t border-slate-100 space-y-1">
                    {v.items.map((item, idx) => (
                      <li key={idx} className="flex items-start justify-between gap-3 text-[11px]">
                        <span className="text-slate-600 truncate">{item.description || '-'}</span>
                        <span className="text-slate-500 shrink-0 tabular-nums">{IDR(item.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 shrink-0">
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 mb-2">
            Semua item pada voucher terpilih akan dihapus dan diganti dengan rincian entri cashflow ini.
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors">
              Batal
            </button>
            <button type="button" className="px-5 py-2 text-xs text-white font-semibold bg-emerald-600 hover:bg-emerald-700 shadow-sm shadow-emerald-600/30 flex items-center gap-1.5 rounded-xl transition-all active:scale-95">
              Simpan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
