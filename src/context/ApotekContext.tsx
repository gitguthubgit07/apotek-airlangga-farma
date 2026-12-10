import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  ApotekDatabaseState,
  BatchObat,
  DetailPembelian,
  DetailPenjualan,
  DetailPesanan,
  ItemKeranjang,
  MutasiStok,
  Obat,
  Pelanggan,
  Pembayaran,
  Pembelian,
  Penjualan,
  Pesanan,
  Resep,
  RoleAktif,
  Staf,
  Supplier,
} from '../types/apotek';
import { createSeedData } from '../data/seedData';
import { alokasiStokFEFO, type AlokasiBatch } from '../services/fefoService';
import {
  prosesPenyesuaianResep,
  prosesVerifikasiResep,
  wajibUnggahResep,
} from '../services/resepService';
import { getHariIniISO } from '../utils/format';
import {
  hashPasswordSHA256,
  isSafePrescriptionDataUrl,
  isValidEmail,
  isValidPhoneID,
  sanitizePositiveInt,
  sanitizeText,
  trackUserEvent,
} from '../utils/security';

const STORAGE_KEY = 'apotek_airlangga_farma_db_v1';

export type ActiveMenu =
  | 'katalog'
  | 'checkout'
  | 'verifikasi_resep'
  | 'kasir_pos'
  | 'master_data'
  | 'pembelian_po'
  | 'monitoring_stok'
  | 'laporan_manajerial'
  | 'not_found';

export interface ToastNotice {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface StrukPOSData {
  penjualan: Penjualan;
  pembayaran: Pembayaran;
  kasirNama: string;
  pelangganNama: string;
  jumlahBayar: number;
  kembalian: number;
  items: {
    nama_obat: string;
    satuan: string;
    nomor_batch: string;
    tanggal_kedaluwarsa: string;
    jumlah: number;
    harga_jual: number;
    subtotal: number;
  }[];
}

export interface PenerimaanItemInput {
  id_detail_beli: number;
  jumlah_diterima: number;
  nomor_batch: string;
  tanggal_kedaluwarsa: string;
}

export interface ReturItemInput {
  id_detail_beli: number;
  jumlah_retur: number;
}

interface ApotekContextValue {
  db: ApotekDatabaseState;
  activeRole: RoleAktif;
  activeMenu: ActiveMenu;
  activePelanggan: Pelanggan;
  activeStaf: Staf | null;
  cart: ItemKeranjang[];
  toast: ToastNotice | null;
  isAuthModalOpen: boolean;
  isBackupModalOpen: boolean;

  setActiveMenu: (menu: ActiveMenu) => void;
  switchRole: (role: RoleAktif) => void;
  setIsAuthModalOpen: (open: boolean) => void;
  setIsBackupModalOpen: (open: boolean) => void;
  showToast: (type: ToastNotice['type'], message: string) => void;
  clearToast: () => void;

  // Auth & Registration
  loginPengguna: (identifier: string, password: string) => Promise<{ ok: boolean; message: string }>;
  registrasiPelanggan: (data: {
    nama: string;
    telepon: string;
    email: string;
    alamat: string;
    honeypot?: string;
  }) => { ok: boolean; message: string };

  // Cart & Pelanggan Checkout
  addToCart: (idObat: number, delta?: number) => void;
  setCartQty: (idObat: number, qty: number) => void;
  removeFromCart: (idObat: number) => void;
  clearCart: () => void;
  buatPesananPelanggan: (params: {
    metodeAmbil: 'ambil_di_apotek' | 'diantar';
    fileResepDataUrl: string | null;
  }) => { ok: boolean; message: string; idPesanan?: number };
  bayarPesananOnline: (
    idPesanan: number,
    metode: Pembayaran['metode']
  ) => { ok: boolean; message: string; alokasi?: AlokasiBatch[] };

  // Apoteker Verification
  verifikasiResepApoteker: (params: {
    idResep: number;
    keputusan: 'disetujui' | 'disesuaikan' | 'ditolak';
    catatan: string;
    penyesuaianJumlah?: Record<number, number>;
  }) => { ok: boolean; message: string };

  // Kasir POS
  prosesTransaksiPOS: (params: {
    items: { id_obat: number; jumlah: number }[];
    metode: Pembayaran['metode'];
    jumlahBayar: number;
    idPelanggan: number | null;
  }) => { ok: boolean; message: string; struk?: StrukPOSData };

  // Admin Gudang: Master Data
  simpanObat: (obat: Omit<Obat, 'id_obat'> & { id_obat?: number }) => { ok: boolean; message: string };
  hapusObat: (idObat: number) => { ok: boolean; message: string };
  simpanSupplier: (
    supplier: Omit<Supplier, 'id_supplier'> & { id_supplier?: number }
  ) => { ok: boolean; message: string };
  hapusSupplier: (idSupplier: number) => { ok: boolean; message: string };

  // Admin Gudang: PO, Receive, Retur
  buatPembelianPO: (params: {
    id_supplier: number;
    items: { id_obat: number; jumlah_pesan: number; harga_beli: number }[];
  }) => { ok: boolean; message: string };
  terimaBarangPO: (params: {
    id_pembelian: number;
    nomor_faktur: string;
    items: PenerimaanItemInput[];
  }) => { ok: boolean; message: string };
  returPembelianPO: (params: {
    id_pembelian: number;
    catatan_retur: string;
    items: ReturItemInput[];
  }) => { ok: boolean; message: string };

  // Admin Gudang: Stock Opname
  simpanStockOpname: (params: {
    id_batch: number;
    stok_fisik: number;
    keterangan: string;
  }) => { ok: boolean; message: string };

  // Persistence & Backup
  resetDemoData: () => void;
  exportBackupJSON: () => string;
  importBackupJSON: (rawJson: string) => { ok: boolean; message: string };
}

const ApotekContext = createContext<ApotekContextValue | null>(null);

function nextId<T extends object>(list: T[], key: keyof T): number {
  let max = 0;
  for (const item of list) {
    const val = Number(item[key]);
    if (Number.isFinite(val) && val > max) max = val;
  }
  return max + 1;
}

function loadInitialDB(): ApotekDatabaseState {
  if (typeof window === 'undefined') return createSeedData();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedData();
    const parsed = JSON.parse(raw) as Partial<ApotekDatabaseState>;
    if (
      !Array.isArray(parsed.obat) ||
      !Array.isArray(parsed.batch_obat) ||
      !Array.isArray(parsed.supplier) ||
      !Array.isArray(parsed.staf) ||
      !Array.isArray(parsed.pelanggan)
    ) {
      return createSeedData();
    }
    const fallback = createSeedData();
    return {
      pelanggan: parsed.pelanggan,
      staf: parsed.staf,
      supplier: parsed.supplier,
      obat: parsed.obat,
      pembelian: Array.isArray(parsed.pembelian) ? parsed.pembelian : fallback.pembelian,
      detail_pembelian: Array.isArray(parsed.detail_pembelian)
        ? parsed.detail_pembelian
        : fallback.detail_pembelian,
      batch_obat: parsed.batch_obat,
      resep: Array.isArray(parsed.resep) ? parsed.resep : fallback.resep,
      pesanan: Array.isArray(parsed.pesanan) ? parsed.pesanan : fallback.pesanan,
      detail_pesanan: Array.isArray(parsed.detail_pesanan)
        ? parsed.detail_pesanan
        : fallback.detail_pesanan,
      penjualan: Array.isArray(parsed.penjualan) ? parsed.penjualan : fallback.penjualan,
      detail_penjualan: Array.isArray(parsed.detail_penjualan)
        ? parsed.detail_penjualan
        : fallback.detail_penjualan,
      pembayaran: Array.isArray(parsed.pembayaran) ? parsed.pembayaran : fallback.pembayaran,
      mutasi_stok: Array.isArray(parsed.mutasi_stok) ? parsed.mutasi_stok : fallback.mutasi_stok,
    };
  } catch {
    return createSeedData();
  }
}

export function defaultMenuForRole(role: RoleAktif): ActiveMenu {
  switch (role) {
    case 'pelanggan':
      return 'katalog';
    case 'apoteker':
      return 'verifikasi_resep';
    case 'kasir':
      return 'kasir_pos';
    case 'admin_gudang':
      return 'monitoring_stok';
    case 'pemilik':
      return 'laporan_manajerial';
  }
}

export const ApotekProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<ApotekDatabaseState>(() => loadInitialDB());
  const [activeRole, setActiveRole] = useState<RoleAktif>('pelanggan');
  const [activeMenu, setActiveMenu] = useState<ActiveMenu>('katalog');
  const [activePelangganId, setActivePelangganId] = useState<number>(1);
  const [cart, setCart] = useState<ItemKeranjang[]>([]);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);

  // Sync to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore quota errors gracefully
    }
  }, [db]);

  // Handle unknown hash routes gracefully (Custom 404 support)
  useEffect(() => {
    const checkHash = () => {
      const hash = window.location.hash.replace(/^#\/?/, '').trim();
      if (!hash) return;
      const validMenus: ActiveMenu[] = [
        'katalog',
        'checkout',
        'verifikasi_resep',
        'kasir_pos',
        'master_data',
        'pembelian_po',
        'monitoring_stok',
        'laporan_manajerial',
      ];
      if (validMenus.includes(hash as ActiveMenu)) {
        setActiveMenu(hash as ActiveMenu);
      } else {
        setActiveMenu('not_found');
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, []);

  const showToast = useCallback((type: ToastNotice['type'], message: string) => {
    setToast({ id: Date.now(), type, message });
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const activePelanggan = useMemo<Pelanggan>(() => {
    return (
      db.pelanggan.find((p) => p.id_pelanggan === activePelangganId) ??
      db.pelanggan[0]
    );
  }, [db.pelanggan, activePelangganId]);

  const activeStaf = useMemo<Staf | null>(() => {
    if (activeRole === 'pelanggan') return null;
    return db.staf.find((s) => s.peran === activeRole) ?? null;
  }, [db.staf, activeRole]);

  const switchRole = useCallback((role: RoleAktif) => {
    setActiveRole(role);
    setActiveMenu(defaultMenuForRole(role));
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname);
    }
    trackUserEvent('cta_click', `switch_role:${role}`);
  }, []);

  const loginPengguna = useCallback(
    async (identifier: string, password: string): Promise<{ ok: boolean; message: string }> => {
      const cleanId = sanitizeText(identifier, 120).toLowerCase();
      if (!cleanId || password.length < 4) {
        return { ok: false, message: 'Masukkan email/username dan kata sandi yang valid.' };
      }

      // Cek staf berdasarkan username
      const stafMatch = db.staf.find((s) => s.username.toLowerCase() === cleanId);
      if (stafMatch) {
        const computedHash = await hashPasswordSHA256(password);
        const isDemoMatch = password === 'apotek123' || computedHash === stafMatch.password_hash;
        if (!isDemoMatch) {
          return { ok: false, message: 'Username atau kata sandi tidak cocok.' };
        }
        setActiveRole(stafMatch.peran);
        setActiveMenu(defaultMenuForRole(stafMatch.peran));
        setIsAuthModalOpen(false);
        showToast('success', `Berhasil masuk sebagai ${stafMatch.nama}.`);
        trackUserEvent('form_submit', `login_staf:${stafMatch.peran}`);
        return { ok: true, message: 'Berhasil masuk.' };
      }

      // Cek pelanggan berdasarkan email
      const pelangganMatch = db.pelanggan.find((p) => p.email.toLowerCase() === cleanId);
      if (pelangganMatch) {
        setActivePelangganId(pelangganMatch.id_pelanggan);
        setActiveRole('pelanggan');
        setActiveMenu('katalog');
        setIsAuthModalOpen(false);
        showToast('success', `Selamat datang kembali, ${pelangganMatch.nama}.`);
        trackUserEvent('form_submit', 'login_pelanggan');
        return { ok: true, message: 'Berhasil masuk.' };
      }

      return { ok: false, message: 'Akun tidak ditemukan. Periksa kembali kredensial Anda.' };
    },
    [db.staf, db.pelanggan, showToast]
  );

  const registrasiPelanggan = useCallback(
    (data: { nama: string; telepon: string; email: string; alamat: string; honeypot?: string }) => {
      // Anti-spam honeypot check
      if (data.honeypot && data.honeypot.trim().length > 0) {
        return { ok: false, message: 'Permintaan tidak dapat diproses.' };
      }
      const nama = sanitizeText(data.nama, 120);
      const telepon = sanitizeText(data.telepon, 25);
      const email = sanitizeText(data.email, 150).toLowerCase();
      const alamat = sanitizeText(data.alamat, 300);

      if (nama.length < 3) {
        return { ok: false, message: 'Nama lengkap minimal 3 karakter.' };
      }
      if (!isValidEmail(email)) {
        return { ok: false, message: 'Format email tidak valid.' };
      }
      if (!isValidPhoneID(telepon)) {
        return { ok: false, message: 'Nomor telepon Indonesia tidak valid (contoh: 0812xxxx).' };
      }
      if (alamat.length < 8) {
        return { ok: false, message: 'Alamat pengiriman minimal 8 karakter.' };
      }
      if (db.pelanggan.some((p) => p.email.toLowerCase() === email)) {
        return { ok: false, message: 'Email sudah terdaftar. Silakan masuk menggunakan akun Anda.' };
      }

      const newId = nextId(db.pelanggan, 'id_pelanggan');
      const newCustomer: Pelanggan = {
        id_pelanggan: newId,
        nama,
        telepon,
        email,
        alamat,
      };
      setDb((prev) => ({
        ...prev,
        pelanggan: [...prev.pelanggan, newCustomer],
      }));
      setActivePelangganId(newId);
      setActiveRole('pelanggan');
      setActiveMenu('katalog');
      setIsAuthModalOpen(false);
      showToast('success', `Registrasi berhasil. Selamat datang, ${nama}.`);
      trackUserEvent('form_submit', 'registrasi_pelanggan');
      return { ok: true, message: 'Registrasi berhasil.' };
    },
    [db.pelanggan, showToast]
  );

  // Cart actions
  const addToCart = useCallback((idObat: number, delta = 1) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id_obat === idObat);
      if (!existing) {
        if (delta <= 0) return prev;
        return [...prev, { id_obat: idObat, jumlah: delta }];
      }
      const nextQty = existing.jumlah + delta;
      if (nextQty <= 0) return prev.filter((i) => i.id_obat !== idObat);
      return prev.map((i) => (i.id_obat === idObat ? { ...i, jumlah: nextQty } : i));
    });
  }, []);

  const setCartQty = useCallback((idObat: number, qty: number) => {
    const cleanQty = sanitizePositiveInt(qty, 0, 500);
    setCart((prev) => {
      if (cleanQty <= 0) return prev.filter((i) => i.id_obat !== idObat);
      const exists = prev.some((i) => i.id_obat === idObat);
      if (!exists) return [...prev, { id_obat: idObat, jumlah: cleanQty }];
      return prev.map((i) => (i.id_obat === idObat ? { ...i, jumlah: cleanQty } : i));
    });
  }, []);

  const removeFromCart = useCallback((idObat: number) => {
    setCart((prev) => prev.filter((i) => i.id_obat !== idObat));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const buatPesananPelanggan = useCallback(
    (params: { metodeAmbil: 'ambil_di_apotek' | 'diantar'; fileResepDataUrl: string | null }) => {
      if (cart.length === 0) {
        return { ok: false, message: 'Keranjang belanja masih kosong.' };
      }

      const resolvedItems = cart
        .map((c) => {
          const obat = db.obat.find((o) => o.id_obat === c.id_obat);
          return obat ? { obat, jumlah: c.jumlah } : null;
        })
        .filter((x): x is { obat: Obat; jumlah: number } => x !== null);

      if (resolvedItems.length === 0) {
        return { ok: false, message: 'Obat pada keranjang tidak ditemukan.' };
      }

      const hariIni = getHariIniISO();
      // Cek kecukupan stok FEFO sebelum membuat pesanan
      for (const item of resolvedItems) {
        const cek = alokasiStokFEFO(db.batch_obat, item.obat.id_obat, item.jumlah, hariIni);
        if (!cek.sukses) {
          return {
            ok: false,
            message: `${item.obat.nama}: ${cek.pesan ?? 'Stok tidak mencukupi.'}`,
          };
        }
      }

      const perluResep = wajibUnggahResep(resolvedItems);
      if (perluResep) {
        if (!params.fileResepDataUrl || !isSafePrescriptionDataUrl(params.fileResepDataUrl)) {
          return {
            ok: false,
            message: 'Pesanan mengandung Obat Keras. Harap unggah foto resep dokter yang valid.',
          };
        }
      }

      const nowISO = new Date().toISOString();
      const total = resolvedItems.reduce((sum, i) => sum + i.obat.harga_jual * i.jumlah, 0);
      const idPesananBaru = nextId(db.pesanan, 'id_pesanan');

      let idResepBaru: number | null = null;
      let resepBaru: Resep | null = null;

      if (perluResep && params.fileResepDataUrl) {
        idResepBaru = nextId(db.resep, 'id_resep');
        resepBaru = {
          id_resep: idResepBaru,
          id_pelanggan: activePelanggan.id_pelanggan,
          id_apoteker: null,
          file_resep: params.fileResepDataUrl,
          status: 'menunggu',
          waktu_unggah: nowISO,
          waktu_verifikasi: null,
          catatan: null,
        };
      }

      const pesananBaru: Pesanan = {
        id_pesanan: idPesananBaru,
        id_pelanggan: activePelanggan.id_pelanggan,
        id_resep: idResepBaru,
        tanggal: nowISO,
        status: perluResep ? 'menunggu_verifikasi_resep' : 'menunggu_pembayaran',
        metode_ambil: params.metodeAmbil,
        total,
      };

      let nextDetailId = nextId(db.detail_pesanan, 'id_detail_pesan');
      const detailsBaru: DetailPesanan[] = resolvedItems.map((item) => ({
        id_detail_pesan: nextDetailId++,
        id_pesanan: idPesananBaru,
        id_obat: item.obat.id_obat,
        jumlah: item.jumlah,
        harga_saat_pesan: item.obat.harga_jual,
      }));

      setDb((prev) => ({
        ...prev,
        resep: resepBaru ? [resepBaru, ...prev.resep] : prev.resep,
        pesanan: [pesananBaru, ...prev.pesanan],
        detail_pesanan: [...prev.detail_pesanan, ...detailsBaru],
      }));

      setCart([]);
      trackUserEvent('form_submit', perluResep ? 'checkout_dengan_resep' : 'checkout_bebas');
      const msg = perluResep
        ? `Pesanan #${idPesananBaru} dibuat. Menunggu verifikasi resep oleh Apoteker.`
        : `Pesanan #${idPesananBaru} dibuat. Silakan lanjutkan pembayaran.`;
      showToast('success', msg);
      return { ok: true, message: msg, idPesanan: idPesananBaru };
    },
    [cart, db, activePelanggan.id_pelanggan, showToast]
  );

  const verifikasiResepApoteker = useCallback(
    (params: {
      idResep: number;
      keputusan: 'disetujui' | 'disesuaikan' | 'ditolak';
      catatan: string;
      penyesuaianJumlah?: Record<number, number>;
    }) => {
      const resepTarget = db.resep.find((r) => r.id_resep === params.idResep);
      if (!resepTarget) return { ok: false, message: 'Data resep tidak ditemukan.' };
      const pesananTarget = db.pesanan.find((p) => p.id_resep === params.idResep);
      if (!pesananTarget) return { ok: false, message: 'Pesanan terkait resep tidak ditemukan.' };

      const idApoteker =
        db.staf.find((s) => s.peran === 'apoteker')?.id_staf ?? 2;

      if (params.keputusan === 'ditolak') {
        const cleanCatatan = sanitizeText(params.catatan, 500);
        if (cleanCatatan.length < 5) {
          return { ok: false, message: 'Alasan penolakan resep wajib diisi (minimal 5 karakter).' };
        }
        const hasil = prosesVerifikasiResep('ditolak', idApoteker, cleanCatatan);
        setDb((prev) => ({
          ...prev,
          resep: prev.resep.map((r) =>
            r.id_resep === params.idResep
              ? {
                  ...r,
                  status: hasil.status,
                  id_apoteker: hasil.id_apoteker,
                  waktu_verifikasi: hasil.waktu_verifikasi,
                  catatan: hasil.catatan,
                }
              : r
          ),
          pesanan: prev.pesanan.map((p) =>
            p.id_pesanan === pesananTarget.id_pesanan
              ? { ...p, status: 'dibatalkan' }
              : p
          ),
        }));
        showToast('info', `Resep #${params.idResep} ditolak dan pesanan dibatalkan.`);
        return { ok: true, message: 'Resep ditolak.' };
      }

      if (params.keputusan === 'disesuaikan') {
        const detailLama = db.detail_pesanan.filter(
          (d) => d.id_pesanan === pesananTarget.id_pesanan
        );
        const hasilAdj = prosesPenyesuaianResep(
          detailLama,
          params.penyesuaianJumlah ?? {},
          idApoteker,
          params.catatan
        );

        // Pastikan stok layak FEFO cukup untuk jumlah yang disesuaikan
        const hariIni = getHariIniISO();
        for (const d of hasilAdj.detailBaru) {
          const cek = alokasiStokFEFO(db.batch_obat, d.id_obat, d.jumlah, hariIni);
          if (!cek.sukses) {
            const obatNama = db.obat.find((o) => o.id_obat === d.id_obat)?.nama ?? 'Obat';
            return { ok: false, message: `${obatNama}: ${cek.pesan}` };
          }
        }

        const updatedIds = new Map(hasilAdj.detailBaru.map((d) => [d.id_detail_pesan, d]));
        setDb((prev) => ({
          ...prev,
          resep: prev.resep.map((r) =>
            r.id_resep === params.idResep
              ? {
                  ...r,
                  status: hasilAdj.status,
                  id_apoteker: hasilAdj.id_apoteker,
                  waktu_verifikasi: hasilAdj.waktu_verifikasi,
                  catatan: hasilAdj.catatan,
                }
              : r
          ),
          detail_pesanan: prev.detail_pesanan.map(
            (d) => updatedIds.get(d.id_detail_pesan) ?? d
          ),
          pesanan: prev.pesanan.map((p) =>
            p.id_pesanan === pesananTarget.id_pesanan
              ? { ...p, status: 'menunggu_pembayaran', total: hasilAdj.totalBaru }
              : p
          ),
        }));
        showToast('success', `Resep #${params.idResep} disesuaikan. Pembayaran pelanggan kini terbuka.`);
        return { ok: true, message: 'Resep disesuaikan dan dibuka untuk pembayaran.' };
      }

      // disetujui
      const hasil = prosesVerifikasiResep(
        'disetujui',
        idApoteker,
        params.catatan || 'Resep terverifikasi sesuai ketentuan klinis.'
      );
      setDb((prev) => ({
        ...prev,
        resep: prev.resep.map((r) =>
          r.id_resep === params.idResep
            ? {
                ...r,
                status: hasil.status,
                id_apoteker: hasil.id_apoteker,
                waktu_verifikasi: hasil.waktu_verifikasi,
                catatan: hasil.catatan,
              }
            : r
        ),
        pesanan: prev.pesanan.map((p) =>
          p.id_pesanan === pesananTarget.id_pesanan
            ? { ...p, status: 'menunggu_pembayaran' }
            : p
        ),
      }));
      showToast('success', `Resep #${params.idResep} disetujui. Pelanggan dapat membayar sekarang.`);
      return { ok: true, message: 'Resep disetujui.' };
    },
    [db, showToast]
  );

  const bayarPesananOnline = useCallback(
    (idPesanan: number, metode: Pembayaran['metode']) => {
      const pesananTarget = db.pesanan.find((p) => p.id_pesanan === idPesanan);
      if (!pesananTarget) {
        return { ok: false, message: 'Pesanan tidak ditemukan.' };
      }
      if (pesananTarget.status !== 'menunggu_pembayaran') {
        return {
          ok: false,
          message: 'Pesanan belum dapat dibayar (menunggu verifikasi resep atau sudah diproses).',
        };
      }

      const detailItems = db.detail_pesanan.filter((d) => d.id_pesanan === idPesanan);
      const hariIni = getHariIniISO();
      let workingBatches = db.batch_obat.map((b) => ({ ...b }));
      const allAlokasi: AlokasiBatch[] = [];
      let nextMutasiId = nextId(db.mutasi_stok, 'id_mutasi');
      const mutasiBaru: MutasiStok[] = [];
      const nowISO = new Date().toISOString();

      for (const item of detailItems) {
        const res = alokasiStokFEFO(workingBatches, item.id_obat, item.jumlah, hariIni);
        if (!res.sukses) {
          const obatNama = db.obat.find((o) => o.id_obat === item.id_obat)?.nama ?? 'Obat';
          return { ok: false, message: `${obatNama}: ${res.pesan}` };
        }
        workingBatches = res.sisaStokBaru;
        for (const alloc of res.alokasi) {
          allAlokasi.push(alloc);
          const updatedBatch = workingBatches.find((b) => b.id_batch === alloc.id_batch);
          mutasiBaru.push({
            id_mutasi: nextMutasiId++,
            tanggal: nowISO,
            id_obat: item.id_obat,
            nomor_batch: alloc.nomor_batch,
            jenis: 'keluar',
            perubahan: -alloc.jumlah_diambil,
            saldo_akhir: updatedBatch?.stok ?? 0,
            keterangan: `Pembayaran Pesanan Online #${idPesanan} (FEFO)`,
          });
        }
      }

      const pembayaranBaru: Pembayaran = {
        id_pembayaran: nextId(db.pembayaran, 'id_pembayaran'),
        id_pesanan: idPesanan,
        id_penjualan: null, // Strict XOR
        metode,
        status: 'lunas',
        jumlah: pesananTarget.total,
        waktu: nowISO,
      };

      const nextStatus: Pesanan['status'] =
        pesananTarget.metode_ambil === 'ambil_di_apotek' ? 'siap_diambil' : 'diproses';

      setDb((prev) => ({
        ...prev,
        batch_obat: workingBatches,
        pembayaran: [pembayaranBaru, ...prev.pembayaran],
        mutasi_stok: [...mutasiBaru, ...prev.mutasi_stok],
        pesanan: prev.pesanan.map((p) =>
          p.id_pesanan === idPesanan ? { ...p, status: nextStatus } : p
        ),
      }));

      trackUserEvent('form_submit', `bayar_pesanan:${metode}`);
      showToast(
        'success',
        `Pembayaran Pesanan #${idPesanan} lunas! Stok dipotong otomatis secara FEFO.`
      );
      return { ok: true, message: 'Pembayaran berhasil.', alokasi: allAlokasi };
    },
    [db, showToast]
  );

  const prosesTransaksiPOS = useCallback(
    (params: {
      items: { id_obat: number; jumlah: number }[];
      metode: Pembayaran['metode'];
      jumlahBayar: number;
      idPelanggan: number | null;
    }): { ok: boolean; message: string; struk?: StrukPOSData } => {
      if (params.items.length === 0) {
        return { ok: false, message: 'Tambahkan minimal 1 obat ke keranjang POS.' };
      }

      const hariIni = getHariIniISO();
      let workingBatches = db.batch_obat.map((b) => ({ ...b }));
      const nowISO = new Date().toISOString();
      const idPenjualanBaru = nextId(db.penjualan, 'id_penjualan');
      let nextDetailJualId = nextId(db.detail_penjualan, 'id_detail_jual');
      let nextMutasiId = nextId(db.mutasi_stok, 'id_mutasi');

      const detailJualBaru: DetailPenjualan[] = [];
      const mutasiBaru: MutasiStok[] = [];
      const strukItems: StrukPOSData['items'] = [];
      let total = 0;

      for (const item of params.items) {
        const obat = db.obat.find((o) => o.id_obat === item.id_obat);
        if (!obat) return { ok: false, message: 'Data obat tidak valid.' };

        const res = alokasiStokFEFO(workingBatches, obat.id_obat, item.jumlah, hariIni);
        if (!res.sukses) {
          return { ok: false, message: `${obat.nama}: ${res.pesan}` };
        }
        workingBatches = res.sisaStokBaru;

        for (const alloc of res.alokasi) {
          const subtotal = alloc.jumlah_diambil * obat.harga_jual;
          total += subtotal;
          detailJualBaru.push({
            id_detail_jual: nextDetailJualId++,
            id_penjualan: idPenjualanBaru,
            id_batch: alloc.id_batch,
            jumlah: alloc.jumlah_diambil,
            harga_jual: obat.harga_jual,
          });
          const updatedBatch = workingBatches.find((b) => b.id_batch === alloc.id_batch);
          mutasiBaru.push({
            id_mutasi: nextMutasiId++,
            tanggal: nowISO,
            id_obat: obat.id_obat,
            nomor_batch: alloc.nomor_batch,
            jenis: 'keluar',
            perubahan: -alloc.jumlah_diambil,
            saldo_akhir: updatedBatch?.stok ?? 0,
            keterangan: `Penjualan Kasir POS #${idPenjualanBaru} (FEFO)`,
          });
          strukItems.push({
            nama_obat: obat.nama,
            satuan: obat.satuan,
            nomor_batch: alloc.nomor_batch,
            tanggal_kedaluwarsa: alloc.tanggal_kedaluwarsa,
            jumlah: alloc.jumlah_diambil,
            harga_jual: obat.harga_jual,
            subtotal,
          });
        }
      }

      const bayarFinal = params.metode === 'tunai' ? params.jumlahBayar : total;
      if (params.metode === 'tunai' && bayarFinal < total) {
        return { ok: false, message: 'Jumlah uang tunai kurang dari total belanja.' };
      }

      const kasirStaf = db.staf.find((s) => s.peran === 'kasir') ?? db.staf[0];
      const penjualanBaru: Penjualan = {
        id_penjualan: idPenjualanBaru,
        id_pelanggan: params.idPelanggan,
        id_kasir: kasirStaf.id_staf,
        tanggal: nowISO,
        total,
      };

      const pembayaranBaru: Pembayaran = {
        id_pembayaran: nextId(db.pembayaran, 'id_pembayaran'),
        id_pesanan: null, // Strict XOR
        id_penjualan: idPenjualanBaru,
        metode: params.metode,
        status: 'lunas',
        jumlah: total,
        waktu: nowISO,
      };

      setDb((prev) => ({
        ...prev,
        batch_obat: workingBatches,
        penjualan: [penjualanBaru, ...prev.penjualan],
        detail_penjualan: [...prev.detail_penjualan, ...detailJualBaru],
        pembayaran: [pembayaranBaru, ...prev.pembayaran],
        mutasi_stok: [...mutasiBaru, ...prev.mutasi_stok],
      }));

      const pelangganNama = params.idPelanggan
        ? db.pelanggan.find((p) => p.id_pelanggan === params.idPelanggan)?.nama ?? 'Umum'
        : 'Pelanggan Umum (Walk-in)';

      const struk: StrukPOSData = {
        penjualan: penjualanBaru,
        pembayaran: pembayaranBaru,
        kasirNama: kasirStaf.nama,
        pelangganNama,
        jumlahBayar: bayarFinal,
        kembalian: Math.max(0, bayarFinal - total),
        items: strukItems,
      };

      trackUserEvent('form_submit', `pos_checkout:${params.metode}`);
      showToast('success', `Transaksi POS #${idPenjualanBaru} berhasil dicatat dengan FEFO.`);
      return { ok: true, message: 'Transaksi berhasil.', struk };
    },
    [db, showToast]
  );

  // Admin Gudang: CRUD Obat
  const simpanObat = useCallback(
    (input: Omit<Obat, 'id_obat'> & { id_obat?: number }) => {
      const kode = sanitizeText(input.kode, 32).toUpperCase();
      const nama = sanitizeText(input.nama, 150);
      const kategori = sanitizeText(input.kategori, 80);
      const satuan = sanitizeText(input.satuan, 30);
      const harga_beli = sanitizePositiveInt(input.harga_beli, 0, 100_000_000);
      const harga_jual = sanitizePositiveInt(input.harga_jual, 0, 100_000_000);
      const stok_minimum = sanitizePositiveInt(input.stok_minimum, 1, 10_000);

      if (!kode || !nama || !kategori || !satuan) {
        return { ok: false, message: 'Lengkapi kode, nama, kategori, dan satuan obat.' };
      }
      if (harga_jual < harga_beli) {
        return { ok: false, message: 'Harga jual tidak boleh lebih rendah dari harga beli.' };
      }

      const duplicate = db.obat.find(
        (o) => o.kode.toUpperCase() === kode && o.id_obat !== input.id_obat
      );
      if (duplicate) {
        return { ok: false, message: `Kode obat ${kode} sudah digunakan.` };
      }

      if (input.id_obat) {
        setDb((prev) => ({
          ...prev,
          obat: prev.obat.map((o) =>
            o.id_obat === input.id_obat
              ? {
                  ...o,
                  kode,
                  nama,
                  kategori,
                  golongan: input.golongan,
                  satuan,
                  harga_beli,
                  harga_jual,
                  stok_minimum,
                }
              : o
          ),
        }));
        showToast('success', `Data obat ${nama} berhasil diperbarui.`);
        return { ok: true, message: 'Obat diperbarui.' };
      }

      const newId = nextId(db.obat, 'id_obat');
      const newObat: Obat = {
        id_obat: newId,
        kode,
        nama,
        kategori,
        golongan: input.golongan,
        satuan,
        harga_beli,
        harga_jual,
        stok_minimum,
      };
      setDb((prev) => ({ ...prev, obat: [...prev.obat, newObat] }));
      showToast('success', `Obat baru ${nama} ditambahkan ke master data.`);
      return { ok: true, message: 'Obat ditambahkan.' };
    },
    [db.obat, showToast]
  );

  const hapusObat = useCallback(
    (idObat: number) => {
      const hasStock = db.batch_obat.some((b) => b.id_obat === idObat && b.stok > 0);
      if (hasStock) {
        return {
          ok: false,
          message: 'Obat masih memiliki stok batch aktif dan tidak dapat dihapus.',
        };
      }
      setDb((prev) => ({
        ...prev,
        obat: prev.obat.filter((o) => o.id_obat !== idObat),
      }));
      showToast('info', 'Data master obat berhasil dihapus.');
      return { ok: true, message: 'Obat dihapus.' };
    },
    [db.batch_obat, showToast]
  );

  const simpanSupplier = useCallback(
    (input: Omit<Supplier, 'id_supplier'> & { id_supplier?: number }) => {
      const nama = sanitizeText(input.nama, 150);
      const telepon = sanitizeText(input.telepon, 25);
      const alamat = sanitizeText(input.alamat, 300);

      if (nama.length < 3 || telepon.length < 6 || alamat.length < 5) {
        return { ok: false, message: 'Lengkapi nama PBF, nomor telepon, dan alamat supplier.' };
      }

      if (input.id_supplier) {
        setDb((prev) => ({
          ...prev,
          supplier: prev.supplier.map((s) =>
            s.id_supplier === input.id_supplier ? { ...s, nama, telepon, alamat } : s
          ),
        }));
        showToast('success', `Supplier ${nama} diperbarui.`);
        return { ok: true, message: 'Supplier diperbarui.' };
      }

      const newSupplier: Supplier = {
        id_supplier: nextId(db.supplier, 'id_supplier'),
        nama,
        telepon,
        alamat,
      };
      setDb((prev) => ({ ...prev, supplier: [...prev.supplier, newSupplier] }));
      showToast('success', `Supplier ${nama} berhasil ditambahkan.`);
      return { ok: true, message: 'Supplier ditambahkan.' };
    },
    [db.supplier, showToast]
  );

  const hapusSupplier = useCallback(
    (idSupplier: number) => {
      const hasPO = db.pembelian.some((p) => p.id_supplier === idSupplier);
      if (hasPO) {
        return {
          ok: false,
          message: 'Supplier memiliki riwayat Purchase Order dan tidak dapat dihapus.',
        };
      }
      setDb((prev) => ({
        ...prev,
        supplier: prev.supplier.filter((s) => s.id_supplier !== idSupplier),
      }));
      showToast('info', 'Data supplier berhasil dihapus.');
      return { ok: true, message: 'Supplier dihapus.' };
    },
    [db.pembelian, showToast]
  );

  // Admin Gudang: Purchase Order
  const buatPembelianPO = useCallback(
    (params: {
      id_supplier: number;
      items: { id_obat: number; jumlah_pesan: number; harga_beli: number }[];
    }) => {
      if (!params.id_supplier || params.items.length === 0) {
        return { ok: false, message: 'Pilih supplier dan tambahkan minimal 1 item obat.' };
      }
      const adminStaf = db.staf.find((s) => s.peran === 'admin_gudang') ?? db.staf[0];
      const newPOId = nextId(db.pembelian, 'id_pembelian');
      let nextDetailId = nextId(db.detail_pembelian, 'id_detail_beli');

      const poBaru: Pembelian = {
        id_pembelian: newPOId,
        id_supplier: params.id_supplier,
        id_admin: adminStaf.id_staf,
        tanggal: new Date().toISOString(),
        nomor_faktur: null,
        status: 'dipesan',
      };

      const detailsBaru: DetailPembelian[] = params.items.map((item) => ({
        id_detail_beli: nextDetailId++,
        id_pembelian: newPOId,
        id_obat: item.id_obat,
        jumlah_pesan: sanitizePositiveInt(item.jumlah_pesan, 1, 10000),
        jumlah_diterima: 0,
        harga_beli: sanitizePositiveInt(item.harga_beli, 0, 100_000_000),
      }));

      setDb((prev) => ({
        ...prev,
        pembelian: [poBaru, ...prev.pembelian],
        detail_pembelian: [...prev.detail_pembelian, ...detailsBaru],
      }));

      showToast('success', `Purchase Order #${newPOId} berhasil dibuat dan dikirim ke PBF.`);
      return { ok: true, message: 'PO berhasil dibuat.' };
    },
    [db, showToast]
  );

  const terimaBarangPO = useCallback(
    (params: {
      id_pembelian: number;
      nomor_faktur: string;
      items: PenerimaanItemInput[];
    }) => {
      const po = db.pembelian.find((p) => p.id_pembelian === params.id_pembelian);
      if (!po) return { ok: false, message: 'PO tidak ditemukan.' };
      const faktur = sanitizeText(params.nomor_faktur, 60).toUpperCase();
      if (faktur.length < 3) {
        return { ok: false, message: 'Nomor faktur PBF wajib diisi.' };
      }

      const nowISO = new Date().toISOString();
      let nextBatchId = nextId(db.batch_obat, 'id_batch');
      let nextMutasiId = nextId(db.mutasi_stok, 'id_mutasi');
      const workingBatches = db.batch_obat.map((b) => ({ ...b }));
      const mutasiBaru: MutasiStok[] = [];
      const diterimaMap = new Map<number, number>();

      for (const item of params.items) {
        const detail = db.detail_pembelian.find(
          (d) => d.id_detail_beli === item.id_detail_beli && d.id_pembelian === params.id_pembelian
        );
        if (!detail) continue;

        const qty = sanitizePositiveInt(item.jumlah_diterima, 0, 10000);
        const nomorBatch = sanitizeText(item.nomor_batch, 64).toUpperCase();
        if (qty > 0 && (!nomorBatch || !item.tanggal_kedaluwarsa)) {
          return {
            ok: false,
            message: 'Nomor batch dan tanggal kedaluwarsa wajib diisi untuk setiap barang diterima.',
          };
        }

        diterimaMap.set(detail.id_detail_beli, qty);
        if (qty <= 0) continue;

        const existingBatchIdx = workingBatches.findIndex(
          (b) => b.id_obat === detail.id_obat && b.nomor_batch.toUpperCase() === nomorBatch
        );

        let saldoAkhir = qty;
        if (existingBatchIdx >= 0) {
          workingBatches[existingBatchIdx] = {
            ...workingBatches[existingBatchIdx],
            stok: workingBatches[existingBatchIdx].stok + qty,
            tanggal_kedaluwarsa: item.tanggal_kedaluwarsa,
          };
          saldoAkhir = workingBatches[existingBatchIdx].stok;
        } else {
          const batchBaru: BatchObat = {
            id_batch: nextBatchId++,
            id_obat: detail.id_obat,
            id_detail_beli: detail.id_detail_beli,
            nomor_batch: nomorBatch,
            tanggal_kedaluwarsa: item.tanggal_kedaluwarsa,
            stok: qty,
          };
          workingBatches.push(batchBaru);
        }

        mutasiBaru.push({
          id_mutasi: nextMutasiId++,
          tanggal: nowISO,
          id_obat: detail.id_obat,
          nomor_batch: nomorBatch,
          jenis: 'masuk',
          perubahan: qty,
          saldo_akhir: saldoAkhir,
          keterangan: `Penerimaan PO #${params.id_pembelian} (Faktur ${faktur})`,
        });
      }

      setDb((prev) => ({
        ...prev,
        pembelian: prev.pembelian.map((p) =>
          p.id_pembelian === params.id_pembelian
            ? { ...p, nomor_faktur: faktur, status: 'diterima' }
            : p
        ),
        detail_pembelian: prev.detail_pembelian.map((d) =>
          diterimaMap.has(d.id_detail_beli)
            ? { ...d, jumlah_diterima: diterimaMap.get(d.id_detail_beli) ?? d.jumlah_diterima }
            : d
        ),
        batch_obat: workingBatches,
        mutasi_stok: [...mutasiBaru, ...prev.mutasi_stok],
      }));

      showToast(
        'success',
        `Barang PO #${params.id_pembelian} diterima (Faktur ${faktur}). Batch stok diperbarui.`
      );
      return { ok: true, message: 'Penerimaan barang tercatat.' };
    },
    [db, showToast]
  );

  const returPembelianPO = useCallback(
    (params: {
      id_pembelian: number;
      catatan_retur: string;
      items: ReturItemInput[];
    }) => {
      const catatan = sanitizeText(params.catatan_retur, 300);
      if (catatan.length < 4) {
        return { ok: false, message: 'Alasan/catatan retur ke PBF wajib diisi.' };
      }

      const nowISO = new Date().toISOString();
      const workingBatches = db.batch_obat.map((b) => ({ ...b }));
      const mutasiBaru: MutasiStok[] = [];
      let nextMutasiId = nextId(db.mutasi_stok, 'id_mutasi');
      const returMap = new Map<number, number>();
      let totalDiretur = 0;

      for (const item of params.items) {
        const qtyRetur = sanitizePositiveInt(item.jumlah_retur, 0, 10000);
        if (qtyRetur <= 0) continue;
        const detail = db.detail_pembelian.find(
          (d) => d.id_detail_beli === item.id_detail_beli && d.id_pembelian === params.id_pembelian
        );
        if (!detail) continue;

        const maxRetur = Math.max(0, detail.jumlah_diterima - (detail.jumlah_retur ?? 0));
        if (qtyRetur > maxRetur) {
          return { ok: false, message: 'Jumlah retur melebihi jumlah barang diterima.' };
        }

        const batchIdx = workingBatches.findIndex(
          (b) => b.id_detail_beli === detail.id_detail_beli && b.stok >= qtyRetur
        );
        if (batchIdx >= 0) {
          workingBatches[batchIdx] = {
            ...workingBatches[batchIdx],
            stok: workingBatches[batchIdx].stok - qtyRetur,
          };
          mutasiBaru.push({
            id_mutasi: nextMutasiId++,
            tanggal: nowISO,
            id_obat: detail.id_obat,
            nomor_batch: workingBatches[batchIdx].nomor_batch,
            jenis: 'retur',
            perubahan: -qtyRetur,
            saldo_akhir: workingBatches[batchIdx].stok,
            keterangan: `Retur PO #${params.id_pembelian} ke PBF: ${catatan}`,
          });
        }

        returMap.set(detail.id_detail_beli, (detail.jumlah_retur ?? 0) + qtyRetur);
        totalDiretur += qtyRetur;
      }

      if (totalDiretur <= 0) {
        return { ok: false, message: 'Masukkan minimal 1 item untuk diretur.' };
      }

      setDb((prev) => ({
        ...prev,
        pembelian: prev.pembelian.map((p) =>
          p.id_pembelian === params.id_pembelian
            ? { ...p, status: 'retur_sebagian', catatan_retur: catatan }
            : p
        ),
        detail_pembelian: prev.detail_pembelian.map((d) =>
          returMap.has(d.id_detail_beli)
            ? { ...d, jumlah_retur: returMap.get(d.id_detail_beli) }
            : d
        ),
        batch_obat: workingBatches,
        mutasi_stok: [...mutasiBaru, ...prev.mutasi_stok],
      }));

      showToast('info', `Retur PO #${params.id_pembelian} dicatat dan stok batch disesuaikan.`);
      return { ok: true, message: 'Retur tercatat.' };
    },
    [db, showToast]
  );

  // Admin Gudang: Stock Opname
  const simpanStockOpname = useCallback(
    (params: { id_batch: number; stok_fisik: number; keterangan: string }) => {
      const batch = db.batch_obat.find((b) => b.id_batch === params.id_batch);
      if (!batch) return { ok: false, message: 'Batch obat tidak ditemukan.' };

      const stokFisik = sanitizePositiveInt(params.stok_fisik, 0, 100000);
      const selisih = stokFisik - batch.stok;
      const ket = sanitizeText(params.keterangan, 250) || 'Penyesuaian hasil Stock Opname berkala';

      const mutasiBaru: MutasiStok = {
        id_mutasi: nextId(db.mutasi_stok, 'id_mutasi'),
        tanggal: new Date().toISOString(),
        id_obat: batch.id_obat,
        nomor_batch: batch.nomor_batch,
        jenis: 'opname',
        perubahan: selisih,
        saldo_akhir: stokFisik,
        keterangan: `Stock Opname (${selisih >= 0 ? `+${selisih}` : selisih}): ${ket}`,
      };

      setDb((prev) => ({
        ...prev,
        batch_obat: prev.batch_obat.map((b) =>
          b.id_batch === params.id_batch ? { ...b, stok: stokFisik } : b
        ),
        mutasi_stok: [mutasiBaru, ...prev.mutasi_stok],
      }));

      showToast('success', `Stock Opname batch ${batch.nomor_batch} tersimpan (selisih ${selisih}).`);
      return { ok: true, message: 'Stock Opname tersimpan.' };
    },
    [db, showToast]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedData();
    setDb(fresh);
    setCart([]);
    setActivePelangganId(1);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    showToast('info', 'Data demo Apotek Airlangga Farma berhasil direset ke kondisi awal.');
  }, [showToast]);

  const exportBackupJSON = useCallback(() => {
    return JSON.stringify(
      {
        app: 'Apotek Airlangga Farma',
        exported_at: new Date().toISOString(),
        schema_version: '1.0',
        data: db,
      },
      null,
      2
    );
  }, [db]);

  const importBackupJSON = useCallback(
    (rawJson: string) => {
      try {
        const parsed = JSON.parse(rawJson);
        const candidate = (parsed?.data ?? parsed) as Partial<ApotekDatabaseState>;
        if (
          !Array.isArray(candidate.obat) ||
          !Array.isArray(candidate.batch_obat) ||
          !Array.isArray(candidate.supplier) ||
          !Array.isArray(candidate.pelanggan) ||
          !Array.isArray(candidate.staf)
        ) {
          return { ok: false, message: 'Struktur file backup JSON tidak valid.' };
        }
        const fallback = createSeedData();
        setDb({
          pelanggan: candidate.pelanggan,
          staf: candidate.staf,
          supplier: candidate.supplier,
          obat: candidate.obat,
          pembelian: Array.isArray(candidate.pembelian) ? candidate.pembelian : fallback.pembelian,
          detail_pembelian: Array.isArray(candidate.detail_pembelian)
            ? candidate.detail_pembelian
            : fallback.detail_pembelian,
          batch_obat: candidate.batch_obat,
          resep: Array.isArray(candidate.resep) ? candidate.resep : fallback.resep,
          pesanan: Array.isArray(candidate.pesanan) ? candidate.pesanan : fallback.pesanan,
          detail_pesanan: Array.isArray(candidate.detail_pesanan)
            ? candidate.detail_pesanan
            : fallback.detail_pesanan,
          penjualan: Array.isArray(candidate.penjualan) ? candidate.penjualan : fallback.penjualan,
          detail_penjualan: Array.isArray(candidate.detail_penjualan)
            ? candidate.detail_penjualan
            : fallback.detail_penjualan,
          pembayaran: Array.isArray(candidate.pembayaran)
            ? candidate.pembayaran
            : fallback.pembayaran,
          mutasi_stok: Array.isArray(candidate.mutasi_stok)
            ? candidate.mutasi_stok
            : fallback.mutasi_stok,
        });
        showToast('success', 'Restore database backup berhasil diterapkan.');
        return { ok: true, message: 'Restore berhasil.' };
      } catch {
        return { ok: false, message: 'Gagal membaca file JSON. Pastikan format valid.' };
      }
    },
    [showToast]
  );

  const value = useMemo<ApotekContextValue>(
    () => ({
      db,
      activeRole,
      activeMenu,
      activePelanggan,
      activeStaf,
      cart,
      toast,
      isAuthModalOpen,
      isBackupModalOpen,
      setActiveMenu,
      switchRole,
      setIsAuthModalOpen,
      setIsBackupModalOpen,
      showToast,
      clearToast,
      loginPengguna,
      registrasiPelanggan,
      addToCart,
      setCartQty,
      removeFromCart,
      clearCart,
      buatPesananPelanggan,
      bayarPesananOnline,
      verifikasiResepApoteker,
      prosesTransaksiPOS,
      simpanObat,
      hapusObat,
      simpanSupplier,
      hapusSupplier,
      buatPembelianPO,
      terimaBarangPO,
      returPembelianPO,
      simpanStockOpname,
      resetDemoData,
      exportBackupJSON,
      importBackupJSON,
    }),
    [
      db,
      activeRole,
      activeMenu,
      activePelanggan,
      activeStaf,
      cart,
      toast,
      isAuthModalOpen,
      isBackupModalOpen,
      switchRole,
      showToast,
      clearToast,
      loginPengguna,
      registrasiPelanggan,
      addToCart,
      setCartQty,
      removeFromCart,
      clearCart,
      buatPesananPelanggan,
      bayarPesananOnline,
      verifikasiResepApoteker,
      prosesTransaksiPOS,
      simpanObat,
      hapusObat,
      simpanSupplier,
      hapusSupplier,
      buatPembelianPO,
      terimaBarangPO,
      returPembelianPO,
      simpanStockOpname,
      resetDemoData,
      exportBackupJSON,
      importBackupJSON,
    ]
  );

  return <ApotekContext.Provider value={value}>{children}</ApotekContext.Provider>;
};

export function useApotek(): ApotekContextValue {
  const ctx = useContext(ApotekContext);
  if (!ctx) throw new Error('useApotek harus digunakan di dalam ApotekProvider');
  return ctx;
}
