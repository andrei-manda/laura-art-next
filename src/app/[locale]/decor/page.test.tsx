import { screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import DecorPage from './page';
import { readList } from '../../../lib/strapi';
import { renderPage } from '../../../test-utils';

vi.mock('../../../lib/strapi', () => ({ readList: vi.fn() }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
  useParams: () => ({ locale: 'ro' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

const read = vi.mocked(readList);

const works = [
  { id: 1, documentId: 'a', slug: 'salt-bowl', title: 'Salt Bowl', sortOrder: 1, year: 2026, materialLine: 'Stoneware', source: 'STONEWARE OFFCUTS' },
  { id: 2, documentId: 'b', slug: 'ember-lamp', title: 'Ember Lamp', sortOrder: 2, year: 2026, priceText: '1 200 lei' },
];

beforeEach(() => {
  read.mockReset();
  read.mockResolvedValue({ ok: true, data: works });
});

it('reads the décor works in the page language', async () => {
  await renderPage(DecorPage, 'ro');
  expect(read).toHaveBeenCalledWith('decor-works', 'ro');
});

it('features the first work when none is ticked', async () => {
  const { container } = await renderPage(DecorPage, 'ro');
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Decor funcțional');
  expect(screen.getByText(/Obiecte utile, făcute ca să trăiești cu ele/)).toBeInTheDocument();
  expect(screen.getByText('Recuperare și sortare')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 2, name: 'Salt Bowl' })).toBeInTheDocument();
  expect(screen.getByText('STONEWARE OFFCUTS')).toBeInTheDocument();
  expect(screen.getByText('Ember Lamp')).toBeInTheDocument();
  expect(container.querySelector('.bg-green')).toBeTruthy();
});

it('renders the hero in English', async () => {
  await renderPage(DecorPage, 'en');
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Functional Décor');
  expect(screen.getByText(/Objects that are useful and meant to be lived with/)).toBeInTheDocument();
});

it("links each tile and the featured card to the work's own page, in each language's address", async () => {
  const ro = await renderPage(DecorPage, 'ro');
  expect(screen.getByRole('link', { name: 'Ember Lamp' })).toHaveAttribute('href', '/decor/ember-lamp');
  const roLinks = screen.getAllByRole('link', { name: 'Salt Bowl' });
  expect(roLinks).toHaveLength(2); // carousel tile + featured card
  for (const link of roLinks) expect(link).toHaveAttribute('href', '/decor/salt-bowl');
  ro.unmount();

  await renderPage(DecorPage, 'en');
  expect(screen.getByRole('link', { name: 'Ember Lamp' })).toHaveAttribute('href', '/en/decor/ember-lamp');
  const featured = screen.getByText('FEATURED PIECE').parentElement!;
  expect(within(featured).getByRole('link', { name: 'Salt Bowl' })).toHaveAttribute('href', '/en/decor/salt-bowl');
});

it('renders a work without a slug as a plain tile, with no link', async () => {
  read.mockResolvedValue({ ok: true, data: [works[0], { ...works[1], slug: '' }] });
  const { container } = await renderPage(DecorPage, 'ro');
  expect(screen.getByText('Ember Lamp')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Ember Lamp' })).toBeNull();
  expect(container.querySelector('a[href$="/"]')).toBeNull();
});

it('keeps the copy and reports the error when the works could not be read', async () => {
  read.mockResolvedValue({ ok: false });
  await renderPage(DecorPage, 'en');
  expect(screen.getByRole('alert')).toHaveTextContent(/couldn’t load the work/i);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Functional Décor');
});

it('adds nothing under the material line when a work has neither description nor price', async () => {
  await renderPage(DecorPage, 'ro');
  expect(screen.getByText('Stoneware').nextElementSibling).toBeNull();
});
