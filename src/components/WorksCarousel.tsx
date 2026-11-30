'use client';

import { useRef } from 'react';
import { useLocale } from 'next-intl';
import type { ColorKey, CuratedWork } from '../lib/types';
import type { CuratedPageContent } from '../content/types';
import type { Tone } from '../theme/accents';
import { ACCENT_BG, ACCENT_CHIP_HOVER } from '../theme/accents';
import AccentImage from './AccentImage';
import LoadError from './LoadError';
import PieceMeta from './PieceMeta';
import PieceLink from './PieceLink';
import type { PiecePathname } from './PieceLink';
import { UI } from '../content/ui';
import { copy } from '../lib/copy';

/** The fields a carousel tile shows — all the browser is sent. */
export type CarouselWork = Pick<CuratedWork, 'id' | 'slug' | 'title' | 'year' | 'materialLine' | 'description' | 'priceText' | 'photo'>;

type CarouselCopy = Pick<CuratedPageContent, 'worksLabel' | 'worksHeadline' | 'endCardLabel' | 'endCardStatement' | 'endCardLinkText'>;

interface Props {
  page: CarouselCopy;
  works: CarouselWork[];
  piecePath: PiecePathname;
  accent: ColorKey;
  tone: Tone;
  endCardTextClass: string;
  email: string;
  carouselClass: string;
  unavailable: boolean;
}

/**
 * The curated pages' horizontal rail of works, with its scroll buttons — the
 * only part of those pages that needs the browser. Each work links to its page.
 */
export default function WorksCarousel({
  page, works, piecePath, accent, tone, endCardTextClass, email, carouselClass, unavailable,
}: Props) {
  const ui = copy(UI, useLocale());
  const scroller = useRef<HTMLDivElement>(null);

  const scrollBy = (dir: number) => {
    const el = scroller.current;
    if (el) el.scrollBy({ left: dir * Math.max(320, el.clientWidth * 0.8), behavior: 'smooth' });
  };

  return (
    <div className="container-site pt-14 md:pt-20">
      <div className="mb-7 flex items-end justify-between gap-4 border-t border-ink/15 pt-4">
        <div>
          <div className="font-mono text-[11px] tracking-[.14em] text-muted">
            {page.worksLabel} — {String(works.length).padStart(2, '0')} {ui.piecesUnit}
          </div>
          <h2 className="mt-2 font-grotesk text-[clamp(22px,3vw,30px)] font-light tracking-[-.01em]">{page.worksHeadline}</h2>
        </div>
        <div className="hidden gap-2.5 md:flex">
          <button aria-label={ui.previous} onClick={() => scrollBy(-1)} className={`flex h-[46px] w-[46px] items-center justify-center border border-ink/25 bg-paper text-lg transition-colors ${ACCENT_CHIP_HOVER[accent]}`}>←</button>
          <button aria-label={ui.next} onClick={() => scrollBy(1)} className={`flex h-[46px] w-[46px] items-center justify-center border border-ink/25 bg-paper text-lg transition-colors ${ACCENT_CHIP_HOVER[accent]}`}>→</button>
        </div>
      </div>
      {unavailable ? (
        <LoadError inline />
      ) : (
        <div ref={scroller} className={`${carouselClass} flex snap-x snap-mandatory gap-6 overflow-x-auto scroll-smooth pb-4`}>
          {works.map((work, i) => (
            <div key={work.id} className="relative w-[260px] flex-none snap-start md:w-[320px]">
              <AccentImage
                media={work.photo}
                alt={work.photo?.alternativeText || work.title}
                tone={tone}
                accentClass={ACCENT_BG[accent]}
                annotation={String(i + 1).padStart(2, '0')}
                sizes="(min-width: 768px) 320px, 260px"
              />
              <div className="mt-3.5 flex items-baseline justify-between">
                <PieceLink pathname={piecePath} slug={work.slug} className="font-chakra text-[16px] font-semibold md:text-[18px]">
                  {work.title}
                </PieceLink>
                <span className="font-mono text-[10px] text-muted">{work.year}</span>
              </div>
              <div className="mt-1 text-[12px] text-[#7A7C76]">{work.materialLine}</div>
              <PieceMeta description={work.description} price={work.priceText} />
            </div>
          ))}
          {/* end card */}
          <div className={`flex w-[260px] flex-none snap-start flex-col justify-between p-6 md:w-[320px] ${ACCENT_BG[accent]} ${endCardTextClass}`}>
            <div className="font-mono text-[10px] tracking-[.12em] opacity-85">{page.endCardLabel}</div>
            <div className="font-grotesk text-[24px] font-light leading-[1.3]">{page.endCardStatement}</div>
            <a href={`mailto:${email}`} className="self-start border-b-2 border-white/60 pb-1 font-chakra text-[11px] font-semibold uppercase tracking-[.16em] text-white no-underline">
              {page.endCardLinkText} →
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
