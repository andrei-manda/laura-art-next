import type { ReactNode } from 'react';
import { useLocale } from 'next-intl';
import type { Exhibition } from '../lib/types';
import { mediaUrl } from '../lib/media';
import { EXHIBITIONS } from '../content/exhibitions';
import { copy } from '../lib/copy';
import { Link } from '../i18n/navigation';
import FillImage from './FillImage';

/**
 * One exhibition in the list: banner, badge, dates, place, title and a link to
 * its own page. Without a slug (old entries) it has no page, so nothing on the
 * card is a link. Server component.
 */
export default function ExhibitionCard({ ex, past }: { ex: Exhibition; past: boolean }) {
  const page = copy(EXHIBITIONS, useLocale());
  const href = ex.slug ? { pathname: '/exhibitions/[slug]' as const, params: { slug: ex.slug } } : null;

  const image: ReactNode = (
    <FillImage
      src={mediaUrl(ex.banner)}
      alt={ex.banner?.alternativeText ?? ''}
      sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
      unoptimized={ex.banner?.mime === 'image/svg+xml'}
      className={past ? 'saturate-[.85]' : ''}
    />
  );
  const linkClass = `mt-auto pt-4 font-chakra text-[11px] font-semibold uppercase tracking-[.14em] no-underline ${
    past ? 'text-body' : 'text-cobalt'
  }`;

  return (
    <div className="flex flex-col border border-ink/15 bg-white">
      <div className="relative aspect-[16/10] bg-ph-cool">
        {href ? (
          <Link href={href} className="absolute inset-0 block" aria-label={ex.title}>
            {image}
          </Link>
        ) : (
          image
        )}
        <span className={`absolute left-0 top-0 h-[3px] w-11 ${past ? 'bg-muted' : 'bg-cobalt'}`} />
        <span
          className={`absolute left-3.5 top-3.5 px-2.5 py-1 font-mono text-[9px] tracking-[.12em] ${
            past ? 'bg-paper/90 text-ink' : 'bg-cobalt text-paper'
          }`}
        >
          {past ? page.cardBadgePast : page.cardBadgeUpcoming}
        </span>
      </div>
      <div className="flex flex-1 flex-col px-5 pb-6 pt-5">
        <div className={`font-mono text-[11px] ${past ? 'text-[#6A6C66]' : 'text-cobalt'}`}>{ex.dateText}</div>
        <div className="mt-1 font-mono text-[11px] text-muted">{ex.location}</div>
        <div className="mt-3 font-grotesk text-[22px] font-medium tracking-[-.01em]">{ex.title}</div>
        {ex.description && <p className="mt-2.5 text-[13.5px] leading-[1.65] text-[#5A5C56]">{ex.description}</p>}
        {href && (
          <Link href={href} className={linkClass}>
            {past ? page.cardLinkPast : page.cardLinkUpcoming} →
          </Link>
        )}
      </div>
    </div>
  );
}
