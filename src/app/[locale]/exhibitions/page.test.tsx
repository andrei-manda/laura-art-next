import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import ExhibitionsPage from './page';
import { readList } from '../../../lib/strapi';
import type { Exhibition } from '../../../lib/types';
import { imageSource, renderPage } from '../../../test-utils';

vi.mock('../../../lib/strapi', () => ({ readList: vi.fn() }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
  useParams: () => ({ locale: 'ro' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

const read = vi.mocked(readList);

const ex = (id: number, title: string, status: 'upcoming' | 'past', year: string, dateText: string): Exhibition => ({
  id, documentId: String(id), title, slug: title.toLowerCase().replace(/\W+/g, '-'), exhibitionStatus: status, year, dateText, sortOrder: id,
});

const exhibitions = [
  ex(1, 'Light, Folded', 'upcoming', '2026', '14 Mar — 28 Apr 2026'),
  ex(2, 'Kiln Notes', 'upcoming', '2027', '15 Jan — 28 Feb 2027'),
  ex(3, 'Quiet Objects', 'past', '2024', '2024'),
  ex(4, 'Beginnings', 'past', '2018', '2018'),
];

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_STRAPI_URL', 'http://cms.test');
  read.mockReset();
  read.mockResolvedValue({ ok: true, data: exhibitions });
});

afterEach(() => vi.unstubAllEnvs());

// Ported from ExhibitionsPage.test.tsx
it('features the first upcoming show and derives the hero numbers from the data', async () => {
  await renderPage(ExhibitionsPage, 'ro');

  expect(read).toHaveBeenCalledWith('exhibitions', 'ro');
  expect(screen.getByRole('heading', { level: 2, name: 'Light, Folded' })).toBeInTheDocument();
  expect(screen.getByText('02 EXPOZIȚII')).toBeInTheDocument();
  expect(screen.getByText('14 MAR')).toBeInTheDocument();
  expect(screen.getByText('DIN 2018')).toBeInTheDocument();
  expect(screen.getByText('2026 — 2027')).toBeInTheDocument();
  expect(screen.getByText('2018 — 2024')).toBeInTheDocument();
});

// Ported from ExhibitionsPage.test.tsx
it('features a past show ticked featured over the upcoming ones', async () => {
  read.mockResolvedValue({ ok: true, data: exhibitions.map((e) => (e.id === 3 ? { ...e, featured: true } : e)) });
  await renderPage(ExhibitionsPage, 'ro');

  const heading = screen.getByRole('heading', { level: 2, name: 'Quiet Objects' });
  const card = heading.closest('div.grid') as HTMLElement;
  expect(within(card).getByText('DIN ARHIVĂ')).toBeInTheDocument();
});

it('has exactly one h1, the page title', async () => {
  await renderPage(ExhibitionsPage, 'ro');
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(screen.getByRole('heading', { level: 1, name: 'Expoziții' })).toBeInTheDocument();
});

it('links each exhibition tile to its own page at /expozitii/<slug>', async () => {
  await renderPage(ExhibitionsPage, 'ro');

  // Image link (labelled by the title) and the "Detalii" / "Vezi arhiva" link on each card.
  expect(screen.getByRole('link', { name: 'Kiln Notes' })).toHaveAttribute('href', '/expozitii/kiln-notes');
  expect(screen.getByRole('link', { name: 'Beginnings' })).toHaveAttribute('href', '/expozitii/beginnings');
  const details = screen.getAllByRole('link', { name: /^Detalii →$/ }).map((a) => a.getAttribute('href'));
  expect(details).toEqual(['/expozitii/light-folded', '/expozitii/kiln-notes']);
  const archive = screen.getAllByRole('link', { name: /^Vezi arhiva →$/ }).map((a) => a.getAttribute('href'));
  expect(archive).toEqual(['/expozitii/quiet-objects', '/expozitii/beginnings']);
  // The featured card links there too.
  expect(screen.getByRole('link', { name: /Detaliile expoziției/ })).toHaveAttribute('href', '/expozitii/light-folded');
});

it('uses the English addresses on the English page', async () => {
  await renderPage(ExhibitionsPage, 'en');
  expect(read).toHaveBeenCalledWith('exhibitions', 'en');
  expect(screen.getByRole('link', { name: 'Kiln Notes' })).toHaveAttribute('href', '/en/exhibitions/kiln-notes');
});

it('renders an exhibition without a slug, but without links to it', async () => {
  const noSlug = { ...ex(5, 'Fără adresă', 'past', '2019', '2019'), slug: '' };
  read.mockResolvedValue({ ok: true, data: [...exhibitions, noSlug] });
  await renderPage(ExhibitionsPage, 'ro');

  expect(screen.getByText('Fără adresă')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Fără adresă' })).toBeNull();
  for (const a of screen.getAllByRole('link')) {
    expect(a.getAttribute('href')).not.toMatch(/\/expozitii\/?$/);
  }
});

it('shows the banner on each card', async () => {
  read.mockResolvedValue({
    ok: true,
    data: [{ ...exhibitions[1], banner: { id: 7, url: '/uploads/kiln.jpg', alternativeText: 'Cuptorul' } }],
  });
  await renderPage(ExhibitionsPage, 'ro');
  const img = within(screen.getByRole('link', { name: 'Kiln Notes' })).getByRole('img');
  expect(imageSource(img)).toBe('http://cms.test/uploads/kiln.jpg');
  expect(img).toHaveAttribute('alt', 'Cuptorul');
});

it('shows three cards per section, then "show more"', async () => {
  const user = userEvent.setup();
  const many = Array.from({ length: 5 }, (_, i) => ex(10 + i, `Arhiva ${i + 1}`, 'past', String(2010 + i), String(2010 + i)));
  read.mockResolvedValue({ ok: true, data: many });
  await renderPage(ExhibitionsPage, 'ro');

  // Every card is rendered (in the server HTML too); the tail is hidden by a class.
  const hidden = (title: string) => screen.getByText(title).closest('.hidden') !== null;
  expect(hidden('Arhiva 3')).toBe(false);
  expect(hidden('Arhiva 4')).toBe(true);
  expect(hidden('Arhiva 5')).toBe(true);
  await user.click(screen.getByRole('button', { name: /Arată mai multe — încă 2/ }));
  expect(hidden('Arhiva 4')).toBe(false);
  expect(hidden('Arhiva 5')).toBe(false);
});

it('keeps the page copy and says the shows could not be loaded when Strapi is down', async () => {
  read.mockResolvedValue({ ok: false });
  await renderPage(ExhibitionsPage, 'ro');

  expect(screen.getByRole('heading', { level: 1, name: 'Expoziții' })).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent(/NU POT FI ÎNCĂRCATE/);
  expect(screen.queryByText('— NIMIC ANUNȚAT ÎNCĂ —')).toBeNull();
});

it('says nothing is announced when there are no upcoming shows', async () => {
  read.mockResolvedValue({ ok: true, data: [] });
  await renderPage(ExhibitionsPage, 'ro');
  expect(screen.getByText('— NIMIC ANUNȚAT ÎNCĂ —')).toBeInTheDocument();
});
