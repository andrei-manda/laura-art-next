import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import WorkshopPage, { generateMetadata, generateStaticParams } from './page';
import { readBySlug, readList } from '../../../../lib/strapi';
import type { Workshop } from '../../../../lib/types';
import type { Locale } from '../../../../lib/copy';
import { imageSource, renderWithIntl } from '../../../../test-utils';

vi.mock('../../../../lib/strapi', () => ({ readBySlug: vi.fn(), readList: vi.fn() }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
  useParams: () => ({ locale: 'ro' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

const bySlug = vi.mocked(readBySlug);
const list = vi.mocked(readList);

const past: Workshop = {
  id: 9, documentId: 'w9', slug: 'vitraliu-de-toamna', title: 'Vitraliu de toamnă',
  description: 'O zi la banc, cu sticlă colorată.',
  details: 'Am lucrat opt panouri.\nToată lumea a plecat cu unul acasă.',
  workshopStatus: 'past',
  media: [
    { id: 1, url: '/uploads/a.jpg', alternativeText: 'Panou albastru', mime: 'image/jpeg' },
    { id: 2, url: '/uploads/b.jpg', alternativeText: null, mime: 'image/jpeg' },
    { id: 3, url: '/uploads/c.mp4', alternativeText: null, mime: 'video/mp4' },
  ],
  sessions: [], type: { documentId: 't1', name: 'Vitraliu' },
  sortOrder: 1, createdAt: '2031-01-02T00:00:00.000Z',
};

const props = (slug: string, locale: Locale = 'ro') =>
  ({ params: Promise.resolve({ locale, slug }) }) as PageProps<'/[locale]/workshops/[slug]'>;

async function renderAt(slug: string, locale: Locale = 'ro') {
  return renderWithIntl(await WorkshopPage(props(slug, locale)), locale);
}

const NOT_FOUND = expect.objectContaining({ digest: expect.stringContaining('NEXT_HTTP_ERROR_FALLBACK;404') });
const redirectTo = (url: string) => expect.objectContaining({ digest: `NEXT_REDIRECT;replace;${url};308;` });

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_STRAPI_URL', 'http://cms.test');
  bySlug.mockReset();
  list.mockReset();
});

afterEach(() => vi.unstubAllEnvs());

it('shows a finished workshop with its text, photos and clips', async () => {
  bySlug.mockResolvedValue({ ok: true, data: past });
  const { container } = await renderAt('vitraliu-de-toamna');

  expect(bySlug).toHaveBeenCalledWith('workshops', 'vitraliu-de-toamna', 'ro');
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(screen.getByRole('heading', { level: 1, name: 'Vitraliu de toamnă' })).toBeInTheDocument();
  // Breadcrumb: the levels above this page are links, the type is plain text.
  const crumbs = screen.getByRole('navigation', { name: 'Navigare' });
  expect(crumbs).toHaveTextContent('WORKSHOP·TRECUT·VITRALIU');
  expect(within(crumbs).getByRole('link', { name: 'WORKSHOP' })).toHaveAttribute('href', '/workshopuri');
  expect(within(crumbs).getByRole('link', { name: 'TRECUT' })).toHaveAttribute('href', '/workshopuri#trecute');
  expect(screen.queryByText(/TOATE WORKSHOPURILE/)).toBeNull();
  // The sales description belongs to upcoming dates; a finished workshop shows its details.
  expect(screen.queryByText('O zi la banc, cu sticlă colorată.')).toBeNull();
  expect(screen.getByText(/Am lucrat opt panouri\./)).toHaveTextContent('Am lucrat opt panouri. Toată lumea a plecat cu unul acasă.');
  expect(imageSource(screen.getByAltText('Panou albastru'))).toBe('http://cms.test/uploads/a.jpg');
  expect(screen.getAllByRole('button', { name: /Vezi fotografia/ })).toHaveLength(2);
  expect(container.querySelector('video')).toHaveAttribute('src', 'http://cms.test/uploads/c.mp4');
  expect(screen.getByText('GALERIE — 03 FOTOGRAFII ȘI CLIPURI')).toBeInTheDocument();
  // A finished workshop does not send people to sign up.
  expect(screen.queryByText(/Date și înscriere/)).toBeNull();
  expect(screen.getByRole('link', { name: '← Înapoi la workshopuri' })).toHaveAttribute('href', '/workshopuri');
});

it('opens a photo in the lightbox', async () => {
  bySlug.mockResolvedValue({ ok: true, data: past });
  await renderAt('vitraliu-de-toamna');
  await userEvent.setup().click(screen.getByRole('button', { name: 'Vezi fotografia 1' }));
  const dialog = screen.getByRole('dialog', { name: 'Vitraliu de toamnă' });
  expect(within(dialog).getByText('1 / 2')).toBeInTheDocument();
  expect(within(dialog).getByText('Panou albastru')).toBeInTheDocument();
});

it('points an upcoming workshop back to the sign-up list', async () => {
  bySlug.mockResolvedValue({ ok: true, data: { ...past, workshopStatus: 'upcoming' } });
  await renderAt('vitraliu-de-toamna');
  expect(screen.getByRole('link', { name: /Date și înscriere/ })).toHaveAttribute('href', '/workshopuri');
  const crumbs = screen.getByRole('navigation', { name: 'Navigare' });
  expect(crumbs).toHaveTextContent('WORKSHOP·VITRALIU');
  expect(within(crumbs).queryByRole('link', { name: 'TRECUT' })).toBeNull();
  expect(screen.getByText('O zi la banc, cu sticlă colorată.')).toBeInTheDocument();
});

it('renders in English under /en', async () => {
  bySlug.mockResolvedValue({ ok: true, data: { ...past, title: 'Autumn Stained Glass' } });
  await renderAt('vitraliu-de-toamna', 'en');
  expect(bySlug).toHaveBeenCalledWith('workshops', 'vitraliu-de-toamna', 'en');
  const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' });
  expect(within(crumbs).getByRole('link', { name: 'WORKSHOP' })).toHaveAttribute('href', '/en/workshops');
  expect(within(crumbs).getByRole('link', { name: 'PAST' })).toHaveAttribute('href', '/en/workshops#trecute');
  expect(screen.getByRole('heading', { level: 1, name: 'Autumn Stained Glass' })).toBeInTheDocument();
});

it('is a 404 when the workshop does not exist (in this language)', async () => {
  bySlug.mockResolvedValue({ ok: true, data: null });
  await expect(WorkshopPage(props('nu-exista'))).rejects.toEqual(NOT_FOUND);
});

it('is a 404 for a language the site does not have', async () => {
  await expect(WorkshopPage({ params: Promise.resolve({ locale: 'de', slug: 'x' }) } as PageProps<'/[locale]/workshops/[slug]'>))
    .rejects.toEqual(NOT_FOUND);
  expect(bySlug).not.toHaveBeenCalled();
});

it('sends an old address (by documentId) permanently to the slug address', async () => {
  bySlug.mockResolvedValue({ ok: true, data: past });
  await expect(WorkshopPage(props('w9'))).rejects.toEqual(redirectTo('/workshopuri/vitraliu-de-toamna'));
  await expect(WorkshopPage(props('w9', 'en'))).rejects.toEqual(redirectTo('/en/workshops/vitraliu-de-toamna'));
});

it('still shows an old address for a workshop that has no slug yet', async () => {
  bySlug.mockResolvedValue({ ok: true, data: { ...past, slug: '' } });
  await renderAt('w9');
  expect(screen.getByRole('heading', { level: 1, name: 'Vitraliu de toamnă' })).toBeInTheDocument();
});

it('reports the error, with one h1, when Strapi could not be asked', async () => {
  bySlug.mockResolvedValue({ ok: false });
  await renderAt('vitraliu-de-toamna');
  expect(screen.getByRole('alert')).toHaveTextContent(/nu pot fi încărcate/i);
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(within(screen.getByRole('navigation', { name: 'Navigare' })).getByRole('link', { name: 'WORKSHOP' }))
    .toHaveAttribute('href', '/workshopuri');
});

it('says photos are coming when none were uploaded', async () => {
  bySlug.mockResolvedValue({ ok: true, data: { ...past, media: [] } });
  await renderAt('vitraliu-de-toamna');
  expect(screen.getByText('— FOTOGRAFII ÎN CURÂND —')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Vezi fotografia/ })).toBeNull();
});

it('prerenders every workshop with a slug, and none when Strapi is unreachable', async () => {
  list.mockResolvedValue({ ok: true, data: [past, { ...past, documentId: 'x', slug: '' }, { ...past, slug: 'alt' }] });
  await expect(generateStaticParams({ params: { locale: 'en' } })).resolves.toEqual([{ slug: 'vitraliu-de-toamna' }, { slug: 'alt' }]);
  expect(list).toHaveBeenCalledWith('workshops', 'en');
  list.mockResolvedValue({ ok: false });
  await expect(generateStaticParams({ params: { locale: 'ro' } })).resolves.toEqual([]);
});

const upcoming: Workshop = {
  ...past, id: 10, documentId: 'w10', slug: 'inel-de-argint', title: 'Un inel de argint', workshopStatus: 'upcoming',
  sessions: [
    { date: '2020-01-01', time: '10:00', capacity: 8, spotsLeft: 0 },
    { date: '2099-03-15', time: '10:00', capacity: 8, spotsLeft: 3 },
    { date: '2099-07-15', time: '10:00', capacity: 8, spotsLeft: 3 },
  ],
};

const ldOf = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('script[type="application/ld+json"]')).flatMap((s) => JSON.parse(s.innerHTML));

it('describes an upcoming workshop for search engines: breadcrumb and one event per session still to come', async () => {
  vi.stubEnv('SITE_URL', 'http://localhost:3000');
  bySlug.mockResolvedValue({ ok: true, data: upcoming });
  const { container } = await renderAt('inel-de-argint');
  const ld = ldOf(container);
  expect(ld.map((o) => o['@type'])).toEqual(['BreadcrumbList', 'Event', 'Event']);
  expect(ld[1]).toMatchObject({ startDate: '2099-03-15T10:00:00+02:00', url: 'http://localhost:3000/workshopuri/inel-de-argint' });
  expect(ld[2]).toMatchObject({ startDate: '2099-07-15T10:00:00+03:00' });
});

it('gives a past workshop a breadcrumb but no events', async () => {
  bySlug.mockResolvedValue({ ok: true, data: past });
  const { container } = await renderAt('vitraliu-de-toamna');
  expect(ldOf(container).map((o) => o['@type'])).toEqual(['BreadcrumbList']);
});

it('"could not load": the not-loaded heading, no structured data; metadata noindex without canonical or picture', async () => {
  bySlug.mockResolvedValue({ ok: false });
  const { container } = await renderAt('vitraliu-de-toamna');
  expect(screen.getByRole('heading', { level: 1, name: 'Workshopul nu poate fi afișat acum' })).toBeInTheDocument();
  expect(ldOf(container)).toEqual([]);
  expect(await generateMetadata(props('vitraliu-de-toamna'))).toEqual({
    title: { absolute: "Workshopul nu poate fi afișat acum — L'AUR-A" },
    robots: { index: false, follow: true },
  });
});

it('metadata: the workshop title, its text, its first photo and the languages it exists in', async () => {
  vi.stubEnv('SITE_URL', 'http://localhost:3000');
  bySlug.mockImplementation(async (_c, _slug, locale) => ({ ok: true, data: locale === 'ro' ? past : null }));
  const meta = await generateMetadata(props('vitraliu-de-toamna'));
  expect(meta.title).toEqual({ absolute: "Vitraliu de toamnă — L'AUR-A" });
  expect(meta.description).toBe('O zi la banc, cu sticlă colorată.');
  expect(meta.alternates).toEqual({
    canonical: 'http://localhost:3000/workshopuri/vitraliu-de-toamna',
    languages: {
      ro: 'http://localhost:3000/workshopuri/vitraliu-de-toamna',
      'x-default': 'http://localhost:3000/workshopuri/vitraliu-de-toamna',
    },
  });
  expect(meta.openGraph).toMatchObject({ images: [{ url: 'http://cms.test/uploads/a.jpg' }] });
});

it('reached by documentId with no slug: the documentId is the one address for metadata, JSON-LD and the language lookup', async () => {
  vi.stubEnv('SITE_URL', 'http://localhost:3000');
  bySlug.mockResolvedValue({ ok: true, data: { ...past, slug: '' } });
  const { container } = await renderAt('w9');
  const crumb = ldOf(container)[0].itemListElement[1];
  expect(crumb.item).toBe('http://localhost:3000/workshopuri/w9');
  // The other language is looked up by the same value (never by an empty slug).
  expect(bySlug).toHaveBeenCalledWith('workshops', 'w9', 'en');
  expect(bySlug).not.toHaveBeenCalledWith('workshops', '', expect.anything());

  const meta = await generateMetadata(props('w9'));
  expect(meta.alternates?.canonical).toBe('http://localhost:3000/workshopuri/w9');
});
