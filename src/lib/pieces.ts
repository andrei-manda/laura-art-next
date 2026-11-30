/**
 * The four piece collections and what their detail pages share: the single
 * place tying a route to its Strapi collection, accent and copy, plus the
 * reads behind a piece page. Server-only (reads Strapi).
 */
import 'server-only';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { routing } from '../i18n/routing';
import type { Collection } from './strapi';
import { readBySlug, readList, readSlugs } from './strapi';
import type { ColorKey, CuratedWork, DiademePiece, JewelryPiece } from './types';
import type { Locale, Localized } from './copy';
import { copy } from './copy';
import { previewImage, slimPhotos } from './media';
import { entryLocales } from './entries';
import { absoluteUrl, excerpt, notFoundMetadata, pageMetadata, unavailableMetadata } from './seo';
import { breadcrumbLd, productLd } from './jsonld';
import type { JsonLdObject } from './jsonld';
import type { Tone } from '../theme/accents';
import type { CatalogPageContent, CuratedPageContent, ImagePath } from '../content/types';
import type { PiecePathname } from '../components/PieceLink';
import { JEWELRY } from '../content/jewelry';
import { DIADEME } from '../content/diademe';
import { ECO_GLASS } from '../content/ecoGlass';
import { DECOR } from '../content/decor';
import { SEO } from '../content/seo';
import { PIECE } from '../content/piece';
import { UI } from '../content/ui';

export type PieceKind = 'jewelry' | 'tiaras' | 'eco-glass' | 'decor';

/** Any entry that has a piece page. Jewelry and tiaras carry a `category`; curated works don't. */
export type Piece = JewelryPiece | DiademePiece | CuratedWork;

interface CollectionConfig {
  collection: Collection;
  /** The internal path of the collection's list page. */
  listPath: '/jewelry' | '/tiaras' | '/eco-glass' | '/decor';
  /** The internal path of its piece pages. */
  detailPath: PiecePathname;
  accent: ColorKey;
  tone: Tone;
  /** The list page's copy: category labels (catalog collections) and the band image. */
  content: Localized<CatalogPageContent | CuratedPageContent>;
  /** The list page's band image: a piece's fallback preview picture. */
  bandImage: ImagePath;
  /** Its name in the navigation (`ui.nav`), used as the breadcrumb's first step. */
  navKey: 'jewelry' | 'diademe' | 'ecoGlass' | 'decor';
}

/**
 * The four collections. `satisfies` keeps each entry's own types (e.g. the
 * jewelry copy's categories), so list pages read their settings from here.
 */
export const COLLECTIONS = {
  jewelry: {
    collection: 'jewelry-pieces', listPath: '/jewelry', detailPath: '/jewelry/[slug]',
    accent: 'gold', tone: 'ph-warm', content: JEWELRY, bandImage: JEWELRY.ro.bandImage!, navKey: 'jewelry',
  },
  tiaras: {
    collection: 'diademe-pieces', listPath: '/tiaras', detailPath: '/tiaras/[slug]',
    accent: 'rose', tone: 'ph-warm', content: DIADEME, bandImage: DIADEME.ro.bandImage!, navKey: 'diademe',
  },
  'eco-glass': {
    collection: 'eco-glass-works', listPath: '/eco-glass', detailPath: '/eco-glass/[slug]',
    accent: 'teal', tone: 'ph', content: ECO_GLASS, bandImage: ECO_GLASS.ro.bandImage!, navKey: 'ecoGlass',
  },
  decor: {
    collection: 'decor-works', listPath: '/decor', detailPath: '/decor/[slug]',
    accent: 'green', tone: 'ph', content: DECOR, bandImage: DECOR.ro.bandImage!, navKey: 'decor',
  },
} satisfies Record<PieceKind, CollectionConfig>;

const MAX_RELATED = 4;

/** The piece's category, for the types that have one. */
export const categoryOf = (piece: Piece): string | undefined =>
  'category' in piece && piece.category ? piece.category : undefined;

/**
 * Up to four other pieces for the "other pieces" tiles: the same category when
 * the type has one, otherwise the rest of the collection; in list order, never
 * the current piece, and only entries with a slug (the others have no page).
 */
export function related<T extends Piece>(all: T[], current: T): T[] {
  const category = categoryOf(current);
  return all
    .filter((p) => p.documentId !== current.documentId && p.slug && (!category || categoryOf(p) === category))
    .slice(0, MAX_RELATED);
}

/**
 * The slugs to prerender for one language (called once per locale of the
 * parent [locale] segment). Strapi unreachable → none: the build still passes
 * and every piece page is generated on its first visit instead.
 */
export async function pieceStaticParams(kind: PieceKind, locale: string): Promise<{ slug: string }[]> {
  if (!hasLocale(routing.locales, locale)) return [];
  const read = await readSlugs(COLLECTIONS[kind].collection, locale);
  if (!read.ok) return [];
  return read.data.filter((p) => p.slug).map((p) => ({ slug: p.slug }));
}

export interface LoadedPiece {
  /** `null`: the piece could not be read (Strapi unreachable). */
  piece: Piece | null;
  related: Piece[];
  /** The languages the piece exists in (empty while it could not be read). */
  locales: Locale[];
  /** Its structured data: breadcrumb and product (none while it could not be read). */
  jsonLd: JsonLdObject[];
}

/**
 * Breadcrumb (collection → piece) and product, for search engines. The
 * product shows only the piece's own photo: a piece without one has no image
 * there (the band image stands in for link previews only, see pieceMetadata).
 */
function pieceJsonLd(kind: PieceKind, locale: Locale, piece: Piece): JsonLdObject[] {
  const config = COLLECTIONS[kind];
  const url = absoluteUrl(locale, { pathname: config.detailPath, params: { slug: piece.slug } });
  const image = previewImage(piece.photo)?.url ?? null;
  return [
    breadcrumbLd([
      { name: copy(UI, locale).nav[config.navKey], url: absoluteUrl(locale, config.listPath) },
      { name: piece.title, url },
    ]),
    productLd(piece, url, image),
  ];
}

/** The piece in one language: found, missing (`data: null`) or unreadable (`ok: false`). */
function readPiece(kind: PieceKind, slug: string, locale: Locale) {
  return readBySlug<Piece>(COLLECTIONS[kind].collection, slug, locale);
}

/**
 * Everything a piece page renders. No such entry in this language → 404
 * (`notFound()` throws). Strapi could not be asked → `piece: null`: the page
 * shows the "could not load" state, and is never cached as missing. Media are
 * trimmed to what the browser needs.
 */
export async function loadPiece(kind: PieceKind, { locale, slug }: { locale: string; slug: string }): Promise<LoadedPiece> {
  if (!hasLocale(routing.locales, locale)) notFound();
  const { collection } = COLLECTIONS[kind];
  const read = await readPiece(kind, slug, locale);
  if (!read.ok) return { piece: null, related: [], locales: [], jsonLd: [] };
  if (!read.data) notFound();
  const piece = read.data;
  const [list, locales] = await Promise.all([readList<Piece>(collection, locale), entryLocales(collection, slug, locale, piece.documentId)]);
  return {
    piece: slimPhotos(piece),
    related: list.ok ? related(list.data, piece).map(slimPhotos) : [],
    locales,
    jsonLd: pieceJsonLd(kind, locale, piece),
  };
}

/**
 * A piece page's metadata: the piece's title, its description (or caption,
 * or material line; else the collection's own description), its main photo
 * (else the collection's band image), and alternates for the languages it
 * exists in. Unreadable → "could not load", not indexed. Missing → the 404 title.
 */
export async function pieceMetadata(kind: PieceKind, { locale, slug }: { locale: string; slug: string }): Promise<Metadata> {
  if (!hasLocale(routing.locales, locale)) notFound();
  const config = COLLECTIONS[kind];
  const read = await readPiece(kind, slug, locale);
  if (!read.ok) return unavailableMetadata(copy(PIECE, locale).notLoadedTitle);
  // No such entry: the page answers 404 (notFound()), titled by [locale]/not-found.
  if (!read.data) return notFoundMetadata(locale);
  const piece = read.data;
  const work = piece as Partial<CuratedWork>;
  return pageMetadata({
    locale,
    href: { pathname: config.detailPath, params: { slug: piece.slug || slug } },
    title: piece.title,
    description: excerpt(piece.description || piece.caption || work.materialLine) || SEO[locale][kind].description,
    image: previewImage(piece.photo),
    fallbackImage: config.bandImage,
    locales: await entryLocales(config.collection, slug, locale, piece.documentId),
  });
}
