import type { ColorKey, Media } from '../lib/types';
import type { Tone } from '../theme/accents';
import { ACCENT_BG } from '../theme/accents';
import AccentImage from './AccentImage';
import PieceLink from './PieceLink';
import type { PiecePathname } from './PieceLink';
import PieceMeta from './PieceMeta';

interface Props {
  piece: {
    slug: string; title: string; photo?: Media | null; year?: number;
    description?: string | null; priceText?: string | null;
  };
  pathname: PiecePathname;
  accent: ColorKey;
  tone: Tone;
}

/**
 * A piece in a grid: photo, title (a stretched link to the piece page), year,
 * then its short description and price. Used by the catalog sections and the
 * "other pieces" row of a piece page.
 */
export default function PieceTile({ piece, pathname, accent, tone }: Props) {
  return (
    <div className="relative">
      {/* Without Strapi alt text, the piece's title describes the photo (as on the piece page). */}
      <AccentImage media={piece.photo} alt={piece.photo?.alternativeText || piece.title} tone={tone} accentClass={ACCENT_BG[accent]} sizes="(min-width: 768px) 25vw, 50vw" />
      <div className="mt-3 flex items-baseline justify-between">
        <PieceLink pathname={pathname} slug={piece.slug} className="font-chakra text-[14px] font-semibold md:text-[16px]">
          {piece.title}
        </PieceLink>
        <span className="font-mono text-[10px] text-muted">{piece.year}</span>
      </div>
      <PieceMeta description={piece.description} price={piece.priceText} />
    </div>
  );
}
