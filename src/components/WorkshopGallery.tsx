'use client';

import { useState } from 'react';
import { useLocale } from 'next-intl';
import type { Media } from '../lib/types';
import { mediaUrl } from '../lib/media';
import { WORKSHOPS } from '../content/workshops';
import { copy } from '../lib/copy';
import { ACCENT_LIGHTBOX_HOVER, WORKSHOP_TINT as TINT } from '../theme/accents';
import FillImage from './FillImage';
import Lightbox from './Lightbox';

interface Props {
  title: string;
  /** The workshop's photos (clips are shown by the page itself). */
  photos: Media[];
}

/** A workshop page's photo grid; a photo opens the lightbox over all of them. */
export default function WorkshopGallery({ title, photos }: Props) {
  const copyText = copy(WORKSHOPS, useLocale()).detail;
  const [lbIndex, setLbIndex] = useState(-1);
  const lbItems = photos.map((p) => ({ src: mediaUrl(p), title, caption: p.alternativeText ?? undefined }));

  return (
    <>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {photos.map((photo, i) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => setLbIndex(i)}
            aria-label={copyText.viewPhoto(i + 1)}
            className={`relative aspect-[4/3] cursor-pointer overflow-hidden border-0 p-0 ${TINT}`}
          >
            <FillImage
              src={mediaUrl(photo)}
              alt={photo.alternativeText ?? ''}
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
              unoptimized={photo.mime === 'image/svg+xml'}
              className="transition-transform duration-300 hover:scale-[1.04]"
            />
            <span className="absolute left-0 top-0 h-[3px] w-[34px] bg-purple" />
          </button>
        ))}
      </div>

      {lbIndex >= 0 && lbItems.length > 0 && (
        <Lightbox
          items={lbItems}
          index={lbIndex}
          accentHoverClass={ACCENT_LIGHTBOX_HOVER.purple}
          onClose={() => setLbIndex(-1)}
          onIndex={setLbIndex}
        />
      )}
    </>
  );
}
