export function formatRupiah(nominal: number): string {
  const safe = Number.isFinite(nominal) ? Math.round(nominal) : 0;
  return `Rp ${safe.toLocaleString('id-ID')}`;
}

export function getHariIniISO(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatTanggalID(isoDate: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTanggalWaktuID(isoDateTime: string): string {
  if (!isoDateTime) return '-';
  const parsed = new Date(isoDateTime);
  if (Number.isNaN(parsed.getTime())) return isoDateTime;
  return parsed.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function selisihHari(targetISO: string, hariIniISO: string = getHariIniISO()): number {
  const target = new Date(`${targetISO.slice(0, 10)}T00:00:00`);
  const today = new Date(`${hariIniISO.slice(0, 10)}T00:00:00`);
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function labelGolongan(golongan: 'bebas' | 'bebas_terbatas' | 'keras'): string {
  switch (golongan) {
    case 'bebas':
      return 'Obat Bebas';
    case 'bebas_terbatas':
      return 'Obat Bebas Terbatas';
    case 'keras':
      return 'Obat Keras (Wajib Resep)';
  }
}

export function labelStatusPesanan(status: string): string {
  const map: Record<string, string> = {
    menunggu_verifikasi_resep: 'Menunggu Verifikasi Resep',
    menunggu_pembayaran: 'Menunggu Pembayaran',
    diproses: 'Diproses Apotek',
    siap_diambil: 'Siap Diambil',
    dikirim: 'Sedang Dikirim',
    selesai: 'Selesai',
    dibatalkan: 'Dibatalkan',
  };
  return map[status] ?? status;
}

export function labelStatusPO(status: string): string {
  const map: Record<string, string> = {
    draft: 'Draft',
    dipesan: 'Dipesan ke PBF',
    diterima: 'Diterima',
    retur_sebagian: 'Retur Sebagian',
    dibatalkan: 'Dibatalkan',
  };
  return map[status] ?? status;
}
