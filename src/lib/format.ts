export const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.xlsx', '.jpg', '.jpeg'] as const;

export const ALLOWED_EXTENSION_SET = new Set<string>(ALLOWED_EXTENSIONS);

export const ACCEPT_ATTRIBUTE = '.pdf,.docx,.xlsx,.jpg,.jpeg';

export const RECOMMENDED_DEMO_BUCKETS = [
  'bucket-akademik',
  'bucket-dosen',
  'bucket-materi',
  'bucket-administrasi',
  'bucket-arsip',
] as const;

export function getFileExtension(filename: string): string {
  const dotIndex = filename.lastIndexOf('.');
  if (dotIndex === -1) return '';
  return filename.slice(dotIndex).toLowerCase();
}

export function isAllowedFile(file: File): boolean {
  const ext = getFileExtension(file.name);
  return ALLOWED_EXTENSION_SET.has(ext);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb >= 100 ? kb.toFixed(0) : kb.toFixed(1)} KB`;
  }
  const mb = kb / 1024;
  if (mb < 1024) {
    return `${mb >= 100 ? mb.toFixed(0) : mb.toFixed(2)} MB`;
  }
  const gb = mb / 1024;
  return `${gb.toFixed(2)} GB`;
}

export function formatUploadDate(isoString: string): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function validateBucketName(rawName: string): { valid: boolean; normalized: string; error?: string } {
  const normalized = rawName.trim().toLowerCase().replace(/\s+/g, '-');
  if (!normalized) {
    return { valid: false, normalized, error: 'Nama bucket tidak boleh kosong.' };
  }
  if (normalized.length < 3 || normalized.length > 63) {
    return { valid: false, normalized, error: 'Nama bucket harus terdiri dari 3 hingga 63 karakter.' };
  }
  if (!/^[a-z0-9][a-z0-9._-]*[a-z0-9]$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Gunakan huruf kecil, angka, tanda hubung (-), atau garis bawah (_), diawali dan diakhiri huruf/angka.',
    };
  }
  return { valid: true, normalized };
}

export function validateFolderName(rawName: string): { valid: boolean; normalized: string; error?: string } {
  const normalized = rawName.trim().replace(/[\\/]+/g, '_');
  if (!normalized) {
    return { valid: false, normalized, error: 'Nama folder tidak boleh kosong.' };
  }
  if (normalized === '.' || normalized === '..' || normalized === '.keep') {
    return { valid: false, normalized, error: 'Nama folder tidak valid.' };
  }
  if (normalized.length > 80) {
    return { valid: false, normalized, error: 'Nama folder maksimal 80 karakter.' };
  }
  return { valid: true, normalized };
}
