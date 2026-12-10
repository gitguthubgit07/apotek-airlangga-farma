export type GolonganObat = 'bebas' | 'bebas_terbatas' | 'keras';
export type PeranStaf = 'admin_gudang' | 'apoteker' | 'kasir' | 'pemilik';
export type RoleAktif = 'pelanggan' | PeranStaf;

export interface Pelanggan {
  id_pelanggan: number;
  nama: string;
  telepon: string;
  email: string;
  alamat: string;
}

export interface Staf {
  id_staf: number;
  nama: string;
  username: string;
  password_hash: string;
  peran: PeranStaf;
}

export interface Supplier {
  id_supplier: number;
  nama: string;
  telepon: string;
  alamat: string;
}

export interface Obat {
  id_obat: number;
  kode: string;
  nama: string;
  kategori: string;
  golongan: GolonganObat;
  satuan: string;
  harga_beli: number;
  harga_jual: number;
  stok_minimum: number;
}

export interface Pembelian {
  id_pembelian: number;
  id_supplier: number;
  id_admin: number;
  tanggal: string;       // ISO DATETIME
  nomor_faktur: string | null;
  status: 'draft' | 'dipesan' | 'diterima' | 'retur_sebagian' | 'dibatalkan';
  catatan_retur?: string;
}

export interface DetailPembelian {
  id_detail_beli: number;
  id_pembelian: number;
  id_obat: number;
  jumlah_pesan: number;
  jumlah_diterima: number;
  harga_beli: number;
  jumlah_retur?: number;
}

export interface BatchObat {
  id_batch: number;
  id_obat: number;
  id_detail_beli: number;
  nomor_batch: string;
  tanggal_kedaluwarsa: string; // Format ISO YYYY-MM-DD
  stok: number;
}

export interface Resep {
  id_resep: number;
  id_pelanggan: number;
  id_apoteker: number | null;
  file_resep: string;
  status: 'menunggu' | 'disetujui' | 'disesuaikan' | 'ditolak';
  waktu_unggah: string;
  waktu_verifikasi: string | null;
  catatan: string | null;
}

export interface Pesanan {
  id_pesanan: number;
  id_pelanggan: number;
  id_resep: number | null;
  tanggal: string;
  status:
    | 'menunggu_verifikasi_resep'
    | 'menunggu_pembayaran'
    | 'diproses'
    | 'siap_diambil'
    | 'dikirim'
    | 'selesai'
    | 'dibatalkan';
  metode_ambil: 'ambil_di_apotek' | 'diantar';
  total: number;
}

export interface DetailPesanan {
  id_detail_pesan: number;
  id_pesanan: number;
  id_obat: number;
  jumlah: number;
  harga_saat_pesan: number;
}

export interface Penjualan {
  id_penjualan: number;
  id_pelanggan: number | null;
  id_kasir: number;
  tanggal: string;
  total: number;
}

export interface DetailPenjualan {
  id_detail_jual: number;
  id_penjualan: number;
  id_batch: number;
  jumlah: number;
  harga_jual: number;
}

export interface Pembayaran {
  id_pembayaran: number;
  id_pesanan: number | null;     // XOR: either id_pesanan OR id_penjualan, never both
  id_penjualan: number | null;
  metode: 'tunai' | 'transfer' | 'qris' | 'ewallet';
  status: 'menunggu' | 'lunas' | 'gagal';
  jumlah: number;
  waktu: string;
}

// Auxiliary log for Kartu Stok (Stock Card) & Stock Opname UI
export interface MutasiStok {
  id_mutasi: number;
  tanggal: string;
  id_obat: number;
  nomor_batch: string;
  jenis: 'masuk' | 'keluar' | 'retur' | 'opname';
  perubahan: number;
  saldo_akhir: number;
  keterangan: string;
}

export interface ItemKeranjang {
  id_obat: number;
  jumlah: number;
}

export interface ApotekDatabaseState {
  pelanggan: Pelanggan[];
  staf: Staf[];
  supplier: Supplier[];
  obat: Obat[];
  pembelian: Pembelian[];
  detail_pembelian: DetailPembelian[];
  batch_obat: BatchObat[];
  resep: Resep[];
  pesanan: Pesanan[];
  detail_pesanan: DetailPesanan[];
  penjualan: Penjualan[];
  detail_penjualan: DetailPenjualan[];
  pembayaran: Pembayaran[];
  mutasi_stok: MutasiStok[];
}
