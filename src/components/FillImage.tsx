'use client';

import Image from 'next/image';
import { useState } from 'react';

interface Props {
  src?: string | null;
  alt?: string;
  className?: string;
  /** How wide the image is drawn, for the srcset choice; defaults to the full viewport. */
  sizes?: string;
  /** Serve the file as-is, e.g. an SVG upload the optimizer would refuse. */
  unoptimized?: boolean;
  /** Preload it: the page's largest image above the fold (Next 16's replacement for `priority`). */
  preload?: boolean;
}

/**
 * A cover image filling its positioned parent, through next/image. Renders
 * nothing for a missing src or a file that fails to load, so the parent's tint
 * shows instead of a broken-image icon — static page images may not be dropped in yet.
 */
export default function FillImage({ src, alt = '', className = '', sizes = '100vw', unoptimized, preload }: Props) {
  const [failed, setFailed] = useState<string | null>(null);
  if (!src || failed === src) return null;
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      unoptimized={unoptimized}
      preload={preload}
      onError={() => setFailed(src)}
      className={`object-cover ${className}`}
    />
  );
}
