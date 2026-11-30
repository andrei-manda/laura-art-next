/**
 * What search engines and link previews read about a page: title,
 * description, canonical address, language alternates, Open Graph and the
 * Twitter card. Pure: everything comes from the arguments and `SITE_URL`, so
 * pages stay statically generated.
 */
import type { Metadata } from 'next';
import { routing } from '../i18n/routing';
import type { Href } from '../i18n/navigation';
import { getPathname } from '../i18n/navigation';
import type { Locale } from './copy';
import type { SeoPage } from '../content/seo';
import { DEFAULT_IMAGE, SEO, SITE_NAME } from '../content/seo';
import type { ImagePath } from '../content/types';
import { SITE } from '../content/site';
import { UI } from '../content/ui';
import { siteUrlFrom } from './env';
import type { SizedImage } from './media';

/** The language and region Open Graph expects. */
const OG_LOCALE: Record<Locale, string> = { ro: 'ro_RO', en: 'en_GB' };

/**
 * The public address of the site, without a trailing slash (see siteUrlFrom:
 * localhost in development, never localhost in a Vercel production build).
 */
export function siteUrl(): string {
  return siteUrlFrom(process.env);
}

/** The absolute public address of an internal path in one language ("/jewelry" → ".../en/jewelry"). */
export function absoluteUrl(locale: Locale, href: Href): string {
  return `${siteUrl()}${getPathname({ href, locale })}`;
}

const isAbsolute = (url: string) => /^https?:\/\//.test(url);
/** One of the site's own public files (`public/images/…`). */
const isSiteImage = (url: string) => url.startsWith('/images/');

/**
 * An image address fit for og:image and JSON-LD: always absolute. Absolute
 * URLs pass; the site's own `/images/…` files go under SITE_URL. Anything else
 * (e.g. "/uploads/…" when NEXT_PUBLIC_STRAPI_URL is unset, which this host
 * does not serve) gives way to the fallback, then to the site-wide picture.
 */
export function absoluteImage(image?: string | null, fallback?: ImagePath | null): string {
  for (const candidate of [image, fallback, DEFAULT_IMAGE]) {
    if (!candidate) continue;
    if (isAbsolute(candidate)) return candidate;
    if (isSiteImage(candidate)) return `${siteUrl()}${candidate}`;
  }
  return `${siteUrl()}${DEFAULT_IMAGE}`;
}

/** `robots` for a page that must stay out of the index (e.g. "could not load"), whose links may still be followed. */
export const notIndexed = { index: false, follow: true } as const;

/**
 * What every page shares: the base for relative metadata URLs, the title
 * template (a page that sets only a title gets " — L'AUR-A"), and the round
 * logo as favicon, as on the old site.
 */
export function siteMetadata(): Metadata {
  return {
    metadataBase: new URL(siteUrl()),
    title: { template: `%s — ${SITE_NAME}`, default: SITE_NAME },
    applicationName: SITE_NAME,
    icons: { icon: SITE.logo },
  };
}

/**
 * "<title> — L'AUR-A". A title that already is, or starts with, the site name
 * (the home page's: "L'AUR-A — …") stays as it is.
 */
export function fullTitle(title: string): string {
  return title === SITE_NAME || title.startsWith(`${SITE_NAME} — `) ? title : `${title} — ${SITE_NAME}`;
}

export interface PageMetadataInput {
  locale: Locale;
  /** The page's internal path (`/jewelry`, or `{ pathname: '/jewelry/[slug]', params }`). */
  href: Href;
  /** The page's own title, without the site name. */
  title: string;
  description: string;
  /**
   * The preview picture: an absolute URL or a `/images/…` path, or a sized
   * image (see previewImage), whose width and height then go into og:image.
   */
  image?: string | SizedImage | null;
  /** Used when `image` is missing or not usable (the collection's band image). */
  fallbackImage?: ImagePath | null;
  /** The languages the page exists in (default: all). Only these get an alternate. */
  locales?: readonly Locale[];
}

/**
 * The full metadata of one page in one language. The canonical is the page's
 * own address; the alternates list each language it exists in, plus
 * `x-default` → the Romanian address when there is one.
 */
export function pageMetadata({
  locale, href, title, description, image, fallbackImage, locales = routing.locales,
}: PageMetadataInput): Metadata {
  const canonical = absoluteUrl(locale, href);
  const languages: Record<string, string> = {};
  for (const code of routing.locales) {
    if (locales.includes(code)) languages[code] = absoluteUrl(code, href);
  }
  if (languages[routing.defaultLocale]) languages['x-default'] = languages[routing.defaultLocale];

  const fullTitleText = fullTitle(title);
  const sized = typeof image === 'string' ? null : image;
  const picture = absoluteImage(typeof image === 'string' ? image : image?.url, fallbackImage);
  // The size belongs to the given picture only, not to a fallback standing in for it.
  const ogImage = sized && picture === sized.url
    ? { url: picture, ...(sized.width ? { width: sized.width } : {}), ...(sized.height ? { height: sized.height } : {}) }
    : { url: picture };
  return {
    title: { absolute: fullTitleText },
    description,
    alternates: { canonical, languages },
    openGraph: {
      type: 'website',
      url: canonical,
      siteName: SITE_NAME,
      locale: OG_LOCALE[locale],
      title: fullTitleText,
      description,
      images: [ogImage],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitleText,
      description,
      images: [picture],
    },
  };
}

/**
 * A page whose title and description are written in content/seo (home, the
 * list pages, contact). `available: false` — its entries could not be read,
 * so it shows "could not load": it keeps its canonical but stays out of the
 * index until a regeneration succeeds.
 */
export function staticPageMetadata({
  locale, page, href, image, available = true,
}: { locale: Locale; page: SeoPage; href: Href; image?: ImagePath | null; available?: boolean }): Metadata {
  const { title, description } = SEO[locale][page];
  const meta = pageMetadata({ locale, href, title, description, image });
  return available ? meta : { ...meta, robots: notIndexed };
}

/**
 * A page that could not be built from Strapi ("could not load", status 200):
 * a title, kept out of the index, and nothing that names an address or a
 * picture (no canonical, alternates or preview).
 */
export function unavailableMetadata(title: string): Metadata {
  return { title: { absolute: fullTitle(title) }, robots: notIndexed };
}

/**
 * The 404 page's title in one language (Next adds `noindex` to every 404).
 * Used by [locale]/not-found (the head of an unknown entry's 404 response)
 * and by entry pages' metadata when their entry does not exist.
 */
export function notFoundMetadata(locale: Locale): Metadata {
  return { title: { absolute: fullTitle(UI[locale].notFound.title) } };
}

/**
 * Text for a description: whitespace collapsed, at most `max` characters, cut
 * at a word boundary with "…" added only when something was cut.
 */
export function excerpt(text: string | null | undefined, max = 155): string {
  const flat = (text ?? '').replace(/\s+/g, ' ').trim();
  const chars = Array.from(flat);
  if (chars.length <= max) return flat;
  // Room for the ellipsis.
  const head = chars.slice(0, max - 1);
  const nextIsSpace = chars[max - 1] === ' ';
  let cut = head.join('');
  if (!nextIsSpace) {
    const lastSpace = cut.lastIndexOf(' ');
    if (lastSpace > 0) cut = cut.slice(0, lastSpace);
  }
  return `${cut.replace(/[\s,;:.–—-]+$/u, '')}…`;
}
