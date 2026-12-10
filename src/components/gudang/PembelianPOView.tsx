import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  PackageCheck,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  useApotek,
  type PenerimaanItemInput,
  type ReturItemInput,
} from '../../context/ApotekContext';
import { hitungStokLayakFEFO } from '../../services/fefoService';
import {
  formatRupiah,
  formatTanggalWaktuID,
  getHariIniISO,
  labelStatusPO,
} from '../../utils/format';

function defaultFutureDateISO(monthsAhead = 14): string {
  const d = new Date();
  d.setMonth(d.getMonth() + monthsAhead);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const PembelianPOView: React.FC = () => {
  const { db, buatPembelianPO, terimaBarangPO, returPembelianPO } = useApotek();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [supplierId, setSupplierId] = useState<number>(db.supplier[0]?.id_supplier ?? 1);
  const [poLines, setPoLines] = useState<
    { id_obat: number; jumlah_pesan: number; harga_beli: number }[]
  >([]);

  // Receive Goods Modal
  const [receivePoId, setReceivePoId] = useState<number | null>(null);
  const [nomorFaktur, setNomorFaktur] = useState('');
  const [receiveLines, setReceiveLines] = useState<PenerimaanItemInput[]>([]);

  // Retur Modal
  const [returPoId, setReturPoId] = useState<number | null>(null);
  const [catatanRetur, setCatatanRetur] = useState('');
  const [returLines, setReturLines] = useState<ReturItemInput[]>([]);

  const [modalError, setModalError] = useState<string | null>(null);
  const hariIni = getHariIniISO();

  const lowStockObat = useMemo(() => {
    return db.obat
      .map((o) => ({
        obat: o,
        stok: hitungStokLayakFEFO(db.batch_obat, o.id_obat, hariIni),
      }))
      .filter((x) => x.stok <= x.obat.stok_minimum);
  }, [db.obat, db.batch_obat, hariIni]);

  const openCreateModalWithObat = (idObat?: number) => {
    const targetObat =
      db.obat.find((o) => o.id_obat === idObat) ?? db.obat[0];
    setSupplierId(db.supplier[0]?.id_supplier ?? 1);
    setPoLines(
      targetObat
        ? [
            {
              id_obat: targetObat.id_obat,
              jumlah_pesan: Math.max(30, targetObat.stok_minimum * 2),
              harga_beli: targetObat.harga_beli,
            },
          ]
        : []
    );
    setModalError(null);
    setIsCreateOpen(true);
  };

  // Tangkap prefill dari 1-klik "Buat PO" pada halaman Master Data atau Monitoring Stok
  useEffect(() => {
    const prefill = window.sessionStorage.getItem('airlangga_prefill_po_obat');
    if (prefill) {
      window.sessionStorage.removeItem('airlangga_prefill_po_obat');
      openCreateModalWithObat(Number(prefill));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreatePO = (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    const res = buatPembelianPO({ id_supplier: supplierId, items: poLines });
    if (!res.ok) {
      setModalError(res.message);
      return;
    }
    setIsCreateOpen(false);
  };

  const openReceiveModal = (idPembelian: number) => {
    const details = db.detail_pembelian.filter((d) => d.id_pembelian === idPembelian);
    setReceivePoId(idPembelian);
    setNomorFaktur(`FK-PBF-${new Date().getFullYear()}-${String(idPembelian).padStart(4, '0')}`);
    setReceiveLines(
      details.map((d, idx) => {
        const obat = db.obat.find((o) => o.id_obat === d.id_obat);
        const prefix = obat?.kode.replace(/[^A-Z0-9]/g, '').slice(0, 5) ?? 'BCH';
        return {
          id_detail_beli: d.id_detail_beli,
          jumlah_diterima: d.jumlah_pesan,
          nomor_batch: `${prefix}-${new Date().getFullYear().toString().slice(-2)}${idx + 1}A`,
          tanggal_kedaluwarsa: defaultFutureDateISO(16),
        };
      })
    );
    setModalError(null);
  };

  const handleConfirmReceive = (e: React.FormEvent) => {
    e.preventDefault();
    if (!receivePoId) return;
    setModalError(null);
    const res = terimaBarangPO({
      id_pembelian: receivePoId,
      nomor_faktur: nomorFaktur,
      items: receiveLines,
    });
    if (!res.ok) {
      setModalError(res.message);
      return;
    }
    setReceivePoId(null);
  };

  const openReturModal = (idPembelian: number) => {
    const details = db.detail_pembelian.filter((d) => d.id_pembelian === idPembelian);
    setReturPoId(idPembelian);
    setCatatanRetur('');
    setReturLines(
      details.map((d) => ({
        id_detail_beli: d.id_detail_beli,
        jumlah_retur: 0,
      }))
    );
    setModalError(null);
  };

  const handleConfirmRetur = (e: React.FormEvent) => {
    e.preventDefault();
    if (!returPoId) return;
    setModalError(null);
    const res = returPembelianPO({
      id_pembelian: returPoId,
      catatan_retur: catatanRetur,
      items: returLines,
    });
    if (!res.ok) {
      setModalError(res.message);
      return;
    }
    setReturPoId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Pembelian, Penerimaan & Retur ke PBF
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Buat Purchase Order (PO), catat penerimaan faktur beserta nomor batch & tanggal
            kedaluwarsa, atau proses retur barang rusak ke supplier.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateModalWithObat()}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Buat PO Baru</span>
        </button>
      </div>

      {/* Low Stock 1-Click PO Banner */}
      {lowStockObat.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 space-y-1">
              <p className="font-bold text-sm">
                Rekomendasi Pengadaan: {lowStockObat.length} Obat di Bawah Stok Minimum
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {lowStockObat.map(({ obat, stok }) => (
                  <button
                    key={obat.id_obat}
                    type="button"
                    onClick={() => openCreateModalWithObat(obat.id_obat)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-white border border-amber-300 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    <span>
                      Buat PO: {obat.nama} (stok {stok})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PO List */}
      <div className="space-y-4">
        {db.pembelian.map((po) => {
          const supplier = db.supplier.find((s) => s.id_supplier === po.id_supplier);
          const details = db.detail_pembelian.filter(
            (d) => d.id_pembelian === po.id_pembelian
          );
          const totalPO = details.reduce(
            (sum, d) => sum + d.jumlah_pesan * d.harga_beli,
            0
          );

          return (
            <article
              key={po.id_pembelian}
              className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-bold text-slate-900">
                      PO #{po.id_pembelian}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatTanggalWaktuID(po.tanggal)}</span>
                    {po.nomor_faktur && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-800">
                          Faktur: {po.nomor_faktur}
                        </span>
                      </>
                    )}
                  </div>
                  <h2 className="mt-1 text-base font-bold text-slate-900">
                    {supplier?.nama ?? `Supplier #${po.id_supplier}`}
                  </h2>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-md border ${
                      po.status === 'diterima'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : po.status === 'retur_sebagian'
                        ? 'bg-orange-50 text-orange-800 border-orange-200'
                        : 'bg-blue-50 text-blue-800 border-blue-200'
                    }`}
                  >
                    {labelStatusPO(po.status)}
                  </span>
                  <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                    {formatRupiah(totalPO)}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2 px-3 font-semibold">Obat</th>
                      <th className="py-2 px-3 font-semibold text-right">Dipesan</th>
                      <th className="py-2 px-3 font-semibold text-right">Diterima</th>
                      <th className="py-2 px-3 font-semibold text-right">Retur</th>
                      <th className="py-2 px-3 font-semibold text-right">Harga Beli</th>
                      <th className="py-2 px-3 font-semibold text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {details.map((d) => {
                      const obat = db.obat.find((o) => o.id_obat === d.id_obat);
                      return (
                        <tr key={d.id_detail_beli}>
                          <td className="py-2 px-3 font-medium text-slate-900">
                            {obat?.nama ?? `Obat #${d.id_obat}`}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {d.jumlah_pesan}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                            {d.jumlah_diterima}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-orange-700">
                            {d.jumlah_retur ?? 0}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {formatRupiah(d.harga_beli)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                            {formatRupiah(d.jumlah_pesan * d.harga_beli)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {po.catatan_retur && (
                <p className="text-xs text-orange-800 bg-orange-50 border border-orange-200 rounded-lg px-3 py-2">
                  <strong>Catatan Retur:</strong> {po.catatan_retur}
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-2 pt-1">
                {po.status === 'dipesan' && (
                  <button
                    type="button"
                    onClick={() => openReceiveModal(po.id_pembelian)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#115E59]"
                  >
                    <PackageCheck className="h-3.5 w-3.5" />
                    <span>Terima Barang & Input Batch</span>
                  </button>
                )}
                {(po.status === 'diterima' || po.status === 'retur_sebagian') && (
                  <button
                    type="button"
                    onClick={() => openReturModal(po.id_pembelian)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-orange-300 bg-orange-50 px-3.5 py-2 text-xs font-semibold text-orange-800 hover:bg-orange-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Retur ke Supplier</span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Create PO Modal */}
      {isCreateOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-po-title"
        >
          <form
            onSubmit={handleCreatePO}
            className="w-full max-w-xl bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 id="create-po-title" className="text-base font-bold text-slate-900">
                Buat Purchase Order (PO) ke PBF
              </h2>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                aria-label="Tutup modal buat PO"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              {modalError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {modalError}
                </div>
              )}
              <div>
                <label htmlFor="po-supplier" className="block text-xs font-semibold text-slate-700 mb-1">
                  Supplier / Pedagang Besar Farmasi (PBF)
                </label>
                <select
                  id="po-supplier"
                  value={supplierId}
                  onChange={(e) => setSupplierId(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {db.supplier.map((s) => (
                    <option key={s.id_supplier} value={s.id_supplier}>
                      {s.nama}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-700">Daftar Item Obat</p>
                  <button
                    type="button"
                    onClick={() => {
                      const first = db.obat[0];
                      if (!first) return;
                      setPoLines((prev) => [
                        ...prev,
                        { id_obat: first.id_obat, jumlah_pesan: 30, harga_beli: first.harga_beli },
                      ]);
                    }}
                    className="text-xs font-semibold text-[#0F766E] hover:underline"
                  >
                    + Tambah Baris Obat
                  </button>
                </div>

                {poLines.map((line, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2.5 rounded-lg border border-slate-200"
                  >
                    <select
                      aria-label={`Pilih obat baris ${idx + 1}`}
                      value={line.id_obat}
                      onChange={(e) => {
                        const nextId = Number(e.target.value);
                        const obat = db.obat.find((o) => o.id_obat === nextId);
                        setPoLines((prev) =>
                          prev.map((l, i) =>
                            i === idx
                              ? {
                                  ...l,
                                  id_obat: nextId,
                                  harga_beli: obat?.harga_beli ?? l.harga_beli,
                                }
                              : l
                          )
                        );
                      }}
                      className="col-span-6 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                    >
                      {db.obat.map((o) => (
                        <option key={o.id_obat} value={o.id_obat}>
                          {o.nama}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      aria-label={`Jumlah pesan baris ${idx + 1}`}
                      value={line.jumlah_pesan}
                      onChange={(e) =>
                        setPoLines((prev) =>
                          prev.map((l, i) =>
                            i === idx
                              ? { ...l, jumlah_pesan: Math.max(1, Number(e.target.value) || 1) }
                              : l
                          )
                        )
                      }
                      className="col-span-2 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs font-mono text-right"
                    />
                    <input
                      type="number"
                      min={0}
                      aria-label={`Harga beli baris ${idx + 1}`}
                      value={line.harga_beli}
                      onChange={(e) =>
                        setPoLines((prev) =>
                          prev.map((l, i) =>
                            i === idx
                              ? { ...l, harga_beli: Math.max(0, Number(e.target.value) || 0) }
                              : l
                          )
                        )
                      }
                      className="col-span-3 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs font-mono text-right"
                    />
                    <button
                      type="button"
                      aria-label={`Hapus baris ${idx + 1}`}
                      onClick={() =>
                        setPoLines((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="col-span-1 flex justify-center text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59]"
              >
                Simpan & Kirim PO
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Receive Goods Modal */}
      {receivePoId !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="receive-po-title"
        >
          <form
            onSubmit={handleConfirmReceive}
            className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 id="receive-po-title" className="text-base font-bold text-slate-900">
                Penerimaan Barang PO #{receivePoId}
              </h2>
              <button
                type="button"
                onClick={() => setReceivePoId(null)}
                aria-label="Tutup modal terima barang"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              {modalError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {modalError}
                </div>
              )}

              <div>
                <label htmlFor="recv-faktur" className="block text-xs font-semibold text-slate-700 mb-1">
                  Nomor Faktur PBF
                </label>
                <input
                  id="recv-faktur"
                  type="text"
                  required
                  value={nomorFaktur}
                  onChange={(e) => setNomorFaktur(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>

              <div className="space-y-3">
                {receiveLines.map((line, idx) => {
                  const detail = db.detail_pembelian.find(
                    (d) => d.id_detail_beli === line.id_detail_beli
                  );
                  const obat = detail
                    ? db.obat.find((o) => o.id_obat === detail.id_obat)
                    : null;
                  return (
                    <div
                      key={line.id_detail_beli}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2"
                    >
                      <p className="text-xs font-bold text-slate-900">
                        {obat?.nama ?? 'Obat'} (Dipesan: {detail?.jumlah_pesan ?? 0}{' '}
                        {obat?.satuan ?? ''})
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Nomor Batch
                          </label>
                          <input
                            type="text"
                            required
                            value={line.nomor_batch}
                            onChange={(e) =>
                              setReceiveLines((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? { ...r, nomor_batch: e.target.value } : r
                                )
                              )
                            }
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Tanggal Kedaluwarsa
                          </label>
                          <input
                            type="date"
                            required
                            value={line.tanggal_kedaluwarsa}
                            onChange={(e) =>
                              setReceiveLines((prev) =>
                                prev.map((r, i) =>
                                  i === idx
                                    ? { ...r, tanggal_kedaluwarsa: e.target.value }
                                    : r
                                )
                              )
                            }
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Jumlah Diterima
                          </label>
                          <input
                            type="number"
                            min={0}
                            required
                            value={line.jumlah_diterima}
                            onChange={(e) =>
                              setReceiveLines((prev) =>
                                prev.map((r, i) =>
                                  i === idx
                                    ? { ...r, jumlah_diterima: Number(e.target.value) || 0 }
                                    : r
                                )
                              )
                            }
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono text-right"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReceivePoId(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59]"
              >
                Simpan Penerimaan & Tambah Batch
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Retur Modal */}
      {returPoId !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="retur-po-title"
        >
          <form
            onSubmit={handleConfirmRetur}
            className="w-full max-w-lg bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 id="retur-po-title" className="text-base font-bold text-slate-900">
                Retur Barang PO #{returPoId} ke Supplier
              </h2>
              <button
                type="button"
                onClick={() => setReturPoId(null)}
                aria-label="Tutup modal retur"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {modalError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {modalError}
                </div>
              )}

              <div className="space-y-2.5">
                {returLines.map((line, idx) => {
                  const detail = db.detail_pembelian.find(
                    (d) => d.id_detail_beli === line.id_detail_beli
                  );
                  const obat = detail
                    ? db.obat.find((o) => o.id_obat === detail.id_obat)
                    : null;
                  const maxRetur = detail
                    ? Math.max(0, detail.jumlah_diterima - (detail.jumlah_retur ?? 0))
                    : 0;
                  return (
                    <div
                      key={line.id_detail_beli}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {obat?.nama ?? 'Obat'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Maksimal retur: {maxRetur} {obat?.satuan ?? ''}
                        </p>
                      </div>
                      <input
                        type="number"
                        min={0}
                        max={maxRetur}
                        aria-label={`Jumlah retur ${obat?.nama ?? ''}`}
                        value={line.jumlah_retur}
                        onChange={(e) =>
                          setReturLines((prev) =>
                            prev.map((r, i) =>
                              i === idx
                                ? { ...r, jumlah_retur: Number(e.target.value) || 0 }
                                : r
                            )
                          )
                        }
                        className="w-20 rounded border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs"
                      />
                    </div>
                  );
                })}
              </div>

              <div>
                <label htmlFor="retur-catatan" className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan / Alasan Retur ke PBF
                </label>
                <textarea
                  id="retur-catatan"
                  rows={2}
                  required
                  value={catatanRetur}
                  onChange={(e) => setCatatanRetur(e.target.value)}
                  placeholder="Contoh: Kemasan dus penyok dan segel blister terbuka saat pengiriman."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReturPoId(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-700"
              >
                Simpan Retur ke Supplier
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
