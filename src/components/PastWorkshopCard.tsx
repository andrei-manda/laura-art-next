import type { ReactNode } from 'react';
import { useLocale } from 'next-intl';
import { mediaUrl } from '../lib/media';
import type { Workshop } from '../lib/types';
import { WORKSHOPS } from '../content/workshops';
import { copy } from '../lib/copy';
import { Link } from '../i18n/navigation';
import { WORKSHOP_TINT as TINT } from '../theme/accents';
import FillImage from './FillImage';

const CARD = 'group flex flex-col border border-ink/15 bg-white text-ink no-underline transition-colors hover:border-purple/50';

/**
 * A finished workshop: the whole card links to its own page. Without a slug
 * (old entries) it has no page, so it renders as a plain card. Server component.
 */
export default function PastWorkshopCard({ workshop }: { workshop: Workshop }) {
  const page = copy(WORKSHOPS, useLocale());
  const cover = workshop.media.find((m) => m.mime.startsWith('image/'));

  const body: ReactNode = (
    <>
      <div className={`relative aspect-[16/10] overflow-hidden ${TINT}`}>
        <FillImage src={mediaUrl(cover)} alt={cover?.alternativeText ?? ''} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
        <span className="absolute left-0 top-0 h-[3px] w-11 bg-purple" />
        {workshop.type && (
          <span className="absolute left-3.5 top-3.5 bg-paper/90 px-2.5 py-1 font-mono text-[9px] tracking-[.12em] text-ink">
            {workshop.type.name.toUpperCase()}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col px-5 pb-5 pt-4">
        <h3 className="font-grotesk text-[20px] font-medium tracking-[-.01em]">{workshop.title}</h3>
        {workshop.slug && (
          <span className="mt-auto pt-4 font-chakra text-[11px] font-semibold uppercase tracking-[.14em] text-purple">
            {page.viewWorkshop} <span aria-hidden="true">→</span>
          </span>
        )}
      </div>
    </>
  );

  if (!workshop.slug) return <div className={CARD}>{body}</div>;
  return (
    <Link href={{ pathname: '/workshops/[slug]', params: { slug: workshop.slug } }} className={CARD}>
      {body}
    </Link>
  );
}
