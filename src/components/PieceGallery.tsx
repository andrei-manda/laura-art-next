'use client';

import { useState } from 'react';
import { useLocale } from 'next-intl';
import type { ColorKey, Media } from '../lib/types';
import { mediaUrl } from '../lib/media';
import type { Tone } from '../theme/accents';
import { ACCENT_BG, ACCENT_LIGHTBOX_HOVER, TONE_BG } from '../theme/accents';
import { PIECE } from '../content/piece';
import { copy } from '../lib/copy';
import AccentImage from './AccentImage';
import Lightbox from './Lightbox';

interface Props {
  title: string;
  /** The main picture: the one used in lists and previews. */
  photo?: Media | null;
  /** Extra photos and clips, shown under the main picture. */
  gallery?: Media[] | null;
  accent: ColorKey;
  tone: Tone;
}

const isVideo = (m: Media) => Boolean(m.mime?.startsWith('video/'));

/** Photo and gallery as one list: only items with a file, each id once (the main photo is often in the gallery too). */
function uniqueMedia(photo: Media | null | undefined, gallery: Media[] | null | undefined): Media[] {
  const seen = new Set<number>();
  return [photo, ...(gallery ?? [])].filter((m): m is Media => {
    if (!m?.url || seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });
}

/**
 * A piece's pictures: the main photo, then the gallery's photos as thumbnails
 * and its clips playing in place. Clicking a photo opens the lightbox over all
 * of them. Without any photo, the first clip takes the main place; with
 * nothing at all, the tinted placeholder.
 */
export default function PieceGallery({ title, photo, gallery, accent, tone }: Props) {
  const t = copy(PIECE, useLocale());
  const [open, setOpen] = useState<number | null>(null);

  const media = uniqueMedia(photo, gallery);
  const photos = media.filter((m) => !isVideo(m));
  const allClips = media.filter(isVideo);
  const [main, ...thumbs] = photos;
  // No photo at all: the first clip plays in the main place.
  const mainClip = main ? undefined : allClips[0];
  const clips = mainClip ? allClips.slice(1) : allClips;
  const accentClass = ACCENT_BG[accent];

  return (
    <div data-testid="piece-gallery">
      {main ? (
        <AccentImage
          media={main}
          alt={main.alternativeText || title}
          tone={tone}
          accentClass={accentClass}
          preload
          onClick={() => setOpen(0)}
          label={t.viewPhoto(1)}
        />
      ) : mainClip ? (
        <video
          src={mediaUrl(mainClip) ?? undefined}
          controls
          preload="metadata"
          playsInline
          aria-label={mainClip.alternativeText || title}
          className={`aspect-[4/5] w-full object-cover ${TONE_BG[tone]}`}
        />
      ) : (
        <AccentImage media={null} tone={tone} accentClass={accentClass} />
      )}

      {(thumbs.length > 0 || clips.length > 0) && (
        <div className="mt-3 grid grid-cols-4 gap-3">
          {thumbs.map((m, i) => (
            <AccentImage
              key={m.id}
              media={m}
              alt={m.alternativeText || title}
              tone={tone}
              accentClass={accentClass}
              aspectClass="aspect-square"
              sizes="(min-width: 768px) 12vw, 25vw"
              onClick={() => setOpen(i + 1)}
              label={t.viewPhoto(i + 2)}
            />
          ))}
          {clips.map((m) => (
            <video
              key={m.id}
              src={mediaUrl(m) ?? undefined}
              controls
              preload="metadata"
              playsInline
              aria-label={m.alternativeText || title}
              className={`aspect-square w-full object-cover ${TONE_BG[tone]}`}
            />
          ))}
        </div>
      )}

      {open !== null && (
        <Lightbox
          items={photos.map((m) => ({ src: mediaUrl(m), title }))}
          index={open}
          accentHoverClass={ACCENT_LIGHTBOX_HOVER[accent]}
          onClose={() => setOpen(null)}
          onIndex={setOpen}
        />
      )}
    </div>
  );
}
