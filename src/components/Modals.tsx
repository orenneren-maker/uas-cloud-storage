import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderPlus,
  HardDrive,
  Trash2,
  X,
} from 'lucide-react';
import { formatBytes, formatUploadDate, getFileExtension, validateBucketName, validateFolderName } from '@/src/lib/format';
import type { StorageFileItem } from '@/src/types/storage';

interface CreateBucketModalProps {
  open: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onCreate: (bucketName: string) => Promise<void>;
}

export function CreateBucketModal({ open, isSubmitting, onClose, onCreate }: CreateBucketModalProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName('');
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const result = validateBucketName(name);
    if (!result.valid) {
      setError(result.error ?? 'Nama bucket tidak valid.');
      return;
    }
    setError(null);
    await onCreate(result.normalized);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-bucket-title"
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <HardDrive className="w-5 h-5 text-[#0f766e]" />
            <h2 id="create-bucket-title" className="text-base font-semibold text-slate-900">
              Buat bucket baru
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label htmlFor="bucket-name-input" className="block text-sm font-medium text-slate-700 mb-1.5">
              Nama bucket
            </label>
            <input
              id="bucket-name-input"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Contoh: bucket-akademik"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Gunakan huruf kecil, angka, atau tanda hubung. Contoh: bucket-akademik, bucket-dosen, bucket-materi.
            </p>
            {error && <p className="mt-2 text-xs font-medium text-red-600">{error}</p>}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0f766e] rounded-lg hover:bg-[#0d625b] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {isSubmitting ? 'Membuat...' : 'Buat bucket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CreateFolderModalProps {
  open: boolean;
  currentLocationLabel: string;
  isSubmitting: boolean;
  onClose: () => void;
  onCreate: (folderName: string) => Promise<void>;
}

export function CreateFolderModal({
  open,
  currentLocationLabel,
  isSubmitting,
  onClose,
  onCreate,
}: CreateFolderModalProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName('');
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const result = validateFolderName(name);
    if (!result.valid) {
      setError(result.error ?? 'Nama folder tidak valid.');
      return;
    }
    setError(null);
    await onCreate(result.normalized);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-folder-title"
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <FolderPlus className="w-5 h-5 text-[#0f766e]" />
            <h2 id="create-folder-title" className="text-base font-semibold text-slate-900">
              Buat folder baru
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-xs text-slate-500">
            Lokasi: <span className="font-mono font-medium text-slate-700">{currentLocationLabel}/</span>
          </p>
          <div>
            <label htmlFor="folder-name-input" className="block text-sm font-medium text-slate-700 mb-1.5">
              Nama folder
            </label>
            <input
              id="folder-name-input"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Contoh: Data_Mahasiswa"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20"
            />
            {error && <p className="mt-2 text-xs font-medium text-red-600">{error}</p>}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0f766e] rounded-lg hover:bg-[#0d625b] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {isSubmitting ? 'Membuat...' : 'Buat folder'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmDeleteModal({
  open,
  title,
  description,
  confirmLabel,
  isSubmitting,
  onClose,
  onConfirm,
}: ConfirmDeleteModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-delete-title"
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            <h2 id="confirm-delete-title" className="text-base font-semibold text-slate-900">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-4 h-4" />
              {isSubmitting ? 'Menghapus...' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function DocumentFallbackCard({
  file,
  actionUrl,
  ext,
  subtitle,
  primaryLabel,
}: {
  file: StorageFileItem;
  actionUrl: string;
  ext: string;
  subtitle: string;
  primaryLabel: string;
}) {
  const isPdf = ext === '.pdf';
  const isExcel = ext === '.xlsx';

  return (
    <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-7 text-center shadow-xs">
      <div
        className={`mx-auto mb-4 w-16 h-16 rounded-2xl border flex items-center justify-center ${
          isPdf
            ? 'bg-rose-50 text-rose-600 border-rose-200/80'
            : isExcel
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
              : 'bg-sky-50 text-sky-600 border-sky-200/80'
        }`}
      >
        {isExcel ? (
          <FileSpreadsheet className="w-8 h-8" strokeWidth={1.7} />
        ) : (
          <FileText className="w-8 h-8" strokeWidth={1.7} />
        )}
      </div>

      <h3 className="text-sm font-semibold text-slate-900 break-all">{file.name}</h3>
      <p className="mt-1 text-xs text-slate-500 tabular-nums">
        {ext.replace('.', '').toUpperCase() || 'DOKUMEN'} · {formatBytes(file.size)} · Diunggah{' '}
        {formatUploadDate(file.createdAt)}
      </p>
      <p className="mt-3 text-xs text-slate-600 leading-relaxed">{subtitle}</p>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        {actionUrl !== '#' && (
          <a
            href={actionUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] hover:bg-[#0d625b] rounded-lg transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            {primaryLabel}
          </a>
        )}
        <a
          href={actionUrl}
          download={file.name}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          Unduh File
        </a>
      </div>
    </div>
  );
}

interface FilePreviewModalProps {
  file: StorageFileItem | null;
  onClose: () => void;
}

export function FilePreviewModal({ file, onClose }: FilePreviewModalProps) {
  const [blobActionUrl, setBlobActionUrl] = useState<string | null>(null);
  const [imageLoadFailed, setImageLoadFailed] = useState(false);

  useEffect(() => {
    setImageLoadFailed(false);

    if (!file || !file.publicUrl.startsWith('data:')) {
      setBlobActionUrl(null);
      return;
    }

    let revoked = false;
    let createdUrl: string | null = null;

    try {
      const [header, base64Data] = file.publicUrl.split(',');
      if (header && base64Data) {
        const mimeMatch = header.match(/data:([^;]+);/);
        const mimeType = mimeMatch ? mimeMatch[1] : file.mimeType || 'application/octet-stream';
        const byteChars = atob(base64Data);
        const byteNumbers = new Uint8Array(byteChars.length);
        for (let i = 0; i < byteChars.length; i += 1) {
          byteNumbers[i] = byteChars.charCodeAt(i);
        }
        const blob = new Blob([byteNumbers], { type: mimeType });
        createdUrl = URL.createObjectURL(blob);
        if (!revoked) {
          setBlobActionUrl(createdUrl);
        }
      }
    } catch {
      setBlobActionUrl(null);
    }

    return () => {
      revoked = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [file]);

  if (!file) return null;

  const ext = getFileExtension(file.name);
  const isImage = ext === '.jpg' || ext === '.jpeg';
  const isPdf = ext === '.pdf';
  const isHttpsUrl = /^https?:\/\//i.test(file.publicUrl);
  const actionUrl = blobActionUrl || file.publicUrl;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="preview-file-title"
        className="w-full max-w-3xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200">
          <div className="min-w-0">
            <h2 id="preview-file-title" className="text-sm font-semibold text-slate-900 truncate">
              {file.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {formatBytes(file.size)} · Diunggah {formatUploadDate(file.createdAt)}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {actionUrl !== '#' && (
              <a
                href={actionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {isPdf ? 'Buka PDF di Tab Baru' : 'Buka Tab Baru'}
              </a>
            )}
            <a
              href={actionUrl}
              download={file.name}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0f766e] rounded-lg hover:bg-[#0d625b] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh File
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-50 p-4 flex flex-col items-center justify-center min-h-[340px] gap-3">
          {isImage && file.publicUrl !== '#' && !imageLoadFailed ? (
            <img
              src={file.publicUrl}
              alt={file.name}
              referrerPolicy="no-referrer"
              onError={() => setImageLoadFailed(true)}
              className="max-w-full max-h-[70vh] object-contain rounded-lg border border-slate-200 bg-white"
            />
          ) : isPdf && isHttpsUrl ? (
            <>
              <div className="w-full h-[62vh] rounded-lg border border-slate-200 bg-white overflow-hidden">
                <object
                  data={file.publicUrl}
                  type="application/pdf"
                  className="w-full h-full"
                >
                  <embed
                    src={file.publicUrl}
                    type="application/pdf"
                    className="w-full h-full"
                  />
                  <div className="w-full h-full flex items-center justify-center p-6 bg-slate-50">
                    <DocumentFallbackCard
                      file={file}
                      actionUrl={actionUrl}
                      ext={ext}
                      primaryLabel="Buka PDF di Tab Baru"
                      subtitle="Browser membatasi pratinjau PDF tertanam di halaman ini. Gunakan tombol di bawah untuk membuka atau mengunduh dokumen."
                    />
                  </div>
                </object>
              </div>
              <div className="w-full flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-600">
                <span>Jika dokumen tidak tampil karena kebijakan sandbox browser, buka langsung di tab baru.</span>
                <div className="flex items-center gap-2">
                  <a
                    href={actionUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#0f766e] hover:underline whitespace-nowrap"
                  >
                    Buka PDF di Tab Baru
                  </a>
                  <span aria-hidden="true">·</span>
                  <a
                    href={actionUrl}
                    download={file.name}
                    className="font-semibold text-slate-700 hover:underline whitespace-nowrap"
                  >
                    Unduh File
                  </a>
                </div>
              </div>
            </>
          ) : (
            <DocumentFallbackCard
              file={file}
              actionUrl={actionUrl}
              ext={ext}
              primaryLabel={isPdf ? 'Buka PDF di Tab Baru' : 'Buka di Tab Baru'}
              subtitle={
                isPdf
                  ? 'Pratinjau PDF tertanam tidak ditampilkan pada mode lokal agar terhindar dari pemblokiran sandbox browser. Klik tombol di bawah untuk membuka PDF di tab baru atau mengunduhnya.'
                  : `Pratinjau langsung tidak tersedia untuk format ${ext.toUpperCase() || 'ini'}. Gunakan tombol di bawah untuk membuka atau mengunduh dokumen.`
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
