import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Download,
  Eye,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Info,
  Search,
  Trash2,
  Upload,
  UploadCloud,
  X,
} from 'lucide-react';
import { FileIcon } from '@/src/components/FileIcon';
import {
  ConfirmDeleteModal,
  CreateBucketModal,
  CreateFolderModal,
  FilePreviewModal,
} from '@/src/components/Modals';
import { Sidebar } from '@/src/components/Sidebar';
import { ToastContainer } from '@/src/components/ToastContainer';
import {
  ACCEPT_ATTRIBUTE,
  ALLOWED_EXTENSIONS,
  RECOMMENDED_DEMO_BUCKETS,
  formatBytes,
  formatUploadDate,
  getFileExtension,
  isAllowedFile,
} from '@/src/lib/format';
import {
  createStorageBucket,
  createStorageFolder,
  deleteStorageBucket,
  deleteStorageFile,
  deleteStorageFolder,
  fetchBucketIndex,
  fetchBucketsWithStats,
  getActiveBackendMode,
  listCurrentFolder,
  uploadStorageFile,
} from '@/src/lib/storageService';
import type {
  BucketIndex,
  BucketSummary,
  StorageFileItem,
  StorageFolderItem,
  ToastItem,
  ToastVariant,
} from '@/src/types/storage';

type DeleteTarget =
  | { kind: 'bucket'; bucketName: string }
  | { kind: 'file'; file: StorageFileItem }
  | { kind: 'folder'; folder: StorageFolderItem }
  | null;

export default function App() {
  const backendMode = getActiveBackendMode();

  const [buckets, setBuckets] = useState<BucketSummary[]>([]);
  const [bucketIndices, setBucketIndices] = useState<Record<string, BucketIndex>>({});
  const [selectedBucket, setSelectedBucket] = useState<string | null>(null);
  const [currentPath, setCurrentPath] = useState<string>('');

  const [currentFolders, setCurrentFolders] = useState<StorageFolderItem[]>([]);
  const [currentFiles, setCurrentFiles] = useState<StorageFileItem[]>([]);

  const [isLoadingBuckets, setIsLoadingBuckets] = useState<boolean>(true);
  const [isLoadingFolder, setIsLoadingFolder] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadProgressText, setUploadProgressText] = useState<string>('');
  const [isSubmittingModal, setIsSubmittingModal] = useState<boolean>(false);
  const [isInitializingDemo, setIsInitializingDemo] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isDraggingOver, setIsDraggingOver] = useState<boolean>(false);
  const [showLocalBanner, setShowLocalBanner] = useState<boolean>(backendMode === 'local');

  const [isCreateBucketOpen, setIsCreateBucketOpen] = useState<boolean>(false);
  const [isCreateFolderOpen, setIsCreateFolderOpen] = useState<boolean>(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);
  const [previewFile, setPreviewFile] = useState<StorageFileItem | null>(null);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const pushToast = useCallback((variant: ToastVariant, title: string, description?: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((prev) => [...prev, { id, variant, title, description }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const loadAllBuckets = useCallback(
    async (preferredBucket?: string | null) => {
      setIsLoadingBuckets(true);
      try {
        const { buckets: fetchedBuckets, indices } = await fetchBucketsWithStats();
        setBuckets(fetchedBuckets);
        setBucketIndices(indices);

        setSelectedBucket((prev) => {
          if (preferredBucket && fetchedBuckets.some((b) => b.name === preferredBucket)) {
            return preferredBucket;
          }
          if (prev && fetchedBuckets.some((b) => b.name === prev)) {
            return prev;
          }
          return fetchedBuckets.length > 0 ? fetchedBuckets[0].name : null;
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat memuat bucket.';
        pushToast('error', 'Gagal memuat daftar bucket', message);
      } finally {
        setIsLoadingBuckets(false);
      }
    },
    [pushToast]
  );

  const refreshActiveBucketAndFolder = useCallback(
    async (bucketName: string, path: string) => {
      setIsLoadingFolder(true);
      try {
        const [folderListing, fullIndex] = await Promise.all([
          listCurrentFolder(bucketName, path),
          fetchBucketIndex(bucketName),
        ]);
        setCurrentFolders(folderListing.folders);
        setCurrentFiles(folderListing.files);
        setBucketIndices((prev) => ({ ...prev, [bucketName]: fullIndex }));
        setBuckets((prev) =>
          prev.map((b) =>
            b.name === bucketName
              ? { ...b, fileCount: fullIndex.fileCount, totalBytes: fullIndex.totalBytes }
              : b
          )
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Gagal membaca isi folder.';
        pushToast('error', 'Gagal memuat folder', message);
      } finally {
        setIsLoadingFolder(false);
      }
    },
    [pushToast]
  );

  useEffect(() => {
    void loadAllBuckets();
  }, [loadAllBuckets]);

  useEffect(() => {
    if (!selectedBucket) {
      setCurrentFolders([]);
      setCurrentFiles([]);
      return;
    }
    void refreshActiveBucketAndFolder(selectedBucket, currentPath);
  }, [selectedBucket, currentPath, refreshActiveBucketAndFolder]);

  const handleSelectBucket = (bucketName: string) => {
    if (bucketName === selectedBucket && currentPath === '') return;
    setSelectedBucket(bucketName);
    setCurrentPath('');
    setSearchQuery('');
  };

  const handleNavigateToFolder = (folderFullPath: string) => {
    setCurrentPath(folderFullPath);
    setSearchQuery('');
  };

  const handleGoBack = () => {
    if (!currentPath) return;
    const segments = currentPath.split('/').filter(Boolean);
    segments.pop();
    setCurrentPath(segments.join('/'));
  };

  const handleCreateBucket = async (bucketName: string) => {
    setIsSubmittingModal(true);
    try {
      await createStorageBucket(bucketName);
      setIsCreateBucketOpen(false);
      setCurrentPath('');
      setSearchQuery('');
      pushToast('success', 'Bucket berhasil dibuat', `Bucket "${bucketName}" siap digunakan.`);
      await loadAllBuckets(bucketName);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal membuat bucket.';
      pushToast('error', 'Gagal membuat bucket', message);
    } finally {
      setIsSubmittingModal(false);
    }
  };

  const handleInitDemoBuckets = async () => {
    setIsInitializingDemo(true);
    let createdCount = 0;
    try {
      const existingNames = new Set(buckets.map((b) => b.name));
      for (const bucketName of RECOMMENDED_DEMO_BUCKETS) {
        if (!existingNames.has(bucketName)) {
          await createStorageBucket(bucketName);
          createdCount += 1;
        }
      }
      if (createdCount > 0) {
        pushToast(
          'success',
          'Inisialisasi bucket selesai',
          `${createdCount} bucket institusi pendidikan berhasil ditambahkan.`
        );
      } else {
        pushToast('info', 'Semua bucket standar sudah tersedia', 'Tidak ada bucket baru yang perlu dibuat.');
      }
      await loadAllBuckets(selectedBucket ?? RECOMMENDED_DEMO_BUCKETS[0]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menginisialisasi bucket.';
      pushToast('error', 'Inisialisasi gagal', message);
    } finally {
      setIsInitializingDemo(false);
    }
  };

  const handleCreateFolder = async (folderName: string) => {
    if (!selectedBucket) return;
    setIsSubmittingModal(true);
    try {
      await createStorageFolder(selectedBucket, currentPath, folderName);
      setIsCreateFolderOpen(false);
      pushToast('success', 'Folder berhasil dibuat', `Folder "${folderName}" ditambahkan.`);
      await refreshActiveBucketAndFolder(selectedBucket, currentPath);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal membuat folder.';
      pushToast('error', 'Gagal membuat folder', message);
    } finally {
      setIsSubmittingModal(false);
    }
  };

  const handleFilesUpload = async (fileList: FileList | File[]) => {
    if (!selectedBucket) {
      pushToast('warning', 'Pilih atau buat bucket terlebih dahulu');
      return;
    }

    const files = Array.from(fileList);
    if (files.length === 0) return;

    const validFiles: File[] = [];
    const invalidFiles: File[] = [];

    for (const file of files) {
      if (isAllowedFile(file)) {
        validFiles.push(file);
      } else {
        invalidFiles.push(file);
      }
    }

    if (invalidFiles.length > 0) {
      const rejectedNames = invalidFiles.map((f) => f.name).join(', ');
      pushToast(
        'error',
        'Format file tidak diizinkan',
        `File ditolak: ${rejectedNames}. Hanya format ${ALLOWED_EXTENSIONS.join(', ')} yang diperbolehkan.`
      );
    }

    if (validFiles.length === 0) return;

    setIsUploading(true);
    let successCount = 0;

    try {
      for (let i = 0; i < validFiles.length; i += 1) {
        const file = validFiles[i];
        setUploadProgressText(`Mengunggah (${i + 1}/${validFiles.length}): ${file.name}`);
        await uploadStorageFile(selectedBucket, currentPath, file);
        successCount += 1;
      }

      if (successCount > 0) {
        pushToast(
          'success',
          `${successCount} file berhasil diunggah`,
          `Tersimpan ke ${selectedBucket}${currentPath ? `/${currentPath}` : ''}/`
        );
      }

      await refreshActiveBucketAndFolder(selectedBucket, currentPath);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat mengunggah file.';
      pushToast('error', 'Unggah file gagal', message);
    } finally {
      setIsUploading(false);
      setUploadProgressText('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsSubmittingModal(true);

    try {
      if (deleteTarget.kind === 'bucket') {
        const targetName = deleteTarget.bucketName;
        await deleteStorageBucket(targetName);
        setDeleteTarget(null);
        setCurrentPath('');
        setSearchQuery('');
        pushToast('success', 'Bucket dihapus', `Bucket "${targetName}" dan seluruh isinya telah dihapus.`);
        await loadAllBuckets(null);
      } else if (deleteTarget.kind === 'file' && selectedBucket) {
        await deleteStorageFile(selectedBucket, deleteTarget.file.fullPath);
        setDeleteTarget(null);
        pushToast('success', 'File dihapus', `"${deleteTarget.file.name}" telah dihapus.`);
        await refreshActiveBucketAndFolder(selectedBucket, currentPath);
      } else if (deleteTarget.kind === 'folder' && selectedBucket) {
        await deleteStorageFolder(selectedBucket, deleteTarget.folder.fullPath);
        setDeleteTarget(null);
        pushToast('success', 'Folder dihapus', `Folder "${deleteTarget.folder.name}" beserta isinya telah dihapus.`);
        await refreshActiveBucketAndFolder(selectedBucket, currentPath);
      }
    } catch (err) {
      const failedKind = deleteTarget.kind;
      setDeleteTarget(null);
      const message = err instanceof Error ? err.message : 'Operasi hapus gagal.';
      pushToast('error', 'Gagal menghapus', message);
      if (failedKind === 'bucket') {
        await loadAllBuckets(selectedBucket);
      }
    } finally {
      setIsSubmittingModal(false);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingOver) setIsDraggingOver(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      void handleFilesUpload(e.dataTransfer.files);
    }
  };

  const breadcrumbSegments = useMemo(
    () => (currentPath ? currentPath.split('/').filter(Boolean) : []),
    [currentPath]
  );

  const activeLocationLabel = selectedBucket
    ? currentPath
      ? `${selectedBucket}/${currentPath}`
      : selectedBucket
    : '';

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const isSearching = normalizedSearch.length > 0;

  // Real-time search across active bucket (current folder + all subfolders)
  const displayedFolders = useMemo(() => {
    if (!selectedBucket) return [];
    if (!isSearching) return currentFolders;
    const index = bucketIndices[selectedBucket];
    if (!index) return currentFolders.filter((f) => f.name.toLowerCase().includes(normalizedSearch));
    return index.folders.filter((f) => f.name.toLowerCase().includes(normalizedSearch));
  }, [selectedBucket, isSearching, currentFolders, bucketIndices, normalizedSearch]);

  const displayedFiles = useMemo(() => {
    if (!selectedBucket) return [];
    if (!isSearching) return currentFiles;
    const index = bucketIndices[selectedBucket];
    if (!index) return currentFiles.filter((f) => f.name.toLowerCase().includes(normalizedSearch));
    return index.files.filter((f) => f.name.toLowerCase().includes(normalizedSearch));
  }, [selectedBucket, isSearching, currentFiles, bucketIndices, normalizedSearch]);

  const isEmptyFolder = displayedFolders.length === 0 && displayedFiles.length === 0;

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#f8fafc] text-slate-900">
      {/* Left Fixed Sidebar (~260px) */}
      <Sidebar
        buckets={buckets}
        selectedBucket={selectedBucket}
        isLoading={isLoadingBuckets}
        isInitializingDemo={isInitializingDemo}
        onSelectBucket={handleSelectBucket}
        onOpenCreateBucket={() => setIsCreateBucketOpen(true)}
        onInitDemoBuckets={handleInitDemoBuckets}
      />

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 flex flex-col">
        {/* Local Mode Notice when VITE_SUPABASE_URL/KEY are not yet provided */}
        {backendMode === 'local' && showLocalBanner && (
          <div className="bg-amber-50/90 border-b border-amber-200 px-6 py-2.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-xs text-amber-900 min-w-0">
              <Info className="w-4 h-4 text-amber-700 shrink-0" />
              <p className="leading-relaxed">
                <span className="font-semibold">Mode Simulasi Lokal:</span> Tambahkan{' '}
                <code className="font-mono bg-amber-100 px-1 py-0.5 rounded text-[11px]">VITE_SUPABASE_URL</code> dan{' '}
                <code className="font-mono bg-amber-100 px-1 py-0.5 rounded text-[11px]">VITE_SUPABASE_ANON_KEY</code>{' '}
                pada environment untuk terhubung langsung ke Supabase Storage.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowLocalBanner(false)}
              aria-label="Tutup pemberitahuan"
              className="p-1 rounded-md text-amber-700 hover:bg-amber-100 transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {!selectedBucket ? (
          /* No Buckets Empty Workspace */
          <div className="flex-1 flex items-center justify-center p-6 md:p-10">
            <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-8 text-center">
              <div className="mx-auto mb-4 w-12 h-12 rounded-xl bg-[#ecfdf5] text-[#0f766e] flex items-center justify-center">
                <HardDrive className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900">Belum ada bucket penyimpanan</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Mulai kelola dokumen akademik, materi perkuliahan, dan arsip institusi dengan membuat bucket baru atau
                inisialisasi 5 bucket standar kampus.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsCreateBucketOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0f766e] hover:bg-[#0d625b] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Buat bucket pertama
                </button>
                <button
                  type="button"
                  disabled={isInitializingDemo}
                  onClick={handleInitDemoBuckets}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {isInitializingDemo ? 'Menginisialisasi...' : 'Buat 5 Bucket Institusi'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col">
            {/* Top Action Header */}
            <header className="bg-white border-b border-slate-200 px-5 lg:px-8 py-4">
              <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
                {/* Left: Active Bucket & Folder Breadcrumbs */}
                <div className="flex items-center gap-2.5 min-w-0">
                  {currentPath && (
                    <button
                      type="button"
                      onClick={handleGoBack}
                      aria-label="Kembali ke folder sebelumnya"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors shrink-0 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                  )}

                  <nav aria-label="Breadcrumb jalur folder" className="flex items-center flex-wrap gap-1.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setCurrentPath('')}
                      className={`text-base font-bold tracking-tight transition-colors whitespace-nowrap truncate max-w-[240px] cursor-pointer ${
                        breadcrumbSegments.length === 0
                          ? 'text-slate-900'
                          : 'text-[#0f766e] hover:underline'
                      }`}
                    >
                      {selectedBucket}
                    </button>

                    {breadcrumbSegments.map((segment, index) => {
                      const targetPath = breadcrumbSegments.slice(0, index + 1).join('/');
                      const isLast = index === breadcrumbSegments.length - 1;
                      return (
                        <span key={targetPath} className="inline-flex items-center gap-1.5 min-w-0">
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                          {isLast ? (
                            <span className="text-base font-semibold text-slate-900 truncate max-w-[220px]">
                              {segment}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setCurrentPath(targetPath)}
                              className="text-base font-medium text-[#0f766e] hover:underline truncate max-w-[180px] cursor-pointer"
                            >
                              {segment}
                            </button>
                          )}
                        </span>
                      );
                    })}
                  </nav>
                </div>

                {/* Right: Search + Actions */}
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
                  {/* Search Input */}
                  <div className="relative flex-1 sm:flex-initial sm:w-56 md:w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari nama..."
                      aria-label="Cari folder atau file"
                      className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-8 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Hapus pencarian"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Folder baru */}
                  <button
                    type="button"
                    onClick={() => setIsCreateFolderOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4 text-slate-600" />
                    Folder baru
                  </button>

                  {/* Unggah file */}
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-[#0f766e] hover:bg-[#0d625b] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    Unggah file
                  </button>

                  {/* Hapus bucket */}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ kind: 'bucket', bucketName: selectedBucket })}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-red-600 bg-white border border-red-200 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    Hapus bucket
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept={ACCEPT_ATTRIBUTE}
                    onChange={(e) => {
                      if (e.target.files) {
                        void handleFilesUpload(e.target.files);
                      }
                    }}
                    className="hidden"
                  />
                </div>
              </div>
            </header>

            {/* Main Workspace Body */}
            <div className="flex-1 p-5 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
              {/* Drag & Drop Dropzone */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`rounded-xl border-2 border-dashed px-6 py-7 text-center transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] ${
                  isDraggingOver
                    ? 'border-[#0f766e] bg-[#ecfdf5]/70'
                    : 'border-slate-300 bg-white hover:border-[#0f766e]/60 hover:bg-slate-50/70'
                }`}
              >
                <div className="mx-auto mb-2.5 w-10 h-10 rounded-full bg-[#ecfdf5] text-[#0f766e] flex items-center justify-center">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <p className="text-sm font-medium text-slate-800">
                  {isUploading
                    ? uploadProgressText || 'Sedang mengunggah file...'
                    : `Seret file ke sini untuk mengunggah ke ${activeLocationLabel}/`}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  atau klik area ini untuk memilih file · Format didukung: PDF (.pdf), Word (.docx), Excel (.xlsx), Gambar (.jpg, .jpeg)
                </p>
              </div>

              {/* Search Scope Notice */}
              {isSearching && (
                <div className="flex items-center justify-between gap-3 text-xs text-slate-600 px-1">
                  <span>
                    Menampilkan hasil pencarian untuk{' '}
                    <span className="font-semibold text-slate-900">&ldquo;{searchQuery.trim()}&rdquo;</span> di
                    seluruh folder bucket <span className="font-mono text-slate-800">{selectedBucket}</span> (
                    <span className="tabular-nums">{displayedFolders.length + displayedFiles.length}</span> item)
                  </span>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="font-medium text-[#0f766e] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Reset pencarian
                  </button>
                </div>
              )}

              {/* Folder & File List */}
              {isLoadingFolder ? (
                <div className="rounded-xl border border-slate-200 bg-white overflow-hidden divide-y divide-slate-100">
                  {[1, 2, 3, 4].map((row) => (
                    <div key={row} className="px-5 py-3.5 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 flex-1">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 animate-pulse" />
                        <div className="h-4 w-48 rounded bg-slate-100 animate-pulse" />
                      </div>
                      <div className="h-4 w-20 rounded bg-slate-100 animate-pulse" />
                    </div>
                  ))}
                </div>
              ) : isEmptyFolder ? (
                <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
                  <FolderOpen className="w-9 h-9 text-slate-300 mx-auto mb-3" />
                  {isSearching ? (
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-slate-700">
                        Tidak ditemukan folder atau file dengan kata kunci &ldquo;{searchQuery.trim()}&rdquo;.
                      </p>
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="text-xs font-medium text-[#0f766e] hover:underline cursor-pointer"
                      >
                        Tampilkan semua item di folder ini
                      </button>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">
                      Folder ini kosong. Unggah file atau buat folder baru.
                    </p>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500">
                          <th className="py-2.5 pl-5 pr-3">Nama</th>
                          <th className="py-2.5 px-3 w-28">Tipe</th>
                          <th className="py-2.5 px-3 w-28 text-right">Ukuran</th>
                          <th className="py-2.5 px-3 w-44">Tanggal unggah</th>
                          <th className="py-2.5 pl-3 pr-5 w-48 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {/* Folders */}
                        {displayedFolders.map((folder) => (
                          <tr
                            key={`folder-${folder.fullPath}`}
                            className="group hover:bg-slate-50/90 transition-colors"
                          >
                            <td className="py-2.5 pl-5 pr-3">
                              <button
                                type="button"
                                onClick={() => handleNavigateToFolder(folder.fullPath)}
                                className="flex items-center gap-3 text-left w-full min-w-0 cursor-pointer group/btn"
                              >
                                <FileIcon filename={folder.name} isFolder />
                                <div className="min-w-0">
                                  <span className="block font-medium text-slate-900 group-hover/btn:text-[#0f766e] truncate">
                                    {folder.name}
                                  </span>
                                  {isSearching && folder.parentPath && (
                                    <span className="block text-xs text-slate-400 font-mono truncate">
                                      {folder.parentPath}/
                                    </span>
                                  )}
                                </div>
                              </button>
                            </td>
                            <td className="py-2.5 px-3 text-xs text-slate-500 whitespace-nowrap">Folder</td>
                            <td className="py-2.5 px-3 text-xs text-slate-400 text-right tabular-nums whitespace-nowrap">
                              —
                            </td>
                            <td className="py-2.5 px-3 text-xs text-slate-400 whitespace-nowrap">—</td>
                            <td className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleNavigateToFolder(folder.fullPath)}
                                  className="px-2.5 py-1.5 text-xs font-medium text-[#0f766e] bg-[#ecfdf5] hover:bg-emerald-100/80 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                                >
                                  Buka
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget({ kind: 'folder', folder })}
                                  aria-label={`Hapus folder ${folder.name}`}
                                  className="px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                                >
                                  Hapus
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}

                        {/* Files */}
                        {displayedFiles.map((file) => {
                          const extLabel = getFileExtension(file.name).replace('.', '').toUpperCase() || 'FILE';
                          return (
                            <tr
                              key={`file-${file.fullPath}`}
                              className="group hover:bg-slate-50/90 transition-colors"
                            >
                              <td className="py-2.5 pl-5 pr-3">
                                <div className="flex items-center gap-3 min-w-0">
                                  <FileIcon filename={file.name} />
                                  <div className="min-w-0">
                                    <span className="block font-medium text-slate-900 truncate">{file.name}</span>
                                    {isSearching && file.parentPath && (
                                      <button
                                        type="button"
                                        onClick={() => handleNavigateToFolder(file.parentPath)}
                                        className="block text-xs text-[#0f766e] hover:underline font-mono truncate cursor-pointer"
                                      >
                                        {file.parentPath}/
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-xs font-mono text-slate-500 whitespace-nowrap">
                                {extLabel}
                              </td>
                              <td className="py-2.5 px-3 text-xs font-mono text-slate-600 text-right tabular-nums whitespace-nowrap">
                                {formatBytes(file.size)}
                              </td>
                              <td className="py-2.5 px-3 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                                {formatUploadDate(file.createdAt)}
                              </td>
                              <td className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setPreviewFile(file)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5 text-slate-500" />
                                    Unduh/Lihat
                                  </button>
                                  <a
                                    href={file.publicUrl}
                                    download={file.name}
                                    aria-label={`Unduh ${file.name}`}
                                    title={`Unduh ${file.name}`}
                                    className="inline-flex items-center justify-center p-1.5 text-slate-500 hover:text-[#0f766e] hover:bg-slate-100 rounded-md transition-colors"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget({ kind: 'file', file })}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Hapus file
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Modals */}
      <CreateBucketModal
        open={isCreateBucketOpen}
        isSubmitting={isSubmittingModal}
        onClose={() => setIsCreateBucketOpen(false)}
        onCreate={handleCreateBucket}
      />

      <CreateFolderModal
        open={isCreateFolderOpen}
        currentLocationLabel={activeLocationLabel}
        isSubmitting={isSubmittingModal}
        onClose={() => setIsCreateFolderOpen(false)}
        onCreate={handleCreateFolder}
      />

      <ConfirmDeleteModal
        open={deleteTarget !== null}
        title={
          deleteTarget?.kind === 'bucket'
            ? `Hapus bucket "${deleteTarget.bucketName}"?`
            : deleteTarget?.kind === 'folder'
              ? `Hapus folder "${deleteTarget.folder.name}"?`
              : deleteTarget?.kind === 'file'
                ? `Hapus file "${deleteTarget.file.name}"?`
                : 'Konfirmasi hapus'
        }
        description={
          deleteTarget?.kind === 'bucket'
            ? 'Semua folder dan file di dalam bucket ini akan dikosongkan dan bucket akan dihapus secara permanen.'
            : deleteTarget?.kind === 'folder'
              ? 'Seluruh file di dalam folder ini akan ikut dihapus secara permanen.'
              : 'File yang dihapus tidak dapat dipulihkan kembali.'
        }
        confirmLabel={
          deleteTarget?.kind === 'bucket'
            ? 'Hapus bucket'
            : deleteTarget?.kind === 'folder'
              ? 'Hapus folder'
              : 'Hapus file'
        }
        isSubmitting={isSubmittingModal}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <FilePreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />

      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
