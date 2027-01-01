import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Check, Copy, Move, RotateCcw, Upload } from 'lucide-react';
import { ASPECT_RATIOS, TEMPLATES } from '../constants/templates';
import type { AspectRatioId, PosterDraft } from '../types/poster';
import { clampNumber, getRatioDimensions, hitTestPhotoSlot } from '../utils/posterLogic';
import { getCollageSlotRects, renderPosterToCanvas } from '../utils/canvasRenderer';

interface LiveCanvasPreviewProps {
  draft: PosterDraft;
  isCollage: boolean;
  onChangeAspectRatio: (ratio: AspectRatioId) => void;
  onUpdateFraming: (offsetX: number, offsetY: number) => void;
  onResetFraming: () => void;
  onSelectCollageSlot: (index: number) => void;
  onUpdateCollageFraming: (index: number, offsetX: number, offsetY: number) => void;
  onResetCollageFraming: (index: number) => void;
  onCopyImage: () => void;
  onUploadClick: () => void;
  copied: boolean;
}

export function LiveCanvasPreview({
  draft,
  isCollage,
  onChangeAspectRatio,
  onUpdateFraming,
  onResetFraming,
  onSelectCollageSlot,
  onUpdateCollageFraming,
  onResetCollageFraming,
  onCopyImage,
  onUploadClick,
  copied,
}: LiveCanvasPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    slotIndex: number; // -1 for single photo
    startX: number;
    startY: number;
    originOffsetX: number;
    originOffsetY: number;
    zoom: number;
  }>({
    active: false,
    slotIndex: -1,
    startX: 0,
    startY: 0,
    originOffsetX: 0,
    originOffsetY: 0,
    zoom: 1,
  });
  const [isDragging, setIsDragging] = useState(false);

  const spec = getRatioDimensions(draft.aspectRatio);
  const activeTemplate = TEMPLATES.find((t) => t.id === draft.templateId);

  useEffect(() => {
    let mounted = true;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handle = window.requestAnimationFrame(() => {
      void renderPosterToCanvas(canvas, draft, 1).then(() => {
        if (!mounted) return;
      });
    });

    return () => {
      mounted = false;
      window.cancelAnimationFrame(handle);
    };
  }, [draft]);

  // Re-render once custom Google Fonts finish loading so typography matches export 1:1
  useEffect(() => {
    if (!('fonts' in document)) return;
    let active = true;
    void document.fonts.ready.then(() => {
      if (!active || !canvasRef.current) return;
      void renderPosterToCanvas(canvasRef.current, draft, 1);
    });
    return () => {
      active = false;
    };
  }, [draft]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (isCollage) {
      const rect = canvas.getBoundingClientRect();
      const canvasX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * spec.width;
      const canvasY = ((e.clientY - rect.top) / Math.max(1, rect.height)) * spec.height;
      const slots = getCollageSlotRects(draft);
      const hitIdx = hitTestPhotoSlot(canvasX, canvasY, slots);
      if (hitIdx < 0 || !draft.collagePhotos[hitIdx]?.src) return;

      const slot = draft.collagePhotos[hitIdx];
      onSelectCollageSlot(hitIdx);
      dragStateRef.current = {
        active: true,
        slotIndex: hitIdx,
        startX: e.clientX,
        startY: e.clientY,
        originOffsetX: slot.framing.offsetX,
        originOffsetY: slot.framing.offsetY,
        zoom: slot.framing.zoom,
      };
      setIsDragging(true);
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (!draft.photoSrc) return;
    dragStateRef.current = {
      active: true,
      slotIndex: -1,
      startX: e.clientX,
      startY: e.clientY,
      originOffsetX: draft.framing.offsetX,
      originOffsetY: draft.framing.offsetY,
      zoom: draft.framing.zoom,
    };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!dragStateRef.current.active || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    const sensitivity = 2.2 / Math.max(1, dragStateRef.current.zoom);
    const nextX = clampNumber(
      dragStateRef.current.originOffsetX + (dx / Math.max(1, rect.width)) * sensitivity,
      -1,
      1
    );
    const nextY = clampNumber(
      dragStateRef.current.originOffsetY + (dy / Math.max(1, rect.height)) * sensitivity,
      -1,
      1
    );
    if (dragStateRef.current.slotIndex >= 0) {
      onUpdateCollageFraming(dragStateRef.current.slotIndex, nextX, nextY);
    } else {
      onUpdateFraming(nextX, nextY);
    }
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (dragStateRef.current.active) {
      dragStateRef.current.active = false;
      setIsDragging(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const activeCollageSlot = isCollage
    ? draft.collagePhotos[Math.min(draft.activeCollageIndex, Math.max(0, draft.collagePhotos.length - 1))]
    : null;

  const activeFraming = isCollage ? activeCollageSlot?.framing ?? draft.framing : draft.framing;
  const hasAnyPhoto = isCollage ? draft.collagePhotos.length > 0 : Boolean(draft.photoSrc);

  const hasFramingAdjustment =
    activeFraming.zoom > 1.01 ||
    Math.abs(activeFraming.offsetX) > 0.01 ||
    Math.abs(activeFraming.offsetY) > 0.01;

  // Constrain artboard height cleanly so it fits comfortably inside desktop viewport without clipping
  const maxStageWidthClass =
    draft.aspectRatio === '9:16'
      ? 'max-w-[330px] sm:max-w-[360px]'
      : draft.aspectRatio === '1:1'
        ? 'max-w-[440px] sm:max-w-[500px]'
        : 'max-w-[420px] sm:max-w-[465px]';

  return (
    <section
      aria-label="Pratinjau langsung hasil Instagram"
      className="flex flex-col h-full min-h-0"
    >
      {/* Top workspace toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 py-3.5 border-b border-[#E2E5EA] bg-[#F4F5F7]">
        {/* Segmented aspect ratio switcher */}
        <div
          role="group"
          aria-label="Rasio ukuran Instagram"
          className="inline-flex items-center p-1 rounded-lg bg-[#E6E9EF]"
        >
          {ASPECT_RATIOS.map((ratio) => {
            const active = draft.aspectRatio === ratio.id;
            return (
              <button
                key={ratio.id}
                type="button"
                onClick={() => onChangeAspectRatio(ratio.id)}
                aria-pressed={active}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  active
                    ? 'bg-white text-[#111827] shadow-sm'
                    : 'text-[#525B6B] hover:text-[#111827]'
                }`}
              >
                {ratio.label}
              </button>
            );
          })}
        </div>

        {/* Quiet unboxed metadata + secondary action */}
        <div className="flex items-center gap-4">
          <p className="hidden sm:block text-xs text-[#525B6B] tabular-nums whitespace-nowrap">
            <span>{activeTemplate?.name}</span>
            {isCollage && (
              <>
                <span className="mx-1.5 text-[#9CA3AF]" aria-hidden="true">
                  ·
                </span>
                <span>{draft.collagePhotos.length}/3 foto</span>
              </>
            )}
            <span className="mx-1.5 text-[#9CA3AF]" aria-hidden="true">
              ·
            </span>
            <span>
              {spec.width} × {spec.height} px
            </span>
          </p>

          <button
            type="button"
            onClick={onCopyImage}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#374151] hover:text-[#1D4ED8] bg-white border border-[#D7DCE4] hover:border-[#1D4ED8]/40 rounded-lg px-3 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[34px]"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{copied ? 'Tersalin' : 'Salin Gambar'}</span>
          </button>
        </div>
      </div>

      {/* Centered Artboard Stage */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-8 py-6 lg:py-8 overflow-auto">
        <div className={`w-full ${maxStageWidthClass} mx-auto transition-all duration-200`}>
          <div className="relative rounded-md overflow-hidden shadow-[0_24px_60px_-20px_rgba(17,24,39,0.28)] ring-1 ring-black/10 artboard-empty-pattern">
            <canvas
              ref={canvasRef}
              width={spec.width}
              height={spec.height}
              data-testid="poster-canvas"
              data-template={draft.templateId}
              data-ratio={draft.aspectRatio}
              data-has-photo={hasAnyPhoto ? 'true' : 'false'}
              data-photo-count={isCollage ? draft.collagePhotos.length : draft.photoSrc ? 1 : 0}
              data-title={draft.title}
              aria-label={`Pratinjau poster Instagram: ${draft.title || 'tanpa judul'}`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`block w-full h-auto touch-none select-none ${
                hasAnyPhoto ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
              }`}
            />

            {!isCollage && !draft.photoSrc && (
              <div className="absolute inset-0 flex items-end justify-center pb-14 pointer-events-none">
                <button
                  type="button"
                  onClick={onUploadClick}
                  className="pointer-events-auto inline-flex items-center gap-2 rounded-lg bg-[#111827] hover:bg-[#1D4ED8] text-white text-sm font-semibold px-4 py-2.5 shadow-lg transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  <span>Pilih Foto Kegiatan</span>
                </button>
              </div>
            )}
          </div>

          {/* Quiet hint row underneath the artboard */}
          <div className="mt-4 flex items-center justify-between gap-3 text-xs text-[#64748B]">
            <div className="flex items-center gap-1.5 min-w-0">
              {hasAnyPhoto ? (
                <>
                  <Move className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {isCollage
                      ? `Geser langsung di tiap foto untuk atur posisi (aktif: Foto ${
                          Math.min(draft.activeCollageIndex, Math.max(0, draft.collagePhotos.length - 1)) + 1
                        })`
                      : 'Geser langsung di gambar untuk atur posisi foto'}
                  </span>
                </>
              ) : (
                <span>Impor foto JPG, PNG, atau WebP dari perangkat Anda</span>
              )}
            </div>

            {hasFramingAdjustment && (
              <button
                type="button"
                onClick={() => {
                  if (isCollage && activeCollageSlot) {
                    onResetCollageFraming(
                      Math.min(draft.activeCollageIndex, draft.collagePhotos.length - 1)
                    );
                  } else {
                    onResetFraming();
                  }
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Reset Posisi</span>
              </button>
            )}
          </div>

          <p className="sm:hidden mt-1.5 text-xs text-[#64748B] tabular-nums">
            {activeTemplate?.name}
            {isCollage ? ` · ${draft.collagePhotos.length}/3 foto` : ''} · {spec.width} ×{' '}
            {spec.height} px
          </p>
        </div>
      </div>
    </section>
  );
}
