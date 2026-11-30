import { beforeEach, describe, expect, it, vi } from 'vitest';
import { COLLECTIONS, loadPiece, pieceMetadata, pieceStaticParams } from './pieces';
import { readBySlug, readList, readSlugs } from './strapi';

vi.mock('./strapi', () => ({ readList: vi.fn(), readBySlug: vi.fn(), readSlugs: vi.fn() }));

const list = vi.mocked(readList);
const bySlug = vi.mocked(readBySlug);
const slugs = vi.mocked(readSlugs);

const piece = (id: number, slug: string, category = 'rings') => ({ id, documentId: `d${id}`, slug, title: `P${id}`, category, sortOrder: id });

/** What `notFound()` throws: Next turns it into the 404 page with a 404 status. */
const NOT_FOUND = expect.objectContaining({ digest: expect.stringContaining('404') });

beforeEach(() => {
  list.mockReset();
  bySlug.mockReset();
  slugs.mockReset();
});

describe('COLLECTIONS', () => {
  it('ties each route to its Strapi collection and list address', () => {
    expect(COLLECTIONS.jewelry).toMatchObject({ collection: 'jewelry-pieces', listPath: '/jewelry', detailPath: '/jewelry/[slug]', accent: 'gold' });
    expect(COLLECTIONS.tiaras).toMatchObject({ collection: 'diademe-pieces', listPath: '/tiaras', detailPath: '/tiaras/[slug]', accent: 'rose' });
    expect(COLLECTIONS['eco-glass']).toMatchObject({ collection: 'eco-glass-works', listPath: '/eco-glass', detailPath: '/eco-glass/[slug]', accent: 'teal' });
    expect(COLLECTIONS.decor).toMatchObject({ collection: 'decor-works', listPath: '/decor', detailPath: '/decor/[slug]', accent: 'green' });
    for (const c of Object.values(COLLECTIONS)) expect(c.bandImage).toMatch(/^\/images\/.+band\.jpg$/);
  });
});

describe('pieceStaticParams', () => {
  it("returns the language's slugs, skipping empty ones", async () => {
    slugs.mockResolvedValue({ ok: true, data: [{ slug: 'a', documentId: 'da' }, { slug: '', documentId: 'db' }, { slug: 'c', documentId: 'dc' }] });
    await expect(pieceStaticParams('tiaras', 'en')).resolves.toEqual([{ slug: 'a' }, { slug: 'c' }]);
    // Slugs only: no full list with media for the static params.
    expect(slugs).toHaveBeenCalledWith('diademe-pieces', 'en');
    expect(list).not.toHaveBeenCalled();
  });

  it('returns nothing when Strapi is unreachable, leaving every page to on-demand generation', async () => {
    slugs.mockResolvedValue({ ok: false });
    await expect(pieceStaticParams('jewelry', 'ro')).resolves.toEqual([]);
  });

  it('returns nothing for an unknown locale', async () => {
    await expect(pieceStaticParams('jewelry', 'de')).resolves.toEqual([]);
    expect(list).not.toHaveBeenCalled();
    expect(slugs).not.toHaveBeenCalled();
  });
});

describe('loadPiece', () => {
  it('reads the piece by slug in the page language, and its related pieces', async () => {
    const current = piece(2, 'b');
    bySlug.mockResolvedValue({ ok: true, data: current });
    list.mockResolvedValue({ ok: true, data: [piece(1, 'a'), current, piece(3, 'c', 'earrings')] });
    const result = await loadPiece('jewelry', { locale: 'en', slug: 'b' });
    expect(bySlug).toHaveBeenCalledWith('jewelry-pieces', 'b', 'en');
    expect(list).toHaveBeenCalledWith('jewelry-pieces', 'en');
    expect(result.piece).toEqual(current);
    expect(result.related.map((p) => p.id)).toEqual([1]);
  });

  it('is a 404 when Strapi has no such entry in that language', async () => {
    bySlug.mockResolvedValue({ ok: true, data: null });
    await expect(loadPiece('jewelry', { locale: 'en', slug: 'inel-sigiliu-cu-onix' })).rejects.toEqual(NOT_FOUND);
  });

  it('is a 404 for an unknown locale, without asking Strapi', async () => {
    await expect(loadPiece('decor', { locale: 'de', slug: 'x' })).rejects.toEqual(NOT_FOUND);
    expect(bySlug).not.toHaveBeenCalled();
  });

  it('gives the "could not load" state, not a 404, when Strapi could not be asked', async () => {
    bySlug.mockResolvedValue({ ok: false });
    await expect(loadPiece('eco-glass', { locale: 'ro', slug: 'vasul-laguna' })).resolves.toEqual({ piece: null, related: [], locales: [], jsonLd: [] });
  });

  it('keeps the piece when only the related list could not be read', async () => {
    const current = piece(1, 'a');
    bySlug.mockResolvedValue({ ok: true, data: current });
    list.mockResolvedValue({ ok: false });
    await expect(loadPiece('jewelry', { locale: 'ro', slug: 'a' })).resolves.toMatchObject({ piece: current, related: [] });
  });

  it('trims the media handed to the browser to the fields it uses', async () => {
    const heavy = { id: 9, url: '/uploads/a.jpg', mime: 'image/jpeg', width: 10, height: 10, alternativeText: 'A', formats: { small: {} }, hash: 'x', provider: 'local' };
    const current = { ...piece(1, 'a'), photo: heavy, gallery: [heavy] };
    bySlug.mockResolvedValue({ ok: true, data: current });
    list.mockResolvedValue({ ok: true, data: [current, { ...piece(2, 'b'), photo: heavy }] });
    const result = await loadPiece('jewelry', { locale: 'ro', slug: 'a' });
    const slim = { id: 9, url: '/uploads/a.jpg', mime: 'image/jpeg', width: 10, height: 10, alternativeText: 'A' };
    expect(result.piece?.photo).toEqual(slim);
    expect(result.piece?.gallery).toEqual([slim]);
    expect(result.related[0].photo).toEqual(slim);
  });

  it('knows the languages the piece exists in, from a read of the same slug in the other language', async () => {
    bySlug.mockImplementation(async (_c, slug, locale) => ({ ok: true, data: locale === 'ro' ? piece(1, slug) : null }));
    list.mockResolvedValue({ ok: true, data: [] });
    const result = await loadPiece('jewelry', { locale: 'ro', slug: 'a' });
    expect(bySlug).toHaveBeenCalledWith('jewelry-pieces', 'a', 'en');
    expect(result.locales).toEqual(['ro']);
  });

  it('describes the piece for search engines: breadcrumb and product, with absolute addresses', async () => {
    vi.stubEnv('SITE_URL', 'http://localhost:3000');
    bySlug.mockResolvedValue({ ok: true, data: piece(1, 'a') });
    list.mockResolvedValue({ ok: true, data: [] });
    const { jsonLd } = await loadPiece('jewelry', { locale: 'en', slug: 'a' });
    expect(jsonLd.map((o) => o['@type'])).toEqual(['BreadcrumbList', 'Product']);
    expect(jsonLd[1]).toMatchObject({ url: 'http://localhost:3000/en/jewelry/a' });
    // No photo of its own: no image in the product (the band image is for previews only).
    expect(jsonLd[1]).not.toHaveProperty('image');
    vi.unstubAllEnvs();
  });

  it("gives the product the piece's own photo when it has one", async () => {
    vi.stubEnv('NEXT_PUBLIC_STRAPI_URL', 'https://cms.example.com');
    bySlug.mockResolvedValue({ ok: true, data: { ...piece(1, 'a'), photo: { id: 1, url: '/uploads/a.jpg' } } });
    list.mockResolvedValue({ ok: true, data: [] });
    const { jsonLd } = await loadPiece('jewelry', { locale: 'en', slug: 'a' });
    expect(jsonLd[1]).toMatchObject({ image: ['https://cms.example.com/uploads/a.jpg'] });
    vi.unstubAllEnvs();
  });
});

describe('pieceMetadata', () => {
  beforeEach(() => {
    vi.stubEnv('SITE_URL', 'http://localhost:3000');
    vi.stubEnv('NEXT_PUBLIC_STRAPI_URL', 'https://cms.example.com');
  });

  it("uses the piece's title, description and photo, with alternates for the languages it exists in", async () => {
    const ring = { ...piece(1, 'inel'), title: 'Inel sigiliu', description: 'Alamă\nși onix.', photo: { id: 1, url: '/uploads/r.jpg' } };
    bySlug.mockResolvedValue({ ok: true, data: ring });
    const meta = await pieceMetadata('jewelry', { locale: 'ro', slug: 'inel' });
    expect(meta.title).toEqual({ absolute: "Inel sigiliu — L'AUR-A" });
    expect(meta.description).toBe('Alamă și onix.');
    expect(meta.alternates).toEqual({
      canonical: 'http://localhost:3000/bijuterii/inel',
      languages: {
        ro: 'http://localhost:3000/bijuterii/inel',
        en: 'http://localhost:3000/en/jewelry/inel',
        'x-default': 'http://localhost:3000/bijuterii/inel',
      },
    });
    expect(meta.openGraph).toMatchObject({ images: [{ url: 'https://cms.example.com/uploads/r.jpg' }] });
  });

  it('lists only English for an English-only piece, and falls back to the collection text and band image', async () => {
    bySlug.mockImplementation(async (_c, slug, locale) => ({ ok: true, data: locale === 'en' ? piece(1, slug) : null }));
    const meta = await pieceMetadata('decor', { locale: 'en', slug: 'lamp' });
    expect(meta.alternates?.languages).toEqual({ en: 'http://localhost:3000/en/decor/lamp' });
    expect(meta.description).toMatch(/^Décor made for daily use/);
    expect(meta.openGraph).toMatchObject({ images: [{ url: 'http://localhost:3000/images/decor/band.jpg' }] });
  });

  it('"could not load": the not-loaded heading as title, noindex, and no canonical, alternates or picture', async () => {
    bySlug.mockResolvedValue({ ok: false });
    const meta = await pieceMetadata('jewelry', { locale: 'ro', slug: 'inel' });
    expect(meta).toEqual({
      title: { absolute: "Piesa nu poate fi afișată acum — L'AUR-A" },
      robots: { index: false, follow: true },
    });
  });

  it('gives the 404 title (and no address or picture) when there is no such piece; the page answers 404', async () => {
    bySlug.mockResolvedValue({ ok: true, data: null });
    await expect(pieceMetadata('jewelry', { locale: 'en', slug: 'x' })).resolves.toEqual({
      title: { absolute: "Page not found — L'AUR-A" },
    });
  });
});

describe('share-preview size', () => {
  it("uses the photo's large format, with its size, for og:image and the product's image", async () => {
    vi.stubEnv('SITE_URL', 'http://localhost:3000');
    vi.stubEnv('NEXT_PUBLIC_STRAPI_URL', 'https://cms.example.com');
    const photo = {
      id: 1, url: '/uploads/r.jpg', width: 4000, height: 3000,
      formats: { large: { url: '/uploads/large_r.jpg', width: 1000, height: 750 }, medium: { url: '/uploads/medium_r.jpg', width: 750, height: 563 } },
    };
    bySlug.mockResolvedValue({ ok: true, data: { ...piece(1, 'inel'), photo } });
    list.mockResolvedValue({ ok: true, data: [] });

    const meta = await pieceMetadata('jewelry', { locale: 'ro', slug: 'inel' });
    expect((meta.openGraph as { images: unknown[] }).images).toEqual([
      { url: 'https://cms.example.com/uploads/large_r.jpg', width: 1000, height: 750 },
    ]);
    const loaded = await loadPiece('jewelry', { locale: 'ro', slug: 'inel' });
    expect(loaded.jsonLd[1]).toMatchObject({ image: ['https://cms.example.com/uploads/large_r.jpg'] });
    // The page's own photo reaches the browser without the formats.
    expect(loaded.piece!.photo).not.toHaveProperty('formats');
    vi.unstubAllEnvs();
  });
});
