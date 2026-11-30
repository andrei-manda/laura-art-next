import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { readList } from '../../../lib/strapi';
import type { Exhibition } from '../../../lib/types';
import { pickFeatured } from '../../../lib/featured';
import { EXHIBITIONS } from '../../../content/exhibitions';
import { SITE } from '../../../content/site';
import { copy } from '../../../lib/copy';
import { routing } from '../../../i18n/routing';
import { staticPageMetadata } from '../../../lib/seo';
import { Link } from '../../../i18n/navigation';
import CategoryHero from '../../../components/CategoryHero';
import SectionHeading from '../../../components/SectionHeading';
import FeaturedSplitCard from '../../../components/FeaturedSplitCard';
import CtaSection from '../../../components/CtaSection';
import LoadError from '../../../components/LoadError';
import ExhibitionCard from '../../../components/ExhibitionCard';
import ShowMoreGrid from '../../../components/ShowMoreGrid';

const pad = (n: number) => String(n).padStart(2, '0');

const GRID = 'grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3';

/** "2026" or "2018 — 2025", from the entries' own years. */
function yearRange(list: Exhibition[]): string | undefined {
  const years = list.map((e) => Number.parseInt(e.year ?? '', 10)).filter((y) => !Number.isNaN(y));
  if (years.length === 0) return undefined;
  const lo = Math.min(...years);
  const hi = Math.max(...years);
  return lo === hi ? String(lo) : `${lo} — ${hi}`;
}

/** Regenerated at most every five minutes, besides the Strapi webhook. */
export const revalidate = 300;

export async function generateMetadata({ params }: PageProps<'/[locale]/exhibitions'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const read = await readList<Exhibition>('exhibitions', locale);
  return staticPageMetadata({ locale, page: 'exhibitions', href: '/exhibitions', available: read.ok });
}

/**
 * The exhibitions: a featured show, the upcoming ones and the archive, each
 * card linking to the show's own page. Generated ahead of time from Strapi;
 * only the "show more" paging runs in the browser.
 */
export default async function ExhibitionsPage({ params }: PageProps<'/[locale]/exhibitions'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const read = await readList<Exhibition>('exhibitions', locale);
  const page = copy(EXHIBITIONS, locale);

  const all = read.ok ? read.data : [];
  const upcoming = all.filter((e) => e.exhibitionStatus === 'upcoming');
  const past = all.filter((e) => e.exhibitionStatus === 'past');

  const featured = pickFeatured(all, (e) => e.exhibitionStatus === 'upcoming');
  const featuredHref = featured?.slug
    ? { pathname: '/exhibitions/[slug]' as const, params: { slug: featured.slug } }
    : undefined;
  const pending = '—';
  const nextOpening = upcoming[0]?.dateText?.split('—')[0].trim().toUpperCase();
  const firstShow = yearRange(past)?.split(' — ')[0];
  const heroSpecs = [
    { label: page.specLabels.next, value: nextOpening || pending },
    { label: page.specLabels.upcoming, value: read.ok ? `${pad(upcoming.length)} ${page.showsUnit}` : pending },
    { label: page.specLabels.archive, value: firstShow ? `${page.since} ${firstShow}` : pending },
    { label: page.specLabels.enquiries, value: page.byEmail },
  ];

  return (
    <div className="rise-in">
      <CategoryHero
        accent="cobalt"
        accentLabel={page.heroAccentLabel}
        title={page.heroTitle}
        paragraph={page.heroParagraph}
        specs={heroSpecs}
      />

      {featured && (
        <div className="container-site pt-14">
          <SectionHeading label={page.featuredLabel} className="mb-6" />
          <FeaturedSplitCard
            media={featured.banner}
            accent="cobalt"
            badge={featured.exhibitionStatus === 'upcoming' ? page.featuredBadgeUpcoming : page.featuredBadgePast}
            href={featuredHref}
            bgClass="bg-ph-cool"
          >
            <div className="font-mono text-[11px] tracking-[.06em] text-cobalt">■ {featured.dateText}</div>
            <div className="mt-2 font-mono text-[12px] text-[#6A6C66]">{featured.location}</div>
            <h2 className="mt-3.5 font-grotesk text-[clamp(28px,4.5vw,40px)] font-normal leading-[1.06] tracking-[-.02em]">
              {featured.title}
            </h2>
            {featured.description && (
              <p className="mt-4 text-[15px] leading-[1.75] text-body">{featured.description}</p>
            )}
            {featuredHref && (
              <Link
                href={featuredHref}
                className="mt-6 self-start border-b-2 border-cobalt pb-1 font-chakra text-[12px] font-semibold uppercase tracking-[.16em] text-ink no-underline"
              >
                {page.featuredLinkText} →
              </Link>
            )}
          </FeaturedSplitCard>
        </div>
      )}

      <div className="container-site pt-16">
        <SectionHeading
          label={page.upcomingLabel}
          note={yearRange(upcoming)}
          accent="cobalt"
          className="mb-7"
        />
        {!read.ok && <LoadError inline />}
        <ShowMoreGrid
          items={upcoming.map((ex) => <ExhibitionCard key={ex.documentId} ex={ex} past={false} />)}
          initial={3}
          step={3}
          accent="cobalt"
          className={GRID}
        />
        {read.ok && upcoming.length === 0 && (
          <div className="py-10 text-center font-mono text-[12px] text-muted">{page.upcomingEmpty}</div>
        )}
      </div>

      <div className="container-site pt-16">
        <SectionHeading label={page.archiveLabel} note={yearRange(past)} className="mb-7" />
        <ShowMoreGrid
          items={past.map((ex) => <ExhibitionCard key={ex.documentId} ex={ex} past />)}
          initial={3}
          step={3}
          accent="ink"
          className={GRID}
        />
      </div>

      <CtaSection data={page.cta} bgClass="bg-cobalt" tintClass="text-[#CBD8F4]" email={SITE.email} />
    </div>
  );
}
