import { screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import HomePage, { generateMetadata } from './page';
import { readList } from '../../lib/strapi';
import type { Collection } from '../../lib/strapi';
import { imageSource, localeProps, renderPage } from '../../test-utils';

vi.mock('../../lib/strapi', () => ({ readList: vi.fn() }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
  useParams: () => ({ locale: 'ro' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

const read = vi.mocked(readList);

const photo = (id: number, url: string, alternativeText = '') => ({ id, url, alternativeText });

/** Lists come sorted by sortOrder, not by age: the newest is in the middle. */
const jewelry = [
  { id: 1, slug: 'vechi', title: 'Inel vechi', createdAt: '2026-01-01T00:00:00.000Z', photo: photo(1, '/uploads/old.jpg') },
  { id: 3, slug: 'nou', title: 'Inel nou', createdAt: '2026-03-01T00:00:00.000Z', photo: null },
  { id: 2, slug: 'sigiliu', title: 'Inel sigiliu', createdAt: '2026-02-01T00:00:00.000Z', photo: photo(2, '/uploads/ring.jpg') },
];
/** The newest workshop (by createdAt) is listed second; its first image comes after a clip. */
const workshops = [
  {
    id: 1, documentId: 'old', slug: 'mozaic', title: 'Mozaic', workshopStatus: 'upcoming', type: null, sortOrder: 1,
    createdAt: '2031-01-01T00:00:00.000Z',
    media: [{ id: 8, url: '/uploads/mosaic.jpg', alternativeText: '', mime: 'image/jpeg' }],
    sessions: [{ date: '2031-03-22', time: '10:00', capacity: 6, spotsLeft: 2 }],
  },
  {
    id: 2, documentId: 'new', slug: 'vitraliu', title: 'Vitraliu', workshopStatus: 'upcoming', type: null, sortOrder: 2,
    createdAt: '2031-02-01T00:00:00.000Z',
    media: [
      { id: 9, url: '/uploads/clip.mp4', alternativeText: '', mime: 'video/mp4' },
      { id: 10, url: '/uploads/panel.jpg', alternativeText: '', mime: 'image/jpeg' },
    ],
    sessions: [
      { date: '2031-03-10', time: '10:00', capacity: 6, spotsLeft: 0 },
      { date: '2031-03-15', time: '10:00', capacity: 6, spotsLeft: 3 },
    ],
  },
];
/** Sorted by sortOrder: the first upcoming show is listed after a past one; the newest banner is on the past one. */
const exhibitions = [
  { id: 1, slug: 'arhiva', title: 'Arhiva', exhibitionStatus: 'past', sortOrder: 1, createdAt: '2026-04-01T00:00:00.000Z', banner: photo(20, '/uploads/archive.jpg', 'Sala') },
  { id: 2, slug: 'lumina-pliata', title: 'Lumină, pliată', exhibitionStatus: 'upcoming', sortOrder: 2, dateText: '14 mar — 28 apr 2027', createdAt: '2026-02-01T00:00:00.000Z', banner: photo(21, '/uploads/light.jpg') },
  { id: 3, slug: 'sare', title: 'Sare', exhibitionStatus: 'upcoming', sortOrder: 3, createdAt: '2026-06-01T00:00:00.000Z', banner: null },
];
const glass = [
  { id: 4, slug: 'vas', title: 'Vas', createdAt: '2026-05-01T00:00:00.000Z', photo: photo(4, '/uploads/vessel.jpg', 'Vas albastru') },
];

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_STRAPI_URL', 'http://cms.test');
  read.mockReset();
  read.mockImplementation(async (collection: Collection) => {
    if (collection === 'jewelry-pieces') return { ok: true, data: jewelry };
    if (collection === 'eco-glass-works') return { ok: true, data: glass };
    if (collection === 'decor-works') return { ok: false };
    if (collection === 'workshops') return { ok: true, data: workshops };
    if (collection === 'exhibitions') return { ok: true, data: exhibitions };
    return { ok: true, data: [] };
  });
});

afterEach(() => vi.unstubAllEnvs());

const rowImage = (title: string) => screen.getByRole('link', { name: title }).querySelector('img');

it('renders the static hero and one row per collection', async () => {
  await renderPage(HomePage, 'ro');
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent("L'AUR-A · artist vizual — bijuterii, sticlă, obiecte cu sens, lucrate manual");
  for (const title of ['Bijuterii', 'Sticlă eco', 'Diademe', 'Decor funcțional', 'Workshop', 'Expoziții']) {
    expect(screen.getByRole('heading', { level: 2, name: title })).toBeInTheDocument();
  }
  expect(screen.getByRole('link', { name: /vezi workshopurile/i })).toHaveAttribute('href', '/workshopuri');
  expect(screen.getByRole('link', { name: /vezi diademele/i })).toHaveAttribute('href', '/diademe');
});

it('titles the hero with the artist line and the "about me" label', async () => {
  await renderPage(HomePage, 'ro');
  expect(screen.getByText('STUDIO BUCUREȘTI — LUCRAT MANUAL, PIESĂ CU PIESĂ', { exact: false })).toBeInTheDocument();
  expect(screen.getByText('DESPRE MINE')).toBeInTheDocument();
});

it('illustrates a row with the newest entry (by createdAt) that has a photo', async () => {
  await renderPage(HomePage, 'ro');
  const img = rowImage('Bijuterii')!;
  expect(imageSource(img)).toBe('http://cms.test/uploads/ring.jpg');
  expect(img).toHaveAttribute('alt', 'Inel sigiliu');
  expect(imageSource(rowImage('Sticlă eco')!)).toBe('http://cms.test/uploads/vessel.jpg');
  expect(rowImage('Sticlă eco')).toHaveAttribute('alt', 'Vas albastru');
});

it('keeps the placeholder for empty or unreadable collections', async () => {
  await renderPage(HomePage, 'ro');
  expect(rowImage('Diademe')).toBeNull();
  expect(rowImage('Decor funcțional')).toBeNull();
});

it('illustrates the exhibitions row with the newest banner (by createdAt)', async () => {
  await renderPage(HomePage, 'ro');
  const img = rowImage('Expoziții')!;
  expect(imageSource(img)).toBe('http://cms.test/uploads/archive.jpg');
  expect(img).toHaveAttribute('alt', 'Sala');
});

it('shows the first upcoming show (by sortOrder), linking to its page', async () => {
  await renderPage(HomePage, 'ro');
  const next = screen.getByRole('link', { name: /URMĂTOAREA EXPOZIȚIE/ });
  expect(next).toHaveTextContent(/^URMĂTOAREA EXPOZIȚIE · LUMINĂ, PLIATĂ · 14 MAR — 28 APR 2027$/);
  expect(next).toHaveAttribute('href', '/expozitii/lumina-pliata');
});

it('links the next show to its English address on the English page', async () => {
  await renderPage(HomePage, 'en');
  expect(screen.getByRole('link', { name: /NEXT SHOW/ })).toHaveAttribute('href', '/en/exhibitions/lumina-pliata');
});

it('omits the next-show line when the first upcoming show has no slug, or there is none', async () => {
  read.mockImplementation(async (collection: Collection) =>
    collection === 'exhibitions'
      ? { ok: true, data: exhibitions.map((e) => (e.id === 2 ? { ...e, slug: '' } : e)) }
      : { ok: true, data: [] });
  const { unmount } = await renderPage(HomePage, 'ro');
  expect(screen.queryByText(/URMĂTOAREA EXPOZIȚIE/)).toBeNull();
  unmount();

  read.mockImplementation(async (collection: Collection) =>
    collection === 'exhibitions' ? { ok: true, data: [exhibitions[0]] } : { ok: false });
  await renderPage(HomePage, 'ro');
  expect(screen.queryByText(/URMĂTOAREA EXPOZIȚIE/)).toBeNull();
  expect(imageSource(rowImage('Expoziții')!)).toBe('http://cms.test/uploads/archive.jpg');
});

it('keeps the exhibitions placeholder, and no next-show line, when the exhibitions cannot be read', async () => {
  read.mockImplementation(async (collection: Collection) => (collection === 'exhibitions' ? { ok: false } : { ok: true, data: [] }));
  await renderPage(HomePage, 'ro');
  expect(rowImage('Expoziții')).toBeNull();
  expect(screen.queryByText(/URMĂTOAREA EXPOZIȚIE/)).toBeNull();
});

it('illustrates the workshops row with the first image of the newest workshop', async () => {
  await renderPage(HomePage, 'ro');
  const img = rowImage('Workshop')!;
  expect(imageSource(img)).toBe('http://cms.test/uploads/panel.jpg');
  expect(img).toHaveAttribute('alt', 'Vitraliu');
});

it('shows the next free workshop date, linking to the workshops page', async () => {
  await renderPage(HomePage, 'ro');
  // 10 March is full, so the next date a visitor can still join is the 15th.
  const next = screen.getByRole('link', { name: /URMĂTOAREA SESIUNE/ });
  expect(next).toHaveTextContent(/^URMĂTOAREA SESIUNE · SÂM\.?, 15 MAR\.? 2031$/);
  expect(next).toHaveAttribute('href', '/workshopuri');
});

it('writes the next workshop date day-first in English', async () => {
  await renderPage(HomePage, 'en');
  expect(screen.getByText('NEXT SESSION · SAT, 15 MAR 2031')).toHaveAttribute('href', '/en/workshops');
});

it('omits the next-session line, and keeps the placeholder, when the workshops give nothing', async () => {
  read.mockImplementation(async (collection: Collection) => (collection === 'workshops' ? { ok: false } : { ok: true, data: [] }));
  await renderPage(HomePage, 'ro');
  expect(screen.queryByText(/URMĂTOAREA SESIUNE/)).toBeNull();
  expect(rowImage('Workshop')).toBeNull();
});

it('reads each collection once, in the page language', async () => {
  await renderPage(HomePage, 'en');
  const calls = read.mock.calls.map(([collection, locale]) => `${collection}:${locale}`).sort();
  expect(calls).toEqual(['decor-works:en', 'diademe-pieces:en', 'eco-glass-works:en', 'exhibitions:en', 'jewelry-pieces:en', 'workshops:en']);
  expect(screen.getByRole('heading', { level: 2, name: 'Jewelry' })).toBeInTheDocument();
  expect(imageSource(rowImage('Jewelry')!)).toBe('http://cms.test/uploads/ring.jpg');
});

it('titles the home page with the site name and what the studio makes, in each language', async () => {
  const ro = await generateMetadata(localeProps('ro'));
  expect(ro.title).toEqual({ absolute: "L'AUR-A — bijuterii lucrate manual și sticlă reciclată, București" });
  expect(ro.openGraph?.title).toBe("L'AUR-A — bijuterii lucrate manual și sticlă reciclată, București");
  const en = await generateMetadata(localeProps('en'));
  expect(en.title).toEqual({ absolute: "L'AUR-A — handmade jewelry and recycled glass, Bucharest" });
});
