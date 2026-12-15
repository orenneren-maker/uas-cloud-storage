import type {
  BucketIndex,
  BucketSummary,
  StorageBackendMode,
  StorageFileItem,
  StorageFolderItem,
} from '@/src/types/storage';
import { isSupabaseConfigured, supabase } from '@/src/lib/supabaseClient';

const HIDDEN_PLACEHOLDER_FILES = new Set(['.keep', '.emptyFolderPlaceholder']);

// ---------------------------------------------------------------------------
// Local IndexedDB-persisted fallback adapter (used ONLY when Supabase env vars
// are not yet configured in the preview environment).
// ---------------------------------------------------------------------------
interface LocalBucketRecord {
  name: string;
  createdAt: string;
  files: Record<
    string,
    {
      fullPath: string;
      size: number;
      createdAt: string;
      mimeType: string;
      dataUrl: string;
    }
  >;
}

const LOCAL_STORAGE_KEY = 'edu_cloud_bucket_storage_v1';
let memoryStoreCache: Record<string, LocalBucketRecord> | null = null;

function readLocalStore(): Record<string, LocalBucketRecord> {
  if (memoryStoreCache) {
    return memoryStoreCache;
  }
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      memoryStoreCache = {};
      return memoryStoreCache;
    }
    memoryStoreCache = JSON.parse(raw) as Record<string, LocalBucketRecord>;
    return memoryStoreCache;
  } catch {
    memoryStoreCache = {};
    return memoryStoreCache;
  }
}

function writeLocalStore(store: Record<string, LocalBucketRecord>): void {
  memoryStoreCache = store;
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Keep in-memory store active even if browser localStorage quota is exceeded
  }
}

function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

function buildLocalBucketIndex(record: LocalBucketRecord): BucketIndex {
  const folderMap = new Map<string, StorageFolderItem>();
  const files: StorageFileItem[] = [];
  let totalBytes = 0;

  for (const obj of Object.values(record.files)) {
    const segments = obj.fullPath.split('/').filter(Boolean);
    const fileName = segments[segments.length - 1] ?? '';

    // Register all parent folders along the path
    for (let i = 0; i < segments.length - 1; i += 1) {
      const folderFullPath = segments.slice(0, i + 1).join('/');
      const parentPath = segments.slice(0, i).join('/');
      if (!folderMap.has(folderFullPath)) {
        folderMap.set(folderFullPath, {
          kind: 'folder',
          name: segments[i],
          fullPath: folderFullPath,
          parentPath,
        });
      }
    }

    if (HIDDEN_PLACEHOLDER_FILES.has(fileName)) {
      continue;
    }

    const parentPath = segments.slice(0, -1).join('/');
    totalBytes += obj.size;
    files.push({
      kind: 'file',
      id: obj.fullPath,
      name: fileName,
      fullPath: obj.fullPath,
      parentPath,
      size: obj.size,
      createdAt: obj.createdAt,
      mimeType: obj.mimeType,
      publicUrl: obj.dataUrl || '#',
    });
  }

  const folders = Array.from(folderMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  files.sort((a, b) => a.name.localeCompare(b.name));

  return {
    folders,
    files,
    fileCount: files.length,
    totalBytes,
  };
}

// ---------------------------------------------------------------------------
// Supabase Storage Operations
// ---------------------------------------------------------------------------
async function indexSupabaseBucket(bucketName: string): Promise<BucketIndex> {
  if (!supabase) {
    return { folders: [], files: [], fileCount: 0, totalBytes: 0 };
  }

  const folders: StorageFolderItem[] = [];
  const files: StorageFileItem[] = [];
  let totalBytes = 0;

  async function walk(prefix: string): Promise<void> {
    const { data, error } = await supabase!.storage.from(bucketName).list(prefix, {
      limit: 1000,
      sortBy: { column: 'name', order: 'asc' },
    });

    if (error) {
      throw new Error(error.message);
    }

    if (!data || data.length === 0) return;

    const childPrefixes: string[] = [];

    for (const item of data) {
      if (HIDDEN_PLACEHOLDER_FILES.has(item.name)) {
        continue;
      }

      const fullPath = prefix ? `${prefix}/${item.name}` : item.name;

      if (item.id === null) {
        folders.push({
          kind: 'folder',
          name: item.name,
          fullPath,
          parentPath: prefix,
        });
        childPrefixes.push(fullPath);
      } else {
        const size = typeof item.metadata?.size === 'number' ? item.metadata.size : 0;
        const mimeType =
          typeof item.metadata?.mimetype === 'string' ? item.metadata.mimetype : 'application/octet-stream';
        const createdAt = item.created_at || item.updated_at || '';
        const { data: urlData } = supabase!.storage.from(bucketName).getPublicUrl(fullPath);

        totalBytes += size;
        files.push({
          kind: 'file',
          id: item.id,
          name: item.name,
          fullPath,
          parentPath: prefix,
          size,
          createdAt,
          mimeType,
          publicUrl: urlData.publicUrl,
        });
      }
    }

    if (childPrefixes.length > 0) {
      await Promise.all(childPrefixes.map((subPrefix) => walk(subPrefix)));
    }
  }

  await walk('');

  folders.sort((a, b) => a.name.localeCompare(b.name));
  files.sort((a, b) => a.name.localeCompare(b.name));

  return {
    folders,
    files,
    fileCount: files.length,
    totalBytes,
  };
}

async function listSupabasePathObjectsRecursive(bucketName: string, prefix: string): Promise<string[]> {
  if (!supabase) return [];

  const paths: string[] = [];
  const subFolders: string[] = [];
  const pageSize = 1000;
  let offset = 0;

  while (true) {
    const { data, error } = await supabase.storage.from(bucketName).list(prefix, {
      limit: pageSize,
      offset,
    });
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;

    for (const item of data) {
      const fullPath = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) {
        subFolders.push(fullPath);
      } else {
        paths.push(fullPath);
      }
    }

    if (data.length < pageSize) break;
    offset += pageSize;
  }

  if (subFolders.length > 0) {
    const nested = await Promise.all(
      subFolders.map((sub) => listSupabasePathObjectsRecursive(bucketName, sub))
    );
    for (const arr of nested) {
      paths.push(...arr);
    }
  }

  return paths;
}

export function getActiveBackendMode(): StorageBackendMode {
  return isSupabaseConfigured ? 'supabase' : 'local';
}

export async function fetchBucketsWithStats(): Promise<{
  buckets: BucketSummary[];
  indices: Record<string, BucketIndex>;
}> {
  if (!isSupabaseConfigured || !supabase) {
    const store = readLocalStore();
    const indices: Record<string, BucketIndex> = {};
    const buckets: BucketSummary[] = Object.values(store)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((record) => {
        const idx = buildLocalBucketIndex(record);
        indices[record.name] = idx;
        return {
          id: record.name,
          name: record.name,
          public: true,
          createdAt: record.createdAt,
          fileCount: idx.fileCount,
          totalBytes: idx.totalBytes,
        };
      });
    return { buckets, indices };
  }

  const { data, error } = await supabase.storage.listBuckets();
  if (error) {
    throw new Error(`Gagal memuat daftar bucket: ${error.message}`);
  }

  const rawBuckets = (data ?? []).slice().sort((a, b) => a.name.localeCompare(b.name));
  const indices: Record<string, BucketIndex> = {};

  const buckets = await Promise.all(
    rawBuckets.map(async (bucket) => {
      try {
        const idx = await indexSupabaseBucket(bucket.name);
        indices[bucket.name] = idx;
        return {
          id: bucket.id,
          name: bucket.name,
          public: bucket.public,
          createdAt: bucket.created_at,
          fileCount: idx.fileCount,
          totalBytes: idx.totalBytes,
        };
      } catch {
        indices[bucket.name] = { folders: [], files: [], fileCount: 0, totalBytes: 0 };
        return {
          id: bucket.id,
          name: bucket.name,
          public: bucket.public,
          createdAt: bucket.created_at,
          fileCount: 0,
          totalBytes: 0,
        };
      }
    })
  );

  return { buckets, indices };
}

export async function listCurrentFolder(
  bucketName: string,
  currentPath: string
): Promise<{ folders: StorageFolderItem[]; files: StorageFileItem[] }> {
  if (!isSupabaseConfigured || !supabase) {
    const store = readLocalStore();
    const record = store[bucketName];
    if (!record) return { folders: [], files: [] };
    const idx = buildLocalBucketIndex(record);
    return {
      folders: idx.folders.filter((f) => f.parentPath === currentPath),
      files: idx.files.filter((f) => f.parentPath === currentPath),
    };
  }

  const { data, error } = await supabase.storage.from(bucketName).list(currentPath, {
    limit: 1000,
    sortBy: { column: 'name', order: 'asc' },
  });

  if (error) {
    throw new Error(`Gagal membaca isi folder: ${error.message}`);
  }

  const folders: StorageFolderItem[] = [];
  const files: StorageFileItem[] = [];

  for (const item of data ?? []) {
    if (HIDDEN_PLACEHOLDER_FILES.has(item.name)) {
      continue;
    }

    const fullPath = currentPath ? `${currentPath}/${item.name}` : item.name;

    if (item.id === null) {
      folders.push({
        kind: 'folder',
        name: item.name,
        fullPath,
        parentPath: currentPath,
      });
    } else {
      const size = typeof item.metadata?.size === 'number' ? item.metadata.size : 0;
      const mimeType =
        typeof item.metadata?.mimetype === 'string' ? item.metadata.mimetype : 'application/octet-stream';
      const createdAt = item.created_at || item.updated_at || '';
      const { data: urlData } = supabase.storage.from(bucketName).getPublicUrl(fullPath);

      files.push({
        kind: 'file',
        id: item.id,
        name: item.name,
        fullPath,
        parentPath: currentPath,
        size,
        createdAt,
        mimeType,
        publicUrl: urlData.publicUrl,
      });
    }
  }

  return { folders, files };
}

export async function fetchBucketIndex(bucketName: string): Promise<BucketIndex> {
  if (!isSupabaseConfigured || !supabase) {
    const store = readLocalStore();
    const record = store[bucketName];
    if (!record) return { folders: [], files: [], fileCount: 0, totalBytes: 0 };
    return buildLocalBucketIndex(record);
  }

  return indexSupabaseBucket(bucketName);
}

export async function createStorageBucket(name: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const store = readLocalStore();
    if (store[name]) {
      throw new Error(`Bucket "${name}" sudah ada.`);
    }
    store[name] = {
      name,
      createdAt: new Date().toISOString(),
      files: {},
    };
    writeLocalStore(store);
    return;
  }

  const { error } = await supabase.storage.createBucket(name, { public: true });
  if (error) {
    throw new Error(error.message);
  }
}

export async function deleteStorageBucket(name: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const store = readLocalStore();
    delete store[name];
    writeLocalStore(store);
    return;
  }

  // 1. Kosongkan isi bucket melalui storage.from().remove() agar kompatibel dengan RLS anon key
  //    (endpoint emptyBucket sering ditolak Supabase dengan "Access denied: Invalid role" untuk anon key).
  const allObjects = await listSupabasePathObjectsRecursive(name, '');
  if (allObjects.length > 0) {
    const chunkSize = 100;
    for (let i = 0; i < allObjects.length; i += chunkSize) {
      const batch = allObjects.slice(i, i + chunkSize);
      const { error: removeError } = await supabase.storage.from(name).remove(batch);
      if (removeError) {
        throw new Error(`Gagal menghapus isi bucket: ${removeError.message}`);
      }
    }
  }

  // 2. Hapus bucket yang sudah kosong
  let { error: deleteError } = await supabase.storage.deleteBucket(name);

  // Fallback jika Supabase masih menganggap bucket belum kosong
  if (deleteError && /not empty|empty/i.test(deleteError.message)) {
    const { error: emptyError } = await supabase.storage.emptyBucket(name);
    if (emptyError) {
      throw new Error(`Gagal mengosongkan bucket: ${emptyError.message}`);
    }
    const retry = await supabase.storage.deleteBucket(name);
    deleteError = retry.error;
  }

  if (deleteError) {
    if (/invalid role|access denied|row-level security|permission/i.test(deleteError.message)) {
      throw new Error(
        `Izin Supabase menolak penghapusan bucket "${name}" (${deleteError.message}). Pastikan RLS policy DELETE pada tabel storage.buckets telah diaktifkan untuk role anon/authenticated.`
      );
    }
    throw new Error(`Gagal menghapus bucket: ${deleteError.message}`);
  }
}

export async function createStorageFolder(
  bucketName: string,
  currentPath: string,
  folderName: string
): Promise<string> {
  const folderPath = currentPath ? `${currentPath}/${folderName}` : folderName;
  const keepFilePath = `${folderPath}/.keep`;

  if (!isSupabaseConfigured || !supabase) {
    const store = readLocalStore();
    const record = store[bucketName];
    if (!record) throw new Error('Bucket tidak ditemukan.');
    record.files[keepFilePath] = {
      fullPath: keepFilePath,
      size: 0,
      createdAt: new Date().toISOString(),
      mimeType: 'text/plain',
      dataUrl: '',
    };
    writeLocalStore(store);
    return folderPath;
  }

  const keepBlob = new Blob([''], { type: 'text/plain' });
  const { error } = await supabase.storage.from(bucketName).upload(keepFilePath, keepBlob, {
    upsert: true,
    contentType: 'text/plain',
  });

  if (error) {
    throw new Error(`Gagal membuat folder: ${error.message}`);
  }

  return folderPath;
}

export async function uploadStorageFile(
  bucketName: string,
  currentPath: string,
  file: File
): Promise<string> {
  const filePath = currentPath ? `${currentPath}/${file.name}` : file.name;

  if (!isSupabaseConfigured || !supabase) {
    const store = readLocalStore();
    const record = store[bucketName];
    if (!record) throw new Error('Bucket tidak ditemukan.');
    const dataUrl = await fileToDataUrl(file);
    record.files[filePath] = {
      fullPath: filePath,
      size: file.size,
      createdAt: new Date().toISOString(),
      mimeType: file.type || 'application/octet-stream',
      dataUrl,
    };
    writeLocalStore(store);
    return filePath;
  }

  const { error } = await supabase.storage.from(bucketName).upload(filePath, file, {
    upsert: true,
    contentType: file.type || undefined,
  });

  if (error) {
    throw new Error(`Gagal mengunggah "${file.name}": ${error.message}`);
  }

  return filePath;
}

export function getStorageFilePublicUrl(bucketName: string, filePath: string): string {
  if (!isSupabaseConfigured || !supabase) {
    const store = readLocalStore();
    return store[bucketName]?.files[filePath]?.dataUrl ?? '#';
  }

  const { data } = supabase.storage.from(bucketName).getPublicUrl(filePath);
  return data.publicUrl;
}

export async function deleteStorageFile(bucketName: string, filePath: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const store = readLocalStore();
    const record = store[bucketName];
    if (record) {
      delete record.files[filePath];
      writeLocalStore(store);
    }
    return;
  }

  const { error } = await supabase.storage.from(bucketName).remove([filePath]);
  if (error) {
    throw new Error(`Gagal menghapus file: ${error.message}`);
  }
}

export async function deleteStorageFolder(bucketName: string, folderPath: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const store = readLocalStore();
    const record = store[bucketName];
    if (record) {
      const prefix = `${folderPath}/`;
      for (const key of Object.keys(record.files)) {
        if (key.startsWith(prefix)) {
          delete record.files[key];
        }
      }
      writeLocalStore(store);
    }
    return;
  }

  const objectsToRemove = await listSupabasePathObjectsRecursive(bucketName, folderPath);
  if (objectsToRemove.length === 0) {
    objectsToRemove.push(`${folderPath}/.keep`);
  }

  const { error } = await supabase.storage.from(bucketName).remove(objectsToRemove);
  if (error) {
    throw new Error(`Gagal menghapus folder: ${error.message}`);
  }
}
