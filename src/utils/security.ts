/**
 * Utilitas keamanan klien: sanitasi input, validasi file unggahan resep,
 * pencegahan XSS/skrip berbahaya, dan hashing kata sandi (Web Crypto SHA-256).
 */

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

/**
 * Membersihkan karakter kontrol dan tag HTML dari input teks biasa.
 */
export function sanitizeText(value: string, maxLength = 300): string {
  return value
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Memastikan nilai numerik valid dan berada dalam batas aman.
 */
export function sanitizePositiveInt(value: number, min = 0, max = 1_000_000): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.floor(value)));
}

export function isValidEmail(email: string): boolean {
  const clean = email.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean) && clean.length <= 150;
}

export function isValidPhoneID(phone: string): boolean {
  const digits = phone.replace(/[\s\-()+]/g, '');
  return /^(08|628|02|03|62)\d{7,13}$/.test(digits);
}

/**
 * Validasi tipe MIME, ukuran file, dan ekstensi untuk file unggahan foto resep.
 */
export function validatePrescriptionFile(file: File): { valid: boolean; message?: string } {
  if (!ALLOWED_IMAGE_MIME.has(file.type)) {
    return {
      valid: false,
      message: 'Format file tidak didukung. Unggah gambar JPG, PNG, atau WEBP.',
    };
  }
  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      message: 'Ukuran file maksimal 2 MB.',
    };
  }
  const lowerName = file.name.toLowerCase();
  if (!/\.(jpg|jpeg|png|webp)$/.test(lowerName)) {
    return {
      valid: false,
      message: 'Ekstensi file harus .jpg, .jpeg, .png, atau .webp.',
    };
  }
  return { valid: true };
}

/**
 * Memeriksa apakah data URL resep aman untuk dirender di elemen <img>.
 * Memblokir skema javascript:, html, atau data non-gambar.
 */
export function isSafePrescriptionDataUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('data:image/jpeg;base64,') ||
    trimmed.startsWith('data:image/png;base64,') ||
    trimmed.startsWith('data:image/webp;base64,') ||
    trimmed.startsWith('data:image/svg+xml;utf8,') ||
    trimmed.startsWith('data:image/svg+xml;base64,')
  );
}

/**
 * Hash deterministik SHA-256 (Web Crypto API) dengan salt aplikasi untuk penyimpanan
 * kata sandi demo pada sisi klien tanpa menyimpan plaintext.
 */
export async function hashPasswordSHA256(password: string, salt = 'airlangga_farma_v1'): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministik hanya untuk lingkungan tanpa Web Crypto
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Pencatatan event interaksi lokal (CTAs, Submit Form, WhatsApp) untuk readiness tracking.
 */
export interface AnalyticsEvent {
  event: 'form_submit' | 'cta_click' | 'whatsapp_click';
  label: string;
  timestamp: string;
}

const ANALYTICS_KEY = 'airlangga_farma_events_v1';

export function trackUserEvent(event: AnalyticsEvent['event'], label: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(ANALYTICS_KEY);
    const existing: AnalyticsEvent[] = raw ? JSON.parse(raw) : [];
    const next = [
      ...existing.slice(-49),
      { event, label: sanitizeText(label, 80), timestamp: new Date().toISOString() },
    ];
    window.localStorage.setItem(ANALYTICS_KEY, JSON.stringify(next));
  } catch {
    // Abaikan jika storage tidak tersedia
  }
}
