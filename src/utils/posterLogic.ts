import { ASPECT_RATIOS } from '../constants/templates';
import type { AspectRatioId, AspectRatioSpec, ExportFormat, PhotoFraming } from '../types/poster';

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const INDONESIAN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const INDONESIAN_DAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

export interface ParsedDateParts {
  day: string;
  monthShort: string;
  monthFull: string;
  year: string;
  weekday: string;
}

export function getRatioDimensions(ratioId: AspectRatioId): AspectRatioSpec {
  const found = ASPECT_RATIOS.find((ratio) => ratio.id === ratioId);
  return found ?? ASPECT_RATIOS[0];
}

export function parseISODate(dateValue: string): Date | null {
  const trimmed = dateValue.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function extractDateParts(dateValue: string): ParsedDateParts | null {
  const date = parseISODate(dateValue);
  if (!date) return null;

  return {
    day: String(date.getUTCDate()).padStart(2, '0'),
    monthShort: INDONESIAN_MONTHS_SHORT[date.getUTCMonth()],
    monthFull: INDONESIAN_MONTHS[date.getUTCMonth()],
    year: String(date.getUTCFullYear()),
    weekday: INDONESIAN_DAYS[date.getUTCDay()],
  };
}

export function formatIndonesianDate(
  dateValue: string,
  includeWeekday = true,
  overrideText = ''
): string {
  const custom = overrideText.trim();
  if (custom.length > 0) return custom;

  const date = parseISODate(dateValue);
  if (!date) return '';

  const day = date.getUTCDate();
  const month = INDONESIAN_MONTHS[date.getUTCMonth()];
  const year = date.getUTCFullYear();
  const weekday = INDONESIAN_DAYS[date.getUTCDay()];

  return includeWeekday ? `${weekday}, ${day} ${month} ${year}` : `${day} ${month} ${year}`;
}

export function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export interface CoverCropResult {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/**
 * Computes source rectangle (sx, sy, sw, sh) to draw an image covering
 * target rectangle (targetW x targetH) with zoom and normalized pan offsets (-1..1).
 */
export function computeCoverCrop(
  imgW: number,
  imgH: number,
  targetW: number,
  targetH: number,
  framing: PhotoFraming
): CoverCropResult {
  if (imgW <= 0 || imgH <= 0 || targetW <= 0 || targetH <= 0) {
    return { sx: 0, sy: 0, sw: Math.max(1, imgW), sh: Math.max(1, imgH) };
  }

  const zoom = clampNumber(framing.zoom, 1, 3);
  const targetRatio = targetW / targetH;
  const imgRatio = imgW / imgH;

  let baseSw: number;
  let baseSh: number;

  if (imgRatio > targetRatio) {
    baseSh = imgH;
    baseSw = imgH * targetRatio;
  } else {
    baseSw = imgW;
    baseSh = imgW / targetRatio;
  }

  const sw = baseSw / zoom;
  const sh = baseSh / zoom;

  const maxOffsetX = (imgW - sw) / 2;
  const maxOffsetY = (imgH - sh) / 2;

  const panX = clampNumber(framing.offsetX, -1, 1);
  const panY = clampNumber(framing.offsetY, -1, 1);

  const sx = clampNumber(maxOffsetX - panX * maxOffsetX, 0, Math.max(0, imgW - sw));
  const sy = clampNumber(maxOffsetY - panY * maxOffsetY, 0, Math.max(0, imgH - sh));

  return { sx, sy, sw, sh };
}

/**
 * Wraps prose into lines using a provided measureText callback (decoupled from DOM Canvas).
 */
export function wrapTextLines(
  text: string,
  maxWidth: number,
  measureWidth: (candidate: string) => number,
  maxLines = 4
): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (maxWidth <= 0) return [cleaned];

  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (measureWidth(candidate) <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  if (lines.length <= maxLines) {
    return lines;
  }

  const truncated = lines.slice(0, maxLines);
  let lastLine = truncated[maxLines - 1];
  const ellipsis = '…';
  while (lastLine.length > 1 && measureWidth(`${lastLine}${ellipsis}`) > maxWidth) {
    lastLine = lastLine.slice(0, -1).trimEnd();
  }
  truncated[maxLines - 1] = `${lastLine}${ellipsis}`;
  return truncated;
}

export function slugifyFilename(value: string): string {
  const slug = value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '');

  return slug || 'kegiatan';
}

export function buildExportFilename(
  title: string,
  dateValue: string,
  aspectRatio: AspectRatioId,
  format: ExportFormat
): string {
  const titleSlug = slugifyFilename(title);
  const ratioSlug = aspectRatio.replace(':', 'x');
  const datePart = parseISODate(dateValue) ? dateValue.trim() : 'tanpa-tanggal';
  const ext = format === 'jpeg' ? 'jpg' : 'png';
  return `bingkaipost-${titleSlug}-${datePart}-${ratioSlug}.${ext}`;
}

export interface SlotRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type CollageLayoutVariant = 'hero-top' | 'split-vertical' | 'split-horizontal';

/**
 * Computes non-overlapping photo cell rectangles inside `area` for 2 or 3 photos.
 * Keeps gutters consistent across Instagram aspect ratios.
 */
export function getPhotoSlotLayout(
  photoCount: number,
  area: SlotRect,
  gap: number,
  variant: CollageLayoutVariant = 'hero-top'
): SlotRect[] {
  const count = photoCount >= 3 ? 3 : 2;
  const { x, y, w, h } = area;

  if (count === 2) {
    if (variant === 'split-vertical') {
      const cellW = (w - gap) / 2;
      return [
        { x, y, w: cellW, h },
        { x: x + cellW + gap, y, w: cellW, h },
      ];
    }
    // Stacked horizontal cells (great for group/event photography)
    const cellH = (h - gap) / 2;
    return [
      { x, y, w, h: cellH },
      { x, y: y + cellH + gap, w, h: cellH },
    ];
  }

  // 3 photos layout
  if (variant === 'split-vertical') {
    // Big left hero column + 2 stacked right frames
    const leftW = (w - gap) * 0.58;
    const rightW = w - gap - leftW;
    const rightH = (h - gap) / 2;
    return [
      { x, y, w: leftW, h },
      { x: x + leftW + gap, y, w: rightW, h: rightH },
      { x: x + leftW + gap, y: y + rightH + gap, w: rightW, h: rightH },
    ];
  }

  // Default 'hero-top' / 'split-horizontal': wide top hero + 2 balanced bottom frames
  const topH = (h - gap) * (variant === 'split-horizontal' ? 0.54 : 0.58);
  const bottomH = h - gap - topH;
  const bottomW = (w - gap) / 2;
  return [
    { x, y, w, h: topH },
    { x, y: y + topH + gap, w: bottomW, h: bottomH },
    { x: x + bottomW + gap, y: y + topH + gap, w: bottomW, h: bottomH },
  ];
}

export interface DynamicSlotRect extends SlotRect {
  tiltDeg: number;
  isHero: boolean;
}

/**
 * Computes hero + floating tilted card rectangles for the 'kolase-dinamis' template.
 * Index 0 is always the wide bottom hero photo; indices 1..2 float above flanking the title.
 */
export function getDynamicCollageRects(
  photoCount: number,
  canvasW: number,
  canvasH: number
): DynamicSlotRect[] {
  const isStory = canvasH / canvasW > 1.5;
  const isSquare = Math.abs(canvasH - canvasW) < 40;
  const heroY = Math.round(canvasH * (isStory ? 0.56 : isSquare ? 0.52 : 0.54));
  const hero: DynamicSlotRect = {
    x: 0,
    y: heroY,
    w: canvasW,
    h: canvasH - heroY,
    tiltDeg: 0,
    isHero: true,
  };

  if (photoCount >= 3) {
    const cardW = Math.round(canvasW * (isStory ? 0.36 : 0.34));
    const cardH = Math.round(canvasH * (isStory ? 0.23 : isSquare ? 0.31 : 0.28));
    return [
      hero,
      {
        x: Math.round(canvasW * 0.045),
        y: Math.round(canvasH * (isStory ? 0.14 : isSquare ? 0.16 : 0.155)),
        w: cardW,
        h: cardH,
        tiltDeg: -5.5,
        isHero: false,
      },
      {
        x: canvasW - cardW - Math.round(canvasW * 0.045),
        y: Math.round(canvasH * (isStory ? 0.175 : isSquare ? 0.185 : 0.18)),
        w: cardW,
        h: cardH,
        tiltDeg: 5.2,
        isHero: false,
      },
    ];
  }

  // 2 photos: hero bottom + 1 wider balanced floating frame at upper-center
  const singleW = Math.round(canvasW * (isStory ? 0.68 : 0.56));
  const singleH = Math.round(canvasH * (isStory ? 0.22 : isSquare ? 0.28 : 0.26));
  return [
    hero,
    {
      x: Math.round((canvasW - singleW) / 2),
      y: Math.round(canvasH * (isStory ? 0.11 : isSquare ? 0.13 : 0.125)),
      w: singleW,
      h: singleH,
      tiltDeg: -2.4,
      isHero: false,
    },
  ];
}

export function hitTestPhotoSlot(px: number, py: number, slots: SlotRect[]): number {
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (px >= s.x && px <= s.x + s.w && py >= s.y && py <= s.y + s.h) {
      return i;
    }
  }
  return -1;
}

export function clampCollageUpload<T>(
  existing: T[],
  incoming: T[],
  maxPhotos = 3
): { items: T[]; ignoredCount: number } {
  const remaining = Math.max(0, maxPhotos - existing.length);
  const accepted = incoming.slice(0, remaining);
  return {
    items: [...existing, ...accepted],
    ignoredCount: Math.max(0, incoming.length - accepted.length),
  };
}

export interface ValidationErrors {
  title?: string;
  date?: string;
  photo?: string;
}

export function validatePostInput(input: {
  title: string;
  dateValue: string;
  dateOverride: string;
  photoSrc: string | null;
  showDate: boolean;
  minPhotos?: number;
  photoCount?: number;
}): ValidationErrors {
  const errors: ValidationErrors = {};

  if (!input.title.trim()) {
    errors.title = 'Nama kegiatan wajib diisi sebelum mengunduh.';
  }

  if (input.showDate && !input.dateOverride.trim() && !parseISODate(input.dateValue)) {
    errors.date = 'Pilih tanggal kegiatan yang valid atau isi teks tanggal manual.';
  }

  const requiredPhotos = input.minPhotos ?? 1;
  if (requiredPhotos > 1) {
    const currentCount = input.photoCount ?? 0;
    if (currentCount < requiredPhotos) {
      errors.photo = `Template kolase membutuhkan minimal ${requiredPhotos} foto kegiatan.`;
    }
  } else if (!input.photoSrc) {
    errors.photo = 'Impor foto kegiatan terlebih dahulu agar hasil siap diunggah.';
  }

  return errors;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const normalized = hex.replace('#', '').trim();
  const full =
    normalized.length === 3
      ? normalized
          .split('')
          .map((c) => c + c)
          .join('')
      : normalized;

  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return { r: 15, g: 42, b: 86 };
  }

  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

export function rgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${clampNumber(alpha, 0, 1)})`;
}

export function isLightColor(hex: string): boolean {
  const { r, g, b } = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62;
}
