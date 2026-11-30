'use client';

import { useState } from 'react';
import { useLocale } from 'next-intl';
import type { Media } from '../lib/types';
import { mediaUrl } from '../lib/media';
import { EXHIBITION_DETAIL } from '../content/exhibitions';
import { UI } from '../content/ui';
import { copy } from '../lib/copy';
import { ACCENT_LIGHTBOX_HOVER } from '../theme/accents';
import { useShowMore } from '../hooks/useShowMore';
import FillImage from './FillImage';
import Lightbox from './Lightbox';
import ShowMore from './ShowMore';

interface Props {
  title: string;
  /** The exhibition's photos, trimmed to the fields rendered here. */
  photos: Media[];
}

/**
 * An exhibition page's photo grid: twelve photos, then "load more" eight at a
 * time; a photo opens the lightbox over all of them.
 */
export default function ExhibitionGallery({ title, photos }: Props) {
  const locale = useLocale();
  const t = copy(EXHIBITION_DETAIL, locale);
  const ui = copy(UI, locale);
  const [lbIndex, setLbIndex] = useState(-1);
  const { isHidden, hasMore, remaining, showMore } = useShowMore(photos.length, 12, 8);
  const lbItems = photos.map((p) => ({ src: mediaUrl(p), title, caption: t.photoCaption }));

  return (
    <>
      {/* Every photo is in the server HTML; past the first twelve they stay
          hidden (and, being lazy, unloaded) until "load more". */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {photos.map((photo, i) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => setLbIndex(i)}
            aria-label={ui.viewPhoto(i + 1)}
            className={`relative aspect-[4/3] cursor-pointer overflow-hidden border-0 bg-ph-cool p-0${isHidden(i) ? ' hidden' : ''}`}
          >
            <FillImage
              src={mediaUrl(photo)}
              alt={photo.alternativeText ?? ''}
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
              unoptimized={photo.mime === 'image/svg+xml'}
              className="transition-transform duration-300 hover:scale-[1.04]"
            />
            <span className="absolute left-0 top-0 h-[3px] w-[34px] bg-cobalt" />
          </button>
        ))}
      </div>

      {photos.length === 0 && (
        <div className="py-14 text-center font-mono text-[12px] text-muted">{t.photosEmpty}</div>
      )}

      {hasMore ? (
        <ShowMore remaining={remaining} accent="cobalt" onClick={showMore} label={t.loadMoreText} />
      ) : (
        photos.length > 0 && (
          <div className="pt-10 text-center font-mono text-[11px] tracking-[.14em] text-muted">
            {t.endOfGalleryText}
          </div>
        )
      )}

      {lbIndex >= 0 && lbItems.length > 0 && (
        <Lightbox
          items={lbItems}
          index={lbIndex}
          accentHoverClass={ACCENT_LIGHTBOX_HOVER.cobalt}
          onClose={() => setLbIndex(-1)}
          onIndex={setLbIndex}
        />
      )}
    </>
  );
}
