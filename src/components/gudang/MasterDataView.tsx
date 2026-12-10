import React, { useMemo, useState } from 'react';
import { AlertTriangle, Edit2, Plus, Trash2, X } from 'lucide-react';
import { useApotek } from '../../context/ApotekContext';
import type { GolonganObat, Obat, Supplier } from '../../types/apotek';
import { hitungStokLayakFEFO } from '../../services/fefoService';
import { formatRupiah, getHariIniISO, labelGolongan } from '../../utils/format';

export const MasterDataView: React.FC = () => {
  const { db, simpanObat, hapusObat, simpanSupplier, hapusSupplier, setActiveMenu } =
    useApotek();

  const [tab, setTab] = useState<'obat' | 'supplier'>('obat');
  const [obatModal, setObatModal] = useState<Partial<Obat> | null>(null);
  const [supplierModal, setSupplierModal] = useState<Partial<Supplier> | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const hariIni = getHariIniISO();

  const lowStockObat = useMemo(() => {
    return db.obat
      .map((o) => ({
        obat: o,
        stok: hitungStokLayakFEFO(db.batch_obat, o.id_obat, hariIni),
      }))
      .filter((x) => x.stok <= x.obat.stok_minimum);
  }, [db.obat, db.batch_obat, hariIni]);

  const handleQuickPO = (idObat: number) => {
    window.sessionStorage.setItem('airlangga_prefill_po_obat', String(idObat));
    setActiveMenu('pembelian_po');
  };

  const handleSaveObat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!obatModal) return;
    setFormError(null);
    const res = simpanObat({
      id_obat: obatModal.id_obat,
      kode: obatModal.kode ?? '',
      nama: obatModal.nama ?? '',
      kategori: obatModal.kategori ?? '',
      golongan: (obatModal.golongan as GolonganObat) ?? 'bebas',
      satuan: obatModal.satuan ?? 'Strip',
      harga_beli: Number(obatModal.harga_beli) || 0,
      harga_jual: Number(obatModal.harga_jual) || 0,
      stok_minimum: Number(obatModal.stok_minimum) || 10,
    });
    if (!res.ok) {
      setFormError(res.message);
    } else {
      setObatModal(null);
    }
  };

  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierModal) return;
    setFormError(null);
    const res = simpanSupplier({
      id_supplier: supplierModal.id_supplier,
      nama: supplierModal.nama ?? '',
      telepon: supplierModal.telepon ?? '',
      alamat: supplierModal.alamat ?? '',
    });
    if (!res.ok) {
      setFormError(res.message);
    } else {
      setSupplierModal(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Master Data Obat & Supplier (PBF)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola daftar obat, batas stok minimum, harga beli/jual, dan mitra Pedagang Besar
            Farmasi (PBF).
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            if (tab === 'obat') {
              setObatModal({
                kode: `OBT-${String(db.obat.length + 1).padStart(3, '0')}`,
                nama: '',
                kategori: 'Analgesik & Antipiretik',
                golongan: 'bebas',
                satuan: 'Strip',
                harga_beli: 5000,
                harga_jual: 8000,
                stok_minimum: 15,
              });
            } else {
              setSupplierModal({ nama: '', telepon: '', alamat: '' });
            }
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>{tab === 'obat' ? 'Tambah Obat' : 'Tambah Supplier PBF'}</span>
        </button>
      </div>

      {/* Low Stock Alert Banner */}
      {lowStockObat.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 space-y-1">
              <p className="font-bold text-sm">
                Peringatan Stok Minimum ({lowStockObat.length} obat perlu pengadaan ulang)
              </p>
              <p>
                {lowStockObat
                  .map(
                    (x) =>
                      `${x.obat.nama} (stok layak ${x.stok} / min ${x.obat.stok_minimum})`
                  )
                  .join(' · ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleQuickPO(lowStockObat[0].obat.id_obat)}
            className="inline-flex items-center justify-center rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800 whitespace-nowrap shrink-0"
          >
            Buat PO Sekarang
          </button>
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        <button
          type="button"
          onClick={() => setTab('obat')}
          aria-pressed={tab === 'obat'}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
            tab === 'obat'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Master Obat ({db.obat.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('supplier')}
          aria-pressed={tab === 'supplier'}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
            tab === 'supplier'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Master Supplier PBF ({db.supplier.length})
        </button>
      </div>

      {/* Table Area */}
      {tab === 'obat' ? (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">Kode</th>
                  <th className="py-3 px-3 font-semibold">Nama Obat & Kategori</th>
                  <th className="py-3 px-3 font-semibold">Golongan</th>
                  <th className="py-3 px-3 font-semibold text-right">Harga Beli</th>
                  <th className="py-3 px-3 font-semibold text-right">Harga Jual</th>
                  <th className="py-3 px-3 font-semibold text-right">Stok / Min</th>
                  <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.obat.map((o) => {
                  const stok = hitungStokLayakFEFO(db.batch_obat, o.id_obat, hariIni);
                  const isLow = stok <= o.stok_minimum;
                  return (
                    <tr key={o.id_obat} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-700">
                        {o.kode}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-900">{o.nama}</p>
                        <p className="text-xs text-slate-500">
                          {o.kategori} · {o.satuan}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-xs font-medium text-slate-700">
                        {labelGolongan(o.golongan)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                        {formatRupiah(o.harga_beli)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {formatRupiah(o.harga_jual)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        <span
                          className={`font-bold ${
                            isLow ? 'text-orange-700' : 'text-slate-900'
                          }`}
                        >
                          {stok}
                        </span>
                        <span className="text-slate-400"> / {o.stok_minimum}</span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {isLow && (
                            <button
                              type="button"
                              onClick={() => handleQuickPO(o.id_obat)}
                              className="px-2 py-1 rounded bg-amber-100 text-amber-900 text-xs font-semibold hover:bg-amber-200"
                            >
                              Buat PO
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setFormError(null);
                              setObatModal({ ...o });
                            }}
                            aria-label={`Edit ${o.nama}`}
                            className="p-1.5 rounded text-slate-500 hover:text-[#0F766E] hover:bg-slate-100"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const res = hapusObat(o.id_obat);
                              if (!res.ok) setFormError(res.message);
                            }}
                            aria-label={`Hapus ${o.nama}`}
                            className="p-1.5 rounded text-slate-500 hover:text-red-600 hover:bg-slate-100"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">ID</th>
                  <th className="py-3 px-3 font-semibold">Nama Supplier (PBF)</th>
                  <th className="py-3 px-3 font-semibold">Telepon</th>
                  <th className="py-3 px-3 font-semibold">Alamat</th>
                  <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.supplier.map((s) => (
                  <tr key={s.id_supplier} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">
                      PBF-{s.id_supplier}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-900">{s.nama}</td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-700">{s.telepon}</td>
                    <td className="py-3 px-3 text-slate-600 text-xs">{s.alamat}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setFormError(null);
                          setSupplierModal({ ...s });
                        }}
                        aria-label={`Edit ${s.nama}`}
                        className="p-1.5 rounded text-slate-500 hover:text-[#0F766E] hover:bg-slate-100"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const res = hapusSupplier(s.id_supplier);
                          if (!res.ok) setFormError(res.message);
                        }}
                        aria-label={`Hapus ${s.nama}`}
                        className="p-1.5 rounded text-slate-500 hover:text-red-600 hover:bg-slate-100"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {formError && !obatModal && !supplierModal && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700"
        >
          {formError}
        </div>
      )}

      {/* Obat Modal */}
      {obatModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-obat-title"
        >
          <form
            onSubmit={handleSaveObat}
            className="w-full max-w-lg bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 id="modal-obat-title" className="text-base font-bold text-slate-900">
                {obatModal.id_obat ? 'Ubah Data Obat' : 'Tambah Master Obat'}
              </h2>
              <button
                type="button"
                onClick={() => setObatModal(null)}
                aria-label="Tutup form obat"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 space-y-3.5">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {formError}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="obat-kode" className="block text-xs font-semibold text-slate-700 mb-1">
                    Kode Obat
                  </label>
                  <input
                    id="obat-kode"
                    type="text"
                    required
                    value={obatModal.kode ?? ''}
                    onChange={(e) => setObatModal({ ...obatModal, kode: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="obat-satuan" className="block text-xs font-semibold text-slate-700 mb-1">
                    Satuan
                  </label>
                  <input
                    id="obat-satuan"
                    type="text"
                    required
                    value={obatModal.satuan ?? ''}
                    onChange={(e) => setObatModal({ ...obatModal, satuan: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="obat-nama" className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Obat
                </label>
                <input
                  id="obat-nama"
                  type="text"
                  required
                  value={obatModal.nama ?? ''}
                  onChange={(e) => setObatModal({ ...obatModal, nama: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="obat-kat" className="block text-xs font-semibold text-slate-700 mb-1">
                    Kategori Terapi
                  </label>
                  <input
                    id="obat-kat"
                    type="text"
                    required
                    value={obatModal.kategori ?? ''}
                    onChange={(e) => setObatModal({ ...obatModal, kategori: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="obat-gol" className="block text-xs font-semibold text-slate-700 mb-1">
                    Golongan
                  </label>
                  <select
                    id="obat-gol"
                    value={obatModal.golongan ?? 'bebas'}
                    onChange={(e) =>
                      setObatModal({
                        ...obatModal,
                        golongan: e.target.value as GolonganObat,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="bebas">Obat Bebas</option>
                    <option value="bebas_terbatas">Obat Bebas Terbatas</option>
                    <option value="keras">Obat Keras (Wajib Resep)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="obat-beli" className="block text-xs font-semibold text-slate-700 mb-1">
                    Harga Beli (Rp)
                  </label>
                  <input
                    id="obat-beli"
                    type="number"
                    min={0}
                    required
                    value={obatModal.harga_beli ?? 0}
                    onChange={(e) =>
                      setObatModal({ ...obatModal, harga_beli: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="obat-jual" className="block text-xs font-semibold text-slate-700 mb-1">
                    Harga Jual (Rp)
                  </label>
                  <input
                    id="obat-jual"
                    type="number"
                    min={0}
                    required
                    value={obatModal.harga_jual ?? 0}
                    onChange={(e) =>
                      setObatModal({ ...obatModal, harga_jual: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="obat-min" className="block text-xs font-semibold text-slate-700 mb-1">
                    Stok Minimum
                  </label>
                  <input
                    id="obat-min"
                    type="number"
                    min={1}
                    required
                    value={obatModal.stok_minimum ?? 10}
                    onChange={(e) =>
                      setObatModal({ ...obatModal, stok_minimum: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>
            </div>
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setObatModal(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59]"
              >
                Simpan Obat
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Supplier Modal */}
      {supplierModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-supplier-title"
        >
          <form
            onSubmit={handleSaveSupplier}
            className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 id="modal-supplier-title" className="text-base font-bold text-slate-900">
                {supplierModal.id_supplier ? 'Ubah Supplier PBF' : 'Tambah Supplier PBF'}
              </h2>
              <button
                type="button"
                onClick={() => setSupplierModal(null)}
                aria-label="Tutup form supplier"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 space-y-3.5">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {formError}
                </div>
              )}
              <div>
                <label htmlFor="sup-nama" className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Perusahaan (PBF)
                </label>
                <input
                  id="sup-nama"
                  type="text"
                  required
                  value={supplierModal.nama ?? ''}
                  onChange={(e) => setSupplierModal({ ...supplierModal, nama: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="sup-telp" className="block text-xs font-semibold text-slate-700 mb-1">
                  Nomor Telepon
                </label>
                <input
                  id="sup-telp"
                  type="text"
                  required
                  value={supplierModal.telepon ?? ''}
                  onChange={(e) =>
                    setSupplierModal({ ...supplierModal, telepon: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="sup-alamat" className="block text-xs font-semibold text-slate-700 mb-1">
                  Alamat Gudang PBF
                </label>
                <textarea
                  id="sup-alamat"
                  rows={2}
                  required
                  value={supplierModal.alamat ?? ''}
                  onChange={(e) =>
                    setSupplierModal({ ...supplierModal, alamat: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSupplierModal(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59]"
              >
                Simpan Supplier
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
