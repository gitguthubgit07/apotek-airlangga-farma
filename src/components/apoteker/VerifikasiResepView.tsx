import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  X,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApotek } from '../../context/ApotekContext';
import { hitungStokLayakFEFO } from '../../services/fefoService';
import {
  formatRupiah,
  formatTanggalWaktuID,
  getHariIniISO,
  labelGolongan,
} from '../../utils/format';

export const VerifikasiResepView: React.FC = () => {
  const { db, verifikasiResepApoteker } = useApotek();

  const [selectedResepId, setSelectedResepId] = useState<number | null>(() => {
    const firstPending = db.resep.find((r) => r.status === 'menunggu');
    return firstPending?.id_resep ?? db.resep[0]?.id_resep ?? null;
  });
  const [zoom, setZoom] = useState(1);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [catatan, setCatatan] = useState('');
  const [adjustMode, setAdjustMode] = useState(false);
  const [adjustedQty, setAdjustedQty] = useState<Record<number, number>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const hariIni = getHariIniISO();

  const antreanMenunggu = useMemo(
    () =>
      db.resep
        .filter((r) => r.status === 'menunggu')
        .sort((a, b) => a.waktu_unggah.localeCompare(b.waktu_unggah)),
    [db.resep]
  );

  const riwayatSelesai = useMemo(
    () =>
      db.resep
        .filter((r) => r.status !== 'menunggu')
        .sort((a, b) => b.id_resep - a.id_resep),
    [db.resep]
  );

  const activeResep = useMemo(() => {
    return (
      db.resep.find((r) => r.id_resep === selectedResepId) ??
      antreanMenunggu[0] ??
      riwayatSelesai[0] ??
      null
    );
  }, [db.resep, selectedResepId, antreanMenunggu, riwayatSelesai]);

  const activePesanan = useMemo(() => {
    if (!activeResep) return null;
    return db.pesanan.find((p) => p.id_resep === activeResep.id_resep) ?? null;
  }, [db.pesanan, activeResep]);

  const activeDetails = useMemo(() => {
    if (!activePesanan) return [];
    return db.detail_pesanan.filter((d) => d.id_pesanan === activePesanan.id_pesanan);
  }, [db.detail_pesanan, activePesanan]);

  const activePelanggan = useMemo(() => {
    if (!activeResep) return null;
    return (
      db.pelanggan.find((p) => p.id_pelanggan === activeResep.id_pelanggan) ?? null
    );
  }, [db.pelanggan, activeResep]);

  const handleSelectResep = (idResep: number) => {
    setSelectedResepId(idResep);
    setZoom(1);
    setAdjustMode(false);
    setAdjustedQty({});
    setCatatan('');
    setFormError(null);
  };

  const handleEnterAdjustMode = () => {
    const map: Record<number, number> = {};
    for (const d of activeDetails) {
      map[d.id_detail_pesan] = d.jumlah;
    }
    setAdjustedQty(map);
    setAdjustMode(true);
    setFormError(null);
  };

  const handleAction = (keputusan: 'disetujui' | 'disesuaikan' | 'ditolak') => {
    if (!activeResep) return;
    setFormError(null);
    const res = verifikasiResepApoteker({
      idResep: activeResep.id_resep,
      keputusan,
      catatan,
      penyesuaianJumlah: keputusan === 'disesuaikan' ? adjustedQty : undefined,
    });
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    setCatatan('');
    setAdjustMode(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Verifikasi Resep Dokter (Apoteker)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Periksa keabsahan resep, kesesuaian dosis Obat Keras, dan ketersediaan stok sebelum
          membuka akses pembayaran pelanggan.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Queue List */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Antrean Menunggu ({antreanMenunggu.length})
              </h2>
            </div>

            {antreanMenunggu.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Tidak ada resep yang menunggu verifikasi saat ini.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {antreanMenunggu.map((r) => {
                  const pel = db.pelanggan.find((p) => p.id_pelanggan === r.id_pelanggan);
                  const pes = db.pesanan.find((p) => p.id_resep === r.id_resep);
                  const isSelected = activeResep?.id_resep === r.id_resep;
                  return (
                    <li key={r.id_resep}>
                      <button
                        type="button"
                        onClick={() => handleSelectResep(r.id_resep)}
                        className={`w-full text-left px-4 py-3.5 transition-colors ${
                          isSelected ? 'bg-[#0F766E]/10' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-slate-900">
                            Resep #{r.id_resep}
                          </span>
                          <span className="text-xs font-semibold text-amber-700">
                            Menunggu
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-slate-900 truncate">
                          {pel?.nama ?? 'Pelanggan'}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 flex items-center justify-between">
                          <span>{formatTanggalWaktuID(r.waktu_unggah)}</span>
                          {pes && (
                            <span className="font-mono font-semibold text-slate-700 tabular-nums">
                              {formatRupiah(pes.total)}
                            </span>
                          )}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* History List */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200">
              <h2 className="text-sm font-bold text-slate-900">
                Riwayat Terverifikasi ({riwayatSelesai.length})
              </h2>
            </div>
            {riwayatSelesai.length === 0 ? (
              <div className="p-5 text-center text-xs text-slate-500">
                Belum ada riwayat verifikasi.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {riwayatSelesai.map((r) => {
                  const pel = db.pelanggan.find((p) => p.id_pelanggan === r.id_pelanggan);
                  const isSelected = activeResep?.id_resep === r.id_resep;
                  return (
                    <li key={r.id_resep}>
                      <button
                        type="button"
                        onClick={() => handleSelectResep(r.id_resep)}
                        className={`w-full text-left px-4 py-3 transition-colors ${
                          isSelected ? 'bg-[#0F766E]/10' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-slate-900">
                            Resep #{r.id_resep}
                          </span>
                          <span
                            className={`text-xs font-semibold capitalize ${
                              r.status === 'ditolak'
                                ? 'text-red-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {r.status}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs font-medium text-slate-700 truncate">
                          {pel?.nama ?? 'Pelanggan'}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Right: Inspection Workspace */}
        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-6">
          {!activeResep ? (
            <div className="py-16 text-center space-y-2">
              <ClipboardCheck className="h-9 w-9 text-slate-300 mx-auto" />
              <p className="text-base font-semibold text-slate-800">
                Belum ada resep untuk diperiksa
              </p>
              <p className="text-sm text-slate-500">
                Resep baru dari pesanan Obat Keras pelanggan akan muncul otomatis di antrean.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Top Info */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Resep #{activeResep.id_resep} - {activePelanggan?.nama ?? 'Pelanggan'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Diunggah: {formatTanggalWaktuID(activeResep.waktu_unggah)} · Telp:{' '}
                    {activePelanggan?.telepon ?? '-'}
                  </p>
                </div>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-md border capitalize ${
                    activeResep.status === 'menunggu'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : activeResep.status === 'ditolak'
                      ? 'bg-red-50 text-red-800 border-red-200'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  }`}
                >
                  Status: {activeResep.status}
                </span>
              </div>

              {/* Zoomable Prescription Image */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-700">
                    Pratinjau Dokumen Resep Dokter
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
                      aria-label="Perkecil gambar resep"
                      className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
                    >
                      <ZoomOut className="h-4 w-4" />
                    </button>
                    <span className="font-mono text-xs text-slate-600 w-12 text-center tabular-nums">
                      {Math.round(zoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.min(2.25, +(z + 0.25).toFixed(2)))}
                      aria-label="Perbesar gambar resep"
                      className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
                    >
                      <ZoomIn className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsLightboxOpen(true)}
                      className="ml-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Layar Penuh
                    </button>
                  </div>
                </div>

                <div className="overflow-auto max-h-80 rounded-lg border border-slate-200 bg-slate-50 p-3 flex justify-center">
                  <img
                    src={activeResep.file_resep}
                    alt={`Foto resep dokter untuk Resep #${activeResep.id_resep}`}
                    style={{
                      transform: `scale(${zoom})`,
                      transformOrigin: 'top center',
                    }}
                    className="max-w-full rounded transition-transform duration-150"
                  />
                </div>
              </div>

              {/* Ordered Items Table */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700">
                  Rincian Obat Dipesan (Pesanan #{activePesanan?.id_pesanan ?? '-'})
                </p>
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Nama Obat</th>
                        <th className="py-2.5 px-3 font-semibold">Golongan</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Stok FEFO</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Jumlah</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeDetails.map((d) => {
                        const obat = db.obat.find((o) => o.id_obat === d.id_obat);
                        const stok = hitungStokLayakFEFO(db.batch_obat, d.id_obat, hariIni);
                        const qtyTampil = adjustMode
                          ? adjustedQty[d.id_detail_pesan] ?? d.jumlah
                          : d.jumlah;
                        return (
                          <tr key={d.id_detail_pesan}>
                            <td className="py-2.5 px-3 font-medium text-slate-900">
                              {obat?.nama ?? `Obat #${d.id_obat}`}
                            </td>
                            <td className="py-2.5 px-3 text-xs text-slate-600">
                              {obat ? labelGolongan(obat.golongan) : '-'}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                              {stok} {obat?.satuan ?? ''}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                              {adjustMode ? (
                                <input
                                  type="number"
                                  min={1}
                                  max={Math.max(1, stok)}
                                  aria-label={`Sesuaikan jumlah ${obat?.nama ?? ''}`}
                                  value={qtyTampil}
                                  onChange={(e) =>
                                    setAdjustedQty((prev) => ({
                                      ...prev,
                                      [d.id_detail_pesan]: Math.max(
                                        1,
                                        Number(e.target.value) || 1
                                      ),
                                    }))
                                  }
                                  className="w-20 rounded border border-slate-300 px-2 py-1 text-right font-mono text-sm"
                                />
                              ) : (
                                `${d.jumlah} ${obat?.satuan ?? ''}`
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                              {formatRupiah(qtyTampil * d.harga_saat_pesan)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Pharmacist Decision Controls */}
              {activeResep.status === 'menunggu' ? (
                <div className="space-y-4 pt-2 border-t border-slate-100">
                  <div>
                    <label
                      htmlFor="catatan-apoteker"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Catatan Klinis Apoteker (wajib diisi jika menolak resep)
                    </label>
                    <textarea
                      id="catatan-apoteker"
                      rows={2}
                      value={catatan}
                      onChange={(e) => setCatatan(e.target.value)}
                      placeholder="Contoh: Dosis sesuai resep dr. Hendra. Minum 3x sehari sesudah makan hingga habis."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                    />
                  </div>

                  {formError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700"
                    >
                      {formError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5">
                    {!adjustMode ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleAction('disetujui')}
                          className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59] transition-colors"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>Setujui Resep</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleEnterAdjustMode}
                          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                        >
                          <Edit3 className="h-4 w-4" />
                          <span>Sesuaikan Jumlah</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleAction('ditolak')}
                          className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 transition-colors"
                        >
                          <XCircle className="h-4 w-4" />
                          <span>Tolak Resep</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleAction('disesuaikan')}
                          className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59] transition-colors"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>Simpan Penyesuaian & Buka Pembayaran</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setAdjustMode(false)}
                          className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Batal
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-xs text-slate-700 space-y-1">
                  <p className="font-semibold text-slate-900">
                    Hasil Verifikasi ({activeResep.status})
                  </p>
                  <p>
                    Waktu Verifikasi:{' '}
                    {activeResep.waktu_verifikasi
                      ? formatTanggalWaktuID(activeResep.waktu_verifikasi)
                      : '-'}
                  </p>
                  <p>Catatan: {activeResep.catatan || '-'}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Lightbox */}
      {isLightboxOpen && activeResep && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Tampilan penuh gambar resep"
        >
          <div className="relative max-w-4xl w-full bg-white rounded-xl p-4">
            <button
              type="button"
              onClick={() => setIsLightboxOpen(false)}
              aria-label="Tutup pratinjau layar penuh"
              className="absolute top-3 right-3 p-2 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={activeResep.file_resep}
              alt={`Dokumen Resep #${activeResep.id_resep}`}
              className="w-full max-h-[82vh] object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};
