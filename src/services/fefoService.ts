import type { BatchObat } from '../types/apotek';

export interface AlokasiBatch {
  id_batch: number;
  nomor_batch: string;
  tanggal_kedaluwarsa: string;
  jumlah_diambil: number;
}

export interface HasilAlokasiFEFO {
  sukses: boolean;
  alokasi: AlokasiBatch[];
  sisaStokBaru: BatchObat[];
  pesan?: string;
}

/**
 * Algoritma FEFO (First Expired First Out)
 * Memilih batch yang belum kedaluwarsa (tanggal_kedaluwarsa > hariIniISO) dan stok > 0,
 * diurutkan dari tanggal kedaluwarsa paling awal, lalu memotong stok secara greedy.
 */
export function alokasiStokFEFO(
  batches: BatchObat[],
  idObat: number,
  jumlahDiminta: number,
  hariIniISO: string
): HasilAlokasiFEFO {
  if (!Number.isFinite(jumlahDiminta) || jumlahDiminta <= 0) {
    return {
      sukses: false,
      alokasi: [],
      sisaStokBaru: batches.map((b) => ({ ...b })),
      pesan: 'Jumlah permintaan obat harus lebih dari 0.',
    };
  }

  const kandidat = batches
    .filter(
      (b) =>
        b.id_obat === idObat &&
        b.stok > 0 &&
        b.tanggal_kedaluwarsa > hariIniISO
    )
    .sort((a, b) =>
      a.tanggal_kedaluwarsa.localeCompare(b.tanggal_kedaluwarsa) ||
      a.id_batch - b.id_batch
    );

  const totalTersedia = kandidat.reduce((sum, b) => sum + b.stok, 0);
  if (totalTersedia < jumlahDiminta) {
    return {
      sukses: false,
      alokasi: [],
      sisaStokBaru: batches.map((b) => ({ ...b })),
      pesan: 'Stok layak FEFO tidak mencukupi.',
    };
  }

  let sisaKebutuhan = jumlahDiminta;
  const alokasi: AlokasiBatch[] = [];
  const penguranganPerBatch = new Map<number, number>();

  for (const batch of kandidat) {
    if (sisaKebutuhan <= 0) break;
    const diambil = Math.min(batch.stok, sisaKebutuhan);
    alokasi.push({
      id_batch: batch.id_batch,
      nomor_batch: batch.nomor_batch,
      tanggal_kedaluwarsa: batch.tanggal_kedaluwarsa,
      jumlah_diambil: diambil,
    });
    penguranganPerBatch.set(batch.id_batch, diambil);
    sisaKebutuhan -= diambil;
  }

  const sisaStokBaru = batches.map((b) => {
    const diambil = penguranganPerBatch.get(b.id_batch);
    if (!diambil) return { ...b };
    return {
      ...b,
      stok: b.stok - diambil,
    };
  });

  return {
    sukses: true,
    alokasi,
    sisaStokBaru,
  };
}

/**
 * Menghitung total stok layak jual (belum kedaluwarsa) untuk satu obat.
 */
export function hitungStokLayakFEFO(
  batches: BatchObat[],
  idObat: number,
  hariIniISO: string
): number {
  return batches
    .filter(
      (b) =>
        b.id_obat === idObat &&
        b.stok > 0 &&
        b.tanggal_kedaluwarsa > hariIniISO
    )
    .reduce((sum, b) => sum + b.stok, 0);
}

/**
 * Mengambil batch layak jual dengan tanggal kedaluwarsa terdekat untuk tampilan POS/Katalog.
 */
export function getBatchTerdekatFEFO(
  batches: BatchObat[],
  idObat: number,
  hariIniISO: string
): BatchObat | null {
  const kandidat = batches
    .filter(
      (b) =>
        b.id_obat === idObat &&
        b.stok > 0 &&
        b.tanggal_kedaluwarsa > hariIniISO
    )
    .sort((a, b) =>
      a.tanggal_kedaluwarsa.localeCompare(b.tanggal_kedaluwarsa) ||
      a.id_batch - b.id_batch
    );

  return kandidat[0] ?? null;
}

export type StatusKedaluwarsa = 'kedaluwarsa' | 'hampir_kedaluwarsa' | 'aman';

/**
 * Klasifikasi status batch:
 * - kedaluwarsa: tanggal_kedaluwarsa <= hariIniISO
 * - hampir_kedaluwarsa: <= 90 hari (3 bulan)
 * - aman: > 90 hari
 */
export function klasifikasiKedaluwarsa(
  tanggalKedaluwarsa: string,
  hariIniISO: string
): StatusKedaluwarsa {
  if (tanggalKedaluwarsa <= hariIniISO) {
    return 'kedaluwarsa';
  }
  const exp = new Date(`${tanggalKedaluwarsa.slice(0, 10)}T00:00:00`).getTime();
  const today = new Date(`${hariIniISO.slice(0, 10)}T00:00:00`).getTime();
  const diffDays = Math.round((exp - today) / (1000 * 60 * 60 * 24));
  if (diffDays <= 90) {
    return 'hampir_kedaluwarsa';
  }
  return 'aman';
}
