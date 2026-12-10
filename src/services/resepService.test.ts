import test from 'node:test';
import assert from 'node:assert/strict';
import {
  prosesPenyesuaianResep,
  prosesVerifikasiResep,
  wajibUnggahResep,
} from './resepService';
import type { DetailPesanan, Obat } from '../types/apotek';

const obatBebas: Obat = {
  id_obat: 1,
  kode: 'OBT-001',
  nama: 'Paracetamol 500 mg',
  kategori: 'Analgesik',
  golongan: 'bebas',
  satuan: 'Strip',
  harga_beli: 4500,
  harga_jual: 7500,
  stok_minimum: 20,
};

const obatKeras: Obat = {
  id_obat: 7,
  kode: 'OBT-007',
  nama: 'Amoxicillin 500 mg',
  kategori: 'Antibiotik',
  golongan: 'keras',
  satuan: 'Strip',
  harga_beli: 6500,
  harga_jual: 11000,
  stok_minimum: 20,
};

test('wajibUnggahResep returns false for OTC only and true when keras medicine is present', () => {
  assert.equal(wajibUnggahResep([{ obat: obatBebas, jumlah: 2 }]), false);
  assert.equal(
    wajibUnggahResep([
      { obat: obatBebas, jumlah: 1 },
      { obat: obatKeras, jumlah: 2 },
    ]),
    true
  );
});

test('prosesVerifikasiResep unlocks payment only when disetujui', () => {
  const approved = prosesVerifikasiResep('disetujui', 2, 'Resep valid sesuai dosis.');
  assert.equal(approved.status, 'disetujui');
  assert.equal(approved.id_apoteker, 2);
  assert.equal(approved.bolehBayar, true);
  assert.ok(approved.waktu_verifikasi.length > 10);

  const rejected = prosesVerifikasiResep('ditolak', 2, 'Foto resep buram, harap unggah ulang.');
  assert.equal(rejected.status, 'ditolak');
  assert.equal(rejected.bolehBayar, false);
});

test('prosesPenyesuaianResep recalculates total and allows payment', () => {
  const details: DetailPesanan[] = [
    { id_detail_pesan: 101, id_pesanan: 1, id_obat: 7, jumlah: 3, harga_saat_pesan: 11000 },
    { id_detail_pesan: 102, id_pesanan: 1, id_obat: 1, jumlah: 2, harga_saat_pesan: 7500 },
  ];
  const res = prosesPenyesuaianResep(details, { 101: 2 }, 2, 'Disesuaikan menjadi 2 strip');
  assert.equal(res.status, 'disesuaikan');
  assert.equal(res.bolehBayar, true);
  assert.equal(res.detailBaru[0].jumlah, 2);
  assert.equal(res.totalBaru, 2 * 11000 + 2 * 7500);
});
