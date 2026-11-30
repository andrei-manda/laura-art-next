'use client';

import { useLocale } from 'next-intl';
import type { Media } from '../lib/types';
import { mediaUrl } from '../lib/media';
import type { Tone } from '../theme/accents';
import { TONE_BG } from '../theme/accents';
import FillImage from './FillImage';
import { UI } from '../content/ui';
import { copy } from '../lib/copy';

interface Props {
  media?: Media | null;
  /** A static image path; takes precedence over media. */
  src?: string;
  /** Alt text: for a static image, or to stand in when the media has none (e.g. the piece title). */
  alt?: string;
  /** Extra classes on the image, e.g. object-position. */
  imgClassName?: string;
  /** How wide the image is drawn, for the srcset choice. Defaults to a half-width column on wide screens. */
  sizes?: string;
  /** Preload the image: only for the page's largest image above the fold. */
  preload?: boolean;
  accentClass?: string;
  aspectClass?: string;
  tone?: Tone;
  annotation?: string;
  className?: string;
  onClick?: () => void;
  label?: string;
}

export default function AccentImage({
  media, src, alt, imgClassName, sizes = '(min-width: 768px) 50vw, 100vw', preload, accentClass = 'bg-gold', aspectClass = 'aspect-[4/5]', tone = 'ph',
  annotation, className = '', onClick, label,
}: Props) {
  const ui = copy(UI, useLocale());
  const resolved = src ?? mediaUrl(media);
  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter') onClick();
              else if (e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      aria-label={onClick ? (label ?? media?.alternativeText ?? ui.viewImage) : undefined}
      className={`relative overflow-hidden ${TONE_BG[tone]} ${aspectClass} ${className} ${onClick ? 'cursor-pointer' : ''}`}
    >
      <FillImage src={resolved} alt={alt ?? media?.alternativeText ?? ''} className={imgClassName} sizes={sizes}
        unoptimized={!src && media?.mime === 'image/svg+xml'} preload={preload} />
      <span className={`absolute left-0 top-0 h-[3px] w-9 ${accentClass}`} />
      {annotation && (
        <span className="absolute right-2.5 top-2.5 font-mono text-[10px] text-muted">{annotation}</span>
      )}
    </div>
  );
}
