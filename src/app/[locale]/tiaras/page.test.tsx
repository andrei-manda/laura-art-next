import { screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import DiademePage from './page';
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

const pieces = [
  { id: 1, documentId: 'a', slug: 'veil-crown', title: 'Veil Crown', category: 'bridal', sortOrder: 1, year: 2026, caption: 'c' },
  { id: 2, documentId: 'b', slug: 'pearl-halo', title: 'Pearl Halo', category: 'bridal', sortOrder: 2, year: 2026, priceText: '950 lei' },
];

beforeEach(() => {
  read.mockReset();
  read.mockResolvedValue({ ok: true, data: pieces });
});

it('reads the tiaras in the page language', async () => {
  await renderPage(DiademePage, 'ro');
  expect(read).toHaveBeenCalledWith('diademe-pieces', 'ro');
});

it('renders hero, category sections, pieces, and the empty state', async () => {
  const { container } = await renderPage(DiademePage, 'ro');
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Diademe');
  expect(screen.getByText(/Piese de cap sculpturale pentru ziua nunții/)).toBeInTheDocument();
  expect(screen.getByText('01 — MIREASĂ')).toBeInTheDocument();
  expect(screen.getByText('Veil Crown')).toBeInTheDocument();
  // only 'bridal' has pieces in the fixture; the other three sections are empty
  expect(screen.getAllByText('— PIESE ÎN CURÂND —')).toHaveLength(3);
  // chip row renders the label with the em dash stripped out; testing-library
  // collapses the resulting double space to one.
  expect(screen.getByText('01 MIREASĂ')).toBeInTheDocument();
  expect(container.querySelector('.bg-rose')).toBeTruthy();
});

it('renders the hero in English', async () => {
  await renderPage(DiademePage, 'en');
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Tiaras');
  expect(screen.getByText(/Sculptural headpieces for the wedding day/)).toBeInTheDocument();
  expect(screen.getAllByText('— PIECES COMING SOON —')).toHaveLength(3);
});

it("links each tile to the piece's own page, in each language's address", async () => {
  const ro = await renderPage(DiademePage, 'ro');
  expect(screen.getByRole('link', { name: 'Veil Crown' })).toHaveAttribute('href', '/diademe/veil-crown');
  expect(screen.getByRole('link', { name: 'Pearl Halo' })).toHaveAttribute('href', '/diademe/pearl-halo');
  ro.unmount();

  await renderPage(DiademePage, 'en');
  expect(screen.getByRole('link', { name: 'Veil Crown' })).toHaveAttribute('href', '/en/tiaras/veil-crown');
  expect(screen.getByRole('link', { name: 'Pearl Halo' })).toHaveAttribute('href', '/en/tiaras/pearl-halo');
});

it('renders a piece without a slug as a plain tile, with no link', async () => {
  read.mockResolvedValue({ ok: true, data: [{ ...pieces[0], slug: '' }] });
  const { container } = await renderPage(DiademePage, 'ro');
  expect(screen.getByText('Veil Crown')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Veil Crown' })).toBeNull();
  expect(container.querySelector('a[href$="/"]')).toBeNull();
});

it('keeps the copy and reports the error when the pieces could not be read', async () => {
  read.mockResolvedValue({ ok: false });
  await renderPage(DiademePage, 'en');
  expect(screen.getByRole('alert')).toHaveTextContent(/couldn’t load the work/i);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Tiaras');
});

it('adds nothing under the title when a piece has neither description nor price', async () => {
  await renderPage(DiademePage, 'ro');
  expect(screen.getByText('Veil Crown').parentElement?.nextElementSibling).toBeNull();
  expect(screen.getByText('950 lei')).toBeInTheDocument();
});
