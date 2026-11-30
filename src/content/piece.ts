import type { Localized } from '../lib/copy';

const ro = {
  /** The breadcrumb's accessible name. */
  breadcrumbLabel: 'Navigare',
  contactCta: 'Scrie-mi despre piesă',
  /** Over the "other pieces" tiles: same category (jewelry, tiaras) or the rest of the collection. */
  relatedLabel: { category: 'ALTE PIESE DIN ACEEAȘI CATEGORIE', collection: 'ALTE PIESE DIN COLECȚIE' },
  viewPhoto: (n: number) => `Vezi fotografia ${n}`,
  /** The heading shown when the piece could not be read from Strapi (not a 404: the page retries). */
  notLoadedTitle: 'Piesa nu poate fi afișată acum',
};

/** Copy for a piece's own page, in both languages. */
export const PIECE: Localized<typeof ro> = {
  ro,
  en: {
    breadcrumbLabel: 'Breadcrumb',
    contactCta: 'Write to me about this piece',
    relatedLabel: { category: 'MORE FROM THIS CATEGORY', collection: 'MORE FROM THE COLLECTION' },
    viewPhoto: (n: number) => `View photo ${n}`,
    notLoadedTitle: 'This piece can’t be shown right now',
  },
};
