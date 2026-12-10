import React, { useMemo, useState } from 'react';
import { AlertCircle, ClipboardList, Clock, PackageX } from 'lucide-react';
import { useApotek } from '../../context/ApotekContext';
import {
  hitungStokLayakFEFO,
  klasifikasiKedaluwarsa,
} from '../../services/fefoService';
import {
  formatTanggalID,
  formatTanggalWaktuID,
  getHariIniISO,
  selisihHari,
} from '../../utils/format';

export const MonitoringStokView: React.FC = () => {
  const { db, simpanStockOpname, setActiveMenu } = useApotek();

  const [activeTab, setActiveTab] = useState<'batch' | 'kartu_stok' | 'opname'>('batch');
  const [filterBatchStatus, setFilterBatchStatus] = useState<
    'semua' | 'kedaluwarsa' | 'hampir_kedaluwarsa' | 'aman'
  >('semua');
  const [filterMutasiObat, setFilterMutasiObat] = useState<string>('semua');
  const [filterMutasiJenis, setFilterMutasiJenis] = useState<string>('semua');

  // Stock Opname state
  const [opnameBatchId, setOpnameBatchId] = useState<number>(db.batch_obat[0]?.id_batch ?? 1);
  const [stokFisik, setStokFisik] = useState<string>(() =>
    String(db.batch_obat[0]?.stok ?? 0)
  );
  const [opnameCatatan, setOpnameCatatan] = useState('');
  const [opnameError, setOpnameError] = useState<string | null>(null);

  const hariIni = getHariIniISO();

  const batchSummary = useMemo(() => {
    let expired = 0;
    let expiringSoon = 0;
    for (const b of db.batch_obat) {
      if (b.stok <= 0) continue;
      const st = klasifikasiKedaluwarsa(b.tanggal_kedaluwarsa, hariIni);
      if (st === 'kedaluwarsa') expired++;
      else if (st === 'hampir_kedaluwarsa') expiringSoon++;
    }
    const lowStock = db.obat.filter(
      (o) => hitungStokLayakFEFO(db.batch_obat, o.id_obat, hariIni) <= o.stok_minimum
    ).length;
    return { expired, expiringSoon, lowStock };
  }, [db.batch_obat, db.obat, hariIni]);

  const enrichedBatches = useMemo(() => {
    return db.batch_obat
      .map((b) => {
        const obat = db.obat.find((o) => o.id_obat === b.id_obat);
        const statusExp = klasifikasiKedaluwarsa(b.tanggal_kedaluwarsa, hariIni);
        const hariTersisa = selisihHari(b.tanggal_kedaluwarsa, hariIni);
        const stokLayakObat = obat
          ? hitungStokLayakFEFO(db.batch_obat, obat.id_obat, hariIni)
          : 0;
        const isLowStock = obat ? stokLayakObat <= obat.stok_minimum : false;
        return {
          batch: b,
          obat,
          statusExp,
          hariTersisa,
          isLowStock,
        };
      })
      .filter((row) =>
        filterBatchStatus === 'semua' ? true : row.statusExp === filterBatchStatus
      )
      .sort((a, b) =>
        a.batch.tanggal_kedaluwarsa.localeCompare(b.batch.tanggal_kedaluwarsa)
      );
  }, [db.batch_obat, db.obat, hariIni, filterBatchStatus]);

  const filteredMutasi = useMemo(() => {
    return db.mutasi_stok.filter((m) => {
      if (filterMutasiObat !== 'semua' && String(m.id_obat) !== filterMutasiObat) {
        return false;
      }
      if (filterMutasiJenis !== 'semua' && m.jenis !== filterMutasiJenis) {
        return false;
      }
      return true;
    });
  }, [db.mutasi_stok, filterMutasiObat, filterMutasiJenis]);

  const selectedOpnameBatch = useMemo(
    () => db.batch_obat.find((b) => b.id_batch === opnameBatchId) ?? db.batch_obat[0],
    [db.batch_obat, opnameBatchId]
  );

  const selisihOpname = useMemo(() => {
    const fisik = Number(stokFisik);
    if (!selectedOpnameBatch || !Number.isFinite(fisik)) return 0;
    return Math.floor(fisik) - selectedOpnameBatch.stok;
  }, [selectedOpnameBatch, stokFisik]);

  const handleOpnameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOpnameBatch) return;
    setOpnameError(null);
    const res = simpanStockOpname({
      id_batch: selectedOpnameBatch.id_batch,
      stok_fisik: Number(stokFisik) || 0,
      keterangan: opnameCatatan,
    });
    if (!res.ok) {
      setOpnameError(res.message);
      return;
    }
    setOpnameCatatan('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Monitoring Stok FEFO, Kartu Stok & Stock Opname
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pantau kedaluwarsa per batch secara real-time. Batch kedaluwarsa otomatis diblokir
          dari katalog pelanggan dan kasir POS.
        </p>
      </div>

      {/* 3 Alert Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-red-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-red-700">
              Batch Kedaluwarsa (Diblokir Jual)
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-red-700 tabular-nums">
              {batchSummary.expired}
            </p>
          </div>
          <PackageX className="h-7 w-7 text-red-500" />
        </div>

        <div className="bg-white rounded-xl border border-amber-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-amber-800">
              Hampir Kedaluwarsa (≤ 90 Hari)
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">
              {batchSummary.expiringSoon}
            </p>
          </div>
          <Clock className="h-7 w-7 text-amber-500" />
        </div>

        <div className="bg-white rounded-xl border border-orange-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-orange-800">
              Obat Stok Rendah (≤ Minimum)
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-orange-700 tabular-nums">
              {batchSummary.lowStock}
            </p>
          </div>
          <AlertCircle className="h-7 w-7 text-orange-500" />
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('batch')}
            aria-pressed={activeTab === 'batch'}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
              activeTab === 'batch'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Monitoring Batch ({db.batch_obat.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('kartu_stok')}
            aria-pressed={activeTab === 'kartu_stok'}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
              activeTab === 'kartu_stok'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Kartu Stok ({db.mutasi_stok.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('opname')}
            aria-pressed={activeTab === 'opname'}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
              activeTab === 'opname'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Stock Opname
          </button>
        </div>

        {activeTab === 'batch' && (
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'semua', label: 'Semua' },
                { id: 'kedaluwarsa', label: 'Kedaluwarsa' },
                { id: 'hampir_kedaluwarsa', label: '≤ 90 Hari' },
                { id: 'aman', label: 'Aman' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterBatchStatus(f.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                  filterBatchStatus === f.id
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tab 1: Batch Monitoring Table */}
      {activeTab === 'batch' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">Obat</th>
                  <th className="py-3 px-3 font-semibold">Nomor Batch</th>
                  <th className="py-3 px-3 font-semibold">Tanggal Kedaluwarsa</th>
                  <th className="py-3 px-3 font-semibold text-right">Stok Batch</th>
                  <th className="py-3 px-3 font-semibold">Status FEFO</th>
                  <th className="py-3 px-4 font-semibold text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {enrichedBatches.map(({ batch, obat, statusExp, hariTersisa, isLowStock }) => {
                  const rowBg =
                    statusExp === 'kedaluwarsa'
                      ? 'bg-red-50/70'
                      : statusExp === 'hampir_kedaluwarsa'
                      ? 'bg-amber-50/60'
                      : isLowStock
                      ? 'bg-orange-50/50'
                      : 'hover:bg-slate-50';

                  return (
                    <tr key={batch.id_batch} className={rowBg}>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">
                          {obat?.nama ?? `Obat #${batch.id_obat}`}
                        </p>
                        <p className="text-xs text-slate-500">
                          {obat?.kode} · {obat?.kategori}
                          {isLowStock && (
                            <span className="ml-1.5 font-semibold text-orange-700">
                              · Stok Rendah
                            </span>
                          )}
                        </p>
                      </td>
                      <td className="py-3 px-3 font-mono text-xs font-semibold text-slate-800">
                        {batch.nomor_batch}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs tabular-nums">
                        <p className="font-semibold text-slate-900">
                          {formatTanggalID(batch.tanggal_kedaluwarsa)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {hariTersisa <= 0
                            ? `Lewat ${Math.abs(hariTersisa)} hari`
                            : `${hariTersisa} hari lagi`}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-slate-900">
                        {batch.stok} {obat?.satuan ?? ''}
                      </td>
                      <td className="py-3 px-3 text-xs font-semibold">
                        {statusExp === 'kedaluwarsa' ? (
                          <span className="text-red-700">Kedaluwarsa (Diblokir Jual)</span>
                        ) : statusExp === 'hampir_kedaluwarsa' ? (
                          <span className="text-amber-800">Hampir ED (≤ 90 Hari)</span>
                        ) : (
                          <span className="text-emerald-700">Layak Jual (Aktif)</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isLowStock && obat ? (
                          <button
                            type="button"
                            onClick={() => {
                              window.sessionStorage.setItem(
                                'airlangga_prefill_po_obat',
                                String(obat.id_obat)
                              );
                              setActiveMenu('pembelian_po');
                            }}
                            className="text-xs font-semibold text-orange-700 hover:underline mr-3"
                          >
                            Buat PO
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => {
                            setOpnameBatchId(batch.id_batch);
                            setStokFisik(String(batch.stok));
                            setActiveTab('opname');
                          }}
                          className="text-xs font-semibold text-[#0F766E] hover:underline"
                        >
                          Opname
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Kartu Stok (MutasiStok) */}
      {activeTab === 'kartu_stok' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="filter-mutasi-obat" className="block text-xs font-semibold text-slate-700 mb-1">
                Filter Obat
              </label>
              <select
                id="filter-mutasi-obat"
                value={filterMutasiObat}
                onChange={(e) => setFilterMutasiObat(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="semua">Semua Obat</option>
                {db.obat.map((o) => (
                  <option key={o.id_obat} value={String(o.id_obat)}>
                    {o.kode} - {o.nama}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="filter-mutasi-jenis" className="block text-xs font-semibold text-slate-700 mb-1">
                Jenis Mutasi
              </label>
              <select
                id="filter-mutasi-jenis"
                value={filterMutasiJenis}
                onChange={(e) => setFilterMutasiJenis(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="semua">Semua Jenis</option>
                <option value="masuk">Masuk (Pembelian PO)</option>
                <option value="keluar">Keluar (POS / Online FEFO)</option>
                <option value="retur">Retur ke PBF</option>
                <option value="opname">Penyesuaian Stock Opname</option>
              </select>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Waktu</th>
                    <th className="py-3 px-3 font-semibold">Obat</th>
                    <th className="py-3 px-3 font-semibold">Batch</th>
                    <th className="py-3 px-3 font-semibold">Jenis</th>
                    <th className="py-3 px-3 font-semibold text-right">Perubahan</th>
                    <th className="py-3 px-3 font-semibold text-right">Saldo Akhir</th>
                    <th className="py-3 px-4 font-semibold">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMutasi.map((m) => {
                    const obat = db.obat.find((o) => o.id_obat === m.id_obat);
                    return (
                      <tr key={m.id_mutasi} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 text-xs font-mono text-slate-600 whitespace-nowrap">
                          {formatTanggalWaktuID(m.tanggal)}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">
                          {obat?.nama ?? `Obat #${m.id_obat}`}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-xs text-slate-700">
                          {m.nomor_batch}
                        </td>
                        <td className="py-2.5 px-3 text-xs font-semibold capitalize text-slate-700">
                          {m.jenis}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono font-bold tabular-nums ${
                            m.perubahan >= 0 ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {m.perubahan > 0 ? `+${m.perubahan}` : m.perubahan}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                          {m.saldo_akhir}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600">
                          {m.keterangan}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Stock Opname Form */}
      {activeTab === 'opname' && (
        <div className="max-w-xl bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <ClipboardList className="h-5 w-5 text-[#0F766E]" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Form Stock Opname Fisik
              </h2>
              <p className="text-xs text-slate-500">
                Bandingkan stok sistem dengan hasil hitung fisik rak gudang. Selisih tercatat
                otomatis pada Kartu Stok.
              </p>
            </div>
          </div>

          <form onSubmit={handleOpnameSubmit} className="space-y-4">
            <div>
              <label htmlFor="opname-batch" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Pilih Batch Obat
              </label>
              <select
                id="opname-batch"
                value={selectedOpnameBatch?.id_batch ?? ''}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  setOpnameBatchId(id);
                  const found = db.batch_obat.find((b) => b.id_batch === id);
                  if (found) setStokFisik(String(found.stok));
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {db.batch_obat.map((b) => {
                  const obat = db.obat.find((o) => o.id_obat === b.id_obat);
                  return (
                    <option key={b.id_batch} value={b.id_batch}>
                      {obat?.nama ?? 'Obat'} - Batch {b.nomor_batch} (ED:{' '}
                      {formatTanggalID(b.tanggal_kedaluwarsa)}) · Sistem: {b.stok}
                    </option>
                  );
                })}
              </select>
            </div>

            {selectedOpnameBatch && (
              <div className="grid grid-cols-3 gap-3 rounded-lg bg-slate-50 border border-slate-200 p-3.5 text-center">
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Stok Sistem</p>
                  <p className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {selectedOpnameBatch.stok}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Stok Fisik</p>
                  <p className="mt-0.5 font-mono text-lg font-bold text-[#0F766E] tabular-nums">
                    {Number(stokFisik) || 0}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Selisih (Varian)</p>
                  <p
                    className={`mt-0.5 font-mono text-lg font-bold tabular-nums ${
                      selisihOpname === 0
                        ? 'text-slate-700'
                        : selisihOpname > 0
                        ? 'text-emerald-700'
                        : 'text-red-700'
                    }`}
                  >
                    {selisihOpname > 0 ? `+${selisihOpname}` : selisihOpname}
                  </p>
                </div>
              </div>
            )}

            <div>
              <label htmlFor="opname-fisik" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Jumlah Stok Fisik Hasil Hitung
              </label>
              <input
                id="opname-fisik"
                type="number"
                min={0}
                required
                value={stokFisik}
                onChange={(e) => setStokFisik(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
              />
            </div>

            <div>
              <label htmlFor="opname-ket" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Catatan Penyesuaian
              </label>
              <input
                id="opname-ket"
                type="text"
                value={opnameCatatan}
                onChange={(e) => setOpnameCatatan(e.target.value)}
                placeholder="Contoh: Pemeriksaan berkala akhir bulan, 1 strip rusak."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
              />
            </div>

            {opnameError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {opnameError}
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59] transition-colors"
            >
              Simpan Hasil Stock Opname
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
