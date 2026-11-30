import { isValidElement } from 'react';
import type { ReactElement } from 'react';
import { screen, within } from '@testing-library/react';
import ExhibitionGallery from '../../../../components/ExhibitionGallery';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import ExhibitionPage, { generateMetadata, generateStaticParams } from './page';
import { readBySlug, readList, readSlugs } from '../../../../lib/strapi';
import type { Exhibition, Media } from '../../../../lib/types';
import type { Locale } from '../../../../lib/copy';
import { imageSource, renderWithIntl } from '../../../../test-utils';

vi.mock('../../../../lib/strapi', () => ({ readBySlug: vi.fn(), readList: vi.fn(), readSlugs: vi.fn() }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
  useParams: () => ({ locale: 'ro' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

const bySlug = vi.mocked(readBySlug);
const list = vi.mocked(readList);

const photo = (id: number): Media => ({ id, url: `/uploads/p${id}.jpg`, alternativeText: `Vedere ${id}`, mime: 'image/jpeg' });

const show: Exhibition = {
  id: 1, documentId: 'e1', slug: 'lumina-pliata', title: 'Lumină, pliată',
  exhibitionStatus: 'upcoming', dateText: '14 Mar — 28 Apr 2027', location: 'București',
  venue: 'Galeria Galateca', city: 'București', year: '2027',
  detailIntro: 'Sticlă pliată în lumină.', sortOrder: 1,
  photos: [photo(1), photo(2), photo(3)],
};

const props = (slug: string, locale: Locale = 'ro') =>
  ({ params: Promise.resolve({ locale, slug }) }) as PageProps<'/[locale]/exhibitions/[slug]'>;

async function renderAt(slug: string, locale: Locale = 'ro') {
  return renderWithIntl(await ExhibitionPage(props(slug, locale)), locale);
}

const NOT_FOUND = expect.objectContaining({ digest: expect.stringContaining('NEXT_HTTP_ERROR_FALLBACK;404') });

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_STRAPI_URL', 'http://cms.test');
  bySlug.mockReset();
  list.mockReset();
});

afterEach(() => vi.unstubAllEnvs());

it('shows the exhibition: title as the one h1, meta line, intro and specs', async () => {
  bySlug.mockResolvedValue({ ok: true, data: show });
  await renderAt('lumina-pliata');

  expect(bySlug).toHaveBeenCalledWith('exhibitions', 'lumina-pliata', 'ro');
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(screen.getByRole('heading', { level: 1, name: 'Lumină, pliată' })).toBeInTheDocument();
  expect(screen.getByText('14 Mar — 28 Apr 2027 · București')).toBeInTheDocument();
  expect(screen.getByText('Sticlă pliată în lumină.')).toBeInTheDocument();
  expect(screen.getByText('Galeria Galateca')).toBeInTheDocument();
  expect(screen.getByText('GALERIE — 03 FOTOGRAFII')).toBeInTheDocument();
  // Both back links go to the list, in this language.
  expect(screen.getByRole('link', { name: '← TOATE EXPOZIȚIILE' })).toHaveAttribute('href', '/expozitii');
  expect(screen.getByRole('link', { name: '← Înapoi la expoziții' })).toHaveAttribute('href', '/expozitii');
});

it('shows the photos as a grid that opens the lightbox', async () => {
  const user = userEvent.setup();
  bySlug.mockResolvedValue({ ok: true, data: show });
  await renderAt('lumina-pliata');

  const thumb = screen.getByRole('button', { name: 'Vezi fotografia 2' });
  expect(imageSource(within(thumb).getByRole('img'))).toBe('http://cms.test/uploads/p2.jpg');
  expect(screen.getByText('— SFÂRȘITUL GALERIEI —')).toBeInTheDocument();

  await user.click(thumb);
  const dialog = screen.getByRole('dialog', { name: 'Lumină, pliată' });
  expect(within(dialog).getByText('2 / 3')).toBeInTheDocument();
  expect(within(dialog).getByText('Imagine din expoziție')).toBeInTheDocument();
});

it('shows twelve photos, then "load more"', async () => {
  const user = userEvent.setup();
  const photos = Array.from({ length: 14 }, (_, i) => photo(i + 1));
  bySlug.mockResolvedValue({ ok: true, data: { ...show, photos } });
  await renderAt('lumina-pliata');

  // All fourteen are rendered; the last two are hidden by a class until "load more".
  const shown = () => screen.getAllByRole('button', { name: /^Vezi fotografia/ }).filter((b) => !b.classList.contains('hidden'));
  expect(screen.getAllByRole('button', { name: /^Vezi fotografia/ })).toHaveLength(14);
  expect(shown()).toHaveLength(12);
  await user.click(screen.getByRole('button', { name: /Încarcă mai multe — încă 2/ }));
  expect(shown()).toHaveLength(14);
});

it('says photos are coming when there are none', async () => {
  bySlug.mockResolvedValue({ ok: true, data: { ...show, photos: null } });
  await renderAt('lumina-pliata');
  expect(screen.getByText('— FOTOGRAFII ÎN CURÂND —')).toBeInTheDocument();
  expect(screen.queryByText('— SFÂRȘITUL GALERIEI —')).toBeNull();
});

it('hands the gallery only the media fields it renders', async () => {
  const fat = { ...photo(1), formats: { large: { url: '/uploads/large.jpg' } }, provider: 'local', hash: 'abc' };
  bySlug.mockResolvedValue({ ok: true, data: { ...show, photos: [fat as Media] } });
  const gallery = findElement(await ExhibitionPage(props('lumina-pliata')), ExhibitionGallery);
  expect(gallery?.props.photos).toEqual([
    { id: 1, url: '/uploads/p1.jpg', alternativeText: 'Vedere 1', mime: 'image/jpeg', width: undefined, height: undefined },
  ]);
});

/** The first element of the given component type in an (unrendered) element tree. */
function findElement(node: unknown, type: unknown): ReactElement<{ photos: Media[] }> | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElement(child, type);
      if (found) return found;
    }
    return null;
  }
  if (!isValidElement<{ children?: unknown }>(node)) return null;
  if (node.type === type) return node as unknown as ReactElement<{ photos: Media[] }>;
  return findElement(node.props.children, type);
}

it('is a 404 when there is no such exhibition (in this language)', async () => {
  bySlug.mockResolvedValue({ ok: true, data: null });
  await expect(ExhibitionPage(props('nu-exista'))).rejects.toEqual(NOT_FOUND);
});

it('says the exhibition could not be loaded when Strapi cannot be asked (not a 404)', async () => {
  bySlug.mockResolvedValue({ ok: false });
  await renderAt('lumina-pliata');
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(screen.getByRole('alert')).toHaveTextContent(/NU POT FI ÎNCĂRCATE/);
  expect(screen.getByRole('link', { name: '← TOATE EXPOZIȚIILE' })).toHaveAttribute('href', '/expozitii');
});

it('prerenders every exhibition with a slug, per language; none when Strapi is down', async () => {
  const slugs = vi.mocked(readSlugs);
  slugs.mockResolvedValue({ ok: true, data: [{ slug: 'lumina-pliata', documentId: 'a' }, { slug: '', documentId: 'b' }, { slug: 'sare', documentId: 'c' }] });
  expect(await generateStaticParams({ params: { locale: 'en' } })).toEqual([{ slug: 'lumina-pliata' }, { slug: 'sare' }]);
  expect(slugs).toHaveBeenCalledWith('exhibitions', 'en');
  expect(list).not.toHaveBeenCalled();

  slugs.mockResolvedValue({ ok: false });
  expect(await generateStaticParams({ params: { locale: 'ro' } })).toEqual([]);
});

const ldOf = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('script[type="application/ld+json"]')).flatMap((s) => JSON.parse(s.innerHTML));

it('describes the exhibition for search engines: breadcrumb and ExhibitionEvent', async () => {
  vi.stubEnv('SITE_URL', 'http://localhost:3000');
  bySlug.mockResolvedValue({ ok: true, data: show });
  const { container } = await renderAt('lumina-pliata', 'en');
  const ld = ldOf(container);
  expect(ld.map((o) => o['@type'])).toEqual(['BreadcrumbList', 'ExhibitionEvent']);
  expect(ld[0].itemListElement[0]).toMatchObject({ name: 'Exhibitions', item: 'http://localhost:3000/en/exhibitions' });
  expect(ld[1]).toMatchObject({ name: 'Lumină, pliată', url: 'http://localhost:3000/en/exhibitions/lumina-pliata' });
});

it('"could not load": the not-loaded heading, no structured data; metadata noindex without canonical or picture', async () => {
  bySlug.mockResolvedValue({ ok: false });
  const { container } = await renderAt('lumina-pliata');
  expect(screen.getByRole('heading', { level: 1, name: 'Expoziția nu poate fi afișată acum' })).toBeInTheDocument();
  expect(ldOf(container)).toEqual([]);
  expect(await generateMetadata(props('lumina-pliata'))).toEqual({
    title: { absolute: "Expoziția nu poate fi afișată acum — L'AUR-A" },
    robots: { index: false, follow: true },
  });
});

it('metadata lists both languages when the exhibition exists in both', async () => {
  vi.stubEnv('SITE_URL', 'http://localhost:3000');
  bySlug.mockResolvedValue({ ok: true, data: show });
  const meta = await generateMetadata(props('lumina-pliata', 'en'));
  expect(meta.alternates?.languages).toEqual({
    ro: 'http://localhost:3000/expozitii/lumina-pliata',
    en: 'http://localhost:3000/en/exhibitions/lumina-pliata',
    'x-default': 'http://localhost:3000/expozitii/lumina-pliata',
  });
  expect(meta.description).toBe('Sticlă pliată în lumină.');
});
