/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { X } from 'lucide-react';
import { ApotekProvider, useApotek } from './context/ApotekContext';
import { Sidebar } from './components/layout/Sidebar';
import { KatalogView } from './components/pelanggan/KatalogView';
import { CheckoutResepView } from './components/pelanggan/CheckoutResepView';
import { VerifikasiResepView } from './components/apoteker/VerifikasiResepView';
import { KasirPOSView } from './components/kasir/KasirPOSView';
import { MasterDataView } from './components/gudang/MasterDataView';
import { PembelianPOView } from './components/gudang/PembelianPOView';
import { MonitoringStokView } from './components/gudang/MonitoringStokView';
import { LaporanManajerialView } from './components/pemilik/LaporanManajerialView';
import { AuthModal } from './components/auth/AuthModal';
import { BackupModal } from './components/common/BackupModal';
import { NotFoundView } from './components/common/NotFoundView';

const ApotekWorkspace: React.FC = () => {
  const { activeMenu, toast, clearToast } = useApotek();

  const renderView = () => {
    switch (activeMenu) {
      case 'katalog':
        return <KatalogView />;
      case 'checkout':
        return <CheckoutResepView />;
      case 'verifikasi_resep':
        return <VerifikasiResepView />;
      case 'kasir_pos':
        return <KasirPOSView />;
      case 'master_data':
        return <MasterDataView />;
      case 'pembelian_po':
        return <PembelianPOView />;
      case 'monitoring_stok':
        return <MonitoringStokView />;
      case 'laporan_manajerial':
        return <LaporanManajerialView />;
      case 'not_found':
      default:
        return <NotFoundView />;
    }
  };

  return (
    <>
      <Sidebar>{renderView()}</Sidebar>

      <AuthModal />
      <BackupModal />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border px-4 py-3 shadow-lg flex items-start gap-3 print:hidden ${
            toast.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : 'bg-slate-900 border-slate-800 text-white'
          }`}
        >
          <p className="text-xs font-medium leading-relaxed flex-1">{toast.message}</p>
          <button
            type="button"
            onClick={clearToast}
            aria-label="Tutup notifikasi"
            className="p-0.5 opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </>
  );
};

export default function App() {
  return (
    <ApotekProvider>
      <ApotekWorkspace />
    </ApotekProvider>
  );
}
