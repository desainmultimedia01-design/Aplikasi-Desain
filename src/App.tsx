import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { INITIAL_DRAFT, SAMPLE_PHOTOS, TEMPLATES } from './constants/templates';
import type {
  AppView,
  AspectRatioId,
  BrandSettings,
  ExportFormat,
  HistoryItem,
  PhotoFraming,
  PhotoSlot,
  PosterDraft,
  SamplePhoto,
  TemplateId,
  VisibilityOptions,
} from './types/poster';
import {
  buildExportFilename,
  clampCollageUpload,
  formatIndonesianDate,
  validatePostInput,
} from './utils/posterLogic';
import { exportPosterBlob, exportPosterDataUrl } from './utils/canvasRenderer';
import { loadBrandSettings, loadHistory, saveBrandSettings, saveHistory } from './utils/storage';
import { TopBar } from './components/TopBar';
import { EditorPanel } from './components/EditorPanel';
import { LiveCanvasPreview } from './components/LiveCanvasPreview';
import { GalleryView } from './components/GalleryView';
import { HistoryView } from './components/HistoryView';
import { OfflineIndicator } from './components/OfflineIndicator';

interface ToastState {
  kind: 'success' | 'error';
  message: string;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Gagal membaca file.'));
    };
    reader.onerror = () => reject(new Error('Gagal membaca file.'));
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('studio');
  const [draft, setDraft] = useState<PosterDraft>(() => ({
    ...INITIAL_DRAFT,
    brand: loadBrandSettings(),
  }));
  const [history, setHistory] = useState<HistoryItem[]>(() => loadHistory());
  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');
  const [jpegQuality, setJpegQuality] = useState<number>(0.92);
  const [isExporting, setIsExporting] = useState(false);
  const [showValidation, setShowValidation] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Persist brand identity settings automatically
  useEffect(() => {
    saveBrandSettings(draft.brand);
  }, [draft.brand]);

  // Persist history automatically
  useEffect(() => {
    saveHistory(history);
  }, [history]);

  const activeTemplate = useMemo(
    () => TEMPLATES.find((t) => t.id === draft.templateId),
    [draft.templateId]
  );
  const isCollage = (activeTemplate?.maxPhotos ?? 1) > 1;

  const errors = useMemo(
    () =>
      validatePostInput({
        title: draft.title,
        dateValue: draft.dateValue,
        dateOverride: draft.dateOverride,
        photoSrc: draft.photoSrc,
        showDate: draft.visibility.showDate,
        minPhotos: activeTemplate?.minPhotos ?? 1,
        photoCount: isCollage ? draft.collagePhotos.length : draft.photoSrc ? 1 : 0,
      }),
    [
      draft.title,
      draft.dateValue,
      draft.dateOverride,
      draft.photoSrc,
      draft.visibility.showDate,
      draft.collagePhotos.length,
      activeTemplate?.minPhotos,
      isCollage,
    ]
  );

  const handlePhotoUpload = useCallback(
    async (file: File) => {
      if (!file.type.startsWith('image/')) {
        showToast('error', 'Format file tidak didukung. Gunakan JPG, PNG, atau WebP.');
        return;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        setDraft((prev) => ({
          ...prev,
          photoSrc: dataUrl,
          photoName: file.name,
          framing: { zoom: 1, offsetX: 0, offsetY: 0 },
        }));
        showToast('success', 'Foto kegiatan berhasil dimuat.');
      } catch {
        showToast('error', 'Foto tidak dapat dibaca. Silakan coba file lain.');
      }
    },
    [showToast]
  );

  const handleSelectSamplePhoto = useCallback((sample: SamplePhoto) => {
    setDraft((prev) => ({
      ...prev,
      photoSrc: sample.src,
      photoName: `${sample.id}.jpg`,
      title: sample.defaultTitle,
      dateValue: sample.defaultDate,
      dateOverride: '',
      location: sample.defaultLocation,
      categoryLabel: sample.defaultCategory,
      framing: { zoom: 1, offsetX: 0, offsetY: 0 },
    }));
    setShowValidation(false);
  }, []);

  const handleClearPhoto = useCallback(() => {
    setDraft((prev) => ({
      ...prev,
      photoSrc: null,
      photoName: '',
      framing: { zoom: 1, offsetX: 0, offsetY: 0 },
    }));
  }, []);

  const handleAddCollageFiles = useCallback(
    async (files: File[]) => {
      const validFiles = files.filter((f) => f.type.startsWith('image/'));
      if (validFiles.length === 0) {
        showToast('error', 'Format file tidak didukung. Gunakan JPG, PNG, atau WebP.');
        return;
      }

      try {
        const readSlots: PhotoSlot[] = await Promise.all(
          validFiles.map(async (file, idx) => ({
            id: `slot-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
            src: await readFileAsDataUrl(file),
            name: file.name,
            framing: { zoom: 1, offsetX: 0, offsetY: 0 },
          }))
        );

        let ignored = 0;
        let addedCount = 0;
        setDraft((prev) => {
          const capped = clampCollageUpload(prev.collagePhotos, readSlots, 3);
          ignored = capped.ignoredCount;
          addedCount = capped.items.length - prev.collagePhotos.length;
          return {
            ...prev,
            collagePhotos: capped.items,
            activeCollageIndex: Math.max(0, capped.items.length - 1),
          };
        });

        if (addedCount === 0) {
          showToast('error', 'Maksimal 3 foto per kolase.');
        } else if (ignored > 0) {
          showToast('success', `${addedCount} foto ditambahkan (batas maksimal 3 foto).`);
        } else {
          showToast('success', `${addedCount} foto berhasil ditambahkan ke kolase.`);
        }
      } catch {
        showToast('error', 'Gagal membaca salah satu file foto.');
      }
    },
    [showToast]
  );

  const handleReplaceCollageFile = useCallback(
    async (index: number, file: File) => {
      if (!file.type.startsWith('image/')) {
        showToast('error', 'Format file tidak didukung. Gunakan JPG, PNG, atau WebP.');
        return;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        setDraft((prev) => {
          const next = [...prev.collagePhotos];
          if (!next[index]) return prev;
          next[index] = {
            ...next[index],
            src: dataUrl,
            name: file.name,
            framing: { zoom: 1, offsetX: 0, offsetY: 0 },
          };
          return { ...prev, collagePhotos: next, activeCollageIndex: index };
        });
        showToast('success', `Foto ${index + 1} berhasil diganti.`);
      } catch {
        showToast('error', 'Foto tidak dapat dibaca. Silakan coba file lain.');
      }
    },
    [showToast]
  );

  const handleRemoveCollagePhoto = useCallback((index: number) => {
    setDraft((prev) => {
      const next = prev.collagePhotos.filter((_, idx) => idx !== index);
      return {
        ...prev,
        collagePhotos: next,
        activeCollageIndex: Math.max(0, Math.min(prev.activeCollageIndex, next.length - 1)),
      };
    });
  }, []);

  const handleSelectCollageSlot = useCallback((index: number) => {
    setDraft((prev) => ({ ...prev, activeCollageIndex: index }));
  }, []);

  const handleUpdateCollageFraming = useCallback((index: number, partial: Partial<PhotoFraming>) => {
    setDraft((prev) => {
      const next = [...prev.collagePhotos];
      if (!next[index]) return prev;
      next[index] = {
        ...next[index],
        framing: { ...next[index].framing, ...partial },
      };
      return { ...prev, collagePhotos: next };
    });
  }, []);

  const handleResetCollageFraming = useCallback((index: number) => {
    setDraft((prev) => {
      const next = [...prev.collagePhotos];
      if (!next[index]) return prev;
      next[index] = {
        ...next[index],
        framing: { zoom: 1, offsetX: 0, offsetY: 0 },
      };
      return { ...prev, collagePhotos: next };
    });
  }, []);

  const handleRestoreCollageSamples = useCallback(() => {
    setDraft((prev) => ({
      ...prev,
      collagePhotos: SAMPLE_PHOTOS.map((sample, idx) => ({
        id: `sample-${sample.id}-${idx}`,
        src: sample.src,
        name: `${sample.id}.jpg`,
        framing: { zoom: 1, offsetX: 0, offsetY: 0 },
      })),
      activeCollageIndex: 0,
    }));
    setShowValidation(false);
  }, []);

  const handleUpdateField = useCallback(
    <K extends keyof PosterDraft>(field: K, value: PosterDraft[K]) => {
      setDraft((prev) => ({ ...prev, [field]: value }));
    },
    []
  );

  const handleUpdateFraming = useCallback((partial: Partial<PhotoFraming>) => {
    setDraft((prev) => ({
      ...prev,
      framing: { ...prev.framing, ...partial },
    }));
  }, []);

  const handleResetFraming = useCallback(() => {
    setDraft((prev) => ({
      ...prev,
      framing: { zoom: 1, offsetX: 0, offsetY: 0 },
    }));
  }, []);

  const handleUpdateVisibility = useCallback(
    <K extends keyof VisibilityOptions>(field: K, value: VisibilityOptions[K]) => {
      setDraft((prev) => ({
        ...prev,
        visibility: { ...prev.visibility, [field]: value },
      }));
    },
    []
  );

  const handleUpdateBrand = useCallback((partial: Partial<BrandSettings>) => {
    setDraft((prev) => ({
      ...prev,
      brand: { ...prev.brand, ...partial },
    }));
  }, []);

  const handleLogoUpload = useCallback(
    async (file: File) => {
      if (!file.type.startsWith('image/')) {
        showToast('error', 'Format logo harus berupa gambar (PNG, JPG, SVG, atau WebP).');
        return;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        setDraft((prev) => ({
          ...prev,
          brand: { ...prev.brand, logoDataUrl: dataUrl },
          visibility: { ...prev.visibility, showLogo: true },
        }));
        showToast('success', 'Logo instansi berhasil ditambahkan.');
      } catch {
        showToast('error', 'Gagal memuat logo. Silakan coba lagi.');
      }
    },
    [showToast]
  );

  const handleClearLogo = useCallback(() => {
    setDraft((prev) => ({
      ...prev,
      brand: { ...prev.brand, logoDataUrl: null },
    }));
  }, []);

  const handleSelectTemplate = useCallback(
    (templateId: TemplateId) => {
      const targetTpl = TEMPLATES.find((t) => t.id === templateId);
      setDraft((prev) => ({
        ...prev,
        templateId,
        brand:
          targetTpl?.defaultPalette && prev.templateId !== templateId
            ? {
                ...prev.brand,
                primaryColor: targetTpl.defaultPalette.primary,
                accentColor: targetTpl.defaultPalette.accent,
              }
            : prev.brand,
      }));
      setActiveView('studio');
    },
    []
  );

  const handleChangeAspectRatio = useCallback((aspectRatio: AspectRatioId) => {
    setDraft((prev) => ({ ...prev, aspectRatio }));
  }, []);

  const handleDownload = useCallback(async () => {
    const validationErrors = validatePostInput({
      title: draft.title,
      dateValue: draft.dateValue,
      dateOverride: draft.dateOverride,
      photoSrc: draft.photoSrc,
      showDate: draft.visibility.showDate,
      minPhotos: activeTemplate?.minPhotos ?? 1,
      photoCount: isCollage ? draft.collagePhotos.length : draft.photoSrc ? 1 : 0,
    });

    if (Object.keys(validationErrors).length > 0) {
      setShowValidation(true);
      setActiveView('studio');
      const firstError =
        validationErrors.photo || validationErrors.title || validationErrors.date;
      if (firstError) showToast('error', firstError);
      return;
    }

    setIsExporting(true);
    try {
      const dataUrl = await exportPosterDataUrl(draft, exportFormat, jpegQuality, 1);
      const filename = buildExportFilename(
        draft.title,
        draft.dateValue,
        draft.aspectRatio,
        exportFormat
      );

      // Trigger real browser file download
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Generate compact JPEG thumbnail for download history
      const thumbnailDataUrl = await exportPosterDataUrl(draft, 'jpeg', 0.72, 0.28);
      const templateDef = TEMPLATES.find((t) => t.id === draft.templateId);
      const newEntry: HistoryItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
        filename,
        format: exportFormat,
        aspectRatio: draft.aspectRatio,
        templateId: draft.templateId,
        templateName: templateDef?.name ?? draft.templateId,
        title: draft.title.trim(),
        displayDate: formatIndonesianDate(
          draft.dateValue,
          draft.visibility.includeWeekday,
          draft.dateOverride
        ),
        location: draft.location,
        categoryLabel: draft.categoryLabel,
        dateValue: draft.dateValue,
        dateOverride: draft.dateOverride,
        thumbnailDataUrl,
        photoSrc: draft.photoSrc,
        photoName: draft.photoName,
        framing: draft.framing,
        collagePhotos: draft.collagePhotos,
        visibility: draft.visibility,
        brand: draft.brand,
      };

      setHistory((prev) => [newEntry, ...prev].slice(0, 18));
      const fmtLabel = exportFormat === 'jpeg' ? 'JPG' : 'PNG';
      showToast('success', `Gambar ${draft.aspectRatio} (${fmtLabel}) berhasil diunduh.`);
    } catch {
      showToast('error', 'Gagal mengekspor gambar. Silakan coba lagi.');
    } finally {
      setIsExporting(false);
    }
  }, [draft, exportFormat, jpegQuality, showToast, activeTemplate?.minPhotos, isCollage]);

  const handleCopyImage = useCallback(async () => {
    try {
      if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
        showToast('error', 'Peramban ini belum mendukung salin gambar langsung.');
        return;
      }
      const blob = await exportPosterBlob(draft, 'png');
      if (!blob) {
        showToast('error', 'Tidak dapat menyalin gambar saat ini.');
        return;
      }
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopied(true);
      showToast('success', 'Gambar berhasil disalin ke papan klip.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('error', 'Tidak dapat menyalin otomatis. Gunakan tombol Unduh Gambar.');
    }
  }, [draft, showToast]);

  const handleRestoreHistory = useCallback(
    (item: HistoryItem) => {
      setDraft((prev) => ({
        templateId: item.templateId,
        aspectRatio: item.aspectRatio,
        photoSrc: item.photoSrc || item.thumbnailDataUrl,
        photoName: item.photoName || 'foto-riwayat.jpg',
        framing: item.framing,
        collagePhotos:
          item.collagePhotos && item.collagePhotos.length > 0
            ? item.collagePhotos
            : prev.collagePhotos,
        activeCollageIndex: 0,
        title: item.title,
        dateValue: item.dateValue,
        dateOverride: item.dateOverride,
        location: item.location,
        categoryLabel: item.categoryLabel,
        visibility: item.visibility,
        brand: item.brand,
      }));
      setShowValidation(false);
      setActiveView('studio');
      showToast('success', 'Desain dimuat kembali ke Studio.');
    },
    [showToast]
  );

  const handleDeleteHistory = useCallback((id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleClearHistory = useCallback(() => {
    setHistory([]);
    showToast('success', 'Semua riwayat unduhan telah dihapus.');
  }, [showToast]);

  // Keyboard shortcut Ctrl/Cmd + S to download instantly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleDownload();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDownload]);

  const mobileTabs: { id: AppView; label: string }[] = [
    { id: 'studio', label: 'Studio' },
    { id: 'galeri', label: 'Template' },
    { id: 'riwayat', label: history.length > 0 ? `Riwayat (${history.length})` : 'Riwayat' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F5F7] text-[#111827]">
      <TopBar
        activeView={activeView}
        onChangeView={setActiveView}
        onDownload={() => void handleDownload()}
        isExporting={isExporting}
        historyCount={history.length}
      />

      {/* Mobile navigation strip (compact, sits directly under top bar) */}
      <nav
        aria-label="Navigasi seluler"
        className="md:hidden grid grid-cols-3 bg-white border-b border-[#E2E5EA]"
      >
        {mobileTabs.map((tab) => {
          const active = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveView(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={`py-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer border-b-2 ${
                active
                  ? 'border-[#1D4ED8] text-[#1D4ED8]'
                  : 'border-transparent text-[#525B6B]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Main Content */}
      {activeView === 'studio' && (
        <main className="flex-1 grid grid-cols-1 lg:grid-cols-[376px_minmax(0,1fr)] min-h-0">
          {/* On mobile, show live preview FIRST so user sees immediate result above the fold */}
          <div className="order-2 lg:order-1 min-w-0">
            <EditorPanel
              draft={draft}
              isCollage={isCollage}
              errors={errors}
              showValidation={showValidation}
              exportFormat={exportFormat}
              jpegQuality={jpegQuality}
              fileInputRef={fileInputRef}
              onPhotoUpload={(file) => void handlePhotoUpload(file)}
              onSelectSamplePhoto={handleSelectSamplePhoto}
              onClearPhoto={handleClearPhoto}
              onAddCollageFiles={(files) => void handleAddCollageFiles(files)}
              onReplaceCollageFile={(index, file) => void handleReplaceCollageFile(index, file)}
              onRemoveCollagePhoto={handleRemoveCollagePhoto}
              onSelectCollageSlot={handleSelectCollageSlot}
              onUpdateCollageFraming={handleUpdateCollageFraming}
              onResetCollageFraming={handleResetCollageFraming}
              onRestoreCollageSamples={handleRestoreCollageSamples}
              onUpdateField={handleUpdateField}
              onUpdateFraming={handleUpdateFraming}
              onResetFraming={handleResetFraming}
              onUpdateVisibility={handleUpdateVisibility}
              onUpdateBrand={handleUpdateBrand}
              onLogoUpload={(file) => void handleLogoUpload(file)}
              onClearLogo={handleClearLogo}
              onOpenGallery={() => setActiveView('galeri')}
              onSelectTemplate={handleSelectTemplate}
              onChangeExportFormat={setExportFormat}
              onChangeJpegQuality={setJpegQuality}
            />
          </div>

          <div className="order-1 lg:order-2 min-w-0 lg:h-[calc(100vh-4rem)] lg:overflow-hidden">
            <LiveCanvasPreview
              draft={draft}
              isCollage={isCollage}
              onChangeAspectRatio={handleChangeAspectRatio}
              onUpdateFraming={(offsetX, offsetY) => handleUpdateFraming({ offsetX, offsetY })}
              onResetFraming={handleResetFraming}
              onSelectCollageSlot={handleSelectCollageSlot}
              onUpdateCollageFraming={(index, offsetX, offsetY) =>
                handleUpdateCollageFraming(index, { offsetX, offsetY })
              }
              onResetCollageFraming={handleResetCollageFraming}
              onCopyImage={() => void handleCopyImage()}
              onUploadClick={() => fileInputRef.current?.click()}
              copied={copied}
            />
          </div>
        </main>
      )}

      {activeView === 'galeri' && (
        <div className="flex-1">
          <GalleryView draft={draft} onSelectTemplate={handleSelectTemplate} />
        </div>
      )}

      {activeView === 'riwayat' && (
        <div className="flex-1">
          <HistoryView
            items={history}
            onRestore={handleRestoreHistory}
            onDelete={handleDeleteHistory}
            onClearAll={handleClearHistory}
            onGoToStudio={() => setActiveView('studio')}
          />
        </div>
      )}

      {/* Subtle status toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium shadow-lg border max-w-sm ${
            toast.kind === 'success'
              ? 'bg-[#111827] text-white border-[#1F2937]'
              : 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
          }`}
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" aria-hidden="true" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
      <OfflineIndicator />
    </div>
  );
}
