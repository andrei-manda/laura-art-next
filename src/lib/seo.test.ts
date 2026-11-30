import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { absoluteImage, excerpt, notIndexed, pageMetadata, siteUrl } from './seo';

beforeEach(() => {
  vi.stubEnv('SITE_URL', 'http://localhost:3000');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

const base = { title: 'Bijuterii', description: 'Inele și cercei.' } as const;

it('pageMetadata gives an absolute canonical and both languages plus x-default (ro)', () => {
  const meta = pageMetadata({ ...base, locale: 'ro', href: '/jewelry' });
  expect(meta.alternates?.canonical).toBe('http://localhost:3000/bijuterii');
  expect(meta.alternates?.languages).toEqual({
    ro: 'http://localhost:3000/bijuterii',
    en: 'http://localhost:3000/en/jewelry',
    'x-default': 'http://localhost:3000/bijuterii',
  });
});

it('pageMetadata lists only the given languages; no x-default without ro', () => {
  const meta = pageMetadata({
    ...base, locale: 'en', href: { pathname: '/jewelry/[slug]', params: { slug: 'ring' } }, locales: ['en'],
  });
  expect(meta.alternates?.canonical).toBe('http://localhost:3000/en/jewelry/ring');
  expect(meta.alternates?.languages).toEqual({ en: 'http://localhost:3000/en/jewelry/ring' });
});

it("pageMetadata titles a page '<title> — L'AUR-A' and the home page with the site title alone", () => {
  expect(pageMetadata({ ...base, locale: 'ro', href: '/jewelry' }).title).toEqual({ absolute: "Bijuterii — L'AUR-A" });
  const home = pageMetadata({ title: "L'AUR-A", description: 'x', locale: 'en', href: '/' });
  expect(home.title).toEqual({ absolute: "L'AUR-A" });
  expect(home.alternates?.canonical).toBe('http://localhost:3000/en');
  expect(home.alternates?.languages).toMatchObject({ ro: 'http://localhost:3000/', 'x-default': 'http://localhost:3000/' });
});

it('pageMetadata fills Open Graph and the Twitter card, with the description and an absolute image', () => {
  const meta = pageMetadata({ ...base, locale: 'en', href: '/jewelry', image: 'https://cms.example.com/uploads/a.jpg' });
  expect(meta.description).toBe('Inele și cercei.');
  expect(meta.openGraph).toMatchObject({
    type: 'website',
    url: 'http://localhost:3000/en/jewelry',
    siteName: "L'AUR-A",
    locale: 'en_GB',
    title: "Bijuterii — L'AUR-A",
    description: 'Inele și cercei.',
    images: [{ url: 'https://cms.example.com/uploads/a.jpg' }],
  });
  expect(meta.twitter).toMatchObject({ card: 'summary_large_image', images: ['https://cms.example.com/uploads/a.jpg'] });
  expect(pageMetadata({ ...base, locale: 'ro', href: '/jewelry' }).openGraph).toMatchObject({ locale: 'ro_RO' });
});

it('pageMetadata never outputs a relative image: a site path goes under SITE_URL, an upload path falls back', () => {
  const band = pageMetadata({ ...base, locale: 'ro', href: '/jewelry', image: '/images/jewelry/band.jpg' });
  expect(band.openGraph).toMatchObject({ images: [{ url: 'http://localhost:3000/images/jewelry/band.jpg' }] });

  // NEXT_PUBLIC_STRAPI_URL unset: mediaUrl gives "/uploads/…", which is not ours to serve.
  const relative = pageMetadata({
    ...base, locale: 'ro', href: '/jewelry', image: '/uploads/a.jpg', fallbackImage: '/images/jewelry/band.jpg',
  });
  expect(relative.openGraph).toMatchObject({ images: [{ url: 'http://localhost:3000/images/jewelry/band.jpg' }] });
  expect(relative.twitter).toMatchObject({ images: ['http://localhost:3000/images/jewelry/band.jpg'] });

  expect(absoluteImage(null, '/images/decor/band.jpg')).toBe('http://localhost:3000/images/decor/band.jpg');
  expect(absoluteImage('/uploads/x.jpg')).toBe('http://localhost:3000/images/home/hero.jpg');
});

it('SITE_URL with a trailing slash still gives clean addresses', () => {
  vi.stubEnv('SITE_URL', 'https://l-aur-a.art/');
  expect(pageMetadata({ ...base, locale: 'ro', href: '/contact' }).alternates?.canonical).toBe('https://l-aur-a.art/contact');
});

it('notIndexed keeps the page out of the index but lets links be followed', () => {
  expect(notIndexed).toEqual({ index: false, follow: true });
});

it('excerpt leaves short text alone and maps null to an empty string', () => {
  expect(excerpt('Un inel mic.')).toBe('Un inel mic.');
  expect(excerpt(null)).toBe('');
  expect(excerpt(undefined)).toBe('');
});

it('excerpt collapses newlines and runs of whitespace', () => {
  expect(excerpt('  Prima linie.\n\nA doua\tlinie.  ')).toBe('Prima linie. A doua linie.');
});

it('excerpt cuts long text at a word boundary, within 155 characters, ending in …', () => {
  const words = 'alamă ciocănită și argint lucrat manual'.split(' ');
  const long = Array.from({ length: 60 }, (_, i) => words[i % words.length]).join(' ');
  const out = excerpt(long);
  expect(out.length).toBeLessThanOrEqual(155);
  expect(out.endsWith('…')).toBe(true);
  const body = out.slice(0, -1);
  // Whole words only: what precedes "…" is a prefix of the text ending where a word ends.
  expect(long.startsWith(body)).toBe(true);
  expect(long[body.length]).toBe(' ');
  expect(body.endsWith(' ')).toBe(false);
});

it('excerpt honours a custom maximum and adds … only when it cuts', () => {
  expect(excerpt('one two three four', 9)).toBe('one two…');
  expect(excerpt('one two', 7)).toBe('one two');
});

it('staticPageMetadata takes the written title and description; an unavailable list keeps its canonical but is noindex', async () => {
  const { staticPageMetadata } = await import('./seo');
  const ok = staticPageMetadata({ locale: 'en', page: 'jewelry', href: '/jewelry', image: '/images/jewelry/band.jpg' });
  expect(ok.title).toEqual({ absolute: "Jewelry — L'AUR-A" });
  expect(ok.description).toMatch(/^Rings, earrings/);
  expect(ok.robots).toBeUndefined();

  const down = staticPageMetadata({ locale: 'en', page: 'jewelry', href: '/jewelry', available: false });
  expect(down.robots).toEqual({ index: false, follow: true });
  expect(down.alternates?.canonical).toBe('http://localhost:3000/en/jewelry');
});

it('unavailableMetadata ("could not load") has a title and noindex, and no canonical, alternates or picture', async () => {
  const { unavailableMetadata } = await import('./seo');
  const meta = unavailableMetadata('Piesa nu poate fi afișată acum');
  expect(meta).toEqual({
    title: { absolute: "Piesa nu poate fi afișată acum — L'AUR-A" },
    robots: { index: false, follow: true },
  });
});

it('every written description fits in 155 characters, and titles are unique per language', async () => {
  const { SEO } = await import('../content/seo');
  for (const locale of ['ro', 'en'] as const) {
    const pages = Object.values(SEO[locale]);
    for (const p of pages) expect(p.description.length).toBeLessThanOrEqual(155);
    expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length);
  }
});

it('siteUrl: on a Vercel production build a loopback SITE_URL gives way to the production address', () => {
  vi.stubEnv('VERCEL_ENV', 'production');
  vi.stubEnv('SITE_URL', 'http://localhost:3000');
  vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'l-aur-a.art');
  expect(siteUrl()).toBe('https://l-aur-a.art');
  vi.unstubAllEnvs();
});

it('pageMetadata gives og:image its width and height when the picture comes with a size', () => {
  const meta = pageMetadata({
    ...base, locale: 'ro', href: '/jewelry', image: { url: 'https://cms.example.com/uploads/large_a.jpg', width: 1000, height: 750 },
  });
  expect(meta.openGraph).toMatchObject({ images: [{ url: 'https://cms.example.com/uploads/large_a.jpg', width: 1000, height: 750 }] });
  expect(meta.twitter).toMatchObject({ images: ['https://cms.example.com/uploads/large_a.jpg'] });
});

it('pageMetadata gives no size when the sized picture is unusable and the fallback stands in', () => {
  const meta = pageMetadata({
    ...base, locale: 'ro', href: '/jewelry', image: { url: '/uploads/large_a.jpg', width: 1000, height: 750 }, fallbackImage: '/images/jewelry/band.jpg',
  });
  expect((meta.openGraph as { images: unknown[] }).images).toEqual([{ url: 'http://localhost:3000/images/jewelry/band.jpg' }]);
});
