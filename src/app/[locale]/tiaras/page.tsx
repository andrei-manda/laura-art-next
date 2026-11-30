import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { readList } from '../../../lib/strapi';
import type { DiademePiece } from '../../../lib/types';
import { COLLECTIONS } from '../../../lib/pieces';
import { slimPhotos } from '../../../lib/media';
import { staticPageMetadata } from '../../../lib/seo';
import { SITE } from '../../../content/site';
import { copy } from '../../../lib/copy';
import { routing } from '../../../i18n/routing';
import CatalogPageLayout from '../../../components/CatalogPageLayout';

/** Regenerated at most every five minutes, besides the Strapi webhook. */
export const revalidate = 300;

const config = COLLECTIONS['tiaras'];

export async function generateMetadata({ params }: PageProps<'/[locale]/tiaras'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const read = await readList<DiademePiece>(config.collection, locale);
  return staticPageMetadata({ locale, page: 'tiaras', href: config.listPath, image: config.bandImage, available: read.ok });
}

export default async function DiademePage({ params }: PageProps<'/[locale]/tiaras'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const read = await readList<DiademePiece>(config.collection, locale);

  return (
    <CatalogPageLayout
      page={copy(config.content, locale)}
      items={read.ok ? read.data.map(slimPhotos) : []}
      unavailable={!read.ok}
      piecePath={config.detailPath}
      accent={config.accent}
      tone={config.tone}
      ctaTintClass="text-[#F7E7EA]"
      email={SITE.email}
    />
  );
}
