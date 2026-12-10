import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApotek } from '../../context/ApotekContext';
import { formatRupiah, formatTanggalID, getHariIniISO } from '../../utils/format';

type PeriodeFilter = 'harian' | 'bulanan' | 'semua';

function isWithinPeriode(isoDateTime: string, periode: PeriodeFilter, hariIniISO: string): boolean {
  if (periode === 'semua') return true;
  const itemDate = isoDateTime.slice(0, 10);
  if (periode === 'harian') {
    return itemDate === hariIniISO;
  }
  // bulanan: same YYYY-MM
  return itemDate.slice(0, 7) === hariIniISO.slice(0, 7);
}

export const LaporanManajerialView: React.FC = () => {
  const { db } = useApotek();
  const [periode, setPeriode] = useState<PeriodeFilter>('semua');
  const hariIni = getHariIniISO();

  const analytics = useMemo(() => {
    const obatMap = new Map(db.obat.map((o) => [o.id_obat, o]));
    const batchMap = new Map(db.batch_obat.map((b) => [b.id_batch, b]));

    // 1. Filter Penjualan POS & Pesanan Online Lunas berdasarkan periode
    const posFiltered = db.penjualan.filter((p) =>
      isWithinPeriode(p.tanggal, periode, hariIni)
    );
    const pesananLunasFiltered = db.pesanan.filter(
      (p) =>
        isWithinPeriode(p.tanggal, periode, hariIni) &&
        (p.status === 'diproses' ||
          p.status === 'siap_diambil' ||
          p.status === 'dikirim' ||
          p.status === 'selesai')
    );

    const posIds = new Set(posFiltered.map((p) => p.id_penjualan));
    const pesananIds = new Set(pesananLunasFiltered.map((p) => p.id_pesanan));

    let totalPenjualan = 0;
    let totalLabaKotor = 0;

    // Tren per tanggal (YYYY-MM-DD)
    const trenMap = new Map<string, { tanggal: string; penjualan: number; laba: number }>();
    // Top 5 obat terlaris (qty & omzet)
    const qtyObatMap = new Map<number, { nama: string; qty: number; omzet: number }>();

    const recordSaleLine = (
      tanggalISO: string,
      idObat: number,
      qty: number,
      hargaJual: number
    ) => {
      const obat = obatMap.get(idObat);
      const hargaBeli = obat?.harga_beli ?? 0;
      const omzet = hargaJual * qty;
      const laba = (hargaJual - hargaBeli) * qty;

      totalPenjualan += omzet;
      totalLabaKotor += laba;

      const dayKey = tanggalISO.slice(0, 10);
      const existingDay = trenMap.get(dayKey) ?? {
        tanggal: dayKey,
        penjualan: 0,
        laba: 0,
      };
      existingDay.penjualan += omzet;
      existingDay.laba += laba;
      trenMap.set(dayKey, existingDay);

      const existingObat = qtyObatMap.get(idObat) ?? {
        nama: obat?.nama ?? `Obat #${idObat}`,
        qty: 0,
        omzet: 0,
      };
      existingObat.qty += qty;
      existingObat.omzet += omzet;
      qtyObatMap.set(idObat, existingObat);
    };

    // Hitung dari POS (detail_penjualan -> id_batch -> id_obat)
    for (const d of db.detail_penjualan) {
      if (!posIds.has(d.id_penjualan)) continue;
      const penj = posFiltered.find((p) => p.id_penjualan === d.id_penjualan);
      const batch = batchMap.get(d.id_batch);
      if (penj && batch) {
        recordSaleLine(penj.tanggal, batch.id_obat, d.jumlah, d.harga_jual);
      }
    }

    // Hitung dari Pesanan Online Lunas
    for (const d of db.detail_pesanan) {
      if (!pesananIds.has(d.id_pesanan)) continue;
      const pes = pesananLunasFiltered.find((p) => p.id_pesanan === d.id_pesanan);
      if (pes) {
        recordSaleLine(pes.tanggal, d.id_obat, d.jumlah, d.harga_saat_pesan);
      }
    }

    // 2. Total Pembelian (PO tidak dibatalkan) dalam periode
    const poFiltered = db.pembelian.filter(
      (po) => po.status !== 'dibatalkan' && isWithinPeriode(po.tanggal, periode, hariIni)
    );
    const poIds = new Set(poFiltered.map((po) => po.id_pembelian));

    let totalPembelian = 0;
    const supplierRecapMap = new Map<
      number,
      { nama: string; jumlahPO: number; totalNilai: number }
    >();

    for (const po of poFiltered) {
      const sup = db.supplier.find((s) => s.id_supplier === po.id_supplier);
      const cur = supplierRecapMap.get(po.id_supplier) ?? {
        nama: sup?.nama ?? `Supplier #${po.id_supplier}`,
        jumlahPO: 0,
        totalNilai: 0,
      };
      cur.jumlahPO += 1;
      supplierRecapMap.set(po.id_supplier, cur);
    }

    for (const d of db.detail_pembelian) {
      if (!poIds.has(d.id_pembelian)) continue;
      const po = poFiltered.find((p) => p.id_pembelian === d.id_pembelian);
      const netQty =
        po?.status === 'diterima' || po?.status === 'retur_sebagian'
          ? Math.max(0, d.jumlah_diterima - (d.jumlah_retur ?? 0))
          : d.jumlah_pesan;
      const nilai = netQty * d.harga_beli;
      totalPembelian += nilai;
      if (po) {
        const cur = supplierRecapMap.get(po.id_supplier);
        if (cur) cur.totalNilai += nilai;
      }
    }

    // 3. Nilai Persediaan Aktif (non-expired batch_obat.stok * obat.harga_beli)
    let nilaiPersediaanAktif = 0;
    const kategoriInventoryMap = new Map<
      string,
      { kategori: string; totalUnit: number; nilaiBeli: number; nilaiJual: number }
    >();

    for (const b of db.batch_obat) {
      if (b.stok <= 0 || b.tanggal_kedaluwarsa <= hariIni) continue;
      const obat = obatMap.get(b.id_obat);
      if (!obat) continue;
      const nilaiBeli = b.stok * obat.harga_beli;
      const nilaiJual = b.stok * obat.harga_jual;
      nilaiPersediaanAktif += nilaiBeli;

      const cur = kategoriInventoryMap.get(obat.kategori) ?? {
        kategori: obat.kategori,
        totalUnit: 0,
        nilaiBeli: 0,
        nilaiJual: 0,
      };
      cur.totalUnit += b.stok;
      cur.nilaiBeli += nilaiBeli;
      cur.nilaiJual += nilaiJual;
      kategoriInventoryMap.set(obat.kategori, cur);
    }

    const trenData = Array.from(trenMap.values())
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal))
      .map((item) => ({
        ...item,
        labelTanggal: formatTanggalID(item.tanggal),
      }));

    const top5Obat = Array.from(qtyObatMap.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    const rekapSupplier = Array.from(supplierRecapMap.values()).sort(
      (a, b) => b.totalNilai - a.totalNilai
    );

    const persediaanKategori = Array.from(kategoriInventoryMap.values()).sort(
      (a, b) => b.nilaiBeli - a.nilaiBeli
    );

    return {
      totalPenjualan,
      totalPembelian,
      nilaiPersediaanAktif,
      totalLabaKotor,
      marginPersen:
        totalPenjualan > 0 ? Math.round((totalLabaKotor / totalPenjualan) * 100) : 0,
      trenData,
      top5Obat,
      rekapSupplier,
      persediaanKategori,
    };
  }, [db, periode, hariIni]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Laporan Manajerial & Keuangan (Pemilik)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ringkasan performa penjualan POS & online, nilai persediaan aktif layak FEFO,
            serta estimasi laba kotor Apotek Airlangga Farma.
          </p>
        </div>

        {/* Period Filter */}
        <div
          role="group"
          aria-label="Filter Periode Laporan"
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg shrink-0"
        >
          {(
            [
              { id: 'harian', label: 'Harian' },
              { id: 'bulanan', label: 'Bulanan' },
              { id: 'semua', label: 'Semua Periode' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriode(p.id)}
              aria-pressed={periode === p.id}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                periode === p.id
                  ? 'bg-[#0F766E] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Total Penjualan</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatRupiah(analytics.totalPenjualan)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Gabungan Kasir POS & Pesanan Online</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Laba Kotor</p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0F766E] tabular-nums">
            {formatRupiah(analytics.totalLabaKotor)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Margin kotor rata-rata: {analytics.marginPersen}%
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Total Pembelian PBF</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatRupiah(analytics.totalPembelian)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Nilai bersih PO setelah retur</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Nilai Persediaan Aktif</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatRupiah(analytics.nilaiPersediaanAktif)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Batch layak FEFO (tidak termasuk kedaluwarsa)
          </p>
        </div>
      </div>

      {/* Recharts Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* BarChart: Tren Penjualan & Laba Kotor */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900">
              Tren Penjualan & Laba Kotor
            </h2>
            <p className="text-xs text-slate-500">
              Perbandingan omzet penjualan dan laba kotor harian dalam Rupiah.
            </p>
          </div>
          {analytics.trenData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              Belum ada transaksi pada periode terpilih.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.trenData}
                  margin={{ top: 8, right: 12, left: 8, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="labelTanggal" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#475569' }}
                    tickFormatter={(val: number) => `${Math.round(val / 1000)}rb`}
                  />
                  <Tooltip
                    formatter={(val) => formatRupiah(Number(val ?? 0))}
                    contentStyle={{
                      borderRadius: '8px',
                      borderColor: '#E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="penjualan"
                    name="Penjualan"
                    fill="#0F766E"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="laba"
                    name="Laba Kotor"
                    fill="#34D399"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Horizontal BarChart: Top 5 Obat Terlaris */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900">
              Top 5 Obat Terlaris
            </h2>
            <p className="text-xs text-slate-500">
              Berdasarkan total kuantitas unit terjual pada periode terpilih.
            </p>
          </div>
          {analytics.top5Obat.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              Belum ada data penjualan obat pada periode terpilih.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.top5Obat}
                  layout="vertical"
                  margin={{ top: 8, right: 16, left: 12, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis
                    type="category"
                    dataKey="nama"
                    width={125}
                    tick={{ fontSize: 11, fill: '#0F172A' }}
                  />
                  <Tooltip
                    formatter={(val) => [`${val ?? 0} unit`, 'Terjual']}
                    contentStyle={{
                      borderRadius: '8px',
                      borderColor: '#E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="qty"
                    name="Unit Terjual"
                    fill="#0F766E"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Summary Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Table 1: Rekap Pembelian per Supplier/PBF */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">
              Rekap Pembelian per Supplier (PBF)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Supplier (PBF)</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Jumlah PO</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Total Nilai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analytics.rekapSupplier.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-xs text-slate-500">
                      Belum ada pembelian pada periode ini.
                    </td>
                  </tr>
                ) : (
                  analytics.rekapSupplier.map((s) => (
                    <tr key={s.nama} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-medium text-slate-900">{s.nama}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {s.jumlahPO}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {formatRupiah(s.totalNilai)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Table 2: Nilai Persediaan per Kategori */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">
              Nilai Persediaan Aktif per Kategori
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Kategori</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Stok Aktif</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Nilai Beli</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Potensi Jual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analytics.persediaanKategori.map((k) => (
                  <tr key={k.kategori} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-medium text-slate-900">{k.kategori}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {k.totalUnit}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                      {formatRupiah(k.nilaiBeli)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums text-[#0F766E]">
                      {formatRupiah(k.nilaiJual)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
