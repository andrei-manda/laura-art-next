import type { MetadataRoute } from 'next';
import { routing } from '../i18n/routing';
import type { StaticPathname } from '../i18n/routing';
import type { Locale } from '../lib/copy';
import type { EntryPathname } from '../lib/entries';
import { documentGroups, ENTRY_PAGES, slugLocales } from '../lib/entries';
import { absoluteUrl } from '../lib/seo';

/** Regenerated at most every five minutes, like the pages it lists. */
export const revalidate = 300;

/** The pages that exist in every language. */
const STATIC_PAGES: StaticPathname[] = [
  '/', '/jewelry', '/tiaras', '/eco-glass', '/decor', '/workshops', '/exhibitions', '/contact',
];

type Href = StaticPathname | { pathname: EntryPathname; params: { slug: string } };

/**
 * One <url> per language the page exists in, each listing all of them as
 * alternates (plus x-default → Romanian, when there is a Romanian page), and
 * when that language's version last changed, if known.
 */
function entries(href: Href, locales: readonly Locale[], updatedAt: Partial<Record<Locale, string>> = {}): MetadataRoute.Sitemap {
  const languages: Record<string, string> = {};
  for (const code of locales) languages[code] = absoluteUrl(code, href);
  if (languages[routing.defaultLocale]) languages['x-default'] = languages[routing.defaultLocale];
  return locales.map((code) => ({
    url: absoluteUrl(code, href),
    ...(updatedAt[code] ? { lastModified: updatedAt[code] } : {}),
    alternates: { languages },
  }));
}

/**
 * Every page in each language it exists in: the static pages always, and the
 * entries of the six collections as far as Strapi can be read (unreachable →
 * the static pages only; the next regeneration adds the rest).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const urls = STATIC_PAGES.flatMap((path) => entries(path, routing.locales));
  const collections = await Promise.all(ENTRY_PAGES.map(([collection]) => slugLocales(collection)));
  collections.forEach((bySlug, i) => {
    if (!bySlug) return;
    const pathname = ENTRY_PAGES[i][1];
    for (const [slug, rows] of bySlug) {
      // One set of alternates per document: two documents sharing a slug are
      // not translations of each other.
      for (const locales of documentGroups(rows)) {
        const updatedAt = Object.fromEntries(locales.flatMap((code) => (rows[code]?.updatedAt ? [[code, rows[code].updatedAt]] : [])));
        urls.push(...entries({ pathname, params: { slug } }, locales, updatedAt));
      }
    }
  });
  return urls;
}
