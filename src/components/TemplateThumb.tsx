import { useEffect, useRef } from 'react';
import { TEMPLATES } from '../constants/templates';
import type { PosterDraft, TemplateId } from '../types/poster';
import { getRatioDimensions } from '../utils/posterLogic';
import { renderPosterToCanvas } from '../utils/canvasRenderer';

interface TemplateThumbProps {
  draft: PosterDraft;
  templateId: TemplateId;
  scale?: number;
  className?: string;
}

export function TemplateThumb({
  draft,
  templateId,
  scale = 0.28,
  className = '',
}: TemplateThumbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spec = getRatioDimensions(draft.aspectRatio);

  useEffect(() => {
    let active = true;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const tpl = TEMPLATES.find((t) => t.id === templateId);
    const shouldUseSignaturePalette = Boolean(tpl?.defaultPalette && draft.templateId !== templateId);

    const previewDraft: PosterDraft = {
      ...draft,
      templateId,
      brand: shouldUseSignaturePalette && tpl?.defaultPalette
        ? {
            ...draft.brand,
            primaryColor: tpl.defaultPalette.primary,
            accentColor: tpl.defaultPalette.accent,
          }
        : draft.brand,
    };
    void renderPosterToCanvas(canvas, previewDraft, scale).then(() => {
      if (!active) return;
    });

    return () => {
      active = false;
    };
  }, [draft, templateId, scale]);

  return (
    <canvas
      ref={canvasRef}
      width={Math.round(spec.width * scale)}
      height={Math.round(spec.height * scale)}
      aria-hidden="true"
      className={`block w-full h-auto ${className}`}
    />
  );
}
