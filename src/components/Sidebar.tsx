import { useState } from 'react';
import { Database, FolderKanban, Plus, Settings2, Sparkles } from 'lucide-react';
import { formatBytes } from '@/src/lib/format';
import type { BucketSummary } from '@/src/types/storage';

interface SidebarProps {
  buckets: BucketSummary[];
  selectedBucket: string | null;
  isLoading: boolean;
  isInitializingDemo: boolean;
  onSelectBucket: (bucketName: string) => void;
  onOpenCreateBucket: () => void;
  onInitDemoBuckets: () => Promise<void>;
}

export function Sidebar({
  buckets,
  selectedBucket,
  isLoading,
  isInitializingDemo,
  onSelectBucket,
  onOpenCreateBucket,
  onInitDemoBuckets,
}: SidebarProps) {
  const [showUtilityMenu, setShowUtilityMenu] = useState(false);

  const totalBytes = buckets.reduce((acc, b) => acc + b.totalBytes, 0);

  return (
    <aside className="w-full md:w-[260px] shrink-0 bg-white border-b md:border-b-0 md:border-r border-slate-200 flex flex-col md:h-screen md:sticky md:top-0">
      {/* Header Brand & Primary Action */}
      <div className="p-4 border-b border-slate-100 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Database className="w-5 h-5 text-[#0f766e] shrink-0" strokeWidth={2} />
            <h1 className="text-lg font-bold tracking-tight text-[#0f766e] whitespace-nowrap truncate">
              Bucket Storage
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setShowUtilityMenu((prev) => !prev)}
            title="Pengaturan & Inisialisasi Cepat"
            aria-label="Pengaturan & Inisialisasi Cepat"
            aria-expanded={showUtilityMenu}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
          >
            <Settings2 className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenCreateBucket}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0f766e] hover:bg-[#0d625b] active:bg-[#0b524c] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Buat bucket
        </button>

        {showUtilityMenu && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
            <p className="text-xs font-medium text-slate-700">Inisialisasi Cepat Institusi</p>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Buat 5 bucket standar kampus: akademik, dosen, materi, administrasi, dan arsip.
            </p>
            <button
              type="button"
              disabled={isInitializingDemo}
              onClick={async () => {
                await onInitDemoBuckets();
                setShowUtilityMenu(false);
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0f766e] bg-white border border-[#0f766e]/30 rounded-md hover:bg-[#ecfdf5] disabled:opacity-60 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isInitializingDemo ? 'Menginisialisasi...' : 'Buat 5 Bucket Institusi'}
            </button>
          </div>
        )}
      </div>

      {/* Bucket List */}
      <div className="flex-1 overflow-y-auto px-3 py-3">
        {isLoading && buckets.length === 0 ? (
          <div className="space-y-1.5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-9 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : buckets.length === 0 ? (
          <div className="px-2 py-6 text-center">
            <FolderKanban className="w-7 h-7 text-slate-300 mx-auto mb-2" />
            <p className="text-xs text-slate-500 leading-relaxed">
              Belum ada bucket. Klik <span className="font-semibold text-slate-700">Buat bucket</span> untuk memulai.
            </p>
          </div>
        ) : (
          <nav aria-label="Daftar bucket" className="space-y-1">
            {buckets.map((bucket) => {
              const isSelected = bucket.name === selectedBucket;
              return (
                <button
                  key={bucket.name}
                  type="button"
                  onClick={() => onSelectBucket(bucket.name)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#ecfdf5] text-[#0f766e] font-semibold'
                      : 'text-slate-700 hover:bg-slate-100/80 font-medium'
                  }`}
                >
                  <span className="truncate text-left">{bucket.name}</span>
                  <span
                    className={`text-xs tabular-nums shrink-0 ${
                      isSelected ? 'text-[#0f766e] font-semibold' : 'text-slate-400'
                    }`}
                  >
                    {bucket.fileCount}
                  </span>
                </button>
              );
            })}
          </nav>
        )}
      </div>

      {/* Real-time Capacity Summary */}
      <div className="px-4 py-3.5 border-t border-slate-200 bg-slate-50/70">
        <p className="text-xs text-slate-600 leading-relaxed tabular-nums">
          Total terpakai:{' '}
          <span className="font-semibold text-slate-900">{formatBytes(totalBytes)}</span> di{' '}
          <span className="font-semibold text-slate-900">{buckets.length}</span> bucket
        </p>
      </div>
    </aside>
  );
}
