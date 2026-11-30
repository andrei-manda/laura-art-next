import { useLocale } from 'next-intl';
import type { CatalogItem, ColorKey } from '../lib/types';
import type { CatalogPageContent } from '../content/types';
import type { Tone } from '../theme/accents';
import { ACCENT_BG, ACCENT_CHIP_HOVER, ACCENT_TEXT } from '../theme/accents';
import CategoryHero from './CategoryHero';
import AccentImage from './AccentImage';
import CtaSection from './CtaSection';
import LoadError from './LoadError';
import PieceTile from './PieceTile';
import type { PiecePathname } from './PieceLink';
import { UI } from '../content/ui';
import { copy } from '../lib/copy';

interface Props<C extends string> {
  page: CatalogPageContent<C>;
  items: CatalogItem<C>[];
  /** The internal path of this collection's piece pages; each tile links there. */
  piecePath: PiecePathname;
  accent: ColorKey;
  tone: Tone;
  ctaTintClass: string;
  email: string;
  /** The pieces could not be read: the copy stays, the grids give way to the load error. */
  unavailable?: boolean;
}

/** A collection grouped into category sections (jewelry, tiaras). Server component. */
export default function CatalogPageLayout<C extends string>({
  page, items, piecePath, accent, tone, ctaTintClass, email, unavailable = false,
}: Props<C>) {
  const ui = copy(UI, useLocale());

  const byCategory = new Map<C, CatalogItem<C>[]>();
  for (const p of items) {
    if (!byCategory.has(p.category)) byCategory.set(p.category, []);
    byCategory.get(p.category)!.push(p);
  }

  return (
    <div className="rise-in">
      <CategoryHero
        accentLabel={page.heroAccentLabel}
        title={page.heroTitle}
        paragraph={page.heroParagraph}
        accent={accent}
      />

      {/* band image */}
      <div className="relative mt-10 w-full md:mt-11">
        <AccentImage
          src={page.bandImage}
          imgClassName={page.bandFocus}
          aspectClass="aspect-[4/3] md:aspect-[24/9]"
          tone={tone}
          accentClass={ACCENT_BG[accent]}
          className="min-h-[240px] md:min-h-[380px]"
          sizes="100vw"
          preload
        />
      </div>

      {/* category index chips */}
      <div className="container-site pt-10 md:pt-12">
        <div className="flex flex-wrap gap-2.5 border-t border-ink/15 pt-5 font-chakra text-[12px] uppercase tracking-[.1em]">
          {page.categorySections.map((sec) => (
            <a
              key={sec.slug}
              href={`#${sec.slug}`}
              className={`border border-ink/20 px-3.5 py-2 text-body no-underline transition-colors ${ACCENT_CHIP_HOVER[accent]}`}
            >
              {sec.label.replace('—', '').trim()}
            </a>
          ))}
        </div>
      </div>

      {unavailable && <LoadError />}

      {/* category sections */}
      {page.categorySections.map((sec) => {
        const secItems = byCategory.get(sec.slug) ?? [];
        return (
          <div key={sec.slug} id={sec.slug} className="container-site scroll-mt-20 pt-12 md:pt-14">
            <div className="mb-6 border-t border-ink/15 pt-4">
              <div className={`font-mono text-[11px] tracking-[.14em] ${ACCENT_TEXT[accent]}`}>{sec.label}</div>
              <h2 className="mt-1.5 font-grotesk text-[clamp(22px,3vw,30px)] font-light tracking-[-.01em]">{sec.subtitle}</h2>
            </div>
            {unavailable ? null : (
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6">
                {secItems.map((piece) => (
                  <PieceTile key={piece.id} piece={piece} pathname={piecePath} accent={accent} tone={tone} />
                ))}
                {secItems.length === 0 && (
                  <div className="col-span-2 py-6 font-mono text-[11px] text-muted md:col-span-4">{ui.piecesComingSoon}</div>
                )}
              </div>
            )}
          </div>
        );
      })}

      <CtaSection data={page.cta} bgClass={ACCENT_BG[accent]} tintClass={ctaTintClass} email={email} />
    </div>
  );
}
