import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  ClipboardCheck,
  Database,
  LogIn,
  Menu,
  MessageCircle,
  Package,
  RotateCcw,
  ShoppingBag,
  ShoppingCart,
  Store,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import { useApotek, type ActiveMenu } from '../../context/ApotekContext';
import type { RoleAktif } from '../../types/apotek';
import { hitungStokLayakFEFO } from '../../services/fefoService';
import { getHariIniISO } from '../../utils/format';
import { trackUserEvent } from '../../utils/security';

const ROLE_OPTIONS: { id: RoleAktif; label: string; shortLabel: string }[] = [
  { id: 'pelanggan', label: 'Pelanggan', shortLabel: 'Pelanggan' },
  { id: 'apoteker', label: 'Apoteker', shortLabel: 'Apoteker' },
  { id: 'kasir', label: 'Kasir POS', shortLabel: 'Kasir' },
  { id: 'admin_gudang', label: 'Admin Gudang', shortLabel: 'Gudang' },
  { id: 'pemilik', label: 'Pemilik', shortLabel: 'Pemilik' },
];

interface NavItem {
  id: ActiveMenu;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

const MENU_TITLES: Record<ActiveMenu, string> = {
  katalog: 'Katalog Obat',
  checkout: 'Keranjang & Pesanan',
  verifikasi_resep: 'Verifikasi Resep',
  kasir_pos: 'Kasir POS (FEFO)',
  master_data: 'Master Obat & PBF',
  pembelian_po: 'Pembelian & PO',
  monitoring_stok: 'Monitoring Stok & Opname',
  laporan_manajerial: 'Laporan Manajerial',
  not_found: 'Halaman Tidak Ditemukan',
};

export const Sidebar: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    db,
    activeRole,
    activeMenu,
    activePelanggan,
    activeStaf,
    cart,
    setActiveMenu,
    switchRole,
    setIsAuthModalOpen,
    setIsBackupModalOpen,
    resetDemoData,
  } = useApotek();

  const [mobileOpen, setMobileOpen] = useState(false);

  const hariIni = getHariIniISO();

  const pendingResepCount = useMemo(
    () => db.resep.filter((r) => r.status === 'menunggu').length,
    [db.resep]
  );

  const totalCartItems = useMemo(
    () => cart.reduce((sum, i) => sum + i.jumlah, 0),
    [cart]
  );

  const lowStockCount = useMemo(
    () =>
      db.obat.filter(
        (o) => hitungStokLayakFEFO(db.batch_obat, o.id_obat, hariIni) <= o.stok_minimum
      ).length,
    [db.obat, db.batch_obat, hariIni]
  );

  const navItems = useMemo<NavItem[]>(() => {
    switch (activeRole) {
      case 'pelanggan':
        return [
          { id: 'katalog', label: 'Katalog Obat', icon: Store },
          {
            id: 'checkout',
            label: 'Checkout & Pesanan',
            icon: ShoppingCart,
            badgeCount: totalCartItems,
          },
        ];
      case 'apoteker':
        return [
          {
            id: 'verifikasi_resep',
            label: 'Verifikasi Resep',
            icon: ClipboardCheck,
            badgeCount: pendingResepCount,
          },
        ];
      case 'kasir':
        return [{ id: 'kasir_pos', label: 'Kasir POS', icon: ShoppingBag }];
      case 'admin_gudang':
        return [
          {
            id: 'monitoring_stok',
            label: 'Monitoring Stok',
            icon: Activity,
            badgeCount: lowStockCount,
          },
          { id: 'pembelian_po', label: 'Pembelian & PO', icon: Truck },
          { id: 'master_data', label: 'Master Obat & PBF', icon: Package },
        ];
      case 'pemilik':
        return [
          {
            id: 'laporan_manajerial',
            label: 'Laporan Manajerial',
            icon: BarChart3,
          },
        ];
    }
  }, [activeRole, totalCartItems, pendingResepCount, lowStockCount]);

  const activeUserName =
    activeRole === 'pelanggan'
      ? activePelanggan.nama
      : activeStaf?.nama ?? 'Staf Apotek';

  const activeRoleLabel =
    ROLE_OPTIONS.find((r) => r.id === activeRole)?.label ?? 'Pengguna';

  const handleNavClick = (menu: ActiveMenu) => {
    setActiveMenu(menu);
    setMobileOpen(false);
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => switchRole('pelanggan')}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded-md"
        >
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F766E] text-white shrink-0"
            aria-hidden="true"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6V4z"
                fill="currentColor"
              />
            </svg>
          </span>
          <span className="text-[15px] font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Airlangga Farma
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
          aria-label="Tutup menu navigasi"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Role Context Summary */}
      <div className="px-5 py-4 border-b border-slate-100">
        <p className="text-xs font-medium text-slate-500">Peran Aktif</p>
        <p className="mt-0.5 text-sm font-semibold text-slate-900 truncate">
          {activeUserName}
        </p>
        <p className="text-xs text-[#0F766E] font-medium">{activeRoleLabel}</p>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Navigasi Modul Apotek" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeMenu === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#0F766E]/10 text-[#0F766E]'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                <span className="font-mono text-xs font-semibold tabular-nums text-[#0F766E]">
                  {item.badgeCount}
                </span>
              )}
            </button>
          );
        })}

        {/* Quick Mobile Role Switcher inside Drawer */}
        <div className="pt-5 mt-5 border-t border-slate-100 lg:hidden">
          <p className="px-3 mb-2 text-xs font-medium text-slate-500">
            Ganti Peran Demo
          </p>
          <div className="space-y-1">
            {ROLE_OPTIONS.map((role) => (
              <button
                key={role.id}
                type="button"
                onClick={() => {
                  switchRole(role.id);
                  setMobileOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${
                  activeRole === role.id
                    ? 'bg-slate-900 text-white font-medium'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>{role.label}</span>
                {activeRole === role.id && <UserCheck className="h-4 w-4" />}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Sidebar Utilities */}
      <div className="p-3 border-t border-slate-200 space-y-1.5 shrink-0">
        <a
          href="https://wa.me/6281234567890?text=Halo%20Apoteker%20Airlangga%20Farma%2C%20saya%20ingin%20konsultasi%20obat."
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackUserEvent('whatsapp_click', 'sidebar_konsultasi_apoteker')}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
        >
          <MessageCircle className="h-4 w-4 text-[#0F766E] shrink-0" />
          <span className="truncate">Konsultasi Apoteker (WA)</span>
        </a>
        <button
          type="button"
          onClick={() => {
            setIsBackupModalOpen(true);
            setMobileOpen(false);
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
        >
          <Database className="h-4 w-4 text-slate-500 shrink-0" />
          <span className="truncate">Backup & Restore Data</span>
        </button>
        <button
          type="button"
          onClick={() => {
            resetDemoData();
            setMobileOpen(false);
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
        >
          <RotateCcw className="h-4 w-4 text-slate-500 shrink-0" />
          <span className="truncate">Reset Demo Data</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen print:hidden">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu Navigasi Apotek"
        >
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 print:hidden">
          {/* Left: Mobile Menu Trigger + Breadcrumbs */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-1 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-500 whitespace-nowrap">
                {activeRoleLabel}
              </span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {MENU_TITLES[activeMenu]}
              </span>
            </nav>
          </div>

          {/* Center/Right: Quick Role Switcher + Login Action */}
          <div className="flex items-center gap-3 shrink-0">
            <div
              role="group"
              aria-label="Quick Role Switcher"
              className="hidden md:flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {ROLE_OPTIONS.map((role) => {
                const selected = activeRole === role.id;
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => switchRole(role.id)}
                    aria-pressed={selected}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      selected
                        ? 'bg-[#0F766E] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                    }`}
                  >
                    {role.shortLabel}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="h-3.5 w-3.5 text-[#0F766E]" />
              <span>Masuk / Daftar</span>
            </button>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
