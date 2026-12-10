import test from 'node:test';
import assert from 'node:assert/strict';
import {
  alokasiStokFEFO,
  getBatchTerdekatFEFO,
  hitungStokLayakFEFO,
  klasifikasiKedaluwarsa,
} from './fefoService';
import type { BatchObat } from '../types/apotek';

const sampleBatches: BatchObat[] = [
  {
    id_batch: 1,
    id_obat: 10,
    id_detail_beli: 1,
    nomor_batch: 'B-EXP',
    tanggal_kedaluwarsa: '2026-05-01',
    stok: 20,
  },
  {
    id_batch: 2,
    id_obat: 10,
    id_detail_beli: 2,
    nomor_batch: 'B-LATE',
    tanggal_kedaluwarsa: '2027-08-15',
    stok: 30,
  },
  {
    id_batch: 3,
    id_obat: 10,
    id_detail_beli: 3,
    nomor_batch: 'B-SOON',
    tanggal_kedaluwarsa: '2026-12-31',
    stok: 8,
  },
  {
    id_batch: 4,
    id_obat: 99,
    id_detail_beli: 4,
    nomor_batch: 'B-OTHER',
    tanggal_kedaluwarsa: '2027-01-01',
    stok: 50,
  },
];

test('alokasiStokFEFO skips expired batches and splits greedily by earliest expiry', () => {
  const res = alokasiStokFEFO(sampleBatches, 10, 12, '2026-10-01');
  assert.equal(res.sukses, true);
  assert.equal(res.alokasi.length, 2);
  assert.deepEqual(res.alokasi[0], {
    id_batch: 3,
    nomor_batch: 'B-SOON',
    tanggal_kedaluwarsa: '2026-12-31',
    jumlah_diambil: 8,
  });
  assert.deepEqual(res.alokasi[1], {
    id_batch: 2,
    nomor_batch: 'B-LATE',
    tanggal_kedaluwarsa: '2027-08-15',
    jumlah_diambil: 4,
  });

  const expBatch = res.sisaStokBaru.find((b) => b.id_batch === 1);
  const soonBatch = res.sisaStokBaru.find((b) => b.id_batch === 3);
  const lateBatch = res.sisaStokBaru.find((b) => b.id_batch === 2);
  assert.equal(expBatch?.stok, 20);
  assert.equal(soonBatch?.stok, 0);
  assert.equal(lateBatch?.stok, 26);
});

test('alokasiStokFEFO returns exact error message when non-expired stock is insufficient', () => {
  const res = alokasiStokFEFO(sampleBatches, 10, 40, '2026-10-01');
  assert.equal(res.sukses, false);
  assert.equal(res.alokasi.length, 0);
  assert.equal(res.pesan, 'Stok layak FEFO tidak mencukupi.');
});

test('hitungStokLayakFEFO & getBatchTerdekatFEFO exclude expired batches', () => {
  assert.equal(hitungStokLayakFEFO(sampleBatches, 10, '2026-10-01'), 38);
  const terdekat = getBatchTerdekatFEFO(sampleBatches, 10, '2026-10-01');
  assert.equal(terdekat?.nomor_batch, 'B-SOON');
});

test('klasifikasiKedaluwarsa classifies expired, <=90 days warning, and safe accurately', () => {
  assert.equal(klasifikasiKedaluwarsa('2026-10-01', '2026-10-01'), 'kedaluwarsa');
  assert.equal(klasifikasiKedaluwarsa('2026-09-15', '2026-10-01'), 'kedaluwarsa');
  assert.equal(klasifikasiKedaluwarsa('2026-12-01', '2026-10-01'), 'hampir_kedaluwarsa');
  assert.equal(klasifikasiKedaluwarsa('2027-05-01', '2026-10-01'), 'aman');
});
