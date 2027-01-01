import { useState } from 'react';
import { PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="Pasang aplikasi BingkaiPost di perangkat"
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white hover:bg-[#F9FAFB] active:scale-[0.99] text-[#111827] text-xs sm:text-sm font-semibold px-2.5 sm:px-3 py-2 sm:py-2.5 transition-all whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] sm:min-h-[40px]"
      >
        <Smartphone className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
        <span className="hidden sm:inline">Pasang Aplikasi</span>
        <span className="sm:hidden">Pasang</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Panduan pasang aplikasi di iPhone atau iPad"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white hover:bg-[#F9FAFB] active:scale-[0.99] text-[#111827] text-xs sm:text-sm font-semibold px-2.5 sm:px-3 py-2 sm:py-2.5 transition-all whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] sm:min-h-[40px]"
        >
          <Smartphone className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
          <span className="hidden sm:inline">Pasang di HP</span>
          <span className="sm:hidden">Pasang</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          >
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-[#E2E5EA]">
              <div className="flex items-start justify-between gap-3">
                <h3 id="ios-install-title" className="text-base font-bold text-[#111827]">
                  Pasang BingkaiPost di iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Tutup panduan"
                  className="rounded-lg p-1 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="mt-2 text-sm text-[#4B5563]">
                Buka halaman ini di <strong>Safari</strong>, lalu ikuti langkah berikut:
              </p>
              <ol className="mt-4 space-y-3 text-sm text-[#1F2937]">
                <li className="flex items-start gap-2.5">
                  <Share className="w-4 h-4 text-[#1D4ED8] mt-0.5 shrink-0" aria-hidden="true" />
                  <span>
                    Ketuk tombol <strong>Bagikan</strong> di bilah bawah Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <PlusSquare
                    className="w-4 h-4 text-[#1D4ED8] mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama</strong>.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 w-full rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] py-2.5 text-sm font-semibold text-white cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
