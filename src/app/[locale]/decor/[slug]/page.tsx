import PiecePage from '../../../../components/PiecePage';
import { loadPiece, pieceMetadata, pieceStaticParams } from '../../../../lib/pieces';

/** Slugs not prerendered (new pieces) are generated on their first visit. */
export const dynamicParams = true;
/** Regenerated at most every five minutes, besides the Strapi webhook. */
export const revalidate = 300;

export function generateStaticParams({ params }: { params: { locale: string } }) {
  return pieceStaticParams('decor', params.locale);
}

export async function generateMetadata({ params }: PageProps<'/[locale]/decor/[slug]'>) {
  return pieceMetadata('decor', await params);
}

export default async function DecorPiecePage({ params }: PageProps<'/[locale]/decor/[slug]'>) {
  return <PiecePage kind="decor" {...await loadPiece('decor', await params)} />;
}
