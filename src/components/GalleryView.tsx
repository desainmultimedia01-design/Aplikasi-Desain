import { useState } from 'react';
import { Check } from 'lucide-react';
import { TEMPLATE_CATEGORIES, TEMPLATES } from '../constants/templates';
import type { PosterDraft, TemplateCategory, TemplateId } from '../types/poster';
import { TemplateThumb } from './TemplateThumb';

interface GalleryViewProps {
  draft: PosterDraft;
  onSelectTemplate: (id: TemplateId) => void;
}

export function GalleryView({ draft, onSelectTemplate }: GalleryViewProps) {
  const [filter, setFilter] = useState<'semua' | TemplateCategory>('semua');

  const filteredTemplates =
    filter === 'semua' ? TEMPLATES : TEMPLATES.filter((t) => t.category === filter);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-[#E2E5EA]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827] text-balance">
            Galeri Template
          </h1>
          <p className="mt-1.5 text-sm text-[#525B6B] max-w-xl">
            Semua pratinjau langsung menggunakan foto, nama kegiatan, dan warna merek Anda. Klik
            template mana pun untuk mulai mengedit.
          </p>
        </div>

        {/* Interactive filter bar */}
        <div
          role="group"
          aria-label="Filter kategori template"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#E6E9EF] self-start md:self-auto"
        >
          {TEMPLATE_CATEGORIES.map((cat) => {
            const active = filter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFilter(cat.id)}
                aria-pressed={active}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-[#111827] shadow-sm'
                    : 'text-[#525B6B] hover:text-[#111827]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Template Grid */}
      <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {filteredTemplates.map((tpl) => {
          const isSelected = draft.templateId === tpl.id;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onSelectTemplate(tpl.id)}
              className={`group flex flex-col text-left bg-white rounded-xl overflow-hidden border transition-all duration-150 cursor-pointer ${
                isSelected
                  ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/20'
                  : 'border-[#E2E5EA] hover:border-[#9CA3AF] hover:shadow-[0_12px_30px_-14px_rgba(17,24,39,0.22)]'
              }`}
            >
              <div className="bg-[#ECEEF2] overflow-hidden relative">
                <TemplateThumb
                  draft={draft}
                  templateId={tpl.id}
                  scale={0.32}
                  className="transition-transform duration-200 group-hover:scale-[1.02]"
                />
                {isSelected && (
                  <span
                    aria-label="Template sedang aktif"
                    className="absolute top-3 right-3 inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#1D4ED8] text-white shadow-sm"
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                  </span>
                )}
              </div>

              <div className="p-4 flex flex-col flex-1 justify-between gap-2">
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-sm font-bold text-[#111827]">{tpl.name}</h2>
                    <span className="text-[11px] font-medium text-[#64748B] whitespace-nowrap shrink-0 tabular-nums">
                      {tpl.minPhotos && tpl.maxPhotos && tpl.maxPhotos > 1
                        ? `${tpl.categoryLabel} · ${tpl.minPhotos}–${tpl.maxPhotos} foto`
                        : tpl.categoryLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#525B6B] leading-relaxed">{tpl.description}</p>
                </div>

                <p className="pt-2 border-t border-[#F0F2F5] text-[11px] text-[#64748B]">
                  {tpl.fontPairing}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </main>
  );
}
