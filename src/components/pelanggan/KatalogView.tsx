import React, { useMemo, useState } from 'react';
import { Minus, Plus, Search, ShoppingCart } from 'lucide-react';
import { useApotek } from '../../context/ApotekContext';
import type { GolonganObat } from '../../types/apotek';
import { getBatchTerdekatFEFO, hitungStokLayakFEFO } from '../../services/fefoService';
import {
  formatRupiah,
  formatTanggalID,
  getHariIniISO,
  labelGolongan,
} from '../../utils/format';

function badgeStyleGolongan(golongan: GolonganObat): string {
  switch (golongan) {
    case 'bebas':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'bebas_terbatas':
      return 'bg-blue-50 text-blue-800 border-blue-200';
    case 'keras':
      return 'bg-red-50 text-red-800 border-red-200';
  }
}

export const KatalogView: React.FC = () => {
  const { db, cart, addToCart, setActiveMenu } = useApotek();
  const [search, setSearch] = useState('');
  const [selectedKategori, setSelectedKategori] = useState<string>('semua');
  const [selectedGolongan, setSelectedGolongan] = useState<'semua' | GolonganObat>('semua');

  const hariIni = getHariIniISO();

  const kategoriList = useMemo(() => {
    const set = new Set(db.obat.map((o) => o.kategori));
    return ['semua', ...Array.from(set).sort()];
  }, [db.obat]);

  const filteredObat = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.obat.filter((o) => {
      if (selectedKategori !== 'semua' && o.kategori !== selectedKategori) return false;
      if (selectedGolongan !== 'semua' && o.golongan !== selectedGolongan) return false;
      if (
        q &&
        !o.nama.toLowerCase().includes(q) &&
        !o.kode.toLowerCase().includes(q) &&
        !o.kategori.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [db.obat, search, selectedKategori, selectedGolongan]);

  const cartSummary = useMemo(() => {
    let count = 0;
    let total = 0;
    for (const item of cart) {
      const obat = db.obat.find((o) => o.id_obat === item.id_obat);
      if (obat) {
        count += item.jumlah;
        total += obat.harga_jual * item.jumlah;
      }
    }
    return { count, total };
  }, [cart, db.obat]);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Katalog Obat Apotek Airlangga Farma
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Seluruh obat terjamin kualitasnya dengan sistem pengendalian kedaluwarsa FEFO.
            Obat Keras memerlukan unggahan resep dokter untuk diverifikasi Apoteker.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveMenu('checkout')}
          className="inline-flex items-center justify-center gap-2.5 rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0"
        >
          <ShoppingCart className="h-4 w-4" />
          <span>Keranjang ({cartSummary.count})</span>
          {cartSummary.total > 0 && (
            <span className="font-mono text-xs bg-white/15 px-2 py-0.5 rounded tabular-nums">
              {formatRupiah(cartSummary.total)}
            </span>
          )}
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Cari nama atau kode obat"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama obat, kode, atau kategori..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
            />
          </div>

          <div className="md:col-span-6">
            <label htmlFor="filter-kategori" className="sr-only">
              Filter Kategori Obat
            </label>
            <select
              id="filter-kategori"
              value={selectedKategori}
              onChange={(e) => setSelectedKategori(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
            >
              {kategoriList.map((kat) => (
                <option key={kat} value={kat}>
                  {kat === 'semua' ? 'Semua Kategori Terapi' : kat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Golongan Segmented Filter */}
        <div
          role="group"
          aria-label="Filter Golongan Obat"
          className="flex flex-wrap items-center gap-1.5"
        >
          {(
            [
              { id: 'semua', label: 'Semua Golongan' },
              { id: 'bebas', label: 'Obat Bebas (Hijau)' },
              { id: 'bebas_terbatas', label: 'Obat Bebas Terbatas (Biru)' },
              { id: 'keras', label: 'Obat Keras / Wajib Resep (Merah)' },
            ] as const
          ).map((g) => {
            const active = selectedGolongan === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedGolongan(g.id)}
                aria-pressed={active}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {g.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Product Grid */}
      {filteredObat.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <p className="text-base font-semibold text-slate-900">
            Obat tidak ditemukan
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Coba ubah kata kunci pencarian atau atur ulang filter golongan.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSelectedKategori('semua');
              setSelectedGolongan('semua');
            }}
            className="mt-4 inline-flex items-center px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredObat.map((obat) => {
            const stokLayak = hitungStokLayakFEFO(db.batch_obat, obat.id_obat, hariIni);
            const batchTerdekat = getBatchTerdekatFEFO(db.batch_obat, obat.id_obat, hariIni);
            const qtyDiKeranjang =
              cart.find((c) => c.id_obat === obat.id_obat)?.jumlah ?? 0;

            return (
              <article
                key={obat.id_obat}
                className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-3">
                  {/* Top Meta Line */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs text-slate-500 font-mono">
                      <span>{obat.kode}</span>
                      <span className="mx-1.5 text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-sans">{obat.kategori}</span>
                    </div>
                  </div>

                  {/* Title & Golongan Color Badge */}
                  <div>
                    <h2 className="text-base font-bold text-slate-900 leading-snug">
                      {obat.nama}
                    </h2>
                    <div className="mt-2">
                      <span
                        className={`inline-block text-xs font-semibold px-2.5 py-0.5 rounded-md border ${badgeStyleGolongan(
                          obat.golongan
                        )}`}
                      >
                        {labelGolongan(obat.golongan)}
                      </span>
                    </div>
                  </div>

                  {/* Stock & FEFO Expiry Info */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                    <span>
                      Stok Layak:{' '}
                      <strong
                        className={`font-mono tabular-nums ${
                          stokLayak <= obat.stok_minimum ? 'text-amber-700' : 'text-slate-900'
                        }`}
                      >
                        {stokLayak} {obat.satuan}
                      </strong>
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      ED:{' '}
                      {batchTerdekat
                        ? formatTanggalID(batchTerdekat.tanggal_kedaluwarsa)
                        : 'Habis'}
                    </span>
                  </div>
                </div>

                {/* Price & Action */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                      {formatRupiah(obat.harga_jual)}
                    </p>
                    <p className="text-xs text-slate-500">per {obat.satuan}</p>
                  </div>

                  {qtyDiKeranjang === 0 ? (
                    <button
                      type="button"
                      disabled={stokLayak <= 0}
                      onClick={() => addToCart(obat.id_obat, 1)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#115E59] transition-colors disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{stokLayak > 0 ? 'Tambah' : 'Stok Habis'}</span>
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
                      <button
                        type="button"
                        aria-label={`Kurangi ${obat.nama}`}
                        onClick={() => addToCart(obat.id_obat, -1)}
                        className="h-7 w-7 inline-flex items-center justify-center rounded-md bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-8 text-center font-mono text-sm font-semibold tabular-nums text-slate-900">
                        {qtyDiKeranjang}
                      </span>
                      <button
                        type="button"
                        aria-label={`Tambah ${obat.nama}`}
                        disabled={qtyDiKeranjang >= stokLayak}
                        onClick={() => addToCart(obat.id_obat, 1)}
                        className="h-7 w-7 inline-flex items-center justify-center rounded-md bg-[#0F766E] text-white hover:bg-[#115E59] disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
