import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { readBySlug, readSlugs } from '../../../../lib/strapi';
import type { Exhibition } from '../../../../lib/types';
import type { SpecRow } from '../../../../content/types';
import { copy } from '../../../../lib/copy';
import { previewImage, slimMedia } from '../../../../lib/media';
import { entryLocales } from '../../../../lib/entries';
import { absoluteUrl, excerpt, notFoundMetadata, pageMetadata, unavailableMetadata } from '../../../../lib/seo';
import { breadcrumbLd, exhibitionLd } from '../../../../lib/jsonld';
import { EXHIBITION_DETAIL } from '../../../../content/exhibitions';
import { SEO } from '../../../../content/seo';
import { routing } from '../../../../i18n/routing';
import { Link } from '../../../../i18n/navigation';
import CategoryHero from '../../../../components/CategoryHero';
import SectionHeading from '../../../../components/SectionHeading';
import LoadError from '../../../../components/LoadError';
import ExhibitionGallery from '../../../../components/ExhibitionGallery';
import JsonLd from '../../../../components/JsonLd';
import { AvailableLocales } from '../../../../components/AvailableLocales';

/** Exhibitions added after the build are generated on their first visit. */
export const dynamicParams = true;
/** Regenerated at most every five minutes, besides the Strapi webhook. */
export const revalidate = 300;

/**
 * The exhibitions to prerender for one language (once per locale of the
 * parent segment): every one with a slug. Strapi unreachable → none, and the
 * build still passes.
 */
export async function generateStaticParams({ params }: { params: { locale: string } }) {
  if (!hasLocale(routing.locales, params.locale)) return [];
  const read = await readSlugs('exhibitions', params.locale);
  if (!read.ok) return [];
  return read.data.filter((e) => e.slug).map((e) => ({ slug: e.slug }));
}

/**
 * Title, description (the card text, else the intro, else the exhibitions
 * page's own), banner, and alternates for the languages the exhibition exists
 * in. Unreadable → "could not load", not indexed.
 */
export async function generateMetadata({ params }: PageProps<'/[locale]/exhibitions/[slug]'>): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const read = await readBySlug<Exhibition>('exhibitions', slug, locale);
  if (!read.ok) return unavailableMetadata(copy(EXHIBITION_DETAIL, locale).notLoadedTitle);
  const ex = read.data;
  // No such entry: the page answers 404 (notFound()), titled by [locale]/not-found.
  if (!ex) return notFoundMetadata(locale);
  return pageMetadata({
    locale,
    href: { pathname: '/exhibitions/[slug]', params: { slug } },
    title: ex.title,
    description: excerpt(ex.description || ex.detailIntro) || SEO[locale].exhibitions.description,
    image: previewImage(ex.banner),
    locales: await entryLocales('exhibitions', slug, locale, ex.documentId),
  });
}

const BACK_LINK = 'font-mono text-[11px] tracking-[.1em] text-cobalt no-underline';

/**
 * One exhibition on its own page: dates, place, Laura's intro and the photos.
 * No such exhibition in this language → 404; Strapi could not be asked → the
 * "could not load" text (never cached as missing).
 */
export default async function ExhibitionPage({ params }: PageProps<'/[locale]/exhibitions/[slug]'>) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = copy(EXHIBITION_DETAIL, locale);

  const read = await readBySlug<Exhibition>('exhibitions', slug, locale);
  if (!read.ok) {
    return (
      <div className="rise-in">
        <CategoryHero accent="cobalt" accentLabel={t.accentLabel} title={t.notLoadedTitle}>
          <Link href="/exhibitions" className={BACK_LINK}>{t.backLinkText}</Link>
        </CategoryHero>
        <div className="container-site">
          <LoadError inline />
        </div>
      </div>
    );
  }
  const ex = read.data;
  if (!ex) notFound();

  const url = absoluteUrl(locale, { pathname: '/exhibitions/[slug]', params: { slug } });
  const locales = await entryLocales('exhibitions', slug, locale, ex.documentId);
  const jsonLd = [
    breadcrumbLd([
      { name: SEO[locale].exhibitions.title, url: absoluteUrl(locale, '/exhibitions') },
      { name: ex.title, url },
    ]),
    exhibitionLd(ex, url),
  ];
  const photos = (ex.photos ?? []).map((p) => slimMedia(p));
  const count = String(photos.length).padStart(2, '0');
  const specs: SpecRow[] = [
    { label: t.specLabels.venue, value: ex.venue ?? '' },
    { label: t.specLabels.city, value: ex.city ?? '' },
    { label: t.specLabels.photos, value: count },
    { label: t.specLabels.year, value: ex.year ?? '' },
  ].filter((r) => r.value);

  return (
    <div className="rise-in">
      <AvailableLocales locales={locales} />
      <JsonLd data={jsonLd} />
      <CategoryHero
        accent="cobalt"
        accentLabel={t.accentLabel}
        title={ex.title}
        metaLine={[ex.dateText, ex.location].filter(Boolean).join(' · ')}
        paragraph={ex.detailIntro}
        specs={specs}
      >
        <Link href="/exhibitions" className={BACK_LINK}>{t.backLinkText}</Link>
      </CategoryHero>

      <div className="container-site pt-12">
        <SectionHeading label={`${t.galleryLabel} — ${count} ${t.photosUnit}`} className="mb-7" />
        <ExhibitionGallery title={ex.title} photos={photos} />
      </div>

      <div className="container-site pb-4 pt-16">
        <Link
          href="/exhibitions"
          className="border-b-2 border-cobalt pb-1 font-chakra text-[12px] font-semibold uppercase tracking-[.14em] text-ink no-underline"
        >
          {t.footerBackText}
        </Link>
      </div>
    </div>
  );
}
