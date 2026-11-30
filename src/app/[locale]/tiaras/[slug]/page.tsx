import PiecePage from '../../../../components/PiecePage';
import { loadPiece, pieceMetadata, pieceStaticParams } from '../../../../lib/pieces';

/** Slugs not prerendered (new pieces) are generated on their first visit. */
export const dynamicParams = true;
/** Regenerated at most every five minutes, besides the Strapi webhook. */
export const revalidate = 300;

export function generateStaticParams({ params }: { params: { locale: string } }) {
  return pieceStaticParams('tiaras', params.locale);
}

export async function generateMetadata({ params }: PageProps<'/[locale]/tiaras/[slug]'>) {
  return pieceMetadata('tiaras', await params);
}

export default async function TiaraPiecePage({ params }: PageProps<'/[locale]/tiaras/[slug]'>) {
  return <PiecePage kind="tiaras" {...await loadPiece('tiaras', await params)} />;
}
