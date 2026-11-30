import { beforeEach, expect, it, vi } from 'vitest';
import { entryLocales, oneLanguageEntries, slugLocales } from './entries';
import { readBySlug, readSlugs } from './strapi';
import type { Collection, SlugEntry } from './strapi';
import type { Locale } from './copy';

vi.mock('./strapi', () => ({ readSlugs: vi.fn(), readBySlug: vi.fn() }));
const slugs = vi.mocked(readSlugs);
const bySlug = vi.mocked(readBySlug);

/**
 * Per collection and language, the slugs Strapi lists ("slug", or "slug@documentId"
 * for an explicit document; by default one document per slug); a missing
 * collection answers `{ ok: false }`.
 */
function strapi(data: Partial<Record<Collection, Record<Locale, string[]>>>) {
  slugs.mockImplementation(async (collection, locale) => {
    const lists = data[collection];
    if (!lists) return { ok: false };
    return {
      ok: true,
      data: lists[locale].map((row): SlugEntry => {
        const [slug, documentId = `doc-${slug}`] = row.split('@');
        return { slug, documentId };
      }),
    };
  });
}

const empty = { ro: [], en: [] };

beforeEach(() => {
  slugs.mockReset();
  bySlug.mockReset();
});

it('keeps one-language entries with their language and leaves out entries in both', async () => {
  strapi({
    'jewelry-pieces': { ro: ['verigheta', 'inel-sigiliu', ''], en: ['verigheta', 'signet-ring'] },
    'diademe-pieces': empty, 'eco-glass-works': empty, 'decor-works': empty, workshops: empty, exhibitions: empty,
  });
  const map = await oneLanguageEntries('ro');
  expect(map['/jewelry/[slug]']).toEqual({ 'inel-sigiliu': ['ro'], 'signet-ring': ['en'] });
  // A collection read fine with nothing one-language: present and empty ("all in both").
  expect(map['/tiaras/[slug]']).toEqual({});
});

it('leaves a collection that could not be read out of the map, without throwing', async () => {
  strapi({ 'jewelry-pieces': { ro: ['inel'], en: [] } });
  const map = await oneLanguageEntries('ro');
  expect(Object.keys(map)).toEqual(['/jewelry/[slug]']);
  expect(map['/jewelry/[slug]']).toEqual({ inel: ['ro'] });
});

it('stores a slug named "__proto__" as an own key, not as the prototype', async () => {
  strapi({ 'jewelry-pieces': { ro: ['__proto__', 'constructor'], en: [] } });
  const jewelry = (await oneLanguageEntries('ro'))['/jewelry/[slug]']!;
  expect(Object.getPrototypeOf(jewelry)).toBe(Object.prototype);
  expect(Object.hasOwn(jewelry, '__proto__')).toBe(true);
  expect(Object.hasOwn(jewelry, 'constructor')).toBe(true);
  expect(Object.keys(jewelry)).toEqual(['__proto__', 'constructor']);
});

const others = { 'diademe-pieces': empty, 'eco-glass-works': empty, 'decor-works': empty, workshops: empty, exhibitions: empty };

it('does not join two different documents that share a slug, one per language', async () => {
  strapi({ 'jewelry-pieces': { ro: ['lumina@A', 'inel@C'], en: ['lumina@B', 'inel@C'] }, ...others });
  // Seen from each language, "lumina" exists only there; "inel" (one document) in both.
  expect((await oneLanguageEntries('ro'))['/jewelry/[slug]']).toEqual({ lumina: ['ro'] });
  expect((await oneLanguageEntries('en'))['/jewelry/[slug]']).toEqual({ lumina: ['en'] });
});

it('slugLocales keeps each language\'s document per slug', async () => {
  strapi({ 'jewelry-pieces': { ro: ['lumina@A', 'inel@C'], en: ['lumina@B'] } });
  const map = await slugLocales('jewelry-pieces');
  expect(map!.get('lumina')).toEqual({ ro: { documentId: 'A' }, en: { documentId: 'B' } });
  expect(map!.get('inel')).toEqual({ ro: { documentId: 'C' } });
});

it('entryLocales counts another language only when it holds the same document', async () => {
  bySlug.mockImplementation(async (_collection, slug, locale) => ({
    ok: true,
    data: locale === 'en' ? { slug, documentId: slug === 'lumina' ? 'B' : 'A' } : null,
  }));
  await expect(entryLocales('exhibitions', 'lumina', 'ro', 'A')).resolves.toEqual(['ro']);
  await expect(entryLocales('exhibitions', 'inel', 'ro', 'A')).resolves.toEqual(['ro', 'en']);
});
