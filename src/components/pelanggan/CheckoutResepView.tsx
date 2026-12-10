import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  FileImage,
  Lock,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApotek } from '../../context/ApotekContext';
import type { Pembayaran } from '../../types/apotek';
import { CONTOH_RESEP_SVG_DATA_URL } from '../../data/seedData';
import { wajibUnggahResep } from '../../services/resepService';
import { hitungStokLayakFEFO } from '../../services/fefoService';
import {
  formatRupiah,
  formatTanggalWaktuID,
  getHariIniISO,
  labelGolongan,
  labelStatusPesanan,
} from '../../utils/format';
import { isSafePrescriptionDataUrl, validatePrescriptionFile } from '../../utils/security';

export const CheckoutResepView: React.FC = () => {
  const {
    db,
    activePelanggan,
    cart,
    addToCart,
    removeFromCart,
    buatPesananPelanggan,
    bayarPesananOnline,
    setActiveMenu,
  } = useApotek();

  const [metodeAmbil, setMetodeAmbil] = useState<'ambil_di_apotek' | 'diantar'>(
    'ambil_di_apotek'
  );
  const [fileResepUrl, setFileResepUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [metodeBayarMap, setMetodeBayarMap] = useState<Record<number, Pembayaran['metode']>>(
    {}
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const hariIni = getHariIniISO();

  const resolvedCart = useMemo(() => {
    return cart
      .map((item) => {
        const obat = db.obat.find((o) => o.id_obat === item.id_obat);
        if (!obat) return null;
        return { obat, jumlah: item.jumlah };
      })
      .filter((x): x is { obat: NonNullable<typeof x>['obat']; jumlah: number } => x !== null);
  }, [cart, db.obat]);

  const perluResep = useMemo(() => wajibUnggahResep(resolvedCart), [resolvedCart]);

  const totalKeranjang = useMemo(
    () => resolvedCart.reduce((sum, i) => sum + i.obat.harga_jual * i.jumlah, 0),
    [resolvedCart]
  );

  const pesananSaya = useMemo(() => {
    return db.pesanan
      .filter((p) => p.id_pelanggan === activePelanggan.id_pelanggan)
      .sort((a, b) => b.id_pesanan - a.id_pesanan);
  }, [db.pesanan, activePelanggan.id_pelanggan]);

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validation = validatePrescriptionFile(file);
    if (!validation.valid) {
      setUploadError(validation.message ?? 'File resep tidak valid.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      if (!isSafePrescriptionDataUrl(dataUrl)) {
        setUploadError('Format data gambar tidak valid.');
        return;
      }
      setUploadError(null);
      setFileResepUrl(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);
    const res = buatPesananPelanggan({
      metodeAmbil,
      fileResepDataUrl: fileResepUrl,
    });
    if (!res.ok) {
      setCheckoutError(res.message);
    } else {
      setFileResepUrl(null);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Checkout & Status Pesanan
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pelanggan aktif: <strong className="text-slate-900">{activePelanggan.nama}</strong>{' '}
          ({activePelanggan.alamat})
        </p>
      </div>

      {/* Section 1: Cart & Prescription Checkout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">
              Keranjang Belanja ({resolvedCart.length} jenis obat)
            </h2>
            <button
              type="button"
              onClick={() => setActiveMenu('katalog')}
              className="text-xs font-semibold text-[#0F766E] hover:underline"
            >
              + Tambah Obat Lain
            </button>
          </div>

          {resolvedCart.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <ShoppingBag className="h-8 w-8 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-800">
                Keranjang belanja Anda kosong
              </p>
              <p className="text-xs text-slate-500">
                Pilih obat dari katalog untuk memulai pemesanan online.
              </p>
              <button
                type="button"
                onClick={() => setActiveMenu('katalog')}
                className="mt-2 inline-flex items-center rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59]"
              >
                Buka Katalog Obat
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {resolvedCart.map(({ obat, jumlah }) => {
                const stokLayak = hitungStokLayakFEFO(db.batch_obat, obat.id_obat, hariIni);
                return (
                  <div
                    key={obat.id_obat}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">{obat.nama}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span
                          className={`font-semibold ${
                            obat.golongan === 'keras'
                              ? 'text-red-700'
                              : obat.golongan === 'bebas_terbatas'
                              ? 'text-blue-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {labelGolongan(obat.golongan)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatRupiah(obat.harga_jual)} / {obat.satuan}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                      <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
                        <button
                          type="button"
                          aria-label={`Kurangi ${obat.nama}`}
                          onClick={() => addToCart(obat.id_obat, -1)}
                          className="h-7 w-7 inline-flex items-center justify-center rounded bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center font-mono text-sm font-semibold tabular-nums">
                          {jumlah}
                        </span>
                        <button
                          type="button"
                          aria-label={`Tambah ${obat.nama}`}
                          disabled={jumlah >= stokLayak}
                          onClick={() => addToCart(obat.id_obat, 1)}
                          className="h-7 w-7 inline-flex items-center justify-center rounded bg-[#0F766E] text-white hover:bg-[#115E59] disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <p className="font-mono text-sm font-bold text-slate-900 tabular-nums w-24 text-right">
                        {formatRupiah(obat.harga_jual * jumlah)}
                      </p>

                      <button
                        type="button"
                        onClick={() => removeFromCart(obat.id_obat)}
                        aria-label={`Hapus ${obat.nama}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Checkout Form + Prescription Upload */}
        <form
          onSubmit={handleSubmitOrder}
          className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 space-y-5"
        >
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
            Ringkasan & Pengambilan
          </h2>

          {/* Metode Pengambilan */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700">Metode Pengambilan Obat</p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setMetodeAmbil('ambil_di_apotek')}
                aria-pressed={metodeAmbil === 'ambil_di_apotek'}
                className={`p-3 rounded-lg border text-left transition-colors ${
                  metodeAmbil === 'ambil_di_apotek'
                    ? 'border-[#0F766E] bg-[#0F766E]/5 text-slate-900'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <p className="text-xs font-bold">Ambil di Apotek</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Tanpa ongkos kirim</p>
              </button>
              <button
                type="button"
                onClick={() => setMetodeAmbil('diantar')}
                aria-pressed={metodeAmbil === 'diantar'}
                className={`p-3 rounded-lg border text-left transition-colors ${
                  metodeAmbil === 'diantar'
                    ? 'border-[#0F766E] bg-[#0F766E]/5 text-slate-900'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <p className="text-xs font-bold">Diantar Kurir</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Ke alamat terdaftar</p>
              </button>
            </div>
          </div>

          {/* Conditional Prescription Upload */}
          {perluResep && (
            <div className="rounded-lg border border-red-200 bg-red-50/60 p-4 space-y-3">
              <div>
                <p className="text-xs font-bold text-red-800">
                  Wajib Unggah Resep Dokter (Obat Keras Terdeteksi)
                </p>
                <p className="text-xs text-red-700 mt-0.5 leading-relaxed">
                  Pesanan akan masuk antrean verifikasi Apoteker terlebih dahulu. Tombol
                  pembayaran akan terbuka setelah resep disetujui.
                </p>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleUploadFile}
                className="hidden"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Unggah Foto Resep</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUploadError(null);
                    setFileResepUrl(CONTOH_RESEP_SVG_DATA_URL);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <FileImage className="h-3.5 w-3.5" />
                  <span>Gunakan Contoh Foto Resep</span>
                </button>
              </div>

              {uploadError && (
                <p role="alert" className="text-xs font-semibold text-red-700">
                  {uploadError}
                </p>
              )}

              {fileResepUrl && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Foto resep siap dikirim ke Apoteker</span>
                  </p>
                  <img
                    src={fileResepUrl}
                    alt="Pratinjau foto resep dokter yang diunggah"
                    className="w-full max-h-48 object-contain rounded-lg border border-slate-200 bg-white p-1"
                  />
                </div>
              )}
            </div>
          )}

          {checkoutError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700"
            >
              {checkoutError}
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Total Estimasi</span>
            <span className="font-mono text-xl font-bold text-slate-900 tabular-nums">
              {formatRupiah(totalKeranjang)}
            </span>
          </div>

          <button
            type="submit"
            disabled={resolvedCart.length === 0}
            className="w-full rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59] transition-colors disabled:bg-slate-200 disabled:text-slate-500"
          >
            {perluResep ? 'Kirim Pesanan & Ajukan Verifikasi Resep' : 'Buat Pesanan Sekarang'}
          </button>
        </form>
      </div>

      {/* Section 2: Riwayat Pesanan Saya & Pembayaran */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          Daftar Pesanan Saya ({pesananSaya.length})
        </h2>

        {pesananSaya.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            Belum ada pesanan atas nama {activePelanggan.nama}.
          </div>
        ) : (
          <div className="space-y-4">
            {pesananSaya.map((pesanan) => {
              const details = db.detail_pesanan.filter(
                (d) => d.id_pesanan === pesanan.id_pesanan
              );
              const resep = pesanan.id_resep
                ? db.resep.find((r) => r.id_resep === pesanan.id_resep)
                : null;
              const pembayaran = db.pembayaran.find(
                (pb) => pb.id_pesanan === pesanan.id_pesanan
              );
              const metodePilihan = metodeBayarMap[pesanan.id_pesanan] ?? 'qris';

              const isLocked = pesanan.status === 'menunggu_verifikasi_resep';
              const canPay = pesanan.status === 'menunggu_pembayaran';

              return (
                <article
                  key={pesanan.id_pesanan}
                  className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-bold text-slate-900">
                          Pesanan #{pesanan.id_pesanan}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatTanggalWaktuID(pesanan.tanggal)}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {pesanan.metode_ambil === 'ambil_di_apotek'
                            ? 'Ambil di Apotek'
                            : 'Diantar Kurir'}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-[#0F766E]">
                        Status: {labelStatusPesanan(pesanan.status)}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                        {formatRupiah(pesanan.total)}
                      </p>
                      {pembayaran && (
                        <p className="text-xs font-semibold text-emerald-700">
                          Lunas via {pembayaran.metode.toUpperCase()}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Detail Items */}
                  <ul className="divide-y divide-slate-100 text-sm">
                    {details.map((d) => {
                      const obat = db.obat.find((o) => o.id_obat === d.id_obat);
                      return (
                        <li
                          key={d.id_detail_pesan}
                          className="py-2 flex items-center justify-between gap-2"
                        >
                          <span className="text-slate-800">
                            {obat?.nama ?? `Obat #${d.id_obat}`}{' '}
                            <span className="font-mono text-xs text-slate-500">
                              x {d.jumlah} {obat?.satuan ?? ''}
                            </span>
                          </span>
                          <span className="font-mono text-sm font-medium text-slate-900 tabular-nums">
                            {formatRupiah(d.jumlah * d.harga_saat_pesan)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>

                  {/* Prescription Status Note */}
                  {resep && (
                    <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-700">
                      <span className="font-semibold">Status Resep #{resep.id_resep}:</span>{' '}
                      <span className="capitalize font-semibold">{resep.status}</span>
                      {resep.catatan && (
                        <span className="block mt-1 text-slate-600">
                          Catatan Apoteker: {resep.catatan}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Payment Action Row */}
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                    {isLocked && (
                      <div className="flex flex-wrap items-center justify-between gap-3 w-full">
                        <p className="text-xs text-amber-800 font-medium">
                          Pembayaran terkunci hingga Apoteker memverifikasi resep dokter Anda.
                        </p>
                        <button
                          type="button"
                          disabled
                          className="inline-flex items-center gap-2 rounded-lg bg-slate-200 px-4 py-2 text-xs font-semibold text-slate-500 cursor-not-allowed"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          <span>Bayar Sekarang (Terkunci)</span>
                        </button>
                      </div>
                    )}

                    {canPay && (
                      <div className="flex flex-wrap items-center justify-end gap-3 w-full">
                        <label
                          htmlFor={`metode-${pesanan.id_pesanan}`}
                          className="text-xs font-semibold text-slate-700"
                        >
                          Metode Pembayaran:
                        </label>
                        <select
                          id={`metode-${pesanan.id_pesanan}`}
                          value={metodePilihan}
                          onChange={(e) =>
                            setMetodeBayarMap((prev) => ({
                              ...prev,
                              [pesanan.id_pesanan]: e.target.value as Pembayaran['metode'],
                            }))
                          }
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
                        >
                          <option value="qris">QRIS</option>
                          <option value="transfer">Transfer Bank</option>
                          <option value="ewallet">E-Wallet</option>
                          <option value="tunai">Tunai di Apotek</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => bayarPesananOnline(pesanan.id_pesanan, metodePilihan)}
                          className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59] transition-colors"
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          <span>Bayar Sekarang</span>
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
