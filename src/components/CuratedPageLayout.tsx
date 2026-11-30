import { useLocale } from 'next-intl';
import type { ColorKey, CuratedWork } from '../lib/types';
import type { CuratedPageContent } from '../content/types';
import { pickFeatured } from '../lib/featured';
import type { Tone } from '../theme/accents';
import { ACCENT_BG, ACCENT_BORDER, ACCENT_TEXT } from '../theme/accents';
import CategoryHero from './CategoryHero';
import SpecRows from './SpecRows';
import AccentImage from './AccentImage';
import CtaSection from './CtaSection';
import PieceLink from './PieceLink';
import type { PiecePathname } from './PieceLink';
import WorksCarousel from './WorksCarousel';
import { UI } from '../content/ui';
import { copy } from '../lib/copy';

interface Props {
  page: CuratedPageContent;
  works: CuratedWork[];
  /** The internal path of this collection's piece pages; tiles and the featured card link there. */
  piecePath: PiecePathname;
  accent: ColorKey;
  tone: Tone;
  bandBgClass: string;
  endCardTextClass: string;
  ctaTintClass: string;
  email: string;
  carouselClass: string;
  /** The works could not be read: the copy stays, the rail gives way to the load error. */
  unavailable?: boolean;
}

/**
 * A collection shown as a scrolling rail, a featured piece and the process
 * (eco glass, décor). Server component; only the rail runs in the browser.
 */
export default function CuratedPageLayout({
  page, works, piecePath, accent, tone, bandBgClass, endCardTextClass, ctaTintClass, email, carouselClass, unavailable = false,
}: Props) {
  const ui = copy(UI, useLocale());
  const featured = pickFeatured(works);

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
          className={`min-h-[240px] md:min-h-[380px] ${bandBgClass}`}
          sizes="100vw"
          preload
        />
      </div>

      {/* works carousel */}
      <WorksCarousel
        page={{
          worksLabel: page.worksLabel,
          worksHeadline: page.worksHeadline,
          endCardLabel: page.endCardLabel,
          endCardStatement: page.endCardStatement,
          endCardLinkText: page.endCardLinkText,
        }}
        works={works.map(({ id, slug, title, year, materialLine, description, priceText, photo }) => (
          { id, slug, title, year, materialLine, description, priceText, photo }
        ))}
        piecePath={piecePath}
        accent={accent}
        tone={tone}
        endCardTextClass={endCardTextClass}
        email={email}
        carouselClass={carouselClass}
        unavailable={unavailable}
      />

      {/* featured piece */}
      {featured && (
        <div className="container-site pt-14 md:pt-20">
          <div className="mb-8 border-t border-ink/15 pt-4 font-mono text-[11px] tracking-[.14em] text-muted md:mb-10">{page.featuredLabel}</div>
          {/* relative: the title's stretched link makes the whole card clickable */}
          <div className="relative grid grid-cols-1 items-center gap-8 md:grid-cols-2 md:gap-12">
            <AccentImage media={featured.photo} tone={tone} accentClass={ACCENT_BG[accent]} />
            <div>
              <div className={`mb-3.5 font-mono text-[11px] tracking-[.1em] ${ACCENT_TEXT[accent]}`}>{featured.pieceNumber}</div>
              <h2 className="font-grotesk text-[clamp(24px,4.5vw,44px)] font-normal leading-[1.06] tracking-[-.02em]">
                <PieceLink pathname={piecePath} slug={featured.slug}>{featured.title}</PieceLink>
              </h2>
              <p className="mt-5 max-w-[440px] text-[15px] leading-[1.75] text-body">{featured.description}</p>
              <SpecRows
                className="mt-6"
                rows={[
                  { label: ui.featuredSpecs.source, value: featured.source ?? '' },
                  { label: ui.featuredSpecs.dimensions, value: featured.dimensions ?? '' },
                  { label: ui.featuredSpecs.year, value: String(featured.year ?? '') },
                  { label: ui.featuredSpecs.price, value: featured.priceText || ui.featuredSpecs.onRequest },
                ].filter((r) => r.value).concat(featured.specs ?? [])}
              />
              <a href={`mailto:${email}`} className={`relative z-10 mt-6 inline-block border-b-2 pb-1 font-chakra text-[12px] font-semibold uppercase tracking-[.16em] text-ink no-underline ${ACCENT_BORDER[accent]}`}>
                {page.enquireText} →
              </a>
            </div>
          </div>
        </div>
      )}

      {/* process */}
      <div className="container-site pt-16 md:pt-[88px]">
        <div className="border-t border-ink/15 pt-4 font-mono text-[11px] tracking-[.14em] text-muted">{ui.process}</div>
        <h2 className="mt-5 mb-10 max-w-[640px] font-grotesk text-[clamp(26px,4vw,38px)] font-light leading-[1.2] tracking-[-.01em] md:mb-12">
          {page.processHeadline}
        </h2>
        {page.processSteps.map((step, i) => (
          <div key={step.number} className="mb-10 grid grid-cols-1 items-center gap-8 md:grid-cols-2 md:gap-12">
            <AccentImage src={step.image} aspectClass="aspect-[4/3]" tone={tone} accentClass={ACCENT_BG[accent]} className={i % 2 === 1 ? 'md:order-2' : ''} />
            <div className={i % 2 === 1 ? 'md:order-1' : ''}>
              <div className={`font-mono text-[30px] ${ACCENT_TEXT[accent]}`}>{step.number}</div>
              <h3 className="mt-2 mb-3 font-grotesk text-[26px] font-medium">{step.title}</h3>
              <p className="max-w-[420px] text-[15px] leading-[1.75] text-body">{step.paragraph}</p>
            </div>
          </div>
        ))}
      </div>

      <CtaSection data={page.cta} bgClass={ACCENT_BG[accent]} tintClass={ctaTintClass} email={email} />
    </div>
  );
}
