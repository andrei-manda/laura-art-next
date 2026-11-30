import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { readList } from '../../../lib/strapi';
import type { JewelryPiece } from '../../../lib/types';
import { COLLECTIONS } from '../../../lib/pieces';
import { slimPhotos } from '../../../lib/media';
import { staticPageMetadata } from '../../../lib/seo';
import { SITE } from '../../../content/site';
import { copy } from '../../../lib/copy';
import { routing } from '../../../i18n/routing';
import CatalogPageLayout from '../../../components/CatalogPageLayout';

/** Regenerated at most every five minutes, besides the Strapi webhook. */
export const revalidate = 300;

const config = COLLECTIONS['jewelry'];

export async function generateMetadata({ params }: PageProps<'/[locale]/jewelry'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const read = await readList<JewelryPiece>(config.collection, locale);
  return staticPageMetadata({ locale, page: 'jewelry', href: config.listPath, image: config.bandImage, available: read.ok });
}

export default async function JewelryPage({ params }: PageProps<'/[locale]/jewelry'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const read = await readList<JewelryPiece>(config.collection, locale);

  return (
    <CatalogPageLayout
      page={copy(config.content, locale)}
      items={read.ok ? read.data.map(slimPhotos) : []}
      unavailable={!read.ok}
      piecePath={config.detailPath}
      accent={config.accent}
      tone={config.tone}
      ctaTintClass="text-[#F6ECD4]"
      email={SITE.email}
    />
  );
}
