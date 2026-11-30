import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { readBySlug, readList } from '../../../../lib/strapi';
import type { Workshop } from '../../../../lib/types';
import type { Locale } from '../../../../lib/copy';
import { copy } from '../../../../lib/copy';
import { mediaUrl, previewImage } from '../../../../lib/media';
import { slimMedia } from '../../../../lib/workshops';
import { entryLocales } from '../../../../lib/entries';
import { absoluteUrl, excerpt, notFoundMetadata, pageMetadata, unavailableMetadata } from '../../../../lib/seo';
import { breadcrumbLd, eventLd, futureSessions } from '../../../../lib/jsonld';
import { WORKSHOPS } from '../../../../content/workshops';
import { SEO } from '../../../../content/seo';
import { routing } from '../../../../i18n/routing';
import { Link, permanentRedirect } from '../../../../i18n/navigation';
import CategoryHero from '../../../../components/CategoryHero';
import SectionHeading from '../../../../components/SectionHeading';
import LoadError from '../../../../components/LoadError';
import WorkshopGallery from '../../../../components/WorkshopGallery';
import JsonLd from '../../../../components/JsonLd';
import { AvailableLocales } from '../../../../components/AvailableLocales';

/** Workshops added after the build are generated on their first visit. */
export const dynamicParams = true;
/** Regenerated at most every five minutes, besides the Strapi webhook. */
export const revalidate = 300;

/**
 * The workshops to prerender for one language (once per locale of the parent
 * segment): every one with a slug. Strapi unreachable → none, and the build
 * still passes.
 */
export async function generateStaticParams({ params }: { params: { locale: string } }) {
  if (!hasLocale(routing.locales, params.locale)) return [];
  const read = await readList<Workshop>('workshops', params.locale);
  if (!read.ok) return [];
  return read.data.filter((w) => w.slug).map((w) => ({ slug: w.slug }));
}

/** The first image the workshop has (videos are skipped), for its preview: Strapi's large copy, sized, or null. */
const firstPicture = (workshop: Workshop) => previewImage(workshop.media.find((m) => m.mime.startsWith('image/')));

/**
 * Title, description (the short text, else the details, else the workshops
 * page's own), first photo, and alternates for the languages the workshop
 * exists in. Unreadable → "could not load", not indexed.
 */
export async function generateMetadata({ params }: PageProps<'/[locale]/workshops/[slug]'>): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const read = await readBySlug<Workshop>('workshops', slug, locale);
  if (!read.ok) return unavailableMetadata(copy(WORKSHOPS, locale).detail.notLoadedTitle);
  const workshop = read.data;
  // No such entry: the page answers 404 (notFound()), titled by [locale]/not-found.
  if (!workshop) return notFoundMetadata(locale);
  // An old documentId address redirects to the slug one, which is the canonical.
  const canonicalSlug = workshop.slug || slug;
  return pageMetadata({
    locale,
    href: { pathname: '/workshops/[slug]', params: { slug: canonicalSlug } },
    title: workshop.title,
    description: excerpt(workshop.description || workshop.details) || SEO[locale].workshops.description,
    image: firstPicture(workshop),
    locales: await entryLocales('workshops', canonicalSlug, locale, workshop.documentId),
  });
}

const crumbLink = 'text-purple no-underline hover:underline';

/** Breadcrumb in the hero's label line: each level above this page is a link. */
function Crumbs({ locale, workshop }: { locale: Locale; workshop: Workshop | null }) {
  const t = copy(WORKSHOPS, locale).detail;
  const past = workshop?.workshopStatus === 'past';
  return (
    <nav aria-label={t.breadcrumbLabel} className="flex flex-wrap items-center gap-x-2">
      <Link href="/workshops" className={crumbLink}>{t.accentLabel}</Link>
      {past && (
        <>
          <span aria-hidden="true">·</span>
          <Link href={{ pathname: '/workshops', hash: 'trecute' }} className={crumbLink}>{t.pastCrumb}</Link>
        </>
      )}
      {workshop?.type && (
        <>
          <span aria-hidden="true">·</span>
          <span>{workshop.type.name.toUpperCase()}</span>
        </>
      )}
    </nav>
  );
}

/**
 * One workshop on its own page: the text Laura wrote and everything she
 * uploaded. Addressed by slug; an old address by documentId (the API accepts
 * both) is sent permanently to the slug address.
 */
export default async function WorkshopPage({ params }: PageProps<'/[locale]/workshops/[slug]'>) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const page = copy(WORKSHOPS, locale);
  const t = page.detail;

  const read = await readBySlug<Workshop>('workshops', slug, locale);
  if (!read.ok) {
    // Strapi could not be asked: say so, and let the next regeneration retry.
    return (
      <div className="rise-in">
        <CategoryHero accent="purple" accentLabel={<Crumbs locale={locale} workshop={null} />} title={t.notLoadedTitle} />
        <div className="container-site">
          <LoadError inline />
        </div>
      </div>
    );
  }
  const workshop = read.data;
  if (!workshop) notFound();
  if (workshop.slug && workshop.slug !== slug) {
    permanentRedirect({ href: { pathname: '/workshops/[slug]', params: { slug: workshop.slug } }, locale });
  }

  const past = workshop.workshopStatus === 'past';
  // The address this page is canonical at: its slug, or (an old entry without
  // one) the documentId it was reached by, as in generateMetadata.
  const canonicalSlug = workshop.slug || slug;
  const url = absoluteUrl(locale, { pathname: '/workshops/[slug]', params: { slug: canonicalSlug } });
  const locales = await entryLocales('workshops', canonicalSlug, locale, workshop.documentId);
  // One event per session still to come (as of this regeneration); a finished workshop has none.
  const events = past ? [] : futureSessions(workshop.sessions, new Date()).map((s) => eventLd(workshop, s, url));
  const jsonLd = [
    breadcrumbLd([
      { name: SEO[locale].workshops.title, url: absoluteUrl(locale, '/workshops') },
      { name: workshop.title, url },
    ]),
    ...events,
  ];
  const photos = workshop.media.filter((m) => m.mime.startsWith('image/')).map((m) => slimMedia(m));
  const clips = workshop.media.filter((m) => m.mime.startsWith('video/'));

  return (
    <div className="rise-in">
      <AvailableLocales locales={locales} />
      <JsonLd data={jsonLd} />
      <CategoryHero
        accent="purple"
        accentLabel={<Crumbs locale={locale} workshop={workshop} />}
        title={workshop.title}
        // The description sells an upcoming date; a finished workshop is told by its details.
        paragraph={past ? undefined : workshop.description ?? undefined}
      />

      {workshop.details && (
        <div className={`container-site ${past ? 'pt-6' : 'pt-10'}`}>
          <p className="max-w-[720px] whitespace-pre-line text-[16px] leading-[1.8] text-body">{workshop.details}</p>
        </div>
      )}

      {!past && (
        <div className="container-site pt-8">
          <Link
            href="/workshops"
            className="border-b-2 border-purple pb-1 font-chakra text-[12px] font-semibold uppercase tracking-[.14em] text-ink no-underline"
          >
            {t.signUpLinkText} <span aria-hidden="true">→</span>
          </Link>
        </div>
      )}

      <div className="container-site pt-12">
        <SectionHeading
          label={`${t.galleryLabel} — ${String(workshop.media.length).padStart(2, '0')} ${t.photosUnit}`}
          accent="purple"
          className="mb-7"
        />

        {clips.length > 0 && (
          <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {clips.map((clip) => (
              <video
                key={clip.id}
                controls
                preload="metadata"
                src={mediaUrl(clip) ?? undefined}
                aria-label={clip.alternativeText || workshop.title}
                className="aspect-video w-full bg-ink object-cover"
              />
            ))}
          </div>
        )}

        <WorkshopGallery title={workshop.title} photos={photos} />

        {workshop.media.length === 0 && (
          <div className="py-14 text-center font-mono text-[12px] text-muted">{t.photosEmpty}</div>
        )}
      </div>

      <div className="container-site pb-16 pt-16">
        <Link
          href="/workshops"
          className="border-b-2 border-purple pb-1 font-chakra text-[12px] font-semibold uppercase tracking-[.14em] text-ink no-underline"
        >
          {t.footerBackText}
        </Link>
      </div>
    </div>
  );
}
