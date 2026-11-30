import type { ReactNode } from 'react';
import { Link } from '../i18n/navigation';

/** The internal path of each collection's piece page. */
export type PiecePathname = '/jewelry/[slug]' | '/tiaras/[slug]' | '/eco-glass/[slug]' | '/decor/[slug]';

/**
 * Stretched link: the ::after covers the nearest positioned ancestor (the tile,
 * which must be `relative`), so the whole tile is clickable while the title
 * stays the link text. The focus ring is drawn around that whole area.
 */
const STRETCHED =
  'text-inherit no-underline outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ink';

interface Props {
  pathname: PiecePathname;
  /** The entry's slug; an empty one (old entries) has no page, so nothing is linked. */
  slug: string;
  /** The title's own classes; the unlinked title keeps them on a <span>. */
  className?: string;
  /** The piece's title — the link text. */
  children: ReactNode;
}

/**
 * A piece's title as a link to the piece's own page, in the current language,
 * stretched over its tile. Without a slug the title renders as plain text.
 * Works in server and client components alike.
 */
export default function PieceLink({ pathname, slug, className, children }: Props) {
  if (!slug) return className ? <span className={className}>{children}</span> : <>{children}</>;
  return (
    <Link href={{ pathname, params: { slug } }} className={className ? `${className} ${STRETCHED}` : STRETCHED}>
      {children}
    </Link>
  );
}
