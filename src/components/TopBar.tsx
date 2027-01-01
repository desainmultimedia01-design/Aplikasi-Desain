import { Download, Loader2 } from 'lucide-react';
import type { AppView } from '../types/poster';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  onDownload: () => void;
  isExporting: boolean;
  historyCount: number;
}

export function TopBar({
  activeView,
  onChangeView,
  onDownload,
  isExporting,
  historyCount,
}: TopBarProps) {
  const navItems: { id: AppView; label: string }[] = [
    { id: 'studio', label: 'Studio' },
    { id: 'galeri', label: 'Galeri Template' },
    { id: 'riwayat', label: historyCount > 0 ? `Riwayat (${historyCount})` : 'Riwayat' },
  ];

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-[#E2E5EA] px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
      {/* Zone 1: Single-line brand wordmark */}
      <button
        type="button"
        onClick={() => onChangeView('studio')}
        className="text-base sm:text-lg font-extrabold tracking-tight text-[#111827] hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        BingkaiPost
      </button>

      {/* Zone 2: Clean single-line navigation links */}
      <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-7">
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeView(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive ? 'text-[#1D4ED8]' : 'text-[#525B6B] hover:text-[#111827]'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#1D4ED8]"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Install + primary action */}
      <div className="flex items-center gap-2 shrink-0">
        <PWAInstallButton />
        <button
          type="button"
          onClick={onDownload}
          disabled={isExporting}
          aria-label={isExporting ? 'Memproses unduhan' : 'Unduh Gambar'}
          className="inline-flex items-center gap-1.5 sm:gap-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] active:scale-[0.99] disabled:opacity-70 text-white text-xs sm:text-sm font-semibold px-3 sm:px-4 py-2 sm:py-2.5 transition-all whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] sm:min-h-[40px]"
        >
          {isExporting ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="w-4 h-4" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">
            {isExporting ? 'Memproses...' : 'Unduh Gambar'}
          </span>
          <span className="sm:hidden">{isExporting ? 'Proses...' : 'Unduh'}</span>
        </button>
      </div>
    </header>
  );
}
