import { screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import JewelryPage, { generateMetadata } from './page';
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
  { id: 1, documentId: 'a', slug: 'inel-sigiliu', title: 'Signet Ring', category: 'rings', sortOrder: 1, year: 2026, caption: 'c' },
  {
    id: 2, documentId: 'b', slug: 'cercei-frunza', title: 'Leaf Earrings', category: 'earrings', sortOrder: 2, year: 2025,
    description: 'Alamă forjată, cu piatră montată.', priceText: '350 lei',
  },
];

beforeEach(() => {
  read.mockReset();
  read.mockResolvedValue({ ok: true, data: pieces });
});

it('reads the jewelry pieces in the page language', async () => {
  await renderPage(JewelryPage, 'en');
  expect(read).toHaveBeenCalledWith('jewelry-pieces', 'en');
});

it('renders the hero and category sections in Romanian, then the pieces', async () => {
  await renderPage(JewelryPage, 'ro');
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Bijuterii');
  expect(screen.getByText(/Inele, cercei și obiecte mici din alamă/)).toBeInTheDocument();
  expect(screen.getByText('02 — INELE')).toBeInTheDocument();
  expect(screen.getByText('Signet Ring')).toBeInTheDocument();
});

it('renders the hero in English', async () => {
  await renderPage(JewelryPage, 'en');
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Jewelry');
  expect(screen.getByText(/Rings, earrings and small objects in brass/)).toBeInTheDocument();
  expect(screen.getByText('02 — RINGS')).toBeInTheDocument();
});

it("links each tile to the piece's own page, in each language's address", async () => {
  const ro = await renderPage(JewelryPage, 'ro');
  expect(screen.getByRole('link', { name: 'Signet Ring' })).toHaveAttribute('href', '/bijuterii/inel-sigiliu');
  expect(screen.getByRole('link', { name: 'Leaf Earrings' })).toHaveAttribute('href', '/bijuterii/cercei-frunza');
  ro.unmount();

  await renderPage(JewelryPage, 'en');
  expect(screen.getByRole('link', { name: 'Signet Ring' })).toHaveAttribute('href', '/en/jewelry/inel-sigiliu');
  expect(screen.getByRole('link', { name: 'Leaf Earrings' })).toHaveAttribute('href', '/en/jewelry/cercei-frunza');
});

it('renders a piece without a slug as a plain tile, with no link', async () => {
  read.mockResolvedValue({ ok: true, data: [{ ...pieces[0], slug: '' }] });
  const { container } = await renderPage(JewelryPage, 'ro');
  expect(screen.getByText('Signet Ring')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Signet Ring' })).toBeNull();
  expect(container.querySelector('a[href$="/"]')).toBeNull();
});

it('opens no lightbox: tiles are links, not buttons', async () => {
  await renderPage(JewelryPage, 'ro');
  expect(screen.queryByRole('button', { name: 'Signet Ring' })).toBeNull();
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('keeps the copy and reports the error when the pieces could not be read', async () => {
  read.mockResolvedValue({ ok: false });
  await renderPage(JewelryPage, 'ro');
  expect(screen.getByRole('alert')).toHaveTextContent(/nu pot fi încărcate/i);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Bijuterii');
  expect(screen.queryByText('— PIESE ÎN CURÂND —')).toBeNull();
});

it('keeps specs out of the hero', async () => {
  read.mockResolvedValue({ ok: true, data: [{ ...pieces[0], specs: [{ id: 1, label: 'GREUTATE', value: '12 G' }] }] });
  await renderPage(JewelryPage, 'ro');
  expect(screen.queryByText('LUSTRUIT MANUAL')).toBeNull();
  expect(screen.queryByText('GREUTATE')).toBeNull();
});

it('shows a short description and the price under the title', async () => {
  await renderPage(JewelryPage, 'ro');
  expect(screen.getByText('Alamă forjată, cu piatră montată.')).toHaveClass('line-clamp-2');
  expect(screen.getByText('350 lei')).toBeInTheDocument();
});

it('adds nothing under the title when a piece has neither description nor price', async () => {
  await renderPage(JewelryPage, 'ro');
  const title = screen.getByText('Signet Ring');
  // Title row is the last thing in the tile's text block.
  expect(title.parentElement?.nextElementSibling).toBeNull();
  const tile = title.parentElement!.parentElement!;
  expect(within(tile).queryByText('350 lei')).toBeNull();
});

it('makes the title the link text, with exactly one link per tile and the image unwrapped', async () => {
  const { container } = await renderPage(JewelryPage, 'ro');
  const links = container.querySelectorAll('a[href="/bijuterii/inel-sigiliu"]');
  expect(links).toHaveLength(1);
  expect(links[0]).toHaveTextContent(/^Signet Ring$/);
  expect(links[0]).not.toHaveAttribute('aria-label');
  // The whole tile is clickable through the title's stretched ::after.
  expect(links[0]).toHaveClass('after:absolute', 'after:inset-0');
  // …and the tile it stretches over (the nearest positioned ancestor) starts with the image.
  const tile = links[0].closest('div.relative')!;
  expect(tile.firstElementChild).toHaveClass('aspect-[4/5]');
  expect(container.querySelector('a img')).toBeNull();
});

it('draws the band image full width and preloads it', async () => {
  const { container } = await renderPage(JewelryPage, 'ro');
  const band = container.querySelector('img[src*="band.jpg"]')!;
  expect(band).toHaveAttribute('sizes', '100vw');
  expect(band).not.toHaveAttribute('loading', 'lazy');
});

it('outlines the page: one h1, a h2 per category section', async () => {
  await renderPage(JewelryPage, 'ro');
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(screen.getByRole('heading', { level: 2, name: 'Verighete și inele de zi cu zi' })).toBeInTheDocument();
});

it('metadata: the written title and description, the band image; noindex (canonical kept) when the pieces could not be read', async () => {
  const props = { params: Promise.resolve({ locale: 'ro' }) } as PageProps<'/[locale]/jewelry'>;
  const meta = await generateMetadata(props);
  expect(meta.title).toEqual({ absolute: "Bijuterii — L'AUR-A" });
  expect(meta.robots).toBeUndefined();
  expect(meta.openGraph).toMatchObject({ images: [{ url: expect.stringMatching(/\/images\/jewelry\/band\.jpg$/) }] });

  read.mockResolvedValue({ ok: false });
  const down = await generateMetadata({ params: Promise.resolve({ locale: 'ro' }) } as PageProps<'/[locale]/jewelry'>);
  expect(down.robots).toEqual({ index: false, follow: true });
  expect(down.alternates?.canonical).toMatch(/\/bijuterii$/);
});

it('hands the browser only the media fields it uses', async () => {
  const heavy = { id: 7, url: '/uploads/x.jpg', mime: 'image/jpeg', formats: { thumbnail: {} }, hash: 'h' };
  read.mockResolvedValue({ ok: true, data: [{ ...pieces[0], photo: heavy }] });
  const element = await JewelryPage({ params: Promise.resolve({ locale: 'ro' }) } as PageProps<'/[locale]/jewelry'>);
  const items = (element.props as { items: { photo: object }[] }).items;
  expect(items[0].photo).toEqual({ id: 7, url: '/uploads/x.jpg', mime: 'image/jpeg', alternativeText: undefined, width: undefined, height: undefined });
});

it("gives a tile's photo the piece title as alt text when Strapi has none, and keeps Strapi's own otherwise", async () => {
  read.mockResolvedValue({
    ok: true,
    data: [
      { ...pieces[0], photo: { id: 7, url: '/uploads/ring.jpg', alternativeText: null } },
      { ...pieces[1], photo: { id: 8, url: '/uploads/leaf.jpg', alternativeText: 'Cercei din alamă' } },
    ],
  });
  await renderPage(JewelryPage, 'ro');
  // querySelector: an image with an empty alt has no "img" role.
  const tileImg = (title: string) => screen.getByRole('link', { name: title }).closest('div.relative')!.querySelector('img');
  expect(tileImg('Signet Ring')).toHaveAttribute('alt', 'Signet Ring');
  expect(tileImg('Leaf Earrings')).toHaveAttribute('alt', 'Cercei din alamă');
});
