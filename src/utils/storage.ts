import { DEFAULT_BRAND } from '../constants/templates';
import type { BrandSettings, HistoryItem } from '../types/poster';

const BRAND_STORAGE_KEY = 'bingkaipost_brand_v1';
const HISTORY_STORAGE_KEY = 'bingkaipost_history_v1';
const MAX_HISTORY_ITEMS = 18;

export function loadBrandSettings(): BrandSettings {
  try {
    const raw = window.localStorage.getItem(BRAND_STORAGE_KEY);
    if (!raw) return DEFAULT_BRAND;
    const parsed = JSON.parse(raw) as Partial<BrandSettings>;
    return {
      institutionName:
        typeof parsed.institutionName === 'string'
          ? parsed.institutionName
          : DEFAULT_BRAND.institutionName,
      accountHandle:
        typeof parsed.accountHandle === 'string'
          ? parsed.accountHandle
          : DEFAULT_BRAND.accountHandle,
      logoDataUrl: typeof parsed.logoDataUrl === 'string' ? parsed.logoDataUrl : null,
      primaryColor:
        typeof parsed.primaryColor === 'string' ? parsed.primaryColor : DEFAULT_BRAND.primaryColor,
      accentColor:
        typeof parsed.accentColor === 'string' ? parsed.accentColor : DEFAULT_BRAND.accentColor,
    };
  } catch {
    return DEFAULT_BRAND;
  }
}

export function saveBrandSettings(brand: BrandSettings): void {
  try {
    window.localStorage.setItem(BRAND_STORAGE_KEY, JSON.stringify(brand));
  } catch {
    // Graceful skip if quota exceeded (e.g., very large uploaded logo)
  }
}

export function loadHistory(): HistoryItem[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as HistoryItem[];
  } catch {
    return [];
  }
}

export function saveHistory(items: HistoryItem[]): void {
  const trimmed = items.slice(0, MAX_HISTORY_ITEMS);
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // If large base64 photo sources exceed storage quota, keep metadata + thumbnails
    try {
      const compact = trimmed.map((item) => ({
        ...item,
        photoSrc:
          item.photoSrc && item.photoSrc.startsWith('data:') && item.photoSrc.length > 120_000
            ? item.thumbnailDataUrl
            : item.photoSrc,
        collagePhotos: item.collagePhotos?.filter(
          (slot) => !slot.src.startsWith('data:') || slot.src.length <= 80_000
        ),
        brand: {
          ...item.brand,
          logoDataUrl:
            item.brand.logoDataUrl && item.brand.logoDataUrl.length > 60_000
              ? null
              : item.brand.logoDataUrl,
        },
      }));
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(compact.slice(0, 12)));
    } catch {
      // Ignore unrecoverable storage quota errors
    }
  }
}
