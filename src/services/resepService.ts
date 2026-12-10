import type { DetailPesanan, Obat } from '../types/apotek';
import { sanitizeText } from '../utils/security';

/**
 * Menentukan apakah keranjang belanja mewajibkan unggah resep dokter.
 * Mengembalikan true jika terdapat minimal 1 item dengan golongan 'keras'.
 */
export function wajibUnggahResep(items: { obat: Obat; jumlah: number }[]): boolean {
  return items.some((item) => item.jumlah > 0 && item.obat.golongan === 'keras');
}

export interface HasilVerifikasiResep {
  status: 'disetujui' | 'ditolak';
  id_apoteker: number;
  waktu_verifikasi: string;
  catatan: string;
  bolehBayar: boolean;
}

/**
 * Memproses keputusan verifikasi resep oleh Apoteker (disetujui / ditolak).
 */
export function prosesVerifikasiResep(
  keputusan: 'disetujui' | 'ditolak',
  idApoteker: number,
  catatan: string
): HasilVerifikasiResep {
  return {
    status: keputusan,
    id_apoteker: idApoteker,
    waktu_verifikasi: new Date().toISOString(),
    catatan: sanitizeText(catatan, 500),
    bolehBayar: keputusan === 'disetujui',
  };
}

export interface HasilPenyesuaianResep {
  status: 'disesuaikan';
  id_apoteker: number;
  waktu_verifikasi: string;
  catatan: string;
  bolehBayar: boolean;
  detailBaru: DetailPesanan[];
  totalBaru: number;
}

/**
 * Helper ketika Apoteker memilih 'disesuaikan' untuk menyesuaikan jumlah obat
 * pada pesanan pelanggan agar sesuai dosis resep atau ketersediaan stok.
 */
export function prosesPenyesuaianResep(
  detailLama: DetailPesanan[],
  penyesuaianJumlah: Record<number, number>,
  idApoteker: number,
  catatan: string
): HasilPenyesuaianResep {
  const detailBaru = detailLama.map((item) => {
    const qtyBaru = penyesuaianJumlah[item.id_detail_pesan];
    const jumlahFinal =
      typeof qtyBaru === 'number' && Number.isFinite(qtyBaru) && qtyBaru > 0
        ? Math.floor(qtyBaru)
        : item.jumlah;
    return {
      ...item,
      jumlah: jumlahFinal,
    };
  });

  const totalBaru = detailBaru.reduce(
    (sum, item) => sum + item.jumlah * item.harga_saat_pesan,
    0
  );

  return {
    status: 'disesuaikan',
    id_apoteker: idApoteker,
    waktu_verifikasi: new Date().toISOString(),
    catatan: sanitizeText(catatan || 'Jumlah item disesuaikan berdasarkan verifikasi dosis resep.', 500),
    bolehBayar: true,
    detailBaru,
    totalBaru,
  };
}
