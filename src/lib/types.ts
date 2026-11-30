/** One of the smaller copies Strapi makes of an image upload. */
export interface MediaFormat {
  url: string;
  width?: number;
  height?: number;
}

export interface Media {
  id: number;
  url: string;
  alternativeText?: string | null;
  mime?: string;
  width?: number;
  height?: number;
  /**
   * Strapi's resized copies (an image smaller than a format has none of it).
   * Server-side only: used for share previews and structured data, and
   * dropped by slimMedia before media reach client components.
   */
  formats?: { large?: MediaFormat; medium?: MediaFormat; small?: MediaFormat; thumbnail?: MediaFormat } | null;
}

export type ColorKey = 'gold' | 'teal' | 'rose' | 'green' | 'purple' | 'cobalt';
export type JewelryCategory = 'earrings' | 'rings' | 'necklaces' | 'hairpins' | 'body' | 'others';
export type DiademeCategory = 'bridal' | 'crowns' | 'hair-vines' | 'combs';

export interface PieceSpec { id: number; label: string; value: string }

export interface CatalogItem<C extends string = string> {
  id: number; documentId: string; title: string; photo?: Media | null;
  /** The entry's address segment; may be empty on old entries — skip those when building links. */
  slug: string;
  /** Extra photos shown on the piece's own page. */
  gallery?: Media[] | null;
  year?: number; caption?: string; category: C; sortOrder: number;
  /** A sentence or two under the title, and the price as Laura writes it ("350 lei", "la cerere"). */
  description?: string | null; priceText?: string | null;
  specs?: PieceSpec[] | null;
  /** When the entry was created in Strapi (ISO); the home rows show the newest photo. */
  createdAt?: string;
}

export interface CuratedWork {
  id: number; documentId: string; title: string; photo?: Media | null;
  /** The entry's address segment; may be empty on old entries — skip those when building links. */
  slug: string;
  /** Extra photos shown on the work's own page. */
  gallery?: Media[] | null;
  year?: number; materialLine?: string; caption?: string; sortOrder: number;
  pieceNumber?: string; source?: string; dimensions?: string; priceText?: string; description?: string;
  featured?: boolean | null;
  specs?: PieceSpec[] | null;
  /** When the entry was created in Strapi (ISO); the home rows show the newest photo. */
  createdAt?: string;
}

export type JewelryPiece = CatalogItem<JewelryCategory>;
export type DiademePiece = CatalogItem<DiademeCategory>;
export type EcoGlassWork = CuratedWork;
export type DecorWork = CuratedWork;

export type ExhibitionStatus = 'upcoming' | 'past';

export interface WorkshopSlot { date: string; time: string; capacity: number; spotsLeft: number }
export type WorkshopMedia = Media & { mime: string };

export interface Workshop {
  id: number; documentId: string; title: string;
  /** The workshop's address segment; may be empty on old entries — skip those when building links. */
  slug: string;
  description?: string | null;
  /** Longer text shown on the workshop's own page. */
  details?: string | null;
  /** Set by hand in Strapi; past workshops move to their own list and take no sign-ups. */
  workshopStatus: 'upcoming' | 'past';
  media: WorkshopMedia[]; sessions: WorkshopSlot[];
  type: { documentId: string; name: string } | null;
  sortOrder: number; createdAt: string;
}

export interface Exhibition {
  id: number; documentId: string; title: string; slug: string;
  banner?: Media | null; dateText?: string; location?: string; description?: string;
  exhibitionStatus: ExhibitionStatus; venue?: string; city?: string; year?: string;
  detailIntro?: string; photos?: Media[] | null; sortOrder: number;
  featured?: boolean | null;
  /** When the entry was created in Strapi (ISO); the home row shows the newest banner. */
  createdAt?: string;
}
