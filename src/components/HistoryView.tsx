import { ArrowUpRight, History, Trash2 } from 'lucide-react';
import type { HistoryItem } from '../types/poster';

interface HistoryViewProps {
  items: HistoryItem[];
  onRestore: (item: HistoryItem) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onGoToStudio: () => void;
}

function formatSavedTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function HistoryView({
  items,
  onRestore,
  onDelete,
  onClearAll,
  onGoToStudio,
}: HistoryViewProps) {
  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2E5EA]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827] text-balance">
            Riwayat Unduhan
          </h1>
          <p className="mt-1.5 text-sm text-[#525B6B]">
            Setiap desain yang Anda unduh tersimpan di peramban ini agar mudah diedit ulang kapan
            saja.
          </p>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#525B6B] hover:text-[#DC2626] bg-white border border-[#D7DCE4] hover:border-[#DC2626]/40 rounded-lg px-3.5 py-2 transition-colors self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hapus Semua Riwayat</span>
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="mt-12 rounded-2xl bg-white border border-[#E2E5EA] px-6 py-16 text-center max-w-lg mx-auto">
          <div className="w-12 h-12 rounded-xl bg-[#F4F5F7] text-[#525B6B] flex items-center justify-center mx-auto">
            <History className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-bold text-[#111827]">Belum ada riwayat unduhan</h2>
          <p className="mt-1.5 text-sm text-[#525B6B] leading-relaxed">
            Impor foto kegiatan di Studio, masukkan nama dan tanggal kegiatan, lalu klik Unduh
            Gambar. Hasilnya akan tercatat otomatis di sini.
          </p>
          <button
            type="button"
            onClick={onGoToStudio}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold px-4 py-2.5 transition-colors cursor-pointer"
          >
            <span>Buka Studio</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <article
              key={item.id}
              className="bg-white rounded-xl border border-[#E2E5EA] overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/5] max-h-[340px] bg-[#ECEEF2] overflow-hidden flex items-center justify-center">
                <img
                  src={item.thumbnailDataUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain bg-[#F0F2F5]"
                />
              </div>

              <div className="p-4 flex flex-col flex-1 justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-[#111827] line-clamp-2">{item.title}</h2>
                  <p className="mt-1.5 text-xs text-[#525B6B] tabular-nums">
                    <span>{item.templateName}</span>
                    <span className="mx-1.5 text-[#9CA3AF]" aria-hidden="true">
                      ·
                    </span>
                    <span>{item.aspectRatio}</span>
                    <span className="mx-1.5 text-[#9CA3AF]" aria-hidden="true">
                      ·
                    </span>
                    <span className="uppercase">{item.format === 'jpeg' ? 'JPG' : 'PNG'}</span>
                  </p>
                  <p className="mt-1 text-[11px] text-[#64748B] tabular-nums">
                    {formatSavedTime(item.createdAt)}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#F0F2F5] flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onRestore(item)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#111827] hover:bg-[#1D4ED8] text-white text-xs font-semibold px-3 py-2 transition-colors cursor-pointer min-h-[36px]"
                  >
                    <span>Muat ke Studio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    aria-label={`Hapus riwayat ${item.title}`}
                    className="inline-flex items-center justify-center rounded-lg border border-[#E2E5EA] hover:border-[#DC2626] hover:text-[#DC2626] text-[#64748B] p-2 min-h-[36px] min-w-[36px] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
