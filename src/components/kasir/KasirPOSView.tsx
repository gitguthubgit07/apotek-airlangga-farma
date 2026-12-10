import React, { useMemo, useState } from 'react';
import {
  Minus,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useApotek, type StrukPOSData } from '../../context/ApotekContext';
import type { Pembayaran } from '../../types/apotek';
import { getBatchTerdekatFEFO, hitungStokLayakFEFO } from '../../services/fefoService';
import {
  formatRupiah,
  formatTanggalID,
  formatTanggalWaktuID,
  getHariIniISO,
  labelGolongan,
} from '../../utils/format';

interface PosCartItem {
  id_obat: number;
  jumlah: number;
}

export const KasirPOSView: React.FC = () => {
  const { db, prosesTransaksiPOS } = useApotek();

  const [search, setSearch] = useState('');
  const [posCart, setPosCart] = useState<PosCartItem[]>([]);
  const [metode, setMetode] = useState<Pembayaran['metode']>('tunai');
  const [idPelanggan, setIdPelanggan] = useState<string>('');
  const [jumlahBayarInput, setJumlahBayarInput] = useState<string>('');
  const [posError, setPosError] = useState<string | null>(null);
  const [strukAktif, setStrukAktif] = useState<StrukPOSData | null>(null);

  const hariIni = getHariIniISO();

  const obatList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.obat.filter((o) => {
      if (!q) return true;
      return (
        o.nama.toLowerCase().includes(q) ||
        o.kode.toLowerCase().includes(q) ||
        o.kategori.toLowerCase().includes(q)
      );
    });
  }, [db.obat, search]);

  const resolvedCart = useMemo(() => {
    return posCart
      .map((item) => {
        const obat = db.obat.find((o) => o.id_obat === item.id_obat);
        return obat ? { obat, jumlah: item.jumlah } : null;
      })
      .filter((x): x is { obat: NonNullable<typeof x>['obat']; jumlah: number } => x !== null);
  }, [posCart, db.obat]);

  const totalBelanja = useMemo(
    () => resolvedCart.reduce((sum, i) => sum + i.obat.harga_jual * i.jumlah, 0),
    [resolvedCart]
  );

  const nominalBayar =
    metode === 'tunai' ? Number(jumlahBayarInput) || 0 : totalBelanja;
  const kembalian = Math.max(0, nominalBayar - totalBelanja);

  const addItem = (idObat: number, delta = 1) => {
    const stokMax = hitungStokLayakFEFO(db.batch_obat, idObat, hariIni);
    setPosCart((prev) => {
      const existing = prev.find((i) => i.id_obat === idObat);
      if (!existing) {
        if (delta <= 0 || stokMax <= 0) return prev;
        return [...prev, { id_obat: idObat, jumlah: Math.min(delta, stokMax) }];
      }
      const next = existing.jumlah + delta;
      if (next <= 0) return prev.filter((i) => i.id_obat !== idObat);
      return prev.map((i) =>
        i.id_obat === idObat ? { ...i, jumlah: Math.min(next, stokMax) } : i
      );
    });
    setPosError(null);
  };

  const setItemQty = (idObat: number, qty: number) => {
    const stokMax = hitungStokLayakFEFO(db.batch_obat, idObat, hariIni);
    if (qty <= 0) {
      setPosCart((prev) => prev.filter((i) => i.id_obat !== idObat));
      return;
    }
    setPosCart((prev) =>
      prev.map((i) =>
        i.id_obat === idObat ? { ...i, jumlah: Math.min(qty, stokMax) } : i
      )
    );
  };

  const handleCheckoutPOS = (e: React.FormEvent) => {
    e.preventDefault();
    setPosError(null);
    const res = prosesTransaksiPOS({
      items: posCart,
      metode,
      jumlahBayar: nominalBayar,
      idPelanggan: idPelanggan ? Number(idPelanggan) : null,
    });
    if (!res.ok) {
      setPosError(res.message);
      return;
    }
    if (res.struk) {
      setStrukAktif(res.struk);
    }
    setPosCart([]);
    setJumlahBayarInput('');
  };

  const handleOpenHistoryStruk = (idPenjualan: number) => {
    const penj = db.penjualan.find((p) => p.id_penjualan === idPenjualan);
    const pemb = db.pembayaran.find((pb) => pb.id_penjualan === idPenjualan);
    if (!penj || !pemb) return;
    const kasir = db.staf.find((s) => s.id_staf === penj.id_kasir);
    const pel = penj.id_pelanggan
      ? db.pelanggan.find((p) => p.id_pelanggan === penj.id_pelanggan)
      : null;
    const details = db.detail_penjualan.filter((d) => d.id_penjualan === idPenjualan);

    const items = details.map((d) => {
      const batch = db.batch_obat.find((b) => b.id_batch === d.id_batch);
      const obat = batch ? db.obat.find((o) => o.id_obat === batch.id_obat) : null;
      return {
        nama_obat: obat?.nama ?? `Batch #${d.id_batch}`,
        satuan: obat?.satuan ?? 'Unit',
        nomor_batch: batch?.nomor_batch ?? '-',
        tanggal_kedaluwarsa: batch?.tanggal_kedaluwarsa ?? '-',
        jumlah: d.jumlah,
        harga_jual: d.harga_jual,
        subtotal: d.jumlah * d.harga_jual,
      };
    });

    setStrukAktif({
      penjualan: penj,
      pembayaran: pemb,
      kasirNama: kasir?.nama ?? 'Kasir Apotek',
      pelangganNama: pel?.nama ?? 'Pelanggan Umum (Walk-in)',
      jumlahBayar: pemb.jumlah,
      kembalian: 0,
      items,
    });
  };

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Kasir POS: Penjualan Langsung (FEFO)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pemotongan stok otomatis mendahulukan batch dengan tanggal kedaluwarsa terdekat
          dan memblokir batch kedaluwarsa.
        </p>
      </div>

      {/* Split-Screen POS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start print:hidden">
        {/* Left: Medicine Picker */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Cari obat untuk POS"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ketik kode atau nama obat..."
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Obat</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Stok Layak</th>
                  <th className="py-2.5 px-3 font-semibold">ED Terdekat</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Harga</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {obatList.map((obat) => {
                  const stokLayak = hitungStokLayakFEFO(db.batch_obat, obat.id_obat, hariIni);
                  const batchTerdekat = getBatchTerdekatFEFO(
                    db.batch_obat,
                    obat.id_obat,
                    hariIni
                  );
                  return (
                    <tr key={obat.id_obat} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{obat.nama}</p>
                        <p className="text-xs text-slate-500">
                          <span className="font-mono">{obat.kode}</span> ·{' '}
                          {labelGolongan(obat.golongan)}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        <span
                          className={`font-semibold ${
                            stokLayak <= obat.stok_minimum
                              ? 'text-amber-700'
                              : 'text-slate-900'
                          }`}
                        >
                          {stokLayak}
                        </span>{' '}
                        <span className="text-xs text-slate-500">{obat.satuan}</span>
                      </td>
                      <td className="py-3 px-3 font-mono text-xs tabular-nums text-slate-600">
                        {batchTerdekat ? (
                          <div>
                            <p className="font-medium text-slate-800">
                              {formatTanggalID(batchTerdekat.tanggal_kedaluwarsa)}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {batchTerdekat.nomor_batch}
                            </p>
                          </div>
                        ) : (
                          <span className="text-red-600 font-sans font-semibold">Habis</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(obat.harga_jual)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={stokLayak <= 0}
                          onClick={() => addItem(obat.id_obat, 1)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#115E59] disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Pilih</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: POS Cart & Payment */}
        <form
          onSubmit={handleCheckoutPOS}
          className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">Keranjang Kasir</h2>
            {posCart.length > 0 && (
              <button
                type="button"
                onClick={() => setPosCart([])}
                className="text-xs font-semibold text-red-600 hover:underline"
              >
                Kosongkan
              </button>
            )}
          </div>

          {resolvedCart.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Pilih obat di tabel sebelah kiri untuk menambahkan ke transaksi.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
              {resolvedCart.map(({ obat, jumlah }) => {
                const stokMax = hitungStokLayakFEFO(db.batch_obat, obat.id_obat, hariIni);
                return (
                  <div
                    key={obat.id_obat}
                    className="py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {obat.nama}
                      </p>
                      <p className="font-mono text-xs text-slate-500 tabular-nums">
                        {formatRupiah(obat.harga_jual)} / {obat.satuan}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Kurangi ${obat.nama}`}
                          onClick={() => addItem(obat.id_obat, -1)}
                          className="h-7 w-7 inline-flex items-center justify-center rounded border border-slate-200 text-slate-700 hover:bg-slate-100"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={stokMax}
                          aria-label={`Jumlah ${obat.nama}`}
                          value={jumlah}
                          onChange={(e) =>
                            setItemQty(obat.id_obat, Number(e.target.value) || 0)
                          }
                          className="w-12 rounded border border-slate-300 py-1 text-center font-mono text-xs font-semibold tabular-nums"
                        />
                        <button
                          type="button"
                          aria-label={`Tambah ${obat.nama}`}
                          disabled={jumlah >= stokMax}
                          onClick={() => addItem(obat.id_obat, 1)}
                          className="h-7 w-7 inline-flex items-center justify-center rounded bg-[#0F766E] text-white hover:bg-[#115E59] disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        aria-label={`Hapus ${obat.nama}`}
                        onClick={() => setItemQty(obat.id_obat, 0)}
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Customer & Payment Method */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <div>
              <label
                htmlFor="pos-pelanggan"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Pelanggan (Opsional)
              </label>
              <select
                id="pos-pelanggan"
                value={idPelanggan}
                onChange={(e) => setIdPelanggan(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="">Pelanggan Umum (Walk-in)</option>
                {db.pelanggan.map((p) => (
                  <option key={p.id_pelanggan} value={p.id_pelanggan}>
                    {p.nama} ({p.telepon})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-700 mb-1.5">
                Metode Pembayaran
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {(['tunai', 'qris', 'transfer', 'ewallet'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMetode(m)}
                    aria-pressed={metode === m}
                    className={`py-2 text-xs font-semibold rounded-lg border uppercase transition-colors ${
                      metode === m
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {metode === 'tunai' && (
              <div className="space-y-2">
                <label
                  htmlFor="pos-jumlah-bayar"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Jumlah Uang Tunai Diterima (Rp)
                </label>
                <input
                  id="pos-jumlah-bayar"
                  type="number"
                  min={0}
                  step={500}
                  value={jumlahBayarInput}
                  onChange={(e) => setJumlahBayarInput(e.target.value)}
                  placeholder={totalBelanja > 0 ? String(totalBelanja) : '0'}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                />
                {totalBelanja > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {[totalBelanja, 50000, 100000, 200000].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setJumlahBayarInput(String(val))}
                        className="px-2.5 py-1 rounded border border-slate-200 bg-slate-50 font-mono text-xs text-slate-700 hover:bg-slate-100 tabular-nums"
                      >
                        {val === totalBelanja ? 'Uang Pas' : formatRupiah(val)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Totals */}
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Total Tagihan</span>
              <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                {formatRupiah(totalBelanja)}
              </span>
            </div>
            {metode === 'tunai' && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">Kembalian</span>
                <span className="font-mono font-bold text-[#0F766E] tabular-nums">
                  {formatRupiah(kembalian)}
                </span>
              </div>
            )}
          </div>

          {posError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700"
            >
              {posError}
            </div>
          )}

          <button
            type="submit"
            disabled={resolvedCart.length === 0}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59] transition-colors disabled:bg-slate-200 disabled:text-slate-500"
          >
            <Receipt className="h-4 w-4" />
            <span>Bayar & Cetak Struk (FEFO)</span>
          </button>
        </form>
      </div>

      {/* Recent POS Transactions */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden print:hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-sm font-bold text-slate-900">
            Riwayat Transaksi POS Terbaru ({db.penjualan.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-2.5 px-4 font-semibold">No. Transaksi</th>
                <th className="py-2.5 px-3 font-semibold">Waktu</th>
                <th className="py-2.5 px-3 font-semibold">Pelanggan</th>
                <th className="py-2.5 px-3 font-semibold">Metode</th>
                <th className="py-2.5 px-3 font-semibold text-right">Total</th>
                <th className="py-2.5 px-4 font-semibold text-right">Struk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.penjualan.slice(0, 8).map((p) => {
                const pel = p.id_pelanggan
                  ? db.pelanggan.find((c) => c.id_pelanggan === p.id_pelanggan)?.nama
                  : 'Walk-in';
                const pemb = db.pembayaran.find((pb) => pb.id_penjualan === p.id_penjualan);
                return (
                  <tr key={p.id_penjualan} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">
                      POS-#{p.id_penjualan}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">
                      {formatTanggalWaktuID(p.tanggal)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{pel}</td>
                    <td className="py-2.5 px-3 text-xs font-semibold uppercase text-slate-700">
                      {pemb?.metode ?? '-'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(p.total)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenHistoryStruk(p.id_penjualan)}
                        className="text-xs font-semibold text-[#0F766E] hover:underline"
                      >
                        Lihat Struk
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Printable Receipt Modal */}
      {strukAktif && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 print:static print:bg-white print:p-0"
          role="dialog"
          aria-modal="true"
          aria-labelledby="struk-title"
        >
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden print:border-0 print:shadow-none print:max-w-none">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 print:hidden">
              <h2 id="struk-title" className="text-sm font-bold text-slate-900">
                Struk Transaksi POS (Batch FEFO)
              </h2>
              <button
                type="button"
                onClick={() => setStrukAktif(null)}
                aria-label="Tutup struk transaksi"
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="text-center border-b border-dashed border-slate-300 pb-3">
                <p className="text-base font-bold text-slate-900">APOTEK AIRLANGGA FARMA</p>
                <p className="text-slate-600">
                  Jl. Dharmawangsa No. 48, Gubeng, Surabaya
                </p>
                <p className="text-slate-500">SIA: 503/APTK/436.7.2/2025 · Telp. (031) 502-8814</p>
              </div>

              <div className="space-y-1 text-slate-700 border-b border-dashed border-slate-300 pb-3">
                <div className="flex justify-between">
                  <span>No. Transaksi</span>
                  <span className="font-mono font-bold text-slate-900">
                    POS-#{strukAktif.penjualan.id_penjualan}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Tanggal</span>
                  <span className="font-mono">
                    {formatTanggalWaktuID(strukAktif.penjualan.tanggal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Kasir</span>
                  <span>{strukAktif.kasirNama}</span>
                </div>
                <div className="flex justify-between">
                  <span>Pelanggan</span>
                  <span>{strukAktif.pelangganNama}</span>
                </div>
              </div>

              <div className="space-y-2.5 border-b border-dashed border-slate-300 pb-3">
                {strukAktif.items.map((item, idx) => (
                  <div key={`${item.nomor_batch}-${idx}`} className="space-y-0.5">
                    <div className="flex justify-between font-semibold text-slate-900">
                      <span>{item.nama_obat}</span>
                      <span className="font-mono tabular-nums">
                        {formatRupiah(item.subtotal)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-600 font-mono">
                      <span>
                        Batch: {item.nomor_batch} · ED: {formatTanggalID(item.tanggal_kedaluwarsa)}
                      </span>
                      <span className="tabular-nums">
                        {item.jumlah} x {formatRupiah(item.harga_jual)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-sm font-bold text-slate-900">
                  <span>TOTAL</span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(strukAktif.penjualan.total)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Bayar ({strukAktif.pembayaran.metode.toUpperCase()})</span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(strukAktif.jumlahBayar)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-700 font-semibold">
                  <span>Kembalian</span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(strukAktif.kembalian)}
                  </span>
                </div>
              </div>

              <p className="text-center text-[11px] text-slate-500 pt-2">
                Terima kasih atas kepercayaan Anda. Semoga lekas sembuh.
              </p>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2 print:hidden">
              <button
                type="button"
                onClick={() => setStrukAktif(null)}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59]"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Cetak Struk</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
