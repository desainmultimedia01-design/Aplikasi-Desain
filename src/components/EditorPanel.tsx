import { useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import {
  AlertCircle,
  Grid2x2,
  ImagePlus,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { COLOR_PALETTES, SAMPLE_PHOTOS, TEMPLATES } from '../constants/templates';
import type {
  BrandSettings,
  ExportFormat,
  PhotoFraming,
  PosterDraft,
  SamplePhoto,
  TemplateId,
  VisibilityOptions,
} from '../types/poster';
import type { ValidationErrors } from '../utils/posterLogic';
import { formatIndonesianDate } from '../utils/posterLogic';
import { TemplateThumb } from './TemplateThumb';

interface EditorPanelProps {
  draft: PosterDraft;
  isCollage: boolean;
  errors: ValidationErrors;
  showValidation: boolean;
  exportFormat: ExportFormat;
  jpegQuality: number;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onPhotoUpload: (file: File) => void;
  onSelectSamplePhoto: (photo: SamplePhoto) => void;
  onClearPhoto: () => void;
  onAddCollageFiles: (files: File[]) => void;
  onReplaceCollageFile: (index: number, file: File) => void;
  onRemoveCollagePhoto: (index: number) => void;
  onSelectCollageSlot: (index: number) => void;
  onUpdateCollageFraming: (index: number, partial: Partial<PhotoFraming>) => void;
  onResetCollageFraming: (index: number) => void;
  onRestoreCollageSamples: () => void;
  onUpdateField: <K extends keyof PosterDraft>(field: K, value: PosterDraft[K]) => void;
  onUpdateFraming: (partial: Partial<PhotoFraming>) => void;
  onResetFraming: () => void;
  onUpdateVisibility: <K extends keyof VisibilityOptions>(
    field: K,
    value: VisibilityOptions[K]
  ) => void;
  onUpdateBrand: (partial: Partial<BrandSettings>) => void;
  onLogoUpload: (file: File) => void;
  onClearLogo: () => void;
  onOpenGallery: () => void;
  onSelectTemplate: (id: TemplateId) => void;
  onChangeExportFormat: (format: ExportFormat) => void;
  onChangeJpegQuality: (quality: number) => void;
}

export function EditorPanel({
  draft,
  isCollage,
  errors,
  showValidation,
  exportFormat,
  jpegQuality,
  fileInputRef,
  onPhotoUpload,
  onSelectSamplePhoto,
  onClearPhoto,
  onAddCollageFiles,
  onReplaceCollageFile,
  onRemoveCollagePhoto,
  onSelectCollageSlot,
  onUpdateCollageFraming,
  onResetCollageFraming,
  onRestoreCollageSamples,
  onUpdateField,
  onUpdateFraming,
  onResetFraming,
  onUpdateVisibility,
  onUpdateBrand,
  onLogoUpload,
  onClearLogo,
  onOpenGallery,
  onSelectTemplate,
  onChangeExportFormat,
  onChangeJpegQuality,
}: EditorPanelProps) {
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const collageAddInputRef = useRef<HTMLInputElement | null>(null);
  const collageReplaceInputRef = useRef<HTMLInputElement | null>(null);
  const replaceTargetIndexRef = useRef<number>(0);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onPhotoUpload(file);
    }
    e.target.value = '';
  };

  const handleCollageAddInput = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith('image/'));
    if (files.length > 0) {
      onAddCollageFiles(files);
    }
    e.target.value = '';
  };

  const handleCollageReplaceInput = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onReplaceCollageFile(replaceTargetIndexRef.current, file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const files = Array.from(e.dataTransfer.files ?? []).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;
    if (isCollage) {
      onAddCollageFiles(files);
    } else {
      onPhotoUpload(files[0]);
    }
  };

  const handleLogoInput = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onLogoUpload(file);
    }
    e.target.value = '';
  };

  const formattedDatePreview = formatIndonesianDate(
    draft.dateValue,
    draft.visibility.includeWeekday,
    draft.dateOverride
  );

  const safeActiveCollageIdx = Math.min(
    draft.activeCollageIndex,
    Math.max(0, draft.collagePhotos.length - 1)
  );
  const activeCollageSlot = draft.collagePhotos[safeActiveCollageIdx];
  const quickTemplates = [
    TEMPLATES.find((t) => t.id === 'humas-resmi'),
    TEMPLATES.find((t) => t.id === 'editorial-klasik'),
    TEMPLATES.find((t) => t.id === 'kolase-dinamis'),
    TEMPLATES.find((t) => t.id === 'kolase-editorial'),
    TEMPLATES.find((t) => t.id === 'kolase-humas'),
    TEMPLATES.find((t) => t.id === 'kolase-warna'),
  ].filter((t): t is (typeof TEMPLATES)[number] => Boolean(t));

  return (
    <aside
      aria-label="Panel pengaturan poster"
      className="bg-white lg:border-r border-[#E2E5EA] flex flex-col min-h-0 lg:h-[calc(100vh-4rem)] lg:overflow-y-auto studio-scroll"
    >
      {/* Hidden file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-label="Impor file foto kegiatan"
        onChange={handleFileInput}
      />
      <input
        ref={collageAddInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        aria-label="Tambah beberapa foto kegiatan untuk kolase"
        onChange={handleCollageAddInput}
      />
      <input
        ref={collageReplaceInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-label="Ganti foto slot kolase"
        onChange={handleCollageReplaceInput}
      />
      <input
        ref={logoInputRef}
        type="file"
        accept="image/png,image/jpeg,image/svg+xml,image/webp"
        className="sr-only"
        aria-label="Unggah logo instansi"
        onChange={handleLogoInput}
      />

      <div className="divide-y divide-[#ECEEF2]">
        {/* Section 1: Foto Kegiatan (Single or Collage 2–3 photos) */}
        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#111827]">01. Foto Kegiatan</h2>
            {isCollage ? (
              <span className="text-xs font-semibold text-[#525B6B] tabular-nums">
                {draft.collagePhotos.length}/3 foto
              </span>
            ) : (
              draft.photoSrc && (
                <button
                  type="button"
                  onClick={onClearPhoto}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] hover:text-[#DC2626] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Hapus</span>
                </button>
              )
            )}
          </div>

          {isCollage ? (
            <div className="space-y-3">
              <p className="text-xs text-[#525B6B]">
                Template kolase mendukung <strong className="font-semibold text-[#111827]">minimal 2</strong> dan{' '}
                <strong className="font-semibold text-[#111827]">maksimal 3 foto</strong>. Klik foto
                untuk mengatur posisinya.
              </p>

              {/* Collage slot list */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={handleDrop}
                className={`space-y-2 rounded-xl transition-colors ${
                  isDragOver ? 'ring-2 ring-[#1D4ED8]/40 bg-[#1D4ED8]/5 p-1.5' : ''
                }`}
              >
                {draft.collagePhotos.map((slot, index) => {
                  const isActive = index === safeActiveCollageIdx;
                  return (
                    <div
                      key={slot.id}
                      className={`flex items-center gap-3 p-2 rounded-xl border transition-colors ${
                        isActive
                          ? 'border-[#1D4ED8] bg-[#1D4ED8]/[0.04]'
                          : 'border-[#E2E5EA] bg-[#F8F9FB]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectCollageSlot(index)}
                        aria-pressed={isActive}
                        aria-label={`Pilih Foto ${index + 1} untuk atur posisi`}
                        className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="w-12 h-12 rounded-lg overflow-hidden border border-black/10 bg-white shrink-0">
                          <img
                            src={slot.src}
                            alt={`Foto ${index + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-[#111827]">
                            Foto {index + 1}
                          </p>
                          <p className="text-[11px] text-[#64748B] truncate">{slot.name}</p>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            replaceTargetIndexRef.current = index;
                            collageReplaceInputRef.current?.click();
                          }}
                          className="text-[11px] font-semibold text-[#374151] hover:text-[#1D4ED8] bg-white border border-[#D7DCE4] rounded-md px-2 py-1.5 transition-colors cursor-pointer"
                        >
                          Ganti
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveCollagePhoto(index)}
                          aria-label={`Hapus Foto ${index + 1}`}
                          className="inline-flex items-center justify-center rounded-md border border-[#E2E5EA] bg-white hover:border-[#DC2626] hover:text-[#DC2626] text-[#64748B] p-1.5 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Add button / Max reached note */}
              {draft.collagePhotos.length < 3 ? (
                <button
                  type="button"
                  onClick={() => collageAddInputRef.current?.click()}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-dashed border-[#9CA3AF] hover:border-[#1D4ED8] hover:text-[#1D4ED8] hover:bg-[#1D4ED8]/[0.03] text-xs font-semibold text-[#374151] px-3 py-2.5 transition-colors cursor-pointer min-h-[40px]"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {draft.collagePhotos.length === 0
                      ? 'Pilih 2–3 Foto Kegiatan'
                      : `Tambah Foto ke-${draft.collagePhotos.length + 1}`}
                  </span>
                </button>
              ) : (
                <p className="text-[11px] font-medium text-[#525B6B]">
                  Maksimal 3 foto tercapai. Hapus atau ganti salah satu foto jika ingin mengubah.
                </p>
              )}

              {draft.collagePhotos.length < 2 && (
                <button
                  type="button"
                  onClick={onRestoreCollageSamples}
                  className="w-full text-center text-xs font-semibold text-[#1D4ED8] hover:underline py-1 cursor-pointer"
                >
                  Gunakan 3 foto contoh
                </button>
              )}

              {showValidation && errors.photo && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.photo}</span>
                </p>
              )}

              {/* Zoom slider for active collage slot */}
              {activeCollageSlot && (
                <div className="pt-2 space-y-2.5 border-t border-[#F0F2F5]">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="collage-zoom-slider" className="font-medium text-[#374151]">
                      Perbesaran Foto {safeActiveCollageIdx + 1}
                    </label>
                    <div className="flex items-center gap-2.5">
                      <span className="text-[#525B6B] font-semibold tabular-nums">
                        {Math.round(activeCollageSlot.framing.zoom * 100)}%
                      </span>
                      <button
                        type="button"
                        onClick={() => onResetCollageFraming(safeActiveCollageIdx)}
                        className="text-[#1D4ED8] hover:underline font-medium inline-flex items-center gap-1 cursor-pointer"
                        aria-label={`Reset posisi dan perbesaran Foto ${safeActiveCollageIdx + 1}`}
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>
                  <input
                    id="collage-zoom-slider"
                    type="range"
                    min={1}
                    max={2.2}
                    step={0.02}
                    value={activeCollageSlot.framing.zoom}
                    onChange={(e) =>
                      onUpdateCollageFraming(safeActiveCollageIdx, {
                        zoom: parseFloat(e.target.value),
                      })
                    }
                    className="w-full studio-slider"
                  />
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Single photo upload zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={handleDrop}
                className={`rounded-xl border border-dashed transition-colors p-4 ${
                  isDragOver
                    ? 'border-[#1D4ED8] bg-[#1D4ED8]/5'
                    : showValidation && errors.photo
                      ? 'border-[#DC2626] bg-[#FEF2F2]'
                      : 'border-[#CBD2DC] bg-[#F8F9FB]'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-lg bg-white border border-[#E2E5EA] flex items-center justify-center shrink-0 overflow-hidden">
                    {draft.photoSrc ? (
                      <img
                        src={draft.photoSrc}
                        alt="Foto kegiatan terpilih"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImagePlus className="w-5 h-5 text-[#64748B]" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#111827] truncate">
                      {draft.photoSrc
                        ? draft.photoName || 'Foto terunggah'
                        : 'Belum ada foto kegiatan'}
                    </p>
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      Tarik foto ke sini atau pilih dari perangkat
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-lg bg-white hover:bg-[#F3F4F6] text-[#111827] border border-[#D7DCE4] text-xs font-semibold px-3 py-2.5 transition-colors cursor-pointer min-h-[38px]"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{draft.photoSrc ? 'Ganti Foto Kegiatan' : 'Impor Foto Kegiatan'}</span>
                </button>

                {showValidation && errors.photo && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#DC2626]">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{errors.photo}</span>
                  </p>
                )}
              </div>

              {/* Built-in sample photos */}
              <div className="space-y-2">
                <p className="text-[11px] font-medium text-[#64748B]">Atau gunakan contoh foto:</p>
                <div className="grid grid-cols-3 gap-2">
                  {SAMPLE_PHOTOS.map((sample) => {
                    const isSelected = draft.photoSrc === sample.src;
                    return (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => onSelectSamplePhoto(sample)}
                        title={`Gunakan foto contoh: ${sample.label}`}
                        className={`group text-left rounded-lg overflow-hidden border transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/20'
                            : 'border-[#E2E5EA] hover:border-[#9CA3AF]'
                        }`}
                      >
                        <div className="aspect-[4/3] bg-[#ECEEF2] overflow-hidden">
                          <img
                            src={sample.src}
                            alt={sample.label}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                          />
                        </div>
                        <span className="block px-1.5 py-1 text-[10px] font-semibold text-[#374151] truncate bg-white">
                          {sample.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Photo Framing Controls */}
              {draft.photoSrc && (
                <div className="pt-1 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="zoom-slider" className="font-medium text-[#374151]">
                      Perbesaran Foto
                    </label>
                    <div className="flex items-center gap-2.5">
                      <span className="text-[#525B6B] font-semibold tabular-nums">
                        {Math.round(draft.framing.zoom * 100)}%
                      </span>
                      <button
                        type="button"
                        onClick={onResetFraming}
                        className="text-[#1D4ED8] hover:underline font-medium inline-flex items-center gap-1 cursor-pointer"
                        aria-label="Reset posisi dan perbesaran foto"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>
                  <input
                    id="zoom-slider"
                    type="range"
                    min={1}
                    max={2.2}
                    step={0.02}
                    value={draft.framing.zoom}
                    onChange={(e) => onUpdateFraming({ zoom: parseFloat(e.target.value) })}
                    className="w-full studio-slider"
                  />
                </div>
              )}
            </>
          )}
        </div>

        {/* Section 2: Detail Kegiatan */}
        <div className="p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#111827]">02. Detail Kegiatan</h2>

          {/* Nama Kegiatan */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="event-title" className="text-xs font-semibold text-[#374151]">
                Nama Kegiatan
              </label>
              <span className="text-[11px] text-[#64748B] tabular-nums">
                {draft.title.length}/110
              </span>
            </div>
            <textarea
              id="event-title"
              rows={2}
              maxLength={110}
              value={draft.title}
              onChange={(e) => onUpdateField('title', e.target.value)}
              placeholder="Contoh: Rapat Koordinasi Pelayanan Publik"
              aria-invalid={showValidation && Boolean(errors.title)}
              className={`w-full rounded-lg border px-3 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF] resize-none transition-colors ${
                showValidation && errors.title
                  ? 'border-[#DC2626] bg-[#FEF2F2]'
                  : 'border-[#D7DCE4] bg-white hover:border-[#9CA3AF] focus:border-[#1D4ED8]'
              }`}
            />
            {showValidation && errors.title && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-[#DC2626]">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.title}</span>
              </p>
            )}
          </div>

          {/* Tanggal Kegiatan */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="event-date" className="text-xs font-semibold text-[#374151]">
                Tanggal Kegiatan
              </label>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#525B6B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.visibility.includeWeekday}
                  onChange={(e) => onUpdateVisibility('includeWeekday', e.target.checked)}
                  className="rounded border-[#CBD2DC] accent-[#1D4ED8]"
                />
                <span>Sertakan hari</span>
              </label>
            </div>
            <input
              id="event-date"
              type="date"
              value={draft.dateValue}
              onChange={(e) => onUpdateField('dateValue', e.target.value)}
              className={`w-full rounded-lg border px-3 py-2 text-sm text-[#111827] tabular-nums transition-colors ${
                showValidation && errors.date
                  ? 'border-[#DC2626] bg-[#FEF2F2]'
                  : 'border-[#D7DCE4] bg-white hover:border-[#9CA3AF] focus:border-[#1D4ED8]'
              }`}
            />
            {formattedDatePreview && (
              <p className="text-[11px] text-[#525B6B]">
                Tampil sebagai: <span className="font-semibold text-[#111827]">{formattedDatePreview}</span>
              </p>
            )}
            {showValidation && errors.date && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-[#DC2626]">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.date}</span>
              </p>
            )}
          </div>

          {/* Rentang tanggal manual (opsional) */}
          <div className="space-y-1.5">
            <label htmlFor="event-date-override" className="text-xs font-semibold text-[#374151]">
              Teks Tanggal Manual <span className="font-normal text-[#64748B]">(opsional)</span>
            </label>
            <input
              id="event-date-override"
              type="text"
              maxLength={40}
              value={draft.dateOverride}
              onChange={(e) => onUpdateField('dateOverride', e.target.value)}
              placeholder="Contoh: 15–17 Maret 2026"
              className="w-full rounded-lg border border-[#D7DCE4] bg-white hover:border-[#9CA3AF] focus:border-[#1D4ED8] px-3 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF] transition-colors"
            />
          </div>

          {/* Lokasi & Label Kegiatan */}
          <div className="grid grid-cols-1 gap-3 pt-1">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="event-location" className="text-xs font-semibold text-[#374151]">
                  Lokasi <span className="font-normal text-[#64748B]">(opsional)</span>
                </label>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#525B6B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.visibility.showLocation}
                    onChange={(e) => onUpdateVisibility('showLocation', e.target.checked)}
                    className="rounded border-[#CBD2DC] accent-[#1D4ED8]"
                  />
                  <span>Tampil</span>
                </label>
              </div>
              <input
                id="event-location"
                type="text"
                maxLength={50}
                value={draft.location}
                onChange={(e) => onUpdateField('location', e.target.value)}
                placeholder="Contoh: Aula Utama"
                className="w-full rounded-lg border border-[#D7DCE4] bg-white hover:border-[#9CA3AF] focus:border-[#1D4ED8] px-3 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="event-category" className="text-xs font-semibold text-[#374151]">
                  Label Kategori <span className="font-normal text-[#64748B]">(opsional)</span>
                </label>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#525B6B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.visibility.showCategory}
                    onChange={(e) => onUpdateVisibility('showCategory', e.target.checked)}
                    className="rounded border-[#CBD2DC] accent-[#1D4ED8]"
                  />
                  <span>Tampil</span>
                </label>
              </div>
              <input
                id="event-category"
                type="text"
                maxLength={32}
                value={draft.categoryLabel}
                onChange={(e) => onUpdateField('categoryLabel', e.target.value)}
                placeholder="Contoh: Dokumentasi Kegiatan"
                className="w-full rounded-lg border border-[#D7DCE4] bg-white hover:border-[#9CA3AF] focus:border-[#1D4ED8] px-3 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF]"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Pilih Template Cepat */}
        <div className="p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#111827]">03. Template</h2>
            <button
              type="button"
              onClick={onOpenGallery}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Grid2x2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lihat Semua</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {quickTemplates.map((tpl) => {
              const isSelected = draft.templateId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onSelectTemplate(tpl.id)}
                  aria-pressed={isSelected}
                  className={`group text-left rounded-lg overflow-hidden border transition-all cursor-pointer bg-white ${
                    isSelected
                      ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/20'
                      : 'border-[#E2E5EA] hover:border-[#9CA3AF]'
                  }`}
                >
                  <div className="bg-[#ECEEF2] overflow-hidden">
                    <TemplateThumb draft={draft} templateId={tpl.id} scale={0.18} />
                  </div>
                  <div className="px-2 py-1.5 flex items-center justify-between gap-1">
                    <span className="text-[11px] font-semibold text-[#111827] truncate">
                      {tpl.name}
                    </span>
                    {tpl.maxPhotos && tpl.maxPhotos > 1 && (
                      <span className="text-[10px] font-medium text-[#64748B] shrink-0 tabular-nums">
                        2–3
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 4: Identitas & Warna */}
        <div className="p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#111827]">04. Identitas & Warna</h2>

          {/* Color palette presets */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#374151]">Warna Merek</p>
            <div className="grid grid-cols-7 gap-1.5">
              {COLOR_PALETTES.map((palette) => {
                const active =
                  draft.brand.primaryColor.toLowerCase() === palette.primary.toLowerCase() &&
                  draft.brand.accentColor.toLowerCase() === palette.accent.toLowerCase();
                return (
                  <button
                    key={palette.id}
                    type="button"
                    onClick={() =>
                      onUpdateBrand({
                        primaryColor: palette.primary,
                        accentColor: palette.accent,
                      })
                    }
                    title={palette.name}
                    aria-label={`Pilih palet warna ${palette.name}`}
                    aria-pressed={active}
                    className={`h-9 rounded-lg overflow-hidden flex border transition-transform cursor-pointer ${
                      active
                        ? 'border-[#111827] ring-2 ring-[#1D4ED8]/30 scale-[1.03]'
                        : 'border-[#D7DCE4] hover:scale-[1.03]'
                    }`}
                  >
                    <span className="flex-1 h-full" style={{ backgroundColor: palette.primary }} />
                    <span className="w-2.5 h-full" style={{ backgroundColor: palette.accent }} />
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <label className="flex items-center gap-2 rounded-lg border border-[#E2E5EA] px-2.5 py-1.5 text-xs text-[#374151] cursor-pointer">
                <input
                  type="color"
                  value={draft.brand.primaryColor}
                  onChange={(e) => onUpdateBrand({ primaryColor: e.target.value })}
                  className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="truncate font-medium">Utama</span>
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-[#E2E5EA] px-2.5 py-1.5 text-xs text-[#374151] cursor-pointer">
                <input
                  type="color"
                  value={draft.brand.accentColor}
                  onChange={(e) => onUpdateBrand({ accentColor: e.target.value })}
                  className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="truncate font-medium">Aksen</span>
              </label>
            </div>
          </div>

          {/* Nama instansi & akun */}
          <div className="grid grid-cols-1 gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="brand-name" className="text-xs font-semibold text-[#374151]">
                  Nama Instansi / Organisasi
                </label>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#525B6B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.visibility.showInstitution}
                    onChange={(e) => onUpdateVisibility('showInstitution', e.target.checked)}
                    className="rounded border-[#CBD2DC] accent-[#1D4ED8]"
                  />
                  <span>Tampil</span>
                </label>
              </div>
              <input
                id="brand-name"
                type="text"
                maxLength={40}
                value={draft.brand.institutionName}
                onChange={(e) => onUpdateBrand({ institutionName: e.target.value })}
                placeholder="Contoh: Humas Nusantara"
                className="w-full rounded-lg border border-[#D7DCE4] bg-white px-3 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="brand-handle" className="text-xs font-semibold text-[#374151]">
                Akun Instagram
              </label>
              <input
                id="brand-handle"
                type="text"
                maxLength={32}
                value={draft.brand.accountHandle}
                onChange={(e) => onUpdateBrand({ accountHandle: e.target.value })}
                placeholder="@akun.resmi"
                className="w-full rounded-lg border border-[#D7DCE4] bg-white px-3 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF]"
              />
            </div>
          </div>

          {/* Logo upload */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#374151]">Logo Instansi</span>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#525B6B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.visibility.showLogo}
                  onChange={(e) => onUpdateVisibility('showLogo', e.target.checked)}
                  className="rounded border-[#CBD2DC] accent-[#1D4ED8]"
                />
                <span>Tampil</span>
              </label>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg border border-[#D7DCE4] bg-white hover:bg-[#F3F4F6] text-xs font-semibold text-[#111827] px-3 py-2 transition-colors cursor-pointer min-h-[38px]"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{draft.brand.logoDataUrl ? 'Ganti Logo' : 'Unggah Logo (PNG)'}</span>
              </button>
              {draft.brand.logoDataUrl && (
                <button
                  type="button"
                  onClick={onClearLogo}
                  aria-label="Hapus logo kustom"
                  className="inline-flex items-center justify-center rounded-lg border border-[#E2E5EA] hover:border-[#DC2626] hover:text-[#DC2626] text-[#64748B] p-2 min-h-[38px] min-w-[38px] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Section 5: Format Unduhan */}
        <div className="p-5 space-y-3.5">
          <h2 className="text-sm font-bold text-[#111827]">05. Format Unduhan</h2>
          <div className="grid grid-cols-2 p-1 rounded-lg bg-[#EEF0F4]">
            <button
              type="button"
              onClick={() => onChangeExportFormat('png')}
              aria-pressed={exportFormat === 'png'}
              className={`py-2 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                exportFormat === 'png'
                  ? 'bg-white text-[#111827] shadow-sm'
                  : 'text-[#525B6B] hover:text-[#111827]'
              }`}
            >
              PNG (Tajam)
            </button>
            <button
              type="button"
              onClick={() => onChangeExportFormat('jpeg')}
              aria-pressed={exportFormat === 'jpeg'}
              className={`py-2 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                exportFormat === 'jpeg'
                  ? 'bg-white text-[#111827] shadow-sm'
                  : 'text-[#525B6B] hover:text-[#111827]'
              }`}
            >
              JPG (Ringan)
            </button>
          </div>

          {exportFormat === 'jpeg' && (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="jpeg-quality" className="font-medium text-[#374151]">
                  Kualitas JPG
                </label>
                <span className="font-semibold text-[#525B6B] tabular-nums">
                  {Math.round(jpegQuality * 100)}%
                </span>
              </div>
              <input
                id="jpeg-quality"
                type="range"
                min={0.7}
                max={1}
                step={0.02}
                value={jpegQuality}
                onChange={(e) => onChangeJpegQuality(parseFloat(e.target.value))}
                className="w-full studio-slider"
              />
            </div>
          )}

          <p className="text-[11px] text-[#64748B] leading-relaxed">
            Pengaturan nama instansi, logo, dan warna merek tersimpan otomatis di peramban Anda.
          </p>
        </div>
      </div>
    </aside>
  );
}
