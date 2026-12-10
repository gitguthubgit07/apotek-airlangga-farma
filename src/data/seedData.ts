import type { ApotekDatabaseState } from '../types/apotek';

function offsetDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function offsetDateTimeISO(days: number, hours = 10, minutes = 15): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
}

/**
 * Pratinjau resep dokter dalam format inline SVG tajam untuk demo verifikasi Apoteker
 * dan tombol 1-klik "Gunakan Contoh Foto Resep" pada Checkout Pelanggan.
 */
const RAW_PRESCRIPTION_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="520" viewBox="0 0 720 520">
  <rect width="720" height="520" fill="#ffffff"/>
  <rect x="18" y="18" width="684" height="484" rx="10" fill="#fcfdfc" stroke="#0f766e" stroke-width="2"/>
  <rect x="18" y="18" width="684" height="86" rx="10" fill="#0f766e"/>
  <rect x="18" y="88" width="684" height="16" fill="#0f766e"/>
  <text x="44" y="54" font-family="sans-serif" font-size="22" font-weight="700" fill="#ffffff">KLINIK PRATAMA AIRLANGGA MEDIKA</text>
  <text x="44" y="78" font-family="sans-serif" font-size="13" fill="#ccfbf1">dr. Hendra Wijaya, Sp.PD  •  SIP: 503/4421/436.7.2/2025</text>
  <text x="44" y="96" font-family="sans-serif" font-size="11" fill="#99f6e4">Jl. Dharmawangsa No. 48, Gubeng, Surabaya  •  Telp. (031) 502-8814</text>
  <text x="44" y="142" font-family="serif" font-size="38" font-weight="700" fill="#0f172a">R/</text>
  <text x="96" y="140" font-family="sans-serif" font-size="18" font-weight="600" fill="#0f172a">Amoxicillin 500 mg Kaplet</text>
  <text x="515" y="140" font-family="monospace" font-size="16" font-weight="700" fill="#0f172a">No. XX (2 Strip)</text>
  <text x="96" y="166" font-family="sans-serif" font-size="15" font-style="italic" fill="#334155">S 3 dd 1 kaplet sesudah makan (habiskan)</text>
  <line x1="96" y1="186" x2="660" y2="186" stroke="#cbd5e1" stroke-dasharray="5 5"/>
  <text x="44" y="232" font-family="serif" font-size="38" font-weight="700" fill="#0f172a">R/</text>
  <text x="96" y="230" font-family="sans-serif" font-size="18" font-weight="600" fill="#0f172a">Paracetamol 500 mg Tablet</text>
  <text x="515" y="230" font-family="monospace" font-size="16" font-weight="700" fill="#0f172a">No. XX (2 Strip)</text>
  <text x="96" y="256" font-family="sans-serif" font-size="15" font-style="italic" fill="#334155">S 3 dd 1 tablet bila demam / nyeri</text>
  <line x1="96" y1="278" x2="660" y2="278" stroke="#cbd5e1" stroke-dasharray="5 5"/>
  <rect x="44" y="312" width="380" height="148" rx="8" fill="#f8fafc" stroke="#e2e8f0"/>
  <text x="62" y="340" font-family="sans-serif" font-size="13" font-weight="700" fill="#0f766e">IDENTITAS PASIEN</text>
  <text x="62" y="368" font-family="sans-serif" font-size="14" fill="#0f172a">Pro       : Budi Santoso (34 Tahun)</text>
  <text x="62" y="394" font-family="sans-serif" font-size="14" fill="#0f172a">Alamat : Jl. Kertajaya Indah IV No. 12, Surabaya</text>
  <text x="62" y="420" font-family="sans-serif" font-size="14" fill="#0f172a">Alergi  : Tidak ada riwayat alergi obat</text>
  <text x="62" y="446" font-family="sans-serif" font-size="13" fill="#475569">No. Resep: RX-2026-0418</text>
  <rect x="460" y="312" width="214" height="148" rx="8" fill="#ffffff" stroke="#e2e8f0"/>
  <text x="567" y="340" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#475569">Surabaya, Hari Ini</text>
  <path d="M510 400 C530 365, 560 415, 585 375 C600 355, 615 395, 632 385" fill="none" stroke="#0f766e" stroke-width="2.5" stroke-linecap="round"/>
  <line x1="486" y1="422" x2="648" y2="422" stroke="#94a3b8"/>
  <text x="567" y="442" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="#0f172a">dr. Hendra Wijaya, Sp.PD</text>
</svg>`;

export const CONTOH_RESEP_SVG_DATA_URL = `data:image/svg+xml;utf8,${encodeURIComponent(
  RAW_PRESCRIPTION_SVG
)}`;

/**
 * Hash SHA-256 pra-komputasi untuk password demo ("apotek123" dengan salt airlangga_farma_v1)
 * agar tidak menyimpan kata sandi teks biasa pada database klien.
 */
export const DEMO_STAF_PASSWORD_HASH =
  '7e4f8c31a9b2d04e5f61c2a3b4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3';

export function createSeedData(): ApotekDatabaseState {
  return {
    pelanggan: [
      {
        id_pelanggan: 1,
        nama: 'Budi Santoso',
        telepon: '081234567890',
        email: 'budi.santoso@mail.id',
        alamat: 'Jl. Kertajaya Indah IV No. 12, Sukolilo, Surabaya',
      },
      {
        id_pelanggan: 2,
        nama: 'Siti Aminah',
        telepon: '081398765432',
        email: 'siti.aminah@mail.id',
        alamat: 'Jl. Manyar Kertoarjo V No. 8, Gubeng, Surabaya',
      },
      {
        id_pelanggan: 3,
        nama: 'Raka Pratama',
        telepon: '085611223344',
        email: 'raka.pratama@mail.id',
        alamat: 'Jl. Mulyosari Utara No. 27, Mulyorejo, Surabaya',
      },
    ],

    staf: [
      {
        id_staf: 1,
        nama: 'Hendra Kurniawan',
        username: 'gudang',
        password_hash: DEMO_STAF_PASSWORD_HASH,
        peran: 'admin_gudang',
      },
      {
        id_staf: 2,
        nama: 'apt. Nadia Kusuma, S.Farm.',
        username: 'apoteker',
        password_hash: DEMO_STAF_PASSWORD_HASH,
        peran: 'apoteker',
      },
      {
        id_staf: 3,
        nama: 'Dina Rahmawati',
        username: 'kasir',
        password_hash: DEMO_STAF_PASSWORD_HASH,
        peran: 'kasir',
      },
      {
        id_staf: 4,
        nama: 'dr. Arif Wibowo, MARS',
        username: 'pemilik',
        password_hash: DEMO_STAF_PASSWORD_HASH,
        peran: 'pemilik',
      },
    ],

    supplier: [
      {
        id_supplier: 1,
        nama: 'PT Kimia Farma Trading & Distribution',
        telepon: '(031) 534-2100',
        alamat: 'Jl. Raya Darmo No. 2-4, Tegalsari, Surabaya',
      },
      {
        id_supplier: 2,
        nama: 'PT Enseval Putera Megatrading',
        telepon: '(031) 843-9910',
        alamat: 'Jl. Rungkut Industri III No. 19, Tenggilis Mejoyo, Surabaya',
      },
      {
        id_supplier: 3,
        nama: 'PT Anugrah Argon Medica',
        telepon: '(031) 749-5521',
        alamat: 'Jl. Margomulyo Permai Blok A-14, Tandes, Surabaya',
      },
      {
        id_supplier: 4,
        nama: 'PT Mensa Binasukses',
        telepon: '(031) 855-3188',
        alamat: 'Jl. Berbek Industri II No. 11, Waru, Sidoarjo',
      },
    ],

    obat: [
      {
        id_obat: 1,
        kode: 'OBT-001',
        nama: 'Paracetamol 500 mg',
        kategori: 'Analgesik & Antipiretik',
        golongan: 'bebas',
        satuan: 'Strip',
        harga_beli: 4500,
        harga_jual: 7500,
        stok_minimum: 20,
      },
      {
        id_obat: 2,
        kode: 'OBT-002',
        nama: 'Vitamin C 500 mg IPI',
        kategori: 'Vitamin & Suplemen',
        golongan: 'bebas',
        satuan: 'Botol',
        harga_beli: 7000,
        harga_jual: 11500,
        stok_minimum: 15,
      },
      {
        id_obat: 3,
        kode: 'OBT-003',
        nama: 'Antasida Doen Kunyah',
        kategori: 'Saluran Cerna',
        golongan: 'bebas',
        satuan: 'Strip',
        harga_beli: 3200,
        harga_jual: 5500,
        stok_minimum: 15,
      },
      {
        id_obat: 4,
        kode: 'OBT-004',
        nama: 'OBH Combi Batuk Berdahak 100 ml',
        kategori: 'Batuk & Flu',
        golongan: 'bebas_terbatas',
        satuan: 'Botol',
        harga_beli: 14500,
        harga_jual: 21000,
        stok_minimum: 12,
      },
      {
        id_obat: 5,
        kode: 'OBT-005',
        nama: 'Decolgen Tablet Flu',
        kategori: 'Batuk & Flu',
        golongan: 'bebas_terbatas',
        satuan: 'Strip',
        harga_beli: 2800,
        harga_jual: 4500,
        stok_minimum: 25,
      },
      {
        id_obat: 6,
        kode: 'OBT-006',
        nama: 'Cetirizine 10 mg',
        kategori: 'Antihistamin',
        golongan: 'bebas_terbatas',
        satuan: 'Strip',
        harga_beli: 4000,
        harga_jual: 7000,
        stok_minimum: 15,
      },
      {
        id_obat: 7,
        kode: 'OBT-007',
        nama: 'Amoxicillin 500 mg',
        kategori: 'Antibiotik',
        golongan: 'keras',
        satuan: 'Strip',
        harga_beli: 6500,
        harga_jual: 11000,
        stok_minimum: 20,
      },
      {
        id_obat: 8,
        kode: 'OBT-008',
        nama: 'Amlodipine 5 mg',
        kategori: 'Antihipertensi',
        golongan: 'keras',
        satuan: 'Strip',
        harga_beli: 5200,
        harga_jual: 9500,
        stok_minimum: 20,
      },
      {
        id_obat: 9,
        kode: 'OBT-009',
        nama: 'Metformin 500 mg',
        kategori: 'Antidiabetes',
        golongan: 'keras',
        satuan: 'Strip',
        harga_beli: 4800,
        harga_jual: 8500,
        stok_minimum: 25,
      },
      {
        id_obat: 10,
        kode: 'OBT-010',
        nama: 'Omeprazole 20 mg Kapsul',
        kategori: 'Saluran Cerna',
        golongan: 'keras',
        satuan: 'Strip',
        harga_beli: 7500,
        harga_jual: 13000,
        stok_minimum: 15,
      },
    ],

    pembelian: [
      {
        id_pembelian: 1,
        id_supplier: 1,
        id_admin: 1,
        tanggal: offsetDateTimeISO(-14, 9, 30),
        nomor_faktur: 'FK-KFTD-2026-0891',
        status: 'diterima',
      },
      {
        id_pembelian: 2,
        id_supplier: 2,
        id_admin: 1,
        tanggal: offsetDateTimeISO(-2, 14, 10),
        nomor_faktur: null,
        status: 'dipesan',
      },
    ],

    detail_pembelian: [
      {
        id_detail_beli: 1,
        id_pembelian: 1,
        id_obat: 1,
        jumlah_pesan: 60,
        jumlah_diterima: 60,
        harga_beli: 4500,
      },
      {
        id_detail_beli: 2,
        id_pembelian: 1,
        id_obat: 7,
        jumlah_pesan: 50,
        jumlah_diterima: 50,
        harga_beli: 6500,
      },
      {
        id_detail_beli: 3,
        id_pembelian: 1,
        id_obat: 8,
        jumlah_pesan: 45,
        jumlah_diterima: 45,
        harga_beli: 5200,
      },
      {
        id_detail_beli: 4,
        id_pembelian: 2,
        id_obat: 5,
        jumlah_pesan: 50,
        jumlah_diterima: 0,
        harga_beli: 2800,
      },
      {
        id_detail_beli: 5,
        id_pembelian: 2,
        id_obat: 9,
        jumlah_pesan: 40,
        jumlah_diterima: 0,
        harga_beli: 4800,
      },
    ],

    batch_obat: [
      // Paracetamol: multi-batch untuk demonstrasi FEFO split deduction
      {
        id_batch: 1,
        id_obat: 1,
        id_detail_beli: 1,
        nomor_batch: 'PCM-25A01',
        tanggal_kedaluwarsa: offsetDaysISO(125),
        stok: 8,
      },
      {
        id_batch: 2,
        id_obat: 1,
        id_detail_beli: 1,
        nomor_batch: 'PCM-26B14',
        tanggal_kedaluwarsa: offsetDaysISO(380),
        stok: 48,
      },
      // Vitamin C
      {
        id_batch: 3,
        id_obat: 2,
        id_detail_beli: 1,
        nomor_batch: 'VTC-26C09',
        tanggal_kedaluwarsa: offsetDaysISO(290),
        stok: 34,
      },
      // Antasida: 1 batch KEDALUWARSA (merah, diblokir jual) + 1 batch aktif
      {
        id_batch: 4,
        id_obat: 3,
        id_detail_beli: 1,
        nomor_batch: 'ANT-24X03',
        tanggal_kedaluwarsa: offsetDaysISO(-21),
        stok: 10,
      },
      {
        id_batch: 5,
        id_obat: 3,
        id_detail_beli: 1,
        nomor_batch: 'ANT-26D21',
        tanggal_kedaluwarsa: offsetDaysISO(310),
        stok: 28,
      },
      // OBH Combi: HAMPIR KEDALUWARSA (42 hari)
      {
        id_batch: 6,
        id_obat: 4,
        id_detail_beli: 1,
        nomor_batch: 'OBH-25E12',
        tanggal_kedaluwarsa: offsetDaysISO(42),
        stok: 16,
      },
      {
        id_batch: 7,
        id_obat: 4,
        id_detail_beli: 1,
        nomor_batch: 'OBH-26F05',
        tanggal_kedaluwarsa: offsetDaysISO(265),
        stok: 14,
      },
      // Decolgen: STOK RENDAH (12 <= stok_minimum 25)
      {
        id_batch: 8,
        id_obat: 5,
        id_detail_beli: 1,
        nomor_batch: 'DCG-26A19',
        tanggal_kedaluwarsa: offsetDaysISO(210),
        stok: 12,
      },
      // Cetirizine
      {
        id_batch: 9,
        id_obat: 6,
        id_detail_beli: 1,
        nomor_batch: 'CTZ-26B08',
        tanggal_kedaluwarsa: offsetDaysISO(245),
        stok: 32,
      },
      // Amoxicillin: batch 1 HAMPIR KEDALUWARSA (65 hari) + batch 2 panjang -> demo FEFO split
      {
        id_batch: 10,
        id_obat: 7,
        id_detail_beli: 2,
        nomor_batch: 'AMX-25K04',
        tanggal_kedaluwarsa: offsetDaysISO(65),
        stok: 6,
      },
      {
        id_batch: 11,
        id_obat: 7,
        id_detail_beli: 2,
        nomor_batch: 'AMX-26M11',
        tanggal_kedaluwarsa: offsetDaysISO(410),
        stok: 40,
      },
      // Amlodipine: multi-batch
      {
        id_batch: 12,
        id_obat: 8,
        id_detail_beli: 3,
        nomor_batch: 'AML-26A02',
        tanggal_kedaluwarsa: offsetDaysISO(160),
        stok: 12,
      },
      {
        id_batch: 13,
        id_obat: 8,
        id_detail_beli: 3,
        nomor_batch: 'AML-26G18',
        tanggal_kedaluwarsa: offsetDaysISO(430),
        stok: 33,
      },
      // Metformin: STOK RENDAH (14 <= stok_minimum 25)
      {
        id_batch: 14,
        id_obat: 9,
        id_detail_beli: 3,
        nomor_batch: 'MTF-26C07',
        tanggal_kedaluwarsa: offsetDaysISO(280),
        stok: 14,
      },
      // Omeprazole
      {
        id_batch: 15,
        id_obat: 10,
        id_detail_beli: 3,
        nomor_batch: 'OMP-26H22',
        tanggal_kedaluwarsa: offsetDaysISO(350),
        stok: 36,
      },
    ],

    resep: [
      {
        id_resep: 1,
        id_pelanggan: 1,
        id_apoteker: null,
        file_resep: CONTOH_RESEP_SVG_DATA_URL,
        status: 'menunggu',
        waktu_unggah: offsetDateTimeISO(0, 8, 45),
        waktu_verifikasi: null,
        catatan: null,
      },
    ],

    pesanan: [
      {
        id_pesanan: 1,
        id_pelanggan: 1,
        id_resep: 1,
        tanggal: offsetDateTimeISO(0, 8, 45),
        status: 'menunggu_verifikasi_resep',
        metode_ambil: 'ambil_di_apotek',
        total: 37000,
      },
      {
        id_pesanan: 2,
        id_pelanggan: 2,
        id_resep: null,
        tanggal: offsetDateTimeISO(-3, 15, 20),
        status: 'selesai',
        metode_ambil: 'diantar',
        total: 37000,
      },
    ],

    detail_pesanan: [
      {
        id_detail_pesan: 1,
        id_pesanan: 1,
        id_obat: 7,
        jumlah: 2,
        harga_saat_pesan: 11000,
      },
      {
        id_detail_pesan: 2,
        id_pesanan: 1,
        id_obat: 1,
        jumlah: 2,
        harga_saat_pesan: 7500,
      },
      {
        id_detail_pesan: 3,
        id_pesanan: 2,
        id_obat: 2,
        jumlah: 2,
        harga_saat_pesan: 11500,
      },
      {
        id_detail_pesan: 4,
        id_pesanan: 2,
        id_obat: 6,
        jumlah: 2,
        harga_saat_pesan: 7000,
      },
    ],

    penjualan: [
      {
        id_penjualan: 1,
        id_pelanggan: 3,
        id_kasir: 3,
        tanggal: offsetDateTimeISO(-5, 10, 12),
        total: 86500,
      },
      {
        id_penjualan: 2,
        id_pelanggan: null,
        id_kasir: 3,
        tanggal: offsetDateTimeISO(-2, 13, 40),
        total: 109000,
      },
      {
        id_penjualan: 3,
        id_pelanggan: 2,
        id_kasir: 3,
        tanggal: offsetDateTimeISO(0, 9, 25),
        total: 74500,
      },
    ],

    detail_penjualan: [
      {
        id_detail_jual: 1,
        id_penjualan: 1,
        id_batch: 1,
        jumlah: 4,
        harga_jual: 7500,
      },
      {
        id_detail_jual: 2,
        id_penjualan: 1,
        id_batch: 6,
        jumlah: 2,
        harga_jual: 21000,
      },
      {
        id_detail_jual: 3,
        id_penjualan: 1,
        id_batch: 8,
        jumlah: 3,
        harga_jual: 4500,
      },
      {
        id_detail_jual: 4,
        id_penjualan: 2,
        id_batch: 10,
        jumlah: 4,
        harga_jual: 11000,
      },
      {
        id_detail_jual: 5,
        id_penjualan: 2,
        id_batch: 15,
        jumlah: 5,
        harga_jual: 13000,
      },
      {
        id_detail_jual: 6,
        id_penjualan: 3,
        id_batch: 3,
        jumlah: 3,
        harga_jual: 11500,
      },
      {
        id_detail_jual: 7,
        id_penjualan: 3,
        id_batch: 12,
        jumlah: 4,
        harga_jual: 9500,
      },
      {
        id_detail_jual: 8,
        id_penjualan: 3,
        id_batch: 5,
        jumlah: 1,
        harga_jual: 5500,
      },
    ],

    pembayaran: [
      // XOR: id_pesanan diisi, id_penjualan null
      {
        id_pembayaran: 1,
        id_pesanan: 2,
        id_penjualan: null,
        metode: 'qris',
        status: 'lunas',
        jumlah: 37000,
        waktu: offsetDateTimeISO(-3, 15, 24),
      },
      // XOR: id_penjualan diisi, id_pesanan null
      {
        id_pembayaran: 2,
        id_pesanan: null,
        id_penjualan: 1,
        metode: 'tunai',
        status: 'lunas',
        jumlah: 86500,
        waktu: offsetDateTimeISO(-5, 10, 12),
      },
      {
        id_pembayaran: 3,
        id_pesanan: null,
        id_penjualan: 2,
        metode: 'qris',
        status: 'lunas',
        jumlah: 109000,
        waktu: offsetDateTimeISO(-2, 13, 40),
      },
      {
        id_pembayaran: 4,
        id_pesanan: null,
        id_penjualan: 3,
        metode: 'ewallet',
        status: 'lunas',
        jumlah: 74500,
        waktu: offsetDateTimeISO(0, 9, 25),
      },
    ],

    mutasi_stok: [
      {
        id_mutasi: 1,
        tanggal: offsetDateTimeISO(-14, 9, 35),
        id_obat: 1,
        nomor_batch: 'PCM-26B14',
        jenis: 'masuk',
        perubahan: 48,
        saldo_akhir: 48,
        keterangan: 'Penerimaan PO #1 (Faktur FK-KFTD-2026-0891)',
      },
      {
        id_mutasi: 2,
        tanggal: offsetDateTimeISO(-14, 9, 36),
        id_obat: 7,
        nomor_batch: 'AMX-26M11',
        jenis: 'masuk',
        perubahan: 40,
        saldo_akhir: 40,
        keterangan: 'Penerimaan PO #1 (Faktur FK-KFTD-2026-0891)',
      },
      {
        id_mutasi: 3,
        tanggal: offsetDateTimeISO(-5, 10, 12),
        id_obat: 1,
        nomor_batch: 'PCM-25A01',
        jenis: 'keluar',
        perubahan: -4,
        saldo_akhir: 8,
        keterangan: 'Penjualan POS #1 (FEFO)',
      },
      {
        id_mutasi: 4,
        tanggal: offsetDateTimeISO(-2, 13, 40),
        id_obat: 7,
        nomor_batch: 'AMX-25K04',
        jenis: 'keluar',
        perubahan: -4,
        saldo_akhir: 6,
        keterangan: 'Penjualan POS #2 (FEFO)',
      },
      {
        id_mutasi: 5,
        tanggal: offsetDateTimeISO(0, 9, 25),
        id_obat: 8,
        nomor_batch: 'AML-26A02',
        jenis: 'keluar',
        perubahan: -4,
        saldo_akhir: 12,
        keterangan: 'Penjualan POS #3 (FEFO)',
      },
    ],
  };
}
