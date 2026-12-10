import React from 'react';
import { ArrowLeft, FileQuestion } from 'lucide-react';
import { useApotek } from '../../context/ApotekContext';

export const NotFoundView: React.FC = () => {
  const { switchRole } = useApotek();

  return (
    <section className="flex flex-col items-center justify-center py-20 px-4 text-center bg-white rounded-xl border border-slate-200">
      <div className="h-12 w-12 rounded-xl bg-slate-100 flex items-center justify-center text-slate-500 mb-4">
        <FileQuestion className="h-6 w-6" />
      </div>
      <p className="font-mono text-sm font-semibold text-[#0F766E]">404</p>
      <h1 className="mt-1 text-2xl font-bold text-slate-900">
        Halaman Tidak Ditemukan
      </h1>
      <p className="mt-2 text-sm text-slate-600 max-w-md">
        Tautan yang Anda tuju tidak tersedia di Sistem Informasi Apotek Airlangga Farma.
        Kembali ke katalog utama untuk melanjutkan.
      </p>
      <button
        type="button"
        onClick={() => switchRole('pelanggan')}
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59] transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Kembali ke Katalog Obat</span>
      </button>
    </section>
  );
};
