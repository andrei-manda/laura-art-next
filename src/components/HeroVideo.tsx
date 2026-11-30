'use client';

import { useState, useSyncExternalStore } from 'react';
import AccentImage from './AccentImage';
import { TONE_BG } from '../theme/accents';

interface Props {
  src: string;
  /** Shown while loading, and instead of the video if it can't play. */
  poster: string;
  alt: string;
  accentClass?: string;
}

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

/** jsdom and some browsers have no matchMedia: treat that as "no preference". */
const prefersReducedMotion = () =>
  typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_MOTION).matches;

const subscribeReducedMotion = (onChange: () => void) => {
  if (typeof window.matchMedia !== 'function') return () => {};
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener?.('change', onChange);
  return () => query.removeEventListener?.('change', onChange);
};

// The server can't know the preference: it renders the video, and the client
// swaps in the poster right after hydration if motion should be reduced.
const noPreferenceOnServer = () => false;

export default function HeroVideo({ src, poster, alt, accentClass = 'bg-gold' }: Props) {
  const [failed, setFailed] = useState(false);
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, prefersReducedMotion, noPreferenceOnServer);

  if (failed || reducedMotion) {
    return <AccentImage src={poster} alt={alt} sizes="(min-width: 768px) 60vw, 100vw" preload aspectClass="aspect-video" accentClass={accentClass} />;
  }
  return (
    <div className={`relative aspect-video overflow-hidden ${TONE_BG.ph}`}>
      <video
        className="absolute inset-0 h-full w-full object-cover"
        src={src}
        poster={poster}
        aria-label={alt}
        autoPlay
        muted
        loop
        playsInline
        onError={() => setFailed(true)}
      />
      <span className={`absolute left-0 top-0 h-[3px] w-9 ${accentClass}`} />
    </div>
  );
}
