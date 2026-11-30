import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import sitemap from './sitemap';
import robots from './robots';
import { readSlugs } from '../lib/strapi';

vi.mock('../lib/strapi', () => ({ readSlugs: vi.fn(), readBySlug: vi.fn() }));
const list = vi.mocked(readSlugs);

beforeEach(() => {
  vi.stubEnv('SITE_URL', 'https://l-aur-a.art');
  list.mockReset();
});

afterEach(() => vi.unstubAllEnvs());

const STATIC_COUNT = 8 * 2;

it('lists only the static pages, in both languages, when Strapi is unreachable', async () => {
  list.mockResolvedValue({ ok: false });
  const urls = await sitemap();
  expect(urls).toHaveLength(STATIC_COUNT);
  expect(urls.map((u) => u.url)).toContain('https://l-aur-a.art/');
  expect(urls.map((u) => u.url)).toContain('https://l-aur-a.art/en/workshops');
  expect(urls.find((u) => u.url === 'https://l-aur-a.art/bijuterii')?.alternates?.languages).toEqual({
    ro: 'https://l-aur-a.art/bijuterii',
    en: 'https://l-aur-a.art/en/jewelry',
    'x-default': 'https://l-aur-a.art/bijuterii',
  });
});

it('lists each entry in the languages it exists in, skipping empty slugs', async () => {
  list.mockImplementation(async (collection, locale) => {
    if (collection !== 'jewelry-pieces') return { ok: true, data: [] };
    return locale === 'ro'
      ? { ok: true, data: [{ slug: 'inel', documentId: 'd-inel', updatedAt: '2026-05-01T10:00:00.000Z' }, { slug: '', documentId: 'd-x' }] }
      : { ok: true, data: [{ slug: 'inel', documentId: 'd-inel', updatedAt: '2026-06-01T10:00:00.000Z' }, { slug: 'old-ring', documentId: 'd-old' }] };
  });
  const urls = await sitemap();
  const entries = urls.slice(STATIC_COUNT);
  expect(entries.map((u) => u.url)).toEqual([
    'https://l-aur-a.art/bijuterii/inel',
    'https://l-aur-a.art/en/jewelry/inel',
    'https://l-aur-a.art/en/jewelry/old-ring',
  ]);
  // English only: one alternate, no x-default.
  expect(entries[2].alternates?.languages).toEqual({ en: 'https://l-aur-a.art/en/jewelry/old-ring' });
  expect(entries[0].alternates?.languages).toMatchObject({ 'x-default': 'https://l-aur-a.art/bijuterii/inel' });
  // Each language's own last change, when Strapi gives one.
  expect(entries.map((u) => u.lastModified)).toEqual(['2026-05-01T10:00:00.000Z', '2026-06-01T10:00:00.000Z', undefined]);
});

it('lists two documents sharing a slug as separate pages, not as translations of each other', async () => {
  list.mockImplementation(async (collection, locale) => {
    if (collection !== 'exhibitions') return { ok: true, data: [] };
    return { ok: true, data: [{ slug: 'lumina', documentId: locale === 'ro' ? 'A' : 'B' }] };
  });
  const entries = (await sitemap()).slice(STATIC_COUNT);
  expect(entries.map((u) => u.url)).toEqual(['https://l-aur-a.art/expozitii/lumina', 'https://l-aur-a.art/en/exhibitions/lumina']);
  expect(entries[0].alternates?.languages).toEqual({ ro: 'https://l-aur-a.art/expozitii/lumina', 'x-default': 'https://l-aur-a.art/expozitii/lumina' });
  expect(entries[1].alternates?.languages).toEqual({ en: 'https://l-aur-a.art/en/exhibitions/lumina' });
});

it('robots allows everything but the API and points at the sitemap', () => {
  expect(robots()).toEqual({
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: 'https://l-aur-a.art/sitemap.xml',
  });
});
