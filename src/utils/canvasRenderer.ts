import type { PhotoFraming, PhotoSlot, PosterDraft } from '../types/poster';
import {
  computeCoverCrop,
  extractDateParts,
  formatIndonesianDate,
  getDynamicCollageRects,
  getPhotoSlotLayout,
  getRatioDimensions,
  hexToRgb,
  isLightColor,
  rgba,
  wrapTextLines,
} from './posterLogic';
import type { DynamicSlotRect, SlotRect } from './posterLogic';

function liftAccentForDark(hex: string, mixWhite = 0.42): string {
  const { r, g, b } = hexToRgb(hex);
  const lr = Math.round(r + (255 - r) * mixWhite);
  const lg = Math.round(g + (255 - g) * mixWhite);
  const lb = Math.round(b + (255 - b) * mixWhite);
  return `rgb(${lr}, ${lg}, ${lb})`;
}

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();

export function loadImage(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  const existing = imageCache.get(src);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      imageCache.delete(src);
      resolve(null);
    };
    img.src = src;
  });

  imageCache.set(src, promise);
  return promise;
}

export async function ensureFontsReady(): Promise<void> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 1200)),
      ]);
    } catch {
      // Ignore font load errors and fall back cleanly
    }
  }
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawSlotImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  framing: PhotoFraming,
  radius = 0,
  emptyLabel = 'Tambah foto kegiatan'
) {
  ctx.save();
  if (radius > 0) {
    traceRoundedRect(ctx, x, y, w, h, radius);
    ctx.clip();
  } else {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
  }

  if (img) {
    const crop = computeCoverCrop(img.naturalWidth, img.naturalHeight, w, h, framing);
    ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, x, y, w, h);
  } else {
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, '#E6E9EF');
    grad.addColorStop(1, '#CFD6E2');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = 'rgba(17, 24, 39, 0.14)';
    ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.006);
    const cx = x + w / 2;
    const cy = y + h / 2;
    const iconSize = Math.min(w, h) * 0.12;
    traceRoundedRect(
      ctx,
      cx - iconSize,
      cy - iconSize * 0.72,
      iconSize * 2,
      iconSize * 1.44,
      iconSize * 0.18
    );
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx - iconSize * 0.42, cy - iconSize * 0.22, iconSize * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(17, 24, 39, 0.16)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx - iconSize * 0.75, cy + iconSize * 0.5);
    ctx.lineTo(cx - iconSize * 0.18, cy - iconSize * 0.02);
    ctx.lineTo(cx + iconSize * 0.18, cy + iconSize * 0.3);
    ctx.lineTo(cx + iconSize * 0.5, cy + iconSize * 0.04);
    ctx.lineTo(cx + iconSize * 0.78, cy + iconSize * 0.5);
    ctx.stroke();

    ctx.fillStyle = 'rgba(17, 24, 39, 0.54)';
    ctx.font = `600 ${Math.round(Math.max(16, Math.min(w, h) * 0.042))}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(emptyLabel, cx, cy + iconSize * 1.0);
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  draft: PosterDraft,
  radius = 0
) {
  drawSlotImage(ctx, img, x, y, w, h, draft.framing, radius, 'Impor foto kegiatan Anda');
}

function drawLogoMark(
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement | null,
  x: number,
  y: number,
  size: number,
  draft: PosterDraft,
  theme: 'dark' | 'light' | 'accent'
) {
  if (!draft.visibility.showLogo) return 0;

  ctx.save();
  if (logo) {
    // Fit logo proportionally inside square box with subtle backing if needed
    const ratio = logo.naturalWidth / Math.max(1, logo.naturalHeight);
    let drawW = size;
    let drawH = size;
    if (ratio > 1) {
      drawH = size / ratio;
    } else {
      drawW = size * ratio;
    }
    const drawY = y + (size - drawH) / 2;
    ctx.drawImage(logo, x, drawY, drawW, drawH);
    ctx.restore();
    return drawW;
  }

  // Crisp monogram badge generated from institution initials when no logo uploaded
  const rawName = (draft.brand.institutionName || 'BP').trim();
  const initials = rawName
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');

  traceRoundedRect(ctx, x, y, size, size, size * 0.24);
  if (theme === 'dark') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.fill();
    ctx.fillStyle = draft.brand.primaryColor;
  } else if (theme === 'accent') {
    ctx.fillStyle = draft.brand.accentColor;
    ctx.fill();
    ctx.fillStyle = isLightColor(draft.brand.accentColor) ? '#111827' : '#FFFFFF';
  } else {
    ctx.fillStyle = draft.brand.primaryColor;
    ctx.fill();
    ctx.fillStyle = isLightColor(draft.brand.primaryColor) ? '#111827' : '#FFFFFF';
  }

  ctx.font = `800 ${Math.round(size * 0.42)}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(initials || 'BP', x + size / 2, y + size / 2 + size * 0.02);
  ctx.restore();
  return size;
}

function drawBrandLockup(
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement | null,
  x: number,
  y: number,
  size: number,
  draft: PosterDraft,
  textColor: string,
  subColor: string,
  align: 'left' | 'center' = 'left'
) {
  const showInst = draft.visibility.showInstitution && Boolean(draft.brand.institutionName.trim());
  const showHandle = showInst && Boolean(draft.brand.accountHandle.trim());
  const showLogo = draft.visibility.showLogo;
  if (!showLogo && !showInst) return;

  const gap = size * 0.28;
  const titleFontSize = Math.round(size * 0.42);
  const subFontSize = Math.round(size * 0.3);

  ctx.save();
  ctx.font = `700 ${titleFontSize}px "Plus Jakarta Sans", sans-serif`;
  const instWidth = showInst ? ctx.measureText(draft.brand.institutionName.trim()).width : 0;
  ctx.font = `500 ${subFontSize}px "Plus Jakarta Sans", sans-serif`;
  const handleWidth = showHandle ? ctx.measureText(draft.brand.accountHandle.trim()).width : 0;
  const textWidth = Math.max(instWidth, handleWidth);

  const totalW = (showLogo ? size : 0) + (showLogo && showInst ? gap : 0) + textWidth;
  let startX = align === 'center' ? x - totalW / 2 : x;

  if (showLogo) {
    const usedW = drawLogoMark(
      ctx,
      logo,
      startX,
      y,
      size,
      draft,
      isLightColor(textColor) ? 'dark' : 'light'
    );
    startX += (logo ? usedW : size) + (showInst ? gap : 0);
  }

  if (showInst) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    if (showHandle) {
      ctx.fillStyle = textColor;
      ctx.font = `700 ${titleFontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(draft.brand.institutionName.trim(), startX, y + size * 0.33);
      ctx.fillStyle = subColor;
      ctx.font = `500 ${subFontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(draft.brand.accountHandle.trim(), startX, y + size * 0.72);
    } else {
      ctx.fillStyle = textColor;
      ctx.font = `700 ${titleFontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(draft.brand.institutionName.trim(), startX, y + size * 0.5);
    }
  }
  ctx.restore();
}

function drawTopScrim(ctx: CanvasRenderingContext2D, w: number, h: number, strength = 0.52) {
  const grad = ctx.createLinearGradient(0, 0, 0, h * 0.34);
  grad.addColorStop(0, `rgba(10, 14, 24, ${strength})`);
  grad.addColorStop(0.55, `rgba(10, 14, 24, ${strength * 0.36})`);
  grad.addColorStop(1, 'rgba(10, 14, 24, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h * 0.34);
}

function drawBottomScrim(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  startRatio: number,
  baseHex: string,
  maxAlpha = 0.92
) {
  const grad = ctx.createLinearGradient(0, h * startRatio, 0, h);
  grad.addColorStop(0, rgba(baseHex, 0));
  grad.addColorStop(0.45, rgba(baseHex, maxAlpha * 0.55));
  grad.addColorStop(1, rgba(baseHex, maxAlpha));
  ctx.fillStyle = grad;
  ctx.fillRect(0, h * startRatio, w, h * (1 - startRatio));
}

function buildDisplayText(draft: PosterDraft) {
  const title = draft.title.trim() || 'Nama Kegiatan Anda';
  const dateText = draft.visibility.showDate
    ? formatIndonesianDate(draft.dateValue, draft.visibility.includeWeekday, draft.dateOverride)
    : '';
  const locationText = draft.visibility.showLocation ? draft.location.trim() : '';
  const categoryText = draft.visibility.showCategory ? draft.categoryLabel.trim() : '';
  const dateParts = extractDateParts(draft.dateValue);

  const metaParts: string[] = [];
  if (dateText) metaParts.push(dateText);
  if (locationText) metaParts.push(locationText);
  const combinedMeta = metaParts.join('  ·  ');

  return { title, dateText, locationText, categoryText, dateParts, combinedMeta };
}

function drawTextLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  x: number,
  startY: number,
  lineHeight: number,
  align: CanvasTextAlign = 'left'
) {
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  lines.forEach((line, idx) => {
    ctx.fillText(line, x, startY + idx * lineHeight);
  });
}

function drawCalendarIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.1);
  traceRoundedRect(ctx, x, y + size * 0.14, size, size * 0.84, size * 0.14);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.42);
  ctx.lineTo(x + size, y + size * 0.42);
  ctx.moveTo(x + size * 0.28, y);
  ctx.lineTo(x + size * 0.28, y + size * 0.24);
  ctx.moveTo(x + size * 0.72, y);
  ctx.lineTo(x + size * 0.72, y + size * 0.24);
  ctx.stroke();
  ctx.restore();
}

function drawPinIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.1);
  const cx = x + size / 2;
  ctx.beginPath();
  ctx.arc(cx, y + size * 0.36, size * 0.3, Math.PI, 0, false);
  ctx.bezierCurveTo(
    cx + size * 0.3,
    y + size * 0.62,
    cx,
    y + size * 0.94,
    cx,
    y + size * 0.94
  );
  ctx.bezierCurveTo(
    cx,
    y + size * 0.94,
    cx - size * 0.3,
    y + size * 0.62,
    cx - size * 0.3,
    y + size * 0.36
  );
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, y + size * 0.36, size * 0.1, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

// ============================================================
// TEMPLATE RENDERERS (8 distinct high-craft layouts)
// ============================================================

function renderHumasResmi(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  img: HTMLImageElement | null,
  logo: HTMLImageElement | null,
  draft: PosterDraft
) {
  const { primaryColor, accentColor } = draft.brand;
  const primaryIsLight = isLightColor(primaryColor);
  const fg = primaryIsLight ? '#0F172A' : '#FFFFFF';
  const mutedFg = primaryIsLight ? 'rgba(15,23,42,0.72)' : 'rgba(255,255,255,0.78)';
  const pad = Math.round(w * 0.068);
  const isStory = h / w > 1.5;
  const { title, dateText, locationText, categoryText } = buildDisplayText(draft);

  // Full photo backdrop
  drawCoverImage(ctx, img, 0, 0, w, h, draft);
  drawTopScrim(ctx, w, h, 0.54);

  // Bottom solid editorial panel with crisp top accent line
  const panelHeight = Math.round(h * (isStory ? 0.31 : h === w ? 0.34 : 0.315));
  const panelY = h - panelHeight;

  // Soft transition shadow above panel
  drawBottomScrim(ctx, w, panelY + 8, 0.72, '#0A0E18', 0.45);

  ctx.fillStyle = primaryColor;
  ctx.fillRect(0, panelY, w, panelHeight);

  // Crisp top accent bar
  const barH = Math.max(6, Math.round(h * 0.006));
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, panelY, w, barH);

  // Top bar: brand lockup on dark scrim
  const topY = isStory ? Math.round(h * 0.065) : pad;
  drawBrandLockup(
    ctx,
    logo,
    pad,
    topY,
    Math.round(w * 0.068),
    draft,
    '#FFFFFF',
    'rgba(255,255,255,0.82)'
  );

  // Bottom panel content
  let cursorY = panelY + Math.round(panelHeight * 0.14);
  const readableAccent = primaryIsLight ? accentColor : liftAccentForDark(accentColor, 0.46);

  if (categoryText) {
    ctx.fillStyle = readableAccent;
    ctx.font = `700 ${Math.round(w * 0.025)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(categoryText, pad, cursorY);
    cursorY += Math.round(w * 0.044);
  }

  const titleSize = Math.round(w * (isStory ? 0.056 : 0.05));
  const lineHeight = Math.round(titleSize * 1.18);
  ctx.font = `800 ${titleSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = fg;
  const maxLines = isStory ? 4 : 3;
  const lines = wrapTextLines(title, w - pad * 2, (s) => ctx.measureText(s).width, maxLines);
  drawTextLines(ctx, lines, pad, cursorY, lineHeight);

  // Footer meta pinned cleanly to bottom of panel
  const metaSize = Math.round(w * 0.027);
  const iconSize = Math.round(metaSize * 0.96);
  const footerY = h - Math.round(panelHeight * 0.17);
  const dividerY = footerY - Math.round(w * 0.028);

  if (dateText || locationText) {
    ctx.strokeStyle = primaryIsLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = Math.max(1, w * 0.0018);
    ctx.beginPath();
    ctx.moveTo(pad, dividerY);
    ctx.lineTo(w - pad, dividerY);
    ctx.stroke();

    let mx = pad;
    ctx.font = `600 ${metaSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = mutedFg;
    ctx.textBaseline = 'middle';

    if (dateText) {
      drawCalendarIcon(ctx, mx, footerY - iconSize * 0.5, iconSize, readableAccent);
      mx += iconSize + Math.round(w * 0.015);
      ctx.fillText(dateText, mx, footerY);
      mx += ctx.measureText(dateText).width + Math.round(w * 0.036);
    }

    if (locationText && mx < w - pad * 2.4) {
      drawPinIcon(ctx, mx, footerY - iconSize * 0.5, iconSize, readableAccent);
      mx += iconSize + Math.round(w * 0.014);
      const remainW = w - pad - mx;
      const locLines = wrapTextLines(locationText, remainW, (s) => ctx.measureText(s).width, 1);
      if (locLines[0]) {
        ctx.fillText(locLines[0], mx, footerY);
      }
    }
  }
}

function renderEditorialKlasik(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  img: HTMLImageElement | null,
  logo: HTMLImageElement | null,
  draft: PosterDraft
) {
  const { primaryColor, accentColor } = draft.brand;
  const pad = Math.round(w * 0.072);
  const frameInset = Math.round(w * 0.038);
  const isStory = h / w > 1.5;
  const { title, dateText, locationText, categoryText } = buildDisplayText(draft);

  drawCoverImage(ctx, img, 0, 0, w, h, draft);
  drawTopScrim(ctx, w, h, 0.5);
  drawBottomScrim(ctx, w, h, 0.36, primaryColor, 0.92);
  drawBottomScrim(ctx, w, h, 0.55, '#070A12', 0.6);

  // Delicate editorial inner frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.lineWidth = Math.max(1.5, w * 0.002);
  ctx.strokeRect(frameInset, frameInset, w - frameInset * 2, h - frameInset * 2);

  // Top centered institution lockup
  const topY = isStory ? Math.round(h * 0.07) : Math.round(frameInset + w * 0.034);
  drawBrandLockup(
    ctx,
    logo,
    w / 2,
    topY,
    Math.round(w * 0.064),
    draft,
    '#FFFFFF',
    'rgba(255,255,255,0.8)',
    'center'
  );

  // Bottom editorial serif typography
  const bottomAnchor = h - frameInset - Math.round(w * 0.055);
  const metaSize = Math.round(w * 0.025);
  let yCursor = bottomAnchor;

  if (locationText) {
    ctx.font = `500 ${metaSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(locationText, w / 2, yCursor);
    yCursor -= Math.round(metaSize * 1.55);
  }

  if (dateText) {
    ctx.font = `600 ${Math.round(w * 0.028)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(dateText, w / 2, yCursor);
    yCursor -= Math.round(w * 0.048);
  }

  // Short accent rule with generous clearance from serif descenders
  const ruleW = Math.round(w * 0.1);
  ctx.fillStyle = liftAccentForDark(accentColor, 0.35);
  ctx.fillRect(w / 2 - ruleW / 2, yCursor, ruleW, Math.max(4, Math.round(w * 0.004)));
  yCursor -= Math.round(w * 0.05);

  const titleSize = Math.round(w * (isStory ? 0.066 : 0.058));
  const lineH = Math.round(titleSize * 1.16);
  ctx.font = `700 ${titleSize}px "Playfair Display", Georgia, serif`;
  ctx.fillStyle = '#FFFFFF';
  const lines = wrapTextLines(title, w - pad * 2.1, (s) => ctx.measureText(s).width, 4);
  const titleTop = yCursor - lines.length * lineH;
  drawTextLines(ctx, lines, w / 2, titleTop, lineH, 'center');

  if (categoryText) {
    ctx.font = `600 ${Math.round(w * 0.022)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.84)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(categoryText, w / 2, titleTop - Math.round(w * 0.024));
  }
}

function renderFrameBersih(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  img: HTMLImageElement | null,
  logo: HTMLImageElement | null,
  draft: PosterDraft
) {
  const { primaryColor, accentColor } = draft.brand;
  const pad = Math.round(w * 0.062);
  const isStory = h / w > 1.5;
  const { title, dateText, locationText, categoryText } = buildDisplayText(draft);

  // Clean archival white canvas
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  // Top quiet header row
  const headerH = Math.round(w * (isStory ? 0.13 : 0.11));
  drawBrandLockup(
    ctx,
    logo,
    pad,
    Math.round(headerH * 0.28),
    Math.round(w * 0.058),
    draft,
    '#111827',
    '#64748B'
  );

  if (categoryText) {
    ctx.font = `600 ${Math.round(w * 0.023)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = accentColor;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(categoryText, w - pad, Math.round(headerH * 0.56));
  }

  // Completely unobstructed photo window
  const footerH = Math.round(h * (isStory ? 0.23 : h === w ? 0.27 : 0.25));
  const photoY = headerH + Math.round(w * 0.01);
  const photoH = h - photoY - footerH;
  drawCoverImage(ctx, img, pad, photoY, w - pad * 2, photoH, draft, Math.round(w * 0.018));

  // Clean typographic caption below photo
  let cursorY = photoY + photoH + Math.round(footerH * 0.16);
  const titleSize = Math.round(w * (isStory ? 0.052 : 0.044));
  const lineH = Math.round(titleSize * 1.2);
  ctx.font = `700 ${titleSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = '#111827';
  const lines = wrapTextLines(title, w - pad * 2, (s) => ctx.measureText(s).width, 3);
  drawTextLines(ctx, lines, pad, cursorY, lineH);

  // Bottom hairline + date/location
  const footLineY = h - Math.round(footerH * 0.24);
  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = Math.max(1.5, w * 0.0018);
  ctx.beginPath();
  ctx.moveTo(pad, footLineY - Math.round(w * 0.032));
  ctx.lineTo(w - pad, footLineY - Math.round(w * 0.032));
  ctx.stroke();

  const metaSize = Math.round(w * 0.025);
  ctx.font = `600 ${metaSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = primaryColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  if (dateText) {
    ctx.fillText(dateText, pad, footLineY);
  }

  if (locationText) {
    ctx.font = `500 ${metaSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = '#64748B';
    ctx.textAlign = 'right';
    ctx.fillText(locationText, w - pad, footLineY);
  }

  // Thin bottom brand edge strip
  ctx.fillStyle = primaryColor;
  ctx.fillRect(0, h - Math.round(h * 0.008), w, Math.round(h * 0.008));
}

function renderBeritaTerkini(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  img: HTMLImageElement | null,
  logo: HTMLImageElement | null,
  draft: PosterDraft
) {
  const { primaryColor, accentColor } = draft.brand;
  const pad = Math.round(w * 0.064);
  const isStory = h / w > 1.5;
  const { title, dateText, locationText, categoryText } = buildDisplayText(draft);

  drawCoverImage(ctx, img, 0, 0, w, h, draft);
  drawTopScrim(ctx, w, h, 0.56);
  drawBottomScrim(ctx, w, h, 0.42, '#090D16', 0.92);

  // Top-right brand mark
  const topY = isStory ? Math.round(h * 0.065) : pad;
  drawBrandLockup(
    ctx,
    logo,
    pad,
    topY,
    Math.round(w * 0.062),
    draft,
    '#FFFFFF',
    'rgba(255,255,255,0.8)'
  );

  // Bottom news lower-third stack
  const bottomPad = isStory ? Math.round(h * 0.075) : pad;
  const metaSize = Math.round(w * 0.025);

  // Date/location bar
  const barH = Math.round(w * 0.076);
  const barY = h - bottomPad - barH;
  ctx.fillStyle = primaryColor;
  ctx.fillRect(pad, barY, w - pad * 2, barH);

  // Left accent square inside bar
  ctx.fillStyle = accentColor;
  ctx.fillRect(pad, barY, Math.round(w * 0.018), barH);

  const metaParts: string[] = [];
  if (dateText) metaParts.push(dateText);
  if (locationText) metaParts.push(locationText);
  const barText = metaParts.join('   ·   ') || draft.brand.accountHandle;
  ctx.font = `600 ${metaSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = isLightColor(primaryColor) ? '#0F172A' : '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const clampedBar = wrapTextLines(barText, w - pad * 2 - Math.round(w * 0.08), (s) =>
    ctx.measureText(s).width, 1
  )[0];
  if (clampedBar) {
    ctx.fillText(clampedBar, pad + Math.round(w * 0.044), barY + barH / 2);
  }

  // Condensed bold Oswald headline right above bar
  const titleSize = Math.round(w * (isStory ? 0.074 : 0.066));
  const lineH = Math.round(titleSize * 1.08);
  ctx.font = `700 ${titleSize}px "Oswald", "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  const lines = wrapTextLines(title.toUpperCase(), w - pad * 2, (s) => ctx.measureText(s).width, 3);
  const headlineTop = barY - Math.round(w * 0.036) - lines.length * lineH;
  drawTextLines(ctx, lines, pad, headlineTop, lineH);

  // Accent category tag flush above headline (sharp rectangular news block)
  if (categoryText) {
    const tagSize = Math.round(w * 0.025);
    ctx.font = `700 ${tagSize}px "Plus Jakarta Sans", sans-serif`;
    const tagText = categoryText.toUpperCase();
    const tw = ctx.measureText(tagText).width;
    const tagPadX = Math.round(w * 0.026);
    const tagH = Math.round(w * 0.052);
    const tagY = headlineTop - tagH - Math.round(w * 0.026);

    ctx.fillStyle = accentColor;
    ctx.fillRect(pad, tagY, tw + tagPadX * 2, tagH);
    ctx.fillStyle = isLightColor(accentColor) ? '#0F172A' : '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(tagText, pad + tagPadX, tagY + tagH / 2 + 1);
  }
}

function renderMinimalisSudut(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  img: HTMLImageElement | null,
  logo: HTMLImageElement | null,
  draft: PosterDraft
) {
  const { accentColor } = draft.brand;
  const pad = Math.round(w * 0.072);
  const isStory = h / w > 1.5;
  const { title, dateText, locationText, categoryText } = buildDisplayText(draft);

  drawCoverImage(ctx, img, 0, 0, w, h, draft);
  drawTopScrim(ctx, w, h, 0.44);
  drawBottomScrim(ctx, w, h, 0.44, '#090B10', 0.88);

  // Quiet top brand
  const topY = isStory ? Math.round(h * 0.068) : pad;
  drawBrandLockup(
    ctx,
    logo,
    pad,
    topY,
    Math.round(w * 0.056),
    draft,
    '#FFFFFF',
    'rgba(255,255,255,0.75)'
  );

  // Clean bottom-left stack
  const bottomY = h - (isStory ? Math.round(h * 0.08) : pad);
  let cursor = bottomY;

  const metaParts: string[] = [];
  if (dateText) metaParts.push(dateText);
  if (locationText) metaParts.push(locationText);
  if (metaParts.length > 0) {
    ctx.font = `500 ${Math.round(w * 0.026)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(metaParts.join('  ·  '), pad, cursor);
    cursor -= Math.round(w * 0.052);
  }

  const titleSize = Math.round(w * (isStory ? 0.056 : 0.05));
  const lineH = Math.round(titleSize * 1.18);
  ctx.font = `700 ${titleSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  const lines = wrapTextLines(title, w - pad * 2.2, (s) => ctx.measureText(s).width, 4);
  const titleTop = cursor - lines.length * lineH;
  drawTextLines(ctx, lines, pad, titleTop, lineH);

  // Minimal horizontal accent bar above title
  const barW = Math.round(w * 0.08);
  ctx.fillStyle = accentColor;
  ctx.fillRect(pad, titleTop - Math.round(w * 0.036), barW, Math.max(5, Math.round(w * 0.006)));

  if (categoryText) {
    ctx.font = `600 ${Math.round(w * 0.024)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(categoryText, pad, titleTop - Math.round(w * 0.052));
  }
}

function renderArsipDokumentasi(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  img: HTMLImageElement | null,
  logo: HTMLImageElement | null,
  draft: PosterDraft
) {
  const { primaryColor, accentColor } = draft.brand;
  const pad = Math.round(w * 0.06);
  const isStory = h / w > 1.5;
  const { title, dateText, locationText, categoryText, dateParts } = buildDisplayText(draft);

  // Light warm archival paper base
  ctx.fillStyle = '#F7F8FA';
  ctx.fillRect(0, 0, w, h);

  const panelH = Math.round(h * (isStory ? 0.25 : h === w ? 0.3 : 0.275));
  const photoH = h - panelH;

  // Full-width top photo
  drawCoverImage(ctx, img, 0, 0, w, photoH, draft);
  drawTopScrim(ctx, w, photoH, 0.48);
  drawBrandLockup(
    ctx,
    logo,
    pad,
    isStory ? Math.round(h * 0.06) : Math.round(pad * 0.85),
    Math.round(w * 0.06),
    draft,
    '#FFFFFF',
    'rgba(255,255,255,0.82)'
  );

  // Bottom structured archive panel
  const py = photoH;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, py, w, panelH);

  // Accent top border
  ctx.fillStyle = primaryColor;
  ctx.fillRect(0, py, w, Math.max(5, Math.round(h * 0.005)));

  // Left date column (tabular large date)
  const colW = Math.round(w * 0.22);
  if (draft.visibility.showDate && dateParts) {
    ctx.fillStyle = primaryColor;
    ctx.fillRect(0, py, colW, panelH);

    const colFg = isLightColor(primaryColor) ? '#0F172A' : '#FFFFFF';
    const colAccent = isLightColor(primaryColor) ? '#0F172A' : accentColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = colFg;
    ctx.font = `700 ${Math.round(w * 0.112)}px "Oswald", sans-serif`;
    ctx.fillText(dateParts.day, colW / 2, py + panelH * 0.4);

    ctx.fillStyle = colFg;
    ctx.font = `700 ${Math.round(w * 0.036)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(dateParts.monthShort.toUpperCase(), colW / 2, py + panelH * 0.65);

    ctx.fillStyle = colAccent === primaryColor ? colFg : colAccent;
    ctx.font = `600 ${Math.round(w * 0.025)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(dateParts.year, colW / 2, py + panelH * 0.78);
  }

  // Right text column
  const textX = draft.visibility.showDate && dateParts ? colW + Math.round(w * 0.055) : pad;
  const textW = w - textX - pad;
  let cursorY = py + Math.round(panelH * 0.18);

  if (categoryText) {
    ctx.fillStyle = accentColor;
    ctx.font = `700 ${Math.round(w * 0.024)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(categoryText, textX, cursorY);
    cursorY += Math.round(w * 0.04);
  }

  const titleSize = Math.round(w * (isStory ? 0.048 : 0.042));
  const lineH = Math.round(titleSize * 1.18);
  ctx.font = `800 ${titleSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = '#111827';
  const lines = wrapTextLines(title, textW, (s) => ctx.measureText(s).width, 3);
  drawTextLines(ctx, lines, textX, cursorY, lineH);

  // Location & custom date override at bottom
  const subParts: string[] = [];
  if (draft.dateOverride.trim() && draft.visibility.showDate) {
    subParts.push(draft.dateOverride.trim());
  } else if (dateText && !dateParts) {
    subParts.push(dateText);
  }
  if (locationText) subParts.push(locationText);
  if (subParts.length > 0) {
    ctx.font = `500 ${Math.round(w * 0.025)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = '#525B6B';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    const subLine = wrapTextLines(subParts.join('  ·  '), textW, (s) =>
      ctx.measureText(s).width, 1
    )[0];
    if (subLine) {
      ctx.fillText(subLine, textX, h - Math.round(panelH * 0.14));
    }
  }
}

function renderBingkaiWarna(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  img: HTMLImageElement | null,
  logo: HTMLImageElement | null,
  draft: PosterDraft
) {
  const { primaryColor, accentColor } = draft.brand;
  const light = isLightColor(primaryColor);
  const fg = light ? '#0F172A' : '#FFFFFF';
  const mutedFg = light ? 'rgba(15,23,42,0.72)' : 'rgba(255,255,255,0.78)';
  const pad = Math.round(w * 0.068);
  const isStory = h / w > 1.5;
  const { title, dateText, locationText, categoryText } = buildDisplayText(draft);

  // Full solid brand background
  ctx.fillStyle = primaryColor;
  ctx.fillRect(0, 0, w, h);

  // Subtle top accent stripe
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, w, Math.round(h * 0.009));

  // Header brand
  let cursorY = isStory ? Math.round(h * 0.065) : Math.round(pad * 0.9);
  drawBrandLockup(ctx, logo, pad, cursorY, Math.round(w * 0.058), draft, fg, mutedFg);

  if (categoryText) {
    ctx.font = `600 ${Math.round(w * 0.023)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = light ? accentColor : liftAccentForDark(accentColor, 0.45);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(categoryText, w - pad, cursorY + Math.round(w * 0.029));
  }

  cursorY += Math.round(w * (isStory ? 0.12 : 0.095));

  // Prominent headline above framed photo
  const titleSize = Math.round(w * (isStory ? 0.058 : h === w ? 0.048 : 0.052));
  const lineH = Math.round(titleSize * 1.15);
  ctx.font = `800 ${titleSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = fg;
  const lines = wrapTextLines(title, w - pad * 2, (s) => ctx.measureText(s).width, 3);
  drawTextLines(ctx, lines, pad, cursorY, lineH);
  cursorY += lines.length * lineH + Math.round(w * 0.04);

  // Footer reserved height
  const footerReserve = Math.round(w * 0.115);
  const photoH = Math.max(200, h - cursorY - footerReserve);
  const radius = Math.round(w * 0.026);

  // Crisp subtle mat border around photo
  ctx.save();
  traceRoundedRect(ctx, pad - 2, cursorY - 2, w - pad * 2 + 4, photoH + 4, radius + 2);
  ctx.strokeStyle = light ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.22)';
  ctx.lineWidth = Math.max(2, w * 0.0025);
  ctx.stroke();
  ctx.restore();

  drawCoverImage(ctx, img, pad, cursorY, w - pad * 2, photoH, draft, radius);

  // Bottom metadata row
  const footY = h - Math.round(footerReserve * 0.52);
  ctx.font = `600 ${Math.round(w * 0.026)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = fg;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  if (dateText) {
    ctx.fillText(dateText, pad, footY);
  }
  if (locationText) {
    ctx.font = `500 ${Math.round(w * 0.025)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = mutedFg;
    ctx.textAlign = 'right';
    ctx.fillText(locationText, w - pad, footY);
  }
}

function renderPosterCerita(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  img: HTMLImageElement | null,
  logo: HTMLImageElement | null,
  draft: PosterDraft
) {
  const { primaryColor, accentColor } = draft.brand;
  const pad = Math.round(w * 0.08);
  const isStory = h / w > 1.5;
  const { title, dateText, locationText, categoryText } = buildDisplayText(draft);

  // Soft gallery off-white canvas
  ctx.fillStyle = '#F6F7F9';
  ctx.fillRect(0, 0, w, h);

  // Top centered brand & category
  let cursorY = isStory ? Math.round(h * 0.07) : Math.round(h * 0.055);
  drawBrandLockup(
    ctx,
    logo,
    w / 2,
    cursorY,
    Math.round(w * 0.056),
    draft,
    '#111827',
    '#64748B',
    'center'
  );
  cursorY += Math.round(w * 0.095);

  if (categoryText) {
    ctx.font = `600 ${Math.round(w * 0.022)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = accentColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(categoryText, w / 2, cursorY);
    cursorY += Math.round(w * 0.04);
  }

  // Editorial serif title centered
  const titleSize = Math.round(w * (isStory ? 0.062 : h === w ? 0.048 : 0.054));
  const lineH = Math.round(titleSize * 1.15);
  ctx.font = `700 ${titleSize}px "Playfair Display", Georgia, serif`;
  ctx.fillStyle = primaryColor;
  const lines = wrapTextLines(title, w - pad * 2, (s) => ctx.measureText(s).width, 3);
  drawTextLines(ctx, lines, w / 2, cursorY, lineH, 'center');
  cursorY += lines.length * lineH + Math.round(w * 0.042);

  // Centered arched/rounded photo frame
  const footerReserve = Math.round(h * (isStory ? 0.13 : 0.125));
  const photoH = Math.max(180, h - cursorY - footerReserve);
  const photoX = pad;
  const photoW = w - pad * 2;
  drawCoverImage(ctx, img, photoX, cursorY, photoW, photoH, draft, Math.round(w * 0.02));

  // Bottom refined date & location centered
  const footCenterY = h - Math.round(footerReserve * 0.5);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (dateText && locationText) {
    ctx.font = `700 ${Math.round(w * 0.028)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = '#111827';
    ctx.fillText(dateText, w / 2, footCenterY - Math.round(w * 0.022));
    ctx.font = `500 ${Math.round(w * 0.024)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = '#525B6B';
    ctx.fillText(locationText, w / 2, footCenterY + Math.round(w * 0.018));
  } else if (dateText || locationText) {
    ctx.font = `700 ${Math.round(w * 0.028)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = '#111827';
    ctx.fillText(dateText || locationText, w / 2, footCenterY);
  }
}

export function getCollageSlotRects(draft: PosterDraft): SlotRect[] {
  const spec = getRatioDimensions(draft.aspectRatio);
  const w = spec.width;
  const h = spec.height;
  const isStory = h / w > 1.5;
  const count = draft.collagePhotos.length >= 3 ? 3 : 2;

  if (draft.templateId === 'kolase-editorial') {
    const pad = Math.round(w * 0.062);
    const headerH = Math.round(w * (isStory ? 0.125 : 0.105));
    const footerH = Math.round(h * (isStory ? 0.22 : h === w ? 0.255 : 0.235));
    const areaY = headerH + Math.round(w * 0.008);
    const areaH = h - areaY - footerH;
    const gap = Math.round(w * 0.018);
    return getPhotoSlotLayout(count, { x: pad, y: areaY, w: w - pad * 2, h: areaH }, gap, 'hero-top');
  }

  if (draft.templateId === 'kolase-humas') {
    const panelHeight = Math.round(h * (isStory ? 0.29 : h === w ? 0.32 : 0.295));
    const photoH = h - panelHeight;
    const gap = Math.round(w * 0.012);
    return getPhotoSlotLayout(
      count,
      { x: 0, y: 0, w, h: photoH },
      gap,
      isStory ? 'hero-top' : 'split-vertical'
    );
  }

  if (draft.templateId === 'kolase-warna') {
    const pad = Math.round(w * 0.066);
    const headerH = Math.round(w * (isStory ? 0.33 : h === w ? 0.275 : 0.295));
    const footerReserve = Math.round(w * 0.105);
    const gap = Math.round(w * 0.018);
    return getPhotoSlotLayout(
      count,
      { x: pad, y: headerH, w: w - pad * 2, h: Math.max(220, h - headerH - footerReserve) },
      gap,
      'hero-top'
    );
  }

  if (draft.templateId === 'kolase-dinamis') {
    return getDynamicCollageRects(draft.collagePhotos.length >= 3 ? 3 : 2, w, h);
  }

  return [];
}

function drawCollageSlots(
  ctx: CanvasRenderingContext2D,
  slots: SlotRect[],
  collagePhotos: PhotoSlot[],
  loadedImages: (HTMLImageElement | null)[],
  radius: number
) {
  slots.forEach((rect, idx) => {
    const slot = collagePhotos[idx];
    const img = loadedImages[idx] ?? null;
    const framing: PhotoFraming = slot?.framing ?? { zoom: 1, offsetX: 0, offsetY: 0 };
    drawSlotImage(
      ctx,
      img,
      rect.x,
      rect.y,
      rect.w,
      rect.h,
      framing,
      radius,
      `Foto ${idx + 1}`
    );
  });
}

function renderKolaseEditorial(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  collageImages: (HTMLImageElement | null)[],
  logo: HTMLImageElement | null,
  draft: PosterDraft
) {
  const { primaryColor, accentColor } = draft.brand;
  const pad = Math.round(w * 0.062);
  const isStory = h / w > 1.5;
  const headerH = Math.round(w * (isStory ? 0.125 : 0.105));
  const footerH = Math.round(h * (isStory ? 0.22 : h === w ? 0.255 : 0.235));
  const { title, dateText, locationText, categoryText } = buildDisplayText(draft);

  // Clean archival white canvas
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  // Quiet header lockup + category
  drawBrandLockup(
    ctx,
    logo,
    pad,
    Math.round(headerH * 0.28),
    Math.round(w * 0.056),
    draft,
    '#111827',
    '#64748B'
  );

  if (categoryText) {
    ctx.font = `600 ${Math.round(w * 0.022)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = accentColor;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(categoryText, w - pad, Math.round(headerH * 0.54));
  }

  // Crisp rounded multi-photo collage (2 or 3 photos)
  const slots = getCollageSlotRects(draft);
  drawCollageSlots(ctx, slots, draft.collagePhotos, collageImages, Math.round(w * 0.016));

  // Editorial serif caption footer completely below photos
  const gridBottom = slots.length > 0 ? Math.max(...slots.map((s) => s.y + s.h)) : h - footerH;
  const cursorY = gridBottom + Math.round(footerH * 0.14);
  const titleSize = Math.round(w * (isStory ? 0.052 : h === w ? 0.044 : 0.048));
  const lineH = Math.round(titleSize * 1.15);
  ctx.font = `700 ${titleSize}px "Playfair Display", Georgia, serif`;
  ctx.fillStyle = primaryColor;
  const lines = wrapTextLines(title, w - pad * 2, (s) => ctx.measureText(s).width, 2);
  drawTextLines(ctx, lines, pad, cursorY, lineH);

  // Divider hairline + date/location
  const footLineY = h - Math.round(footerH * 0.22);
  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = Math.max(1.5, w * 0.0018);
  ctx.beginPath();
  ctx.moveTo(pad, footLineY - Math.round(w * 0.032));
  ctx.lineTo(w - pad, footLineY - Math.round(w * 0.032));
  ctx.stroke();

  const metaSize = Math.round(w * 0.025);
  ctx.font = `600 ${metaSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = '#111827';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  if (dateText) ctx.fillText(dateText, pad, footLineY);

  if (locationText) {
    ctx.font = `500 ${metaSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = '#64748B';
    ctx.textAlign = 'right';
    ctx.fillText(locationText, w - pad, footLineY);
  }

  // Thin bottom brand edge strip
  ctx.fillStyle = primaryColor;
  ctx.fillRect(0, h - Math.round(h * 0.008), w, Math.round(h * 0.008));
}

function renderKolaseHumas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  collageImages: (HTMLImageElement | null)[],
  logo: HTMLImageElement | null,
  draft: PosterDraft
) {
  const { primaryColor, accentColor } = draft.brand;
  const primaryIsLight = isLightColor(primaryColor);
  const fg = primaryIsLight ? '#0F172A' : '#FFFFFF';
  const mutedFg = primaryIsLight ? 'rgba(15,23,42,0.72)' : 'rgba(255,255,255,0.8)';
  const readableAccent = primaryIsLight ? accentColor : liftAccentForDark(accentColor, 0.46);
  const pad = Math.round(w * 0.068);
  const isStory = h / w > 1.5;
  const panelHeight = Math.round(h * (isStory ? 0.29 : h === w ? 0.32 : 0.295));
  const panelY = h - panelHeight;
  const { title, dateText, locationText, categoryText } = buildDisplayText(draft);

  // White crisp gutters behind edge-to-edge collage
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  const slots = getCollageSlotRects(draft);
  drawCollageSlots(ctx, slots, draft.collagePhotos, collageImages, 0);

  // Measured top scrim for crisp brand lockup legibility
  drawTopScrim(ctx, w, panelY, 0.54);
  drawBrandLockup(
    ctx,
    logo,
    pad,
    isStory ? Math.round(h * 0.06) : Math.round(pad * 0.85),
    Math.round(w * 0.064),
    draft,
    '#FFFFFF',
    'rgba(255,255,255,0.84)'
  );

  // Bottom solid official panel
  ctx.fillStyle = primaryColor;
  ctx.fillRect(0, panelY, w, panelHeight);
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, panelY, w, Math.max(6, Math.round(h * 0.006)));

  let cursorY = panelY + Math.round(panelHeight * 0.14);
  if (categoryText) {
    ctx.fillStyle = readableAccent;
    ctx.font = `700 ${Math.round(w * 0.025)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(categoryText, pad, cursorY);
    cursorY += Math.round(w * 0.044);
  }

  const titleSize = Math.round(w * (isStory ? 0.054 : 0.048));
  const lineH = Math.round(titleSize * 1.18);
  ctx.font = `800 ${titleSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = fg;
  const lines = wrapTextLines(title, w - pad * 2, (s) => ctx.measureText(s).width, 3);
  drawTextLines(ctx, lines, pad, cursorY, lineH);

  // Footer meta row
  const metaSize = Math.round(w * 0.026);
  const iconSize = Math.round(metaSize * 0.96);
  const footerY = h - Math.round(panelHeight * 0.17);
  const dividerY = footerY - Math.round(w * 0.028);

  if (dateText || locationText) {
    ctx.strokeStyle = primaryIsLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = Math.max(1, w * 0.0018);
    ctx.beginPath();
    ctx.moveTo(pad, dividerY);
    ctx.lineTo(w - pad, dividerY);
    ctx.stroke();

    let mx = pad;
    ctx.font = `600 ${metaSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = mutedFg;
    ctx.textBaseline = 'middle';

    if (dateText) {
      drawCalendarIcon(ctx, mx, footerY - iconSize * 0.5, iconSize, readableAccent);
      mx += iconSize + Math.round(w * 0.015);
      ctx.fillText(dateText, mx, footerY);
      mx += ctx.measureText(dateText).width + Math.round(w * 0.036);
    }

    if (locationText && mx < w - pad * 2.4) {
      drawPinIcon(ctx, mx, footerY - iconSize * 0.5, iconSize, readableAccent);
      mx += iconSize + Math.round(w * 0.014);
      const remainW = w - pad - mx;
      const locLines = wrapTextLines(locationText, remainW, (s) => ctx.measureText(s).width, 1);
      if (locLines[0]) ctx.fillText(locLines[0], mx, footerY);
    }
  }
}

function renderKolaseWarna(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  collageImages: (HTMLImageElement | null)[],
  logo: HTMLImageElement | null,
  draft: PosterDraft
) {
  const { primaryColor, accentColor } = draft.brand;
  const light = isLightColor(primaryColor);
  const fg = light ? '#0F172A' : '#FFFFFF';
  const mutedFg = light ? 'rgba(15,23,42,0.72)' : 'rgba(255,255,255,0.8)';
  const readableAccent = light ? accentColor : liftAccentForDark(accentColor, 0.45);
  const pad = Math.round(w * 0.066);
  const isStory = h / w > 1.5;
  const { title, dateText, locationText, categoryText } = buildDisplayText(draft);

  // Full solid brand backdrop
  ctx.fillStyle = primaryColor;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, w, Math.round(h * 0.009));

  // Header brand + category
  let cursorY = isStory ? Math.round(h * 0.062) : Math.round(pad * 0.82);
  drawBrandLockup(ctx, logo, pad, cursorY, Math.round(w * 0.056), draft, fg, mutedFg);

  if (categoryText) {
    ctx.font = `600 ${Math.round(w * 0.022)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = readableAccent;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(categoryText, w - pad, cursorY + Math.round(w * 0.028));
  }

  cursorY += Math.round(w * (isStory ? 0.11 : 0.088));

  // Crisp event title above photo collage
  const titleSize = Math.round(w * (isStory ? 0.054 : h === w ? 0.044 : 0.048));
  const lineH = Math.round(titleSize * 1.15);
  ctx.font = `800 ${titleSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = fg;
  const lines = wrapTextLines(title, w - pad * 2, (s) => ctx.measureText(s).width, 2);
  drawTextLines(ctx, lines, pad, cursorY, lineH);

  // Rounded collage photo frames with subtle crisp border
  const slots = getCollageSlotRects(draft);
  const radius = Math.round(w * 0.02);
  slots.forEach((rect) => {
    ctx.save();
    traceRoundedRect(ctx, rect.x - 2, rect.y - 2, rect.w + 4, rect.h + 4, radius + 2);
    ctx.strokeStyle = light ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = Math.max(2, w * 0.0022);
    ctx.stroke();
    ctx.restore();
  });
  drawCollageSlots(ctx, slots, draft.collagePhotos, collageImages, radius);

  // Bottom footer row
  const footY = h - Math.round(w * 0.054);
  ctx.font = `600 ${Math.round(w * 0.025)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = fg;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  if (dateText) ctx.fillText(dateText, pad, footY);

  if (locationText) {
    ctx.font = `500 ${Math.round(w * 0.024)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = mutedFg;
    ctx.textAlign = 'right';
    ctx.fillText(locationText, w - pad, footY);
  }
}

function darkenHex(hex: string, factor = 0.28): string {
  const { r, g, b } = hexToRgb(hex);
  const dr = Math.round(r * (1 - factor));
  const dg = Math.round(g * (1 - factor));
  const db = Math.round(b * (1 - factor));
  return `rgb(${dr}, ${dg}, ${db})`;
}

function drawInstagramIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.1);
  traceRoundedRect(ctx, x, y, size, size, size * 0.28);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size * 0.23, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + size * 0.75, y + size * 0.25, size * 0.065, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawTiltedPhotoCard(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  rect: DynamicSlotRect,
  framing: PhotoFraming,
  label: string,
  borderPx: number,
  radius: number
) {
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const rad = (rect.tiltDeg * Math.PI) / 180;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rad);

  // Soft warm elevated shadow behind white polaroid border
  ctx.shadowColor = 'rgba(40, 14, 0, 0.34)';
  ctx.shadowBlur = Math.round(borderPx * 2.6);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.round(borderPx * 0.9);

  traceRoundedRect(ctx, -rect.w / 2, -rect.h / 2, rect.w, rect.h, radius + borderPx * 0.45);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // Turn off shadow before clipping photo inside
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  drawSlotImage(
    ctx,
    img,
    -rect.w / 2 + borderPx,
    -rect.h / 2 + borderPx,
    rect.w - borderPx * 2,
    rect.h - borderPx * 2,
    framing,
    radius,
    label
  );

  ctx.restore();
}

function renderKolaseDinamis(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  collageImages: (HTMLImageElement | null)[],
  logo: HTMLImageElement | null,
  draft: PosterDraft
) {
  const { primaryColor, accentColor } = draft.brand;
  const pad = Math.round(w * 0.062);
  const isStory = h / w > 1.5;
  const isSquare = Math.abs(h - w) < 40;
  const { title, dateText, locationText, categoryText } = buildDisplayText(draft);
  const rects = getDynamicCollageRects(draft.collagePhotos.length >= 3 ? 3 : 2, w, h);
  const heroRect = rects[0];
  const floatingRects = rects.slice(1);
  const hasThree = floatingRects.length >= 2;

  // 1. Vibrant warm radial background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, primaryColor);
  bgGrad.addColorStop(0.45, darkenHex(primaryColor, 0.14));
  bgGrad.addColorStop(0.75, '#F8F2EC');
  bgGrad.addColorStop(1, '#EFE5D8');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Soft top-center glow highlight
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.08, w * 0.05, w * 0.5, h * 0.25, w * 0.9);
  glow.addColorStop(0, rgba(accentColor, 0.42));
  glow.addColorStop(0.55, rgba(primaryColor, 0.08));
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h * 0.72);

  // 2. Subtle sunburst rays radiating down from top-center
  ctx.save();
  ctx.translate(w * 0.5, h * 0.06);
  const rayCount = 12;
  for (let i = 0; i < rayCount; i++) {
    const startA = (i / rayCount) * Math.PI;
    const endA = startA + (0.45 / rayCount) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, Math.max(w, h) * 0.95, startA, endA);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.055)';
    ctx.fill();
  }
  ctx.restore();

  // 3. Sweeping decorative cream/gold ribbon curve (top-left sweeping organically to bottom-right)
  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w * 0.28, -h * 0.02);
  ctx.bezierCurveTo(w * 0.2, h * 0.14, -w * 0.06, h * 0.12, -w * 0.04, h * 0.42);
  ctx.strokeStyle = rgba(accentColor, 0.75);
  ctx.lineWidth = Math.round(w * 0.026);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(w * 0.74, h * 0.34);
  ctx.bezierCurveTo(w * 0.98, h * 0.32, w * 1.04, h * 0.52, w * 0.88, h * 0.68);
  ctx.strokeStyle = rgba(accentColor, 0.68);
  ctx.lineWidth = Math.round(w * 0.022);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-w * 0.06, h * 0.47);
  ctx.quadraticCurveTo(w * 0.12, h * 0.43, w * 0.16, h * 0.52);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = Math.round(w * 0.018);
  ctx.stroke();
  ctx.restore();

  // 4. Bottom full-bleed Hero Photo (Foto 1) seamlessly blended upward into the warm glow
  const heroDrawY = Math.round(heroRect.y - h * 0.12);
  const heroDrawH = h - heroDrawY;
  const heroSlot = draft.collagePhotos[0];
  drawSlotImage(
    ctx,
    collageImages[0] ?? null,
    0,
    heroDrawY,
    w,
    heroDrawH,
    heroSlot?.framing ?? { zoom: 1, offsetX: 0, offsetY: 0 },
    0,
    'Foto 1 (Utama)'
  );

  // Soft atmospheric top blend over hero photo so subjects emerge naturally
  const blendGrad = ctx.createLinearGradient(0, heroDrawY, 0, heroDrawY + heroDrawH * 0.36);
  blendGrad.addColorStop(0, darkenHex(primaryColor, 0.14));
  blendGrad.addColorStop(0.28, rgba(primaryColor, 0.72));
  blendGrad.addColorStop(0.65, rgba(accentColor, 0.14));
  blendGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = blendGrad;
  ctx.fillRect(0, heroDrawY, w, heroDrawH * 0.36);

  // 5. Floating tilted white-bordered photo cards (Foto 2 & optional Foto 3)
  const borderPx = Math.max(8, Math.round(w * 0.011));
  const cardRadius = Math.round(w * 0.018);
  floatingRects.forEach((fRect, idx) => {
    const slotIdx = idx + 1;
    const slot = draft.collagePhotos[slotIdx];
    drawTiltedPhotoCard(
      ctx,
      collageImages[slotIdx] ?? null,
      fRect,
      slot?.framing ?? { zoom: 1, offsetX: 0, offsetY: 0 },
      `Foto ${slotIdx + 1}`,
      borderPx,
      cardRadius
    );
  });

  // 6. Top header bar: Logo left + subtle title/location right
  const topY = isStory ? Math.round(h * 0.055) : Math.round(pad * 0.78);
  drawBrandLockup(
    ctx,
    logo,
    pad,
    topY,
    Math.round(w * 0.062),
    draft,
    '#FFFFFF',
    'rgba(255,255,255,0.88)'
  );

  if (draft.visibility.showInstitution && locationText) {
    ctx.save();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = `600 ${Math.round(w * 0.024)}px "Plus Jakarta Sans", sans-serif`;
    const locClamped = wrapTextLines(locationText, w * 0.4, (s) => ctx.measureText(s).width, 1)[0];
    if (locClamped) {
      ctx.fillText(locClamped, w - pad, topY + Math.round(w * 0.031));
    }
    ctx.restore();
  }

  // 7. Dynamic Sticker Title Lockup (tilted slightly like the reference)
  const titleCenterY = hasThree
    ? Math.round(h * (isStory ? 0.455 : isSquare ? 0.46 : 0.465))
    : Math.round(h * (isStory ? 0.455 : isSquare ? 0.47 : 0.468));

  ctx.save();
  ctx.translate(w / 2, titleCenterY);
  ctx.rotate((-3.6 * Math.PI) / 180);

  const titleMaxW = Math.round(w * 0.82);
  const titleLen = title.length;
  const baseScale =
    titleLen <= 18
      ? isStory
        ? 0.078
        : isSquare
          ? 0.07
          : 0.074
      : titleLen <= 34
        ? isStory
          ? 0.062
          : isSquare
            ? 0.056
            : 0.059
        : isStory
          ? 0.052
          : isSquare
            ? 0.046
            : 0.049;
  const titleSize = Math.round(w * baseScale);
  const lineH = Math.round(titleSize * 1.09);
  ctx.font = `800 ${titleSize}px "Plus Jakarta Sans", sans-serif`;
  const lines = wrapTextLines(title, titleMaxW, (s) => ctx.measureText(s).width, titleLen > 34 ? 3 : 2);
  const blockH = lines.length * lineH;
  const firstLineY = -blockH / 2;

  // Kicker above sticker title ("Dokumentasi")
  if (categoryText) {
    const kickerSize = Math.round(w * 0.032);
    ctx.font = `800 ${kickerSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(5, Math.round(w * 0.008));
    ctx.strokeStyle = darkenHex(primaryColor, 0.25);
    ctx.strokeText(categoryText, 0, firstLineY - Math.round(w * 0.012));
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(categoryText, 0, firstLineY - Math.round(w * 0.012));
  }

  // Chunky sticker headline: outer dark shadow -> warm orange rounded outline -> golden inner rim -> white fill
  ctx.font = `800 ${titleSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.lineJoin = 'round';

  lines.forEach((line, idx) => {
    const ly = firstLineY + idx * lineH;
    // Drop shadow behind outer sticker
    ctx.save();
    ctx.shadowColor = 'rgba(40, 12, 0, 0.38)';
    ctx.shadowBlur = Math.round(w * 0.022);
    ctx.shadowOffsetY = Math.round(w * 0.01);
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = Math.round(titleSize * 0.32);
    ctx.strokeText(line, 0, ly);
    ctx.restore();

    // Inner bright golden accent halo
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = Math.round(titleSize * 0.16);
    ctx.strokeText(line, 0, ly);

    // Crisp creamy-white letterfill
    ctx.fillStyle = '#FFFDF7';
    ctx.fillText(line, 0, ly);
  });

  // Crisp date line tucked right below the headline
  if (dateText) {
    const dateSize = Math.round(w * 0.03);
    const dateY = firstLineY + blockH + Math.round(w * 0.018);
    ctx.font = `800 ${dateSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(6, Math.round(w * 0.009));
    ctx.strokeStyle = darkenHex(primaryColor, 0.28);
    ctx.strokeText(dateText, 0, dateY);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(dateText, 0, dateY);
  }
  ctx.restore();

  // 8. Bottom dark scrim + crisp social handle bar
  const footerScrimH = Math.round(h * 0.13);
  const footGrad = ctx.createLinearGradient(0, h - footerScrimH, 0, h);
  footGrad.addColorStop(0, 'rgba(0,0,0,0)');
  footGrad.addColorStop(1, 'rgba(0,0,0,0.72)');
  ctx.fillStyle = footGrad;
  ctx.fillRect(0, h - footerScrimH, w, footerScrimH);

  const handleText = draft.brand.accountHandle.trim();
  const instText = draft.visibility.showInstitution ? draft.brand.institutionName.trim() : '';
  const footY = h - Math.round(w * 0.048);
  const footFontSize = Math.round(w * 0.025);
  const igSize = Math.round(w * 0.027);

  ctx.save();
  ctx.font = `700 ${footFontSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';

  const parts: { text: string; withIg: boolean }[] = [];
  if (handleText) parts.push({ text: handleText, withIg: true });
  if (instText && instText.toLowerCase() !== handleText.toLowerCase()) {
    parts.push({ text: instText, withIg: false });
  }

  if (parts.length > 0) {
    const itemGap = Math.round(w * 0.045);
    const totalW =
      parts.reduce((acc, p) => acc + (p.withIg ? igSize + 10 : 0) + ctx.measureText(p.text).width, 0) +
      itemGap * (parts.length - 1);
    let cx = w / 2 - totalW / 2;
    parts.forEach((p, i) => {
      if (p.withIg) {
        drawInstagramIcon(ctx, cx, footY - igSize / 2, igSize, '#FFFFFF');
        cx += igSize + 10;
      }
      ctx.textAlign = 'left';
      ctx.fillText(p.text, cx, footY + 1);
      cx += ctx.measureText(p.text).width;
      if (i < parts.length - 1) {
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.textAlign = 'center';
        ctx.fillText('·', cx + itemGap / 2, footY);
        ctx.fillStyle = '#FFFFFF';
        cx += itemGap;
      }
    });
  }
  ctx.restore();
}

export async function renderPosterToCanvas(
  canvas: HTMLCanvasElement,
  draft: PosterDraft,
  targetScale = 1
): Promise<void> {
  const spec = getRatioDimensions(draft.aspectRatio);
  const outW = Math.round(spec.width * targetScale);
  const outH = Math.round(spec.height * targetScale);

  if (canvas.width !== outW || canvas.height !== outH) {
    canvas.width = outW;
    canvas.height = outH;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isCollage =
    draft.templateId === 'kolase-editorial' ||
    draft.templateId === 'kolase-humas' ||
    draft.templateId === 'kolase-warna' ||
    draft.templateId === 'kolase-dinamis';

  const [img, logo, collageImages] = await Promise.all([
    isCollage ? Promise.resolve(null) : loadImage(draft.photoSrc),
    draft.visibility.showLogo ? loadImage(draft.brand.logoDataUrl) : Promise.resolve(null),
    isCollage
      ? Promise.all(draft.collagePhotos.slice(0, 3).map((slot) => loadImage(slot.src)))
      : Promise.resolve([]),
  ]);

  ctx.save();
  ctx.setTransform(targetScale, 0, 0, targetScale, 0, 0);
  ctx.clearRect(0, 0, spec.width, spec.height);

  switch (draft.templateId) {
    case 'humas-resmi':
      renderHumasResmi(ctx, spec.width, spec.height, img, logo, draft);
      break;
    case 'editorial-klasik':
      renderEditorialKlasik(ctx, spec.width, spec.height, img, logo, draft);
      break;
    case 'frame-bersih':
      renderFrameBersih(ctx, spec.width, spec.height, img, logo, draft);
      break;
    case 'berita-terkini':
      renderBeritaTerkini(ctx, spec.width, spec.height, img, logo, draft);
      break;
    case 'minimalis-sudut':
      renderMinimalisSudut(ctx, spec.width, spec.height, img, logo, draft);
      break;
    case 'arsip-dokumentasi':
      renderArsipDokumentasi(ctx, spec.width, spec.height, img, logo, draft);
      break;
    case 'bingkai-warna':
      renderBingkaiWarna(ctx, spec.width, spec.height, img, logo, draft);
      break;
    case 'poster-cerita':
      renderPosterCerita(ctx, spec.width, spec.height, img, logo, draft);
      break;
    case 'kolase-editorial':
      renderKolaseEditorial(ctx, spec.width, spec.height, collageImages, logo, draft);
      break;
    case 'kolase-humas':
      renderKolaseHumas(ctx, spec.width, spec.height, collageImages, logo, draft);
      break;
    case 'kolase-warna':
      renderKolaseWarna(ctx, spec.width, spec.height, collageImages, logo, draft);
      break;
    case 'kolase-dinamis':
      renderKolaseDinamis(ctx, spec.width, spec.height, collageImages, logo, draft);
      break;
  }

  ctx.restore();
}

export async function exportPosterDataUrl(
  draft: PosterDraft,
  format: 'png' | 'jpeg',
  jpegQuality = 0.92,
  scale = 1
): Promise<string> {
  await ensureFontsReady();
  const offscreen = document.createElement('canvas');
  await renderPosterToCanvas(offscreen, draft, scale);
  const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  return offscreen.toDataURL(mime, format === 'jpeg' ? jpegQuality : undefined);
}

export async function exportPosterBlob(
  draft: PosterDraft,
  format: 'png' | 'jpeg',
  jpegQuality = 0.92
): Promise<Blob | null> {
  await ensureFontsReady();
  const offscreen = document.createElement('canvas');
  await renderPosterToCanvas(offscreen, draft, 1);
  const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  return new Promise((resolve) => {
    offscreen.toBlob((blob) => resolve(blob), mime, format === 'jpeg' ? jpegQuality : undefined);
  });
}
