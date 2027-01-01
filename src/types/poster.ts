export type AspectRatioId = '4:5' | '1:1' | '9:16';

export type TemplateCategory = 'resmi' | 'editorial' | 'minimalis' | 'bingkai' | 'kolase';

export type TemplateId =
  | 'humas-resmi'
  | 'editorial-klasik'
  | 'frame-bersih'
  | 'berita-terkini'
  | 'minimalis-sudut'
  | 'arsip-dokumentasi'
  | 'bingkai-warna'
  | 'poster-cerita'
  | 'kolase-editorial'
  | 'kolase-humas'
  | 'kolase-warna'
  | 'kolase-dinamis';

export type ExportFormat = 'png' | 'jpeg';

export type AppView = 'studio' | 'galeri' | 'riwayat';

export interface AspectRatioSpec {
  id: AspectRatioId;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
  hint: string;
}

export interface TemplateDefinition {
  id: TemplateId;
  name: string;
  category: TemplateCategory;
  categoryLabel: string;
  description: string;
  fontPairing: string;
  minPhotos?: number;
  maxPhotos?: number;
  defaultPalette?: { primary: string; accent: string };
}

export interface ColorPalettePreset {
  id: string;
  name: string;
  primary: string;
  accent: string;
}

export interface SamplePhoto {
  id: string;
  label: string;
  src: string;
  defaultTitle: string;
  defaultDate: string;
  defaultLocation: string;
  defaultCategory: string;
}

export interface PhotoFraming {
  zoom: number;
  offsetX: number; // -1 to 1
  offsetY: number; // -1 to 1
}

export interface PhotoSlot {
  id: string;
  src: string;
  name: string;
  framing: PhotoFraming;
}

export interface VisibilityOptions {
  showLogo: boolean;
  showInstitution: boolean;
  showDate: boolean;
  showLocation: boolean;
  showCategory: boolean;
  includeWeekday: boolean;
}

export interface BrandSettings {
  institutionName: string;
  accountHandle: string;
  logoDataUrl: string | null;
  primaryColor: string;
  accentColor: string;
}

export interface PosterDraft {
  templateId: TemplateId;
  aspectRatio: AspectRatioId;
  photoSrc: string | null;
  photoName: string;
  framing: PhotoFraming;
  collagePhotos: PhotoSlot[];
  activeCollageIndex: number;
  title: string;
  dateValue: string; // YYYY-MM-DD
  dateOverride: string; // Optional custom text e.g. "15–17 Maret 2026"
  location: string;
  categoryLabel: string;
  visibility: VisibilityOptions;
  brand: BrandSettings;
}

export interface HistoryItem {
  id: string;
  createdAt: string; // ISO string
  filename: string;
  format: ExportFormat;
  aspectRatio: AspectRatioId;
  templateId: TemplateId;
  templateName: string;
  title: string;
  displayDate: string;
  location: string;
  categoryLabel: string;
  dateValue: string;
  dateOverride: string;
  thumbnailDataUrl: string;
  photoSrc: string | null;
  photoName: string;
  framing: PhotoFraming;
  collagePhotos?: PhotoSlot[];
  visibility: VisibilityOptions;
  brand: BrandSettings;
}
