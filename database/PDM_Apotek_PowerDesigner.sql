-- ============================================================================
-- Physical Data Model (PDM) - Sistem Informasi Apotek Berbasis Web
-- Apotek Airlangga Farma
-- Target DBMS: MySQL 8.0+ (InnoDB, utf8mb4_unicode_ci)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS apotek_airlangga_farma
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE apotek_airlangga_farma;

-- 1. Tabel Pelanggan
CREATE TABLE pelanggan (
  id_pelanggan INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nama         VARCHAR(120) NOT NULL,
  telepon      VARCHAR(25)  NOT NULL,
  email        VARCHAR(150) NOT NULL,
  alamat       TEXT         NOT NULL,
  PRIMARY KEY (id_pelanggan),
  UNIQUE KEY uq_pelanggan_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Tabel Staf
CREATE TABLE staf (
  id_staf       INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nama          VARCHAR(120) NOT NULL,
  username      VARCHAR(60)  NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  peran         ENUM('admin_gudang', 'apoteker', 'kasir', 'pemilik') NOT NULL,
  PRIMARY KEY (id_staf),
  UNIQUE KEY uq_staf_username (username),
  KEY idx_staf_peran (peran)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Tabel Supplier (PBF)
CREATE TABLE supplier (
  id_supplier INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nama        VARCHAR(150) NOT NULL,
  telepon     VARCHAR(25)  NOT NULL,
  alamat      TEXT         NOT NULL,
  PRIMARY KEY (id_supplier),
  KEY idx_supplier_nama (nama)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Tabel Obat (Master Obat)
CREATE TABLE obat (
  id_obat      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  kode         VARCHAR(32)  NOT NULL,
  nama         VARCHAR(150) NOT NULL,
  kategori     VARCHAR(80)  NOT NULL,
  golongan     ENUM('bebas', 'bebas_terbatas', 'keras') NOT NULL,
  satuan       VARCHAR(30)  NOT NULL,
  harga_beli   DECIMAL(14,2) NOT NULL CHECK (harga_beli >= 0),
  harga_jual   DECIMAL(14,2) NOT NULL CHECK (harga_jual >= 0),
  stok_minimum INT UNSIGNED  NOT NULL DEFAULT 10,
  PRIMARY KEY (id_obat),
  UNIQUE KEY uq_obat_kode (kode),
  KEY idx_obat_kategori_golongan (kategori, golongan),
  KEY idx_obat_nama (nama)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Tabel Pembelian (Purchase Order & Penerimaan Barang)
CREATE TABLE pembelian (
  id_pembelian  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_supplier   INT UNSIGNED NOT NULL,
  id_admin      INT UNSIGNED NOT NULL,
  tanggal       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  nomor_faktur  VARCHAR(60)  NULL,
  status        ENUM('draft', 'dipesan', 'diterima', 'retur_sebagian', 'dibatalkan') NOT NULL DEFAULT 'draft',
  catatan_retur TEXT         NULL,
  PRIMARY KEY (id_pembelian),
  KEY idx_pembelian_supplier_status (id_supplier, status),
  KEY idx_pembelian_tanggal (tanggal),
  CONSTRAINT fk_pembelian_supplier
    FOREIGN KEY (id_supplier) REFERENCES supplier (id_supplier)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_pembelian_admin
    FOREIGN KEY (id_admin) REFERENCES staf (id_staf)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Tabel Detail Pembelian
CREATE TABLE detail_pembelian (
  id_detail_beli  INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  id_pembelian    INT UNSIGNED  NOT NULL,
  id_obat         INT UNSIGNED  NOT NULL,
  jumlah_pesan    INT UNSIGNED  NOT NULL CHECK (jumlah_pesan > 0),
  jumlah_diterima INT UNSIGNED  NOT NULL DEFAULT 0,
  harga_beli      DECIMAL(14,2) NOT NULL CHECK (harga_beli >= 0),
  jumlah_retur    INT UNSIGNED  NOT NULL DEFAULT 0,
  PRIMARY KEY (id_detail_beli),
  KEY idx_detail_beli_pembelian (id_pembelian),
  KEY idx_detail_beli_obat (id_obat),
  CONSTRAINT fk_detail_beli_pembelian
    FOREIGN KEY (id_pembelian) REFERENCES pembelian (id_pembelian)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_detail_beli_obat
    FOREIGN KEY (id_obat) REFERENCES obat (id_obat)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Tabel Batch Obat (Inti Algoritma FEFO)
CREATE TABLE batch_obat (
  id_batch            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_obat             INT UNSIGNED NOT NULL,
  id_detail_beli      INT UNSIGNED NOT NULL,
  nomor_batch         VARCHAR(64)  NOT NULL,
  tanggal_kedaluwarsa DATE         NOT NULL,
  stok                INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id_batch),
  UNIQUE KEY uq_batch_obat_nomor (id_obat, nomor_batch),
  CONSTRAINT fk_batch_obat
    FOREIGN KEY (id_obat) REFERENCES obat (id_obat)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_batch_detail_beli
    FOREIGN KEY (id_detail_beli) REFERENCES detail_pembelian (id_detail_beli)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Indeks komposit wajib untuk optimasi query FEFO (First Expired First Out)
CREATE INDEX idx_batch_fefo ON batch_obat (id_obat, tanggal_kedaluwarsa, stok);

-- 8. Tabel Resep
CREATE TABLE resep (
  id_resep         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_pelanggan     INT UNSIGNED NOT NULL,
  id_apoteker      INT UNSIGNED NULL,
  file_resep       LONGTEXT     NOT NULL,
  status           ENUM('menunggu', 'disetujui', 'disesuaikan', 'ditolak') NOT NULL DEFAULT 'menunggu',
  waktu_unggah     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  waktu_verifikasi DATETIME     NULL,
  catatan          TEXT         NULL,
  PRIMARY KEY (id_resep),
  KEY idx_resep_status_waktu (status, waktu_unggah),
  KEY idx_resep_pelanggan (id_pelanggan),
  CONSTRAINT fk_resep_pelanggan
    FOREIGN KEY (id_pelanggan) REFERENCES pelanggan (id_pelanggan)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_resep_apoteker
    FOREIGN KEY (id_apoteker) REFERENCES staf (id_staf)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Tabel Pesanan (Online)
CREATE TABLE pesanan (
  id_pesanan   INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  id_pelanggan INT UNSIGNED  NOT NULL,
  id_resep     INT UNSIGNED  NULL,
  tanggal      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status       ENUM(
                 'menunggu_verifikasi_resep',
                 'menunggu_pembayaran',
                 'diproses',
                 'siap_diambil',
                 'dikirim',
                 'selesai',
                 'dibatalkan'
               ) NOT NULL DEFAULT 'menunggu_pembayaran',
  metode_ambil ENUM('ambil_di_apotek', 'diantar') NOT NULL DEFAULT 'ambil_di_apotek',
  total        DECIMAL(14,2) NOT NULL CHECK (total >= 0),
  PRIMARY KEY (id_pesanan),
  KEY idx_pesanan_status_tanggal (status, tanggal),
  KEY idx_pesanan_pelanggan (id_pelanggan),
  CONSTRAINT fk_pesanan_pelanggan
    FOREIGN KEY (id_pelanggan) REFERENCES pelanggan (id_pelanggan)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_pesanan_resep
    FOREIGN KEY (id_resep) REFERENCES resep (id_resep)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Tabel Detail Pesanan
CREATE TABLE detail_pesanan (
  id_detail_pesan INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  id_pesanan      INT UNSIGNED  NOT NULL,
  id_obat         INT UNSIGNED  NOT NULL,
  jumlah          INT UNSIGNED  NOT NULL CHECK (jumlah > 0),
  harga_saat_pesan DECIMAL(14,2) NOT NULL CHECK (harga_saat_pesan >= 0),
  PRIMARY KEY (id_detail_pesan),
  KEY idx_detail_pesan_pesanan (id_pesanan),
  KEY idx_detail_pesan_obat (id_obat),
  CONSTRAINT fk_detail_pesan_pesanan
    FOREIGN KEY (id_pesanan) REFERENCES pesanan (id_pesanan)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_detail_pesan_obat
    FOREIGN KEY (id_obat) REFERENCES obat (id_obat)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Tabel Penjualan (POS Kasir Offline)
CREATE TABLE penjualan (
  id_penjualan INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  id_pelanggan INT UNSIGNED  NULL,
  id_kasir     INT UNSIGNED  NOT NULL,
  tanggal      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  total        DECIMAL(14,2) NOT NULL CHECK (total >= 0),
  PRIMARY KEY (id_penjualan),
  KEY idx_penjualan_tanggal_kasir (tanggal, id_kasir),
  CONSTRAINT fk_penjualan_pelanggan
    FOREIGN KEY (id_pelanggan) REFERENCES pelanggan (id_pelanggan)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_penjualan_kasir
    FOREIGN KEY (id_kasir) REFERENCES staf (id_staf)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Tabel Detail Penjualan (Terkait langsung ke id_batch untuk keterlacakan FEFO)
CREATE TABLE detail_penjualan (
  id_detail_jual INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  id_penjualan   INT UNSIGNED  NOT NULL,
  id_batch       INT UNSIGNED  NOT NULL,
  jumlah         INT UNSIGNED  NOT NULL CHECK (jumlah > 0),
  harga_jual     DECIMAL(14,2) NOT NULL CHECK (harga_jual >= 0),
  PRIMARY KEY (id_detail_jual),
  KEY idx_detail_jual_penjualan (id_penjualan),
  KEY idx_detail_jual_batch (id_batch),
  CONSTRAINT fk_detail_jual_penjualan
    FOREIGN KEY (id_penjualan) REFERENCES penjualan (id_penjualan)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_detail_jual_batch
    FOREIGN KEY (id_batch) REFERENCES batch_obat (id_batch)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Tabel Pembayaran (Strict XOR antara id_pesanan dan id_penjualan)
CREATE TABLE pembayaran (
  id_pembayaran INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  id_pesanan    INT UNSIGNED  NULL,
  id_penjualan  INT UNSIGNED  NULL,
  metode        ENUM('tunai', 'transfer', 'qris', 'ewallet') NOT NULL,
  status        ENUM('menunggu', 'lunas', 'gagal') NOT NULL DEFAULT 'menunggu',
  jumlah        DECIMAL(14,2) NOT NULL CHECK (jumlah >= 0),
  waktu         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_pembayaran),
  KEY idx_pembayaran_pesanan (id_pesanan),
  KEY idx_pembayaran_penjualan (id_penjualan),
  KEY idx_pembayaran_waktu_status (waktu, status),
  CONSTRAINT fk_pembayaran_pesanan
    FOREIGN KEY (id_pesanan) REFERENCES pesanan (id_pesanan)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_pembayaran_penjualan
    FOREIGN KEY (id_penjualan) REFERENCES penjualan (id_penjualan)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_pembayaran_ref_xor
    CHECK (
      (id_pesanan IS NOT NULL AND id_penjualan IS NULL)
      OR (id_pesanan IS NULL AND id_penjualan IS NOT NULL)
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- Prinsip Keamanan Database (Least Privilege & Non-Public Access):
-- Jalankan perintah berikut pada server produksi untuk membatasi hak akses
-- aplikasi agar tidak memakai akun root:
--
-- CREATE USER 'app_airlangga'@'10.0.%' IDENTIFIED BY '<STRONG_SECRET_FROM_VAULT>';
-- GRANT SELECT, INSERT, UPDATE ON apotek_airlangga_farma.* TO 'app_airlangga'@'10.0.%';
-- REVOKE DELETE, DROP, ALTER ON apotek_airlangga_farma.* FROM 'app_airlangga'@'10.0.%';
-- FLUSH PRIVILEGES;
-- ============================================================================
