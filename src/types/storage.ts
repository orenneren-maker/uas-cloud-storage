export interface BucketSummary {
  name: string;
  id: string;
  public: boolean;
  createdAt: string;
  fileCount: number;
  totalBytes: number;
}

export interface StorageFolderItem {
  kind: 'folder';
  name: string;
  fullPath: string;
  parentPath: string;
}

export interface StorageFileItem {
  kind: 'file';
  id: string;
  name: string;
  fullPath: string;
  parentPath: string;
  size: number;
  createdAt: string;
  mimeType: string;
  publicUrl: string;
}

export type StorageEntry = StorageFolderItem | StorageFileItem;

export interface BucketIndex {
  folders: StorageFolderItem[];
  files: StorageFileItem[];
  fileCount: number;
  totalBytes: number;
}

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
}

export type StorageBackendMode = 'supabase' | 'local';
