import {
  File,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
} from 'lucide-react';
import { getFileExtension } from '@/src/lib/format';

interface FileIconProps {
  filename: string;
  isFolder?: boolean;
  className?: string;
}

export function FileIcon({ filename, isFolder = false, className = 'w-5 h-5' }: FileIconProps) {
  if (isFolder) {
    return (
      <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-amber-50 text-amber-600 border border-amber-200/70 shrink-0">
        <Folder className={className} strokeWidth={1.8} />
      </span>
    );
  }

  const ext = getFileExtension(filename);

  if (ext === '.pdf') {
    return (
      <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-rose-50 text-rose-600 border border-rose-200/70 shrink-0">
        <FileText className={className} strokeWidth={1.8} />
      </span>
    );
  }

  if (ext === '.docx') {
    return (
      <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-sky-50 text-sky-600 border border-sky-200/70 shrink-0">
        <FileText className={className} strokeWidth={1.8} />
      </span>
    );
  }

  if (ext === '.xlsx') {
    return (
      <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/70 shrink-0">
        <FileSpreadsheet className={className} strokeWidth={1.8} />
      </span>
    );
  }

  if (ext === '.jpg' || ext === '.jpeg') {
    return (
      <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-teal-50 text-teal-700 border border-teal-200/70 shrink-0">
        <FileImage className={className} strokeWidth={1.8} />
      </span>
    );
  }

  return (
    <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
      <File className={className} strokeWidth={1.8} />
    </span>
  );
}
