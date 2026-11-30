/**
 * What an entry page needs to know beyond its own entry. Server-only (reads Strapi).
 */
import 'server-only';
import { routing } from '../i18n/routing';
import type { AppPathname } from '../i18n/routing';
import type { Locale } from './copy';
import type { Collection } from './strapi';
import { readBySlug, readSlugs } from './strapi';

/** Two rows are one entry (the same document in two languages) only when their documentId matches. */
const sameDocument = (a: string | undefined, b: string | undefined) => Boolean(a) && a === b;

/**
 * The languages an entry exists in: the page's own (the entry was found) plus
 * every other language in which Strapi has the same document under this slug
 * (a different document that happens to share the slug is another entry).
 * One extra cached read per other language, under the collection's tag. A
 * read that fails leaves that language out until the next regeneration,
 * rather than pointing at a page that may not exist.
 */
export async function entryLocales(collection: Collection, slug: string, locale: Locale, documentId: string): Promise<Locale[]> {
  const others = routing.locales.filter((code) => code !== locale);
  const reads = await Promise.all(others.map((code) => readBySlug<{ documentId?: string }>(collection, slug, code)));
  const found = new Set<Locale>([locale]);
  others.forEach((code, i) => {
    const read = reads[i];
    if (read.ok && read.data && sameDocument(read.data.documentId, documentId)) found.add(code);
  });
  return routing.locales.filter((code) => found.has(code));
}

/** The internal path of an entry page (one per collection). */
export type EntryPathname = Extract<AppPathname, `${string}/[slug]`>;

/** Each collection and the internal path of its entries' pages. */
export const ENTRY_PAGES: readonly (readonly [Collection, EntryPathname])[] = [
  ['jewelry-pieces', '/jewelry/[slug]'],
  ['diademe-pieces', '/tiaras/[slug]'],
  ['eco-glass-works', '/eco-glass/[slug]'],
  ['decor-works', '/decor/[slug]'],
  ['workshops', '/workshops/[slug]'],
  ['exhibitions', '/exhibitions/[slug]'],
];

/** Per language, the document a slug belongs to there and when that row last changed. */
export type SlugRows = Partial<Record<Locale, { documentId: string; updatedAt?: string }>>;

/**
 * Which documents each slug of a collection belongs to, per language, in list
 * order (one slug-only read per language, cached under the collection's
 * tag). Entries without a slug have no address and are skipped. `null` when
 * a language could not be read: the caller leaves the collection out rather
 * than guessing.
 */
export async function slugLocales(collection: Collection): Promise<Map<string, SlugRows> | null> {
  const reads = await Promise.all(routing.locales.map((code) => readSlugs(collection, code)));
  const bySlug = new Map<string, SlugRows>();
  for (const [i, read] of reads.entries()) {
    if (!read.ok) return null;
    const code = routing.locales[i];
    for (const { slug, documentId, updatedAt } of read.data) {
      if (!slug) continue;
      const rows = bySlug.get(slug) ?? {};
      rows[code] = updatedAt ? { documentId, updatedAt } : { documentId };
      bySlug.set(slug, rows);
    }
  }
  return bySlug;
}

/**
 * The slug's entries: the languages of each document it belongs to, grouped
 * (one group when every language has the same document; one per document
 * when different documents share the slug), in language order.
 */
export function documentGroups(rows: SlugRows): Locale[][] {
  const groups: Locale[][] = [];
  for (const code of routing.locales) {
    const row = rows[code];
    if (!row) continue;
    const group = groups.find((g) => sameDocument(rows[g[0]]!.documentId, row.documentId));
    if (group) group.push(code);
    else groups.push([code]);
  }
  return groups;
}

/**
 * The languages of the entry a slug addresses, seen from `locale`: the
 * languages of its document there. A slug with no entry in `locale` (its page
 * there is a 404) gets every language it has an entry in.
 */
export function slugLocalesFrom(rows: SlugRows, locale: Locale): Locale[] {
  const groups = documentGroups(rows);
  return groups.find((g) => g.includes(locale)) ?? groups.flat();
}

/**
 * For the language switch: per entry page, the entries that do NOT exist in
 * every language, with the languages they do exist in, as seen from the
 * page's language `locale` (`{ '/jewelry/[slug]': { 'signet-ring': ['en'] } }`). An
 * entry page missing from the map could not be read: the switch then waits
 * for the page itself to say (AvailableLocales).
 */
export type EntryLocalesMap = Partial<Record<EntryPathname, Record<string, Locale[]>>>;

export async function oneLanguageEntries(locale: Locale): Promise<EntryLocalesMap> {
  const collections = await Promise.all(ENTRY_PAGES.map(([collection]) => slugLocales(collection)));
  // Built with Object.fromEntries: every key, even "__proto__", becomes an own
  // property (an assignment would set the prototype instead). The objects stay
  // plain, as React requires for client props; readers use Object.hasOwn.
  return Object.fromEntries(
    collections.flatMap((bySlug, i) => {
      if (!bySlug) return [];
      const partial = Object.fromEntries(
        [...bySlug]
          .map(([slug, rows]) => [slug, slugLocalesFrom(rows, locale)] as const)
          .filter(([, locales]) => locales.length < routing.locales.length),
      );
      return [[ENTRY_PAGES[i][1], partial]];
    }),
  ) as EntryLocalesMap;
}
