import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import PiecePage from './PiecePage';
import { related } from '../lib/pieces';
import type { CuratedWork, JewelryPiece, Media } from '../lib/types';
import { renderWithIntl } from '../test-utils';

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
  useParams: () => ({ locale: 'ro' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

const image = (id: number, name: string): Media => ({ id, url: `/uploads/${name}.jpg`, mime: 'image/jpeg' });

const ring: JewelryPiece = {
  id: 1, documentId: 'ring', slug: 'inel-sigiliu-cu-onix', title: 'Inel sigiliu cu onix',
  category: 'rings', sortOrder: 1, year: 2026, caption: 'Inele · alamă · 2026',
  description: 'Inel sigiliu din alamă forjată.\nO placă de onix lustruită.',
  priceText: '350 lei',
  specs: [{ id: 1, label: 'MATERIAL', value: 'ALAMĂ' }, { id: 2, label: 'PIATRĂ', value: 'ONIX' }],
  photo: image(10, 'ring'),
};

const bare: JewelryPiece = { id: 2, documentId: 'bare', slug: 'inel-simplu', title: 'Inel simplu', category: 'rings', sortOrder: 2 };

const vessel: CuratedWork = {
  id: 3, documentId: 'vessel', slug: 'vasul-laguna', title: 'Vasul Lagună', sortOrder: 1, year: 2025,
  materialLine: 'Sticlă reciclată · cuptor', source: 'STICLE VERZI', dimensions: '24 × 12 CM', priceText: '480 lei',
  specs: [{ id: 1, label: 'GREUTATE', value: '1,2 KG' }],
};

const jewel = (id: number, category: JewelryPiece['category'], slug = `piesa-${id}`): JewelryPiece => (
  { id, documentId: `d${id}`, slug, title: `Piesa ${id}`, category, sortOrder: id }
);

describe('PiecePage, full piece', () => {
  it('shows the title as the only h1, the caption, the full description and the price', () => {
    renderWithIntl(<PiecePage kind="jewelry" piece={ring} related={[]} />);
    const h1s = screen.getAllByRole('heading', { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent('Inel sigiliu cu onix');
    expect(screen.getByText('Inele · alamă · 2026')).toBeInTheDocument();
    const description = screen.getByText(/Inel sigiliu din alamă forjată\./);
    expect(description).toHaveTextContent('O placă de onix lustruită.');
    expect(description).toHaveClass('whitespace-pre-line');
    expect(description).not.toHaveClass('line-clamp-2');
    expect(screen.getByText('350 lei')).toBeInTheDocument();
  });

  it('lists the specs under a lower-level SPECIFICAȚII heading', () => {
    renderWithIntl(<PiecePage kind="jewelry" piece={ring} related={[]} />);
    const heading = screen.getByRole('heading', { name: /specificații/i });
    expect(heading.tagName).toBe('H2');
    expect(heading).toHaveClass('uppercase');
    expect(screen.getByText('MATERIAL')).toBeInTheDocument();
    expect(screen.getByText('ALAMĂ')).toBeInTheDocument();
    expect(screen.getByText('ONIX')).toBeInTheDocument();
  });

  it('links the contact button to the contact page with the piece named', () => {
    renderWithIntl(<PiecePage kind="jewelry" piece={ring} related={[]} />);
    expect(screen.getByRole('link', { name: /Scrie-mi despre piesă/ })).toHaveAttribute(
      'href', '/contact?piece=Inel%20sigiliu%20cu%20onix',
    );
  });

  it('has a breadcrumb to the collection and to the category section of its list', () => {
    renderWithIntl(<PiecePage kind="jewelry" piece={ring} related={[]} />);
    const nav = screen.getByRole('navigation', { name: 'Navigare' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/bijuterii', '/bijuterii#rings']);
    expect(links[0]).toHaveTextContent('Bijuterii');
    expect(links[1]).toHaveTextContent(/^INELE$/);
  });

  it('puts the fixed source / dimensions / year rows first for a curated work, and no category crumb', () => {
    renderWithIntl(<PiecePage kind="eco-glass" piece={vessel} related={[]} />);
    expect(screen.getByText('Sticlă reciclată · cuptor')).toBeInTheDocument();
    const rows = screen.getByRole('heading', { name: /specificații/i }).nextElementSibling as HTMLElement;
    expect([...rows.children].map((r) => r.firstElementChild?.textContent)).toEqual(['SURSĂ', 'DIMENSIUNI', 'AN', 'GREUTATE']);
    expect(within(rows).getByText('2025')).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Navigare' });
    expect(within(nav).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/sticla-eco']);
  });
});

describe('PiecePage gallery', () => {
  const video: Media = { id: 13, url: '/uploads/clip.mp4', mime: 'video/mp4' };
  const withGallery: JewelryPiece = { ...ring, gallery: [image(11, 'a'), image(12, 'b'), video] };

  it('makes the main photo and each gallery photo a button, and plays clips in place', () => {
    const { container } = renderWithIntl(<PiecePage kind="jewelry" piece={withGallery} related={[]} />);
    const gallery = screen.getByTestId('piece-gallery');
    expect(within(gallery).getAllByRole('button', { name: /Vezi fotografia \d/ })).toHaveLength(3);
    const videos = container.querySelectorAll('video');
    expect(videos).toHaveLength(1);
    expect(videos[0]).toHaveAttribute('controls');
    expect(videos[0]).toHaveAttribute('preload', 'metadata');
    expect(videos[0]).toHaveAttribute('src', expect.stringContaining('/uploads/clip.mp4'));
  });

  it('opens the lightbox over all photos when a photo is clicked', () => {
    renderWithIntl(<PiecePage kind="jewelry" piece={withGallery} related={[]} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Vezi fotografia 2' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-label', 'Inel sigiliu cu onix');
    expect(within(dialog).getByText('2 / 3')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Închide' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('PiecePage, bare piece', () => {
  it('renders the title and contact button without empty blocks, over the tinted placeholder', () => {
    const { container } = renderWithIntl(<PiecePage kind="jewelry" piece={bare} related={[]} />);
    const h1 = screen.getByRole('heading', { level: 1, name: 'Inel simplu' });
    expect(screen.getByRole('link', { name: /Scrie-mi despre piesă/ })).toHaveAttribute('href', '/contact?piece=Inel%20simplu');
    expect(screen.queryByRole('heading', { name: /specificații/i })).toBeNull();
    expect(container.querySelector('.whitespace-pre-line')).toBeNull();
    // The details column holds the title and the contact button, nothing else.
    expect(h1.parentElement!.children).toHaveLength(2);
    const gallery = screen.getByTestId('piece-gallery');
    expect(gallery.querySelector('img, video, button, [role="button"]')).toBeNull();
    expect(gallery.querySelector('.bg-ph-warm')).not.toBeNull();
    // No related tiles, no related heading.
    expect(screen.queryByText('ALTE PIESE DIN ACEEAȘI CATEGORIE')).toBeNull();
  });
});

describe('PiecePage, other pieces', () => {
  it('shows the related tiles under a lower-level heading, each linking to its piece page', () => {
    renderWithIntl(<PiecePage kind="jewelry" piece={ring} related={[jewel(5, 'rings'), jewel(6, 'rings')]} />);
    const heading = screen.getByRole('heading', { name: 'ALTE PIESE DIN ACEEAȘI CATEGORIE' });
    expect(heading.tagName).toBe('H2');
    expect(screen.getByRole('link', { name: 'Piesa 5' })).toHaveAttribute('href', '/bijuterii/piesa-5');
    expect(screen.getByRole('link', { name: 'Piesa 6' })).toHaveAttribute('href', '/bijuterii/piesa-6');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('names the collection, not a category, for eco glass and décor', () => {
    const other = { ...vessel, id: 4, documentId: 'other', slug: 'bol-chihlimbar', title: 'Bol Chihlimbar' };
    renderWithIntl(<PiecePage kind="decor" piece={vessel} related={[other]} />);
    expect(screen.getByRole('heading', { name: 'ALTE PIESE DIN COLECȚIE' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bol Chihlimbar' })).toHaveAttribute('href', '/decor/bol-chihlimbar');
  });
});

describe('related', () => {
  it('keeps the same category only, never the current piece, at most four, in list order', () => {
    const current = jewel(3, 'rings');
    const all = [jewel(1, 'rings'), jewel(2, 'earrings'), current, jewel(4, 'rings'), jewel(5, 'rings'),
      jewel(6, 'necklaces'), jewel(7, 'rings'), jewel(8, 'rings')];
    expect(related(all, current).map((p) => p.id)).toEqual([1, 4, 5, 7]);
  });

  it('returns the rest of the collection, in order, for a type without categories', () => {
    const works = [1, 2, 3, 4].map((id) => ({ ...vessel, id, documentId: `w${id}`, slug: `w-${id}` }));
    expect(related(works, works[1]).map((p) => p.id)).toEqual([1, 3, 4]);
  });

  it('skips entries without a slug: they have no page to link to', () => {
    const current = jewel(1, 'rings');
    expect(related([current, jewel(2, 'rings', ''), jewel(3, 'rings')], current).map((p) => p.id)).toEqual([3]);
  });
});

describe('PiecePage in English', () => {
  it('builds the breadcrumb and contact link under /en', () => {
    const band = { ...ring, slug: 'verigheta-ciocanita', title: 'Hammered Band' };
    renderWithIntl(<PiecePage kind="jewelry" piece={band} related={[jewel(5, 'rings')]} />, 'en');
    const nav = screen.getByRole('navigation', { name: 'Breadcrumb' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/en/jewelry', '/en/jewelry#rings']);
    expect(links[1]).toHaveTextContent(/^RINGS$/);
    expect(screen.getByRole('link', { name: /Write to me about this piece/ })).toHaveAttribute(
      'href', '/en/contact?piece=Hammered%20Band',
    );
    expect(screen.getByRole('heading', { name: 'MORE FROM THIS CATEGORY' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Piesa 5' })).toHaveAttribute('href', '/en/jewelry/piesa-5');
    expect(screen.getByRole('heading', { name: /specifications/i })).toBeInTheDocument();
  });
});

describe('PiecePage when the piece could not be read', () => {
  it('reports the error instead of the piece, with the breadcrumb and one h1', () => {
    renderWithIntl(<PiecePage kind="tiaras" piece={null} related={[]} />);
    expect(screen.getByRole('alert')).toHaveTextContent(/nu pot fi încărcate/i);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.queryByRole('link', { name: /Scrie-mi/ })).toBeNull();
    const nav = screen.getByRole('navigation', { name: 'Navigare' });
    expect(within(nav).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/diademe']);
  });
});
