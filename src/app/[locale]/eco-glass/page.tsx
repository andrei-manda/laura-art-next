import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { readList } from '../../../lib/strapi';
import type { EcoGlassWork } from '../../../lib/types';
import { COLLECTIONS } from '../../../lib/pieces';
import { slimPhotos } from '../../../lib/media';
import { staticPageMetadata } from '../../../lib/seo';
import { SITE } from '../../../content/site';
import { copy } from '../../../lib/copy';
import { routing } from '../../../i18n/routing';
import CuratedPageLayout from '../../../components/CuratedPageLayout';

/** Regenerated at most every five minutes, besides the Strapi webhook. */
export const revalidate = 300;

const config = COLLECTIONS['eco-glass'];

export async function generateMetadata({ params }: PageProps<'/[locale]/eco-glass'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const read = await readList<EcoGlassWork>(config.collection, locale);
  return staticPageMetadata({ locale, page: 'eco-glass', href: config.listPath, image: config.bandImage, available: read.ok });
}

export default async function EcoGlassPage({ params }: PageProps<'/[locale]/eco-glass'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const read = await readList<EcoGlassWork>(config.collection, locale);

  return (
    <CuratedPageLayout
      page={copy(config.content, locale)}
      works={read.ok ? read.data.map(slimPhotos) : []}
      unavailable={!read.ok}
      piecePath={config.detailPath}
      accent={config.accent}
      tone={config.tone}
      bandBgClass="bg-[#E2E6E4]"
      endCardTextClass="text-[#F1F6F4]"
      ctaTintClass="text-[#E3EFEC]"
      carouselClass="eg-carousel"
      email={SITE.email}
    />
  );
}
