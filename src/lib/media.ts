import type { Media, MediaFormat } from './types';

/**
 * Absolute URL of a Strapi upload; already-absolute URLs (CDN) pass through.
 * Relative `/uploads/…` paths always get Strapi's public address
 * (`NEXT_PUBLIC_STRAPI_URL`), on the server and in the browser alike: client
 * components must hydrate with the same src they rendered, and these URLs end
 * up in og:image, JSON-LD and the sitemap. `STRAPI_URL` is for data reads only.
 */
export function mediaUrl(media?: Media | MediaFormat | null): string | null {
  if (!media?.url) return null;
  if (/^https?:\/\//.test(media.url)) return media.url;
  const origin = (process.env.NEXT_PUBLIC_STRAPI_URL ?? '').replace(/\/+$/, '');
  return `${origin}${media.url}`;
}

/** An image address with its size, when known. */
export interface SizedImage {
  url: string;
  width?: number;
  height?: number;
}

/**
 * The picture for a link preview (og:image) or structured data: Strapi's
 * `large` copy, else `medium`, else the original upload (an image smaller than
 * those has no copies), as an absolute URL with its size when known. Server
 * side only: `formats` never reach client components (see slimMedia).
 */
export function previewImage(media?: Media | null): SizedImage | null {
  if (!media?.url) return null;
  const formats = media.formats;
  const chosen = (formats?.large?.url && formats.large) || (formats?.medium?.url && formats.medium) || media;
  const url = mediaUrl(chosen)!;
  return {
    url,
    ...(chosen.width ? { width: chosen.width } : {}),
    ...(chosen.height ? { height: chosen.height } : {}),
  };
}

/** Only the media fields client components use; Strapi media carry much more at runtime. */
export function slimMedia<M extends Media>(m: M): M {
  const { id, url, alternativeText, mime, width, height } = m;
  return { id, url, alternativeText, mime, width, height } as M;
}

/**
 * An entry with its `photo` and `gallery` trimmed to what client components
 * use (they reach the browser in the page's payload).
 */
export function slimPhotos<T extends { photo?: Media | null; gallery?: Media[] | null }>(entry: T): T {
  return {
    ...entry,
    photo: entry.photo ? slimMedia(entry.photo) : entry.photo,
    gallery: entry.gallery ? entry.gallery.map((g) => slimMedia(g)) : entry.gallery,
  };
}
