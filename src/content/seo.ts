import type { Localized } from '../lib/copy';
import type { ImagePath } from './types';
import { img } from './types';

/** The name every title ends with, and the brand in structured data. */
export const SITE_NAME = "L'AUR-A";

/** The site-wide preview picture, for pages without a picture of their own. */
export const DEFAULT_IMAGE: ImagePath = img('home/hero.jpg');

/** The pages whose title and description are written here (entries take theirs from Strapi). */
export type SeoPage = 'home' | 'jewelry' | 'tiaras' | 'eco-glass' | 'decor' | 'workshops' | 'exhibitions' | 'contact';

export interface PageSeo {
  /**
   * The page's own title; `pageMetadata` adds " — L'AUR-A". The home page's
   * starts with the site name and is used as it is.
   */
  title: string;
  /** At most 155 characters: what search results show under the title. */
  description: string;
}

/**
 * Search-result titles and descriptions per page and language. Also the
 * fallback description of an entry that has no text of its own.
 */
export const SEO: Localized<Record<SeoPage, PageSeo>> = {
  ro: {
    home: {
      title: `${SITE_NAME} — bijuterii lucrate manual și sticlă reciclată, București`,
      description:
        'Bijuterii lucrate manual, diademe, sticlă reciclată și obiecte de decor din studioul L’AUR-A din București. Workshopuri și expoziții.',
    },
    jewelry: {
      title: 'Bijuterii',
      description:
        'Inele, cercei, coliere și agrafe lucrate manual, piesă cu piesă, în studioul L’AUR-A din București. Fiecare bijuterie e unicat.',
    },
    tiaras: {
      title: 'Diademe',
      description:
        'Diademe de mireasă, coroane, hair vines și piepteni pentru păr, lucrate manual în studioul L’AUR-A din București.',
    },
    'eco-glass': {
      title: 'Sticlă eco',
      description:
        'Obiecte din sticlă reciclată: sticle și resturi de geam sparte, topite în cuptor și șlefuite de mână în piese unicat.',
    },
    decor: {
      title: 'Decor funcțional',
      description:
        'Obiecte de decor pentru folosirea zilnică, din alamă recuperată, sticlă și lemn, forjate și asamblate manual în atelier.',
    },
    workshops: {
      title: 'Workshopuri',
      description:
        'Workshopuri în studioul din București: lucrezi cu mâinile tale bijuterii și obiecte din sticlă. Datele viitoare și locurile libere.',
    },
    exhibitions: {
      title: 'Expoziții',
      description:
        'Expozițiile L’AUR-A: cele care urmează și arhiva celor trecute, cu locul, datele și fotografii din fiecare.',
    },
    contact: {
      title: 'Contact',
      description:
        'Scrie-mi despre o piesă, o comandă sau o vizită în studio. Adresa și programul atelierului din București, e-mail și telefon.',
    },
  },
  en: {
    home: {
      title: `${SITE_NAME} — handmade jewelry and recycled glass, Bucharest`,
      description:
        'Handmade jewelry, tiaras, recycled glass and functional décor from the L’AUR-A studio in Bucharest. Workshops and exhibitions.',
    },
    jewelry: {
      title: 'Jewelry',
      description:
        'Rings, earrings, necklaces and hairpins made by hand, one piece at a time, in the L’AUR-A studio in Bucharest. Every piece is one of a kind.',
    },
    tiaras: {
      title: 'Tiaras',
      description:
        'Bridal tiaras, crowns, hair vines and combs, made by hand in the L’AUR-A studio in Bucharest.',
    },
    'eco-glass': {
      title: 'Eco Glass',
      description:
        'Objects in recycled glass: discarded bottles and window offcuts, kiln-formed and ground by hand into one-of-a-kind pieces.',
    },
    decor: {
      title: 'Functional Décor',
      description:
        'Décor made for daily use from salvaged brass, glass and wood, forged and fitted by hand at the bench.',
    },
    workshops: {
      title: 'Workshops',
      description:
        'Workshops in the Bucharest studio: make jewelry and glass objects with your own hands. Upcoming dates and free places.',
    },
    exhibitions: {
      title: 'Exhibitions',
      description:
        'L’AUR-A exhibitions: the upcoming shows and the archive of past ones, with venue, dates and photos from each.',
    },
    contact: {
      title: 'Contact',
      description:
        'Write to me about a piece, a commission or a studio visit. The Bucharest studio’s address and opening hours, email and phone.',
    },
  },
};
