import PiecePage from '../../../../components/PiecePage';
import { loadPiece, pieceMetadata, pieceStaticParams } from '../../../../lib/pieces';

/** Slugs not prerendered (new pieces) are generated on their first visit. */
export const dynamicParams = true;
/** Regenerated at most every five minutes, besides the Strapi webhook. */
export const revalidate = 300;

export function generateStaticParams({ params }: { params: { locale: string } }) {
  return pieceStaticParams('eco-glass', params.locale);
}

export async function generateMetadata({ params }: PageProps<'/[locale]/eco-glass/[slug]'>) {
  return pieceMetadata('eco-glass', await params);
}

export default async function EcoGlassPiecePage({ params }: PageProps<'/[locale]/eco-glass/[slug]'>) {
  return <PiecePage kind="eco-glass" {...await loadPiece('eco-glass', await params)} />;
}
