import { SITE } from '../../../content/site';
import { screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import EcoGlassPage from './page';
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
  { id: 1, documentId: 'a', slug: 'tide-vessel', title: 'Tide Vessel', sortOrder: 1, year: 2026, materialLine: 'Recycled' },
  {
    id: 2, documentId: 'b', slug: 'clearwater-bottle', title: 'Clearwater Bottle', sortOrder: 2, featured: true,
    source: 'CULLET', description: 'desc', pieceNumber: 'Nº 014',
  },
];

beforeEach(() => {
  read.mockReset();
  read.mockResolvedValue({ ok: true, data: works });
});

/** The featured block: the section under the "featured piece" label. */
const featuredSection = (label: string) => screen.getByText(label).parentElement!;

it('reads the eco glass works in the page language', async () => {
  await renderPage(EcoGlassPage, 'en');
  expect(read).toHaveBeenCalledWith('eco-glass-works', 'en');
});

it('renders hero, carousel works, the ticked featured piece, and process', async () => {
  await renderPage(EcoGlassPage, 'ro');
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Sticlă eco');
  expect(screen.getByText(/Sticle, resturi și geamuri sparte/)).toBeInTheDocument();
  expect(screen.getByText('Adunare și spargere')).toBeInTheDocument();
  expect(screen.getByText('Tide Vessel')).toBeInTheDocument();
  expect(screen.getByText('TOATE LUCRĂRILE — 02 PIESE')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 2, name: 'Clearwater Bottle' })).toBeInTheDocument();
  expect(screen.getByText('Nº 014')).toBeInTheDocument();
});

it('renders the hero in English', async () => {
  await renderPage(EcoGlassPage, 'en');
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Eco Glass');
  expect(screen.getByText(/Bottles, offcuts and broken panes/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument();
});

it("links each carousel tile to the work's own page, in each language's address", async () => {
  const ro = await renderPage(EcoGlassPage, 'ro');
  expect(screen.getByRole('link', { name: 'Tide Vessel' })).toHaveAttribute('href', '/sticla-eco/tide-vessel');
  ro.unmount();

  await renderPage(EcoGlassPage, 'en');
  expect(screen.getByRole('link', { name: 'Tide Vessel' })).toHaveAttribute('href', '/en/eco-glass/tide-vessel');
  for (const link of screen.getAllByRole('link', { name: 'Clearwater Bottle' })) {
    expect(link).toHaveAttribute('href', '/en/eco-glass/clearwater-bottle');
  }
});

it('links the featured card to its piece page and keeps the enquire link', async () => {
  await renderPage(EcoGlassPage, 'ro');
  const featured = featuredSection('PIESA ÎN PRIM-PLAN');
  expect(within(featured).getByRole('link', { name: 'Clearwater Bottle' })).toHaveAttribute('href', '/sticla-eco/clearwater-bottle');
  expect(within(featured).getByRole('link', { name: /Întreabă despre această piesă/ })).toHaveAttribute('href', `mailto:${SITE.email}`);
});

it('renders works without a slug unlinked, in the carousel and the featured card', async () => {
  read.mockResolvedValue({ ok: true, data: works.map((w) => ({ ...w, slug: '' })) });
  const { container } = await renderPage(EcoGlassPage, 'ro');
  expect(screen.getByText('Tide Vessel')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Tide Vessel' })).toBeNull();
  expect(screen.queryByRole('link', { name: 'Clearwater Bottle' })).toBeNull();
  expect(container.querySelector('a[href$="/"]')).toBeNull();
});

it('keeps the copy and reports the error when the works could not be read', async () => {
  read.mockResolvedValue({ ok: false });
  await renderPage(EcoGlassPage, 'ro');
  expect(screen.getByRole('alert')).toHaveTextContent(/nu pot fi încărcate/i);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Sticlă eco');
  expect(screen.getByText('Adunare și spargere')).toBeInTheDocument();
});

it("appends the featured work's own specs after the fixed rows", async () => {
  read.mockResolvedValue({ ok: true, data: [{ ...works[1], specs: [{ id: 1, label: 'TEMPERATURĂ', value: '820 °C' }] }] });
  await renderPage(EcoGlassPage, 'ro');
  expect(screen.getByText('TEMPERATURĂ')).toBeInTheDocument();
  expect(screen.getByText('820 °C')).toBeInTheDocument();
  expect(screen.queryByText('UNICATE')).toBeNull();
});

it('adds nothing under the material line when a work has neither description nor price', async () => {
  await renderPage(EcoGlassPage, 'ro');
  expect(screen.getByText('Recycled').nextElementSibling).toBeNull();
});

it('makes titles the link text: one link per carousel tile, the featured h2 a link, enquire separate', async () => {
  const { container } = await renderPage(EcoGlassPage, 'ro');
  const tide = container.querySelectorAll('a[href="/sticla-eco/tide-vessel"]');
  expect(tide).toHaveLength(1);
  expect(tide[0]).toHaveTextContent(/^Tide Vessel$/);
  expect(tide[0]).toHaveClass('after:absolute', 'after:inset-0');
  expect(container.querySelector('a img')).toBeNull();

  const featured = featuredSection('PIESA ÎN PRIM-PLAN');
  const pieceLinks = featured.querySelectorAll('a[href="/sticla-eco/clearwater-bottle"]');
  expect(pieceLinks).toHaveLength(1);
  expect(pieceLinks[0].closest('h2')).toHaveTextContent(/^Clearwater Bottle$/);
  const enquire = within(featured).getByRole('link', { name: /Întreabă despre această piesă/ });
  expect(enquire).not.toBe(pieceLinks[0]);
  // Stays clickable above the featured card's stretched link.
  expect(enquire).toHaveClass('relative', 'z-10');
});

it('draws the band image full width and preloads it', async () => {
  const { container } = await renderPage(EcoGlassPage, 'ro');
  const band = container.querySelector('img[src*="band.jpg"]')!;
  expect(band).toHaveAttribute('sizes', '100vw');
  expect(band).not.toHaveAttribute('loading', 'lazy');
});

it('outlines the page: one h1, the works and process headlines as h2', async () => {
  await renderPage(EcoGlassPage, 'ro');
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(screen.getByRole('heading', { level: 2, name: 'Derulează colecția' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 2, name: 'De la sticlă la obiect, în trei pași lenți.' })).toBeInTheDocument();
});

it("gives a carousel work's photo the work's title as alt text when Strapi has none", async () => {
  read.mockResolvedValue({ ok: true, data: [{ ...works[0], photo: { id: 7, url: '/uploads/tide.jpg', alternativeText: '' } }] });
  await renderPage(EcoGlassPage, 'ro');
  // The carousel card comes first (the featured block repeats the work); querySelector: an empty alt has no "img" role.
  const card = screen.getAllByRole('link', { name: 'Tide Vessel' })[0].closest('div.relative')!;
  expect(card.querySelector('img')).toHaveAttribute('alt', 'Tide Vessel');
});
