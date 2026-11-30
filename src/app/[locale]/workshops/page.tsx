import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { readList } from '../../../lib/strapi';
import type { Workshop } from '../../../lib/types';
import { cardWorkshop } from '../../../lib/workshops';
import { WORKSHOPS } from '../../../content/workshops';
import { SITE } from '../../../content/site';
import { copy } from '../../../lib/copy';
import { routing } from '../../../i18n/routing';
import { staticPageMetadata } from '../../../lib/seo';
import SectionHeading from '../../../components/SectionHeading';
import CtaSection from '../../../components/CtaSection';
import LoadError from '../../../components/LoadError';
import WorkshopList from '../../../components/WorkshopList';
import { WorkshopHero, WorkshopsLive } from '../../../components/WorkshopsLive';
import PastWorkshopCard from '../../../components/PastWorkshopCard';

/** Regenerated at most every five minutes, besides the Strapi webhook. */
export const revalidate = 300;

export async function generateMetadata({ params }: PageProps<'/[locale]/workshops'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const read = await readList<Workshop>('workshops', locale);
  return staticPageMetadata({ locale, page: 'workshops', href: '/workshops', available: read.ok });
}

/**
 * The workshops: upcoming ones with their dates and sign-up, then the finished
 * ones. Generated ahead of time like every list page; only the places (on the
 * upcoming cards, and the hero's next date and count) are re-read in the
 * browser (see WorkshopsLive).
 */
export default async function WorkshopsPage({ params }: PageProps<'/[locale]/workshops'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const read = await readList<Workshop>('workshops', locale);
  const page = copy(WORKSHOPS, locale);
  const all = read.ok ? read.data : [];
  // Laura moves a workshop to "past" by hand in Strapi once it is over.
  const upcoming = all.filter((w) => w.workshopStatus !== 'past');
  const past = all.filter((w) => w.workshopStatus === 'past');

  return (
    <div className="rise-in">
      <WorkshopsLive workshops={upcoming.map(cardWorkshop)}>
        <WorkshopHero />

        {/* upcoming workshops, each with its dates and sign-up */}
        <div className="container-site pt-14">
          <SectionHeading label={page.upcomingLabel} accent="purple" className="mb-3" />
          <h2 className="mb-8 font-grotesk text-[clamp(24px,4vw,34px)] font-normal leading-[1.1] tracking-[-.02em]">
            {page.upcomingHeadline}
          </h2>

          {!read.ok && <LoadError inline />}
          <WorkshopList />
          {read.ok && upcoming.length === 0 && (
            <div className="py-14 text-center font-mono text-[12px] text-muted">{page.empty}</div>
          )}
        </div>
      </WorkshopsLive>

      {/* finished workshops, each linking to its own page; the detail breadcrumb jumps to #trecute */}
      {past.length > 0 && (
        <div id="trecute" className="container-site scroll-mt-20 pt-20">
          <SectionHeading label={page.pastLabel} accent="purple" className="mb-3" />
          <h2 className="mb-8 font-grotesk text-[clamp(22px,3.4vw,30px)] font-normal leading-[1.1] tracking-[-.02em]">
            {page.pastHeadline}
          </h2>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {past.map((w) => <PastWorkshopCard key={w.documentId} workshop={w} />)}
          </div>
        </div>
      )}

      {/* how a session runs */}
      <div className="container-site pt-20">
        <SectionHeading label={page.howLabel} className="mb-8" />
        <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-4">
          {page.howSteps.map((step) => (
            <div key={step.number}>
              <div className="font-mono text-[11px] text-purple">{step.number}</div>
              <div className="mt-2.5 font-chakra text-[17px] font-semibold tracking-[.03em]">{step.title}</div>
              <p className="mt-2 text-[13.5px] leading-[1.7] text-[#5A5C56]">{step.paragraph}</p>
            </div>
          ))}
        </div>
      </div>

      <CtaSection data={page.cta} bgClass="bg-purple" tintClass="text-[#DCD0F0]" email={SITE.email} />
    </div>
  );
}
