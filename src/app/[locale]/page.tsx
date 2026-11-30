import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { HOME } from '../../content/home';
import type { HomeSection, HomeSource } from '../../content/home';
import AccentImage from '../../components/AccentImage';
import HeroVideo from '../../components/HeroVideo';
import { ACCENT_BG, ACCENT_BORDER, ACCENT_TEXT } from '../../theme/accents';
import { copy } from '../../lib/copy';
import { routing } from '../../i18n/routing';
import { Link } from '../../i18n/navigation';
import { readList } from '../../lib/strapi';
import type { Collection } from '../../lib/strapi';
import type { Exhibition, Media, Workshop } from '../../lib/types';
import { formatNextDate, nextSlotDate } from '../../lib/slots';
import { slimMedia } from '../../lib/workshops';
import type { Locale } from '../../lib/copy';
import { staticPageMetadata } from '../../lib/seo';
import { personLd } from '../../lib/jsonld';
import JsonLd from '../../components/JsonLd';

/** Regenerated at most every five minutes, besides the Strapi webhook. */
export const revalidate = 300;

export async function generateMetadata({ params }: PageProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  return staticPageMetadata({ locale, page: 'home', href: '/', image: HOME[locale].hero.image });
}

/** Any collection entry with a photo; Strapi adds createdAt to every entry. */
interface PhotoEntry { title: string; photo?: Media | null; createdAt?: string }

type Picture = { media: Media | null; alt?: string };
/** A live line under a row's summary: what is coming up next. */
type NextLine = {
  label: string;
  href: '/workshops' | { pathname: '/exhibitions/[slug]'; params: { slug: string } };
};
type RowProps = { section: HomeSection; flip: boolean; picture: Picture; next?: NextLine };

/** The collections whose newest photo illustrates their home row. */
const PHOTO_SOURCES = {
  jewelry: 'jewelry-pieces',
  ecoGlass: 'eco-glass-works',
  diademe: 'diademe-pieces',
  decor: 'decor-works',
} as const satisfies Partial<Record<HomeSource, Collection>>;

type PhotoSource = keyof typeof PHOTO_SOURCES;

const NO_PICTURE: Picture = { media: null };

/** The newest entry (by createdAt) that has a photo; lists arrive sorted by sortOrder. */
function latestPicture(entries: PhotoEntry[]): Picture {
  const latest = entries
    .filter((e) => e.photo)
    .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))[0];
  const media = latest?.photo ? slimMedia(latest.photo) : null;
  return { media, alt: media?.alternativeText || latest?.title };
}

/** Each photo row's picture, one list read per collection. An unreadable list keeps the placeholder. */
async function readPictures(locale: Locale): Promise<Record<PhotoSource, Picture>> {
  const sources = Object.keys(PHOTO_SOURCES) as PhotoSource[];
  const reads = await Promise.all(sources.map((source) => readList<PhotoEntry>(PHOTO_SOURCES[source], locale)));
  return Object.fromEntries(
    sources.map((source, i) => {
      const read = reads[i];
      return [source, read.ok ? latestPicture(read.data) : NO_PICTURE];
    }),
  ) as Record<PhotoSource, Picture>;
}

/** The newest workshop's first photo (videos are skipped). */
function workshopPicture(workshops: Workshop[]): Picture {
  const newest = workshops.reduce<Workshop | null>((a, w) => (!a || w.createdAt > a.createdAt ? w : a), null);
  const found = newest?.media.find((m) => m.mime.startsWith('image/'));
  const media = found ? slimMedia(found) : null;
  return { media, alt: media?.alternativeText || newest?.title };
}

/** The newest exhibition (by createdAt) that has a banner. */
function exhibitionPicture(exhibitions: Exhibition[]): Picture {
  const newest = exhibitions
    .filter((e) => e.banner)
    .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))[0];
  const media = newest?.banner ? slimMedia(newest.banner) : null;
  return { media, alt: media?.alternativeText || newest?.title };
}

/**
 * The next show: the first upcoming exhibition in Laura's order (the list is
 * sorted by sortOrder), linking to its page. None, or one without a slug (no
 * page to link to) → no line.
 */
function nextShowLine(exhibitions: Exhibition[], label: string): NextLine | undefined {
  const show = exhibitions.find((e) => e.exhibitionStatus === 'upcoming');
  if (!show?.slug) return undefined;
  return {
    label: `${label} · ${show.title.toUpperCase()}${show.dateText ? ` · ${show.dateText.toUpperCase()}` : ''}`,
    href: { pathname: '/exhibitions/[slug]', params: { slug: show.slug } },
  };
}

const isPhotoSource = (source: HomeSource): source is PhotoSource => source in PHOTO_SOURCES;

/** One collection: image and summary, alternating sides on wider screens. */
function SectionRow({ section, flip, picture, next }: RowProps) {
  const { colorKey } = section;
  return (
    <div className="grid grid-cols-1 items-center gap-8 border-t border-ink/15 pt-8 md:grid-cols-2 md:gap-14 md:pt-12">
      <Link href={section.linkPath} className={`block ${flip ? 'md:order-2' : ''}`} aria-label={section.title}>
        <AccentImage
          media={picture.media}
          alt={picture.alt}
          aspectClass="aspect-[4/3]"
          accentClass={ACCENT_BG[colorKey]}
        />
      </Link>
      <div className={flip ? 'md:order-1' : ''}>
        <div className="mb-4 flex items-center gap-2.5">
          <span className="font-mono text-[11px] text-muted">{section.number}</span>
          <span className={`h-1 w-10 ${ACCENT_BG[colorKey]}`} />
        </div>
        <h2 className="font-grotesk text-[clamp(28px,4.5vw,44px)] font-normal leading-[1.08] tracking-[-.02em]">{section.title}</h2>
        <p className="mt-4 max-w-[460px] text-[15px] leading-[1.75] text-body">{section.summary}</p>
        {next && (
          <Link href={next.href} className="mt-5 flex items-center gap-2.5 font-mono text-[11px] tracking-[.06em] text-ink no-underline">
            <span className={`h-1.5 w-1.5 rounded-full ${ACCENT_BG[colorKey]}`} />
            {next.label}
          </Link>
        )}
        <Link
          href={section.linkPath}
          className={`mt-6 inline-block border-b-2 pb-1 font-chakra text-[12px] font-semibold uppercase tracking-[.16em] text-ink no-underline ${ACCENT_BORDER[colorKey]}`}
        >
          {section.linkText} →
        </Link>
      </div>
    </div>
  );
}

export default async function HomePage({ params }: PageProps<'/[locale]'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const home = copy(HOME, locale);
  const { hero, sections } = home;
  // The workshops and exhibitions lists each give their row both its picture and its "next" line.
  const [pictures, workshopsRead, exhibitionsRead] = await Promise.all([
    readPictures(locale),
    readList<Workshop>('workshops', locale),
    readList<Exhibition>('exhibitions', locale),
  ]);
  const workshops = workshopsRead.ok ? workshopsRead.data : [];
  const exhibitions = exhibitionsRead.ok ? exhibitionsRead.data : [];
  const nextDate = nextSlotDate(workshops);
  const nextSession: NextLine | undefined = nextDate
    ? { label: `${home.nextSession} · ${formatNextDate(nextDate, locale)}`, href: '/workshops' }
    : undefined;
  const next: Record<'session' | 'show', NextLine | undefined> = {
    session: nextSession,
    show: nextShowLine(exhibitions, home.nextShow),
  };

  return (
    <div className="rise-in">
      <JsonLd data={personLd(locale)} />
      {/* hero */}
      <div className="container-site pt-10 pb-6 md:pt-16">
        <div className="font-mono text-[11px] tracking-[.12em] text-muted">
          <span className="text-ink">◆</span> {hero.kicker}
        </div>
        <h1 className="mt-6 max-w-[1000px] font-grotesk text-[clamp(32px,7vw,76px)] font-normal leading-[1.04] tracking-[-.02em]">
          {hero.headline.map((part, i) => (
            <span key={i} className={part.accent ? ACCENT_TEXT[part.accent] : undefined}>{part.text}</span>
          ))}
        </h1>
        <div className="mt-8 grid grid-cols-1 items-start gap-8 md:mt-11 md:grid-cols-[1.6fr_1fr] md:gap-12">
          <HeroVideo src={hero.video} poster={hero.image} alt={hero.imageAlt} accentClass="bg-gold" />
          <div>
            <span className="block h-1 w-12 bg-gold" />
            <div className="mt-5 font-mono text-[11px] tracking-[.14em] text-muted">{hero.aboutLabel}</div>
            <p className="mt-4 font-grotesk text-[clamp(19px,1.9vw,24px)] font-light leading-[1.5] tracking-[-.01em] text-ink">
              {hero.paragraph}
            </p>
            <a
              href="#collections"
              className="mt-8 inline-block border-b-2 border-ink pb-1 font-chakra text-[12px] font-semibold uppercase tracking-[.16em] text-ink no-underline"
            >
              {hero.linkText} ↓
            </a>
          </div>
        </div>
      </div>

      {/* one row per collection */}
      <div id="collections" className="container-site grid scroll-mt-20 gap-14 pb-16 pt-10 md:gap-20 md:pb-24 md:pt-16">
        {sections.map((section, i) => (
          <SectionRow
            key={section.linkPath}
            section={section}
            flip={i % 2 === 1}
            picture={
              isPhotoSource(section.source)
                ? pictures[section.source]
                : section.source === 'workshops'
                  ? workshopPicture(workshops)
                  : exhibitionPicture(exhibitions)
            }
            next={section.live ? next[section.live] : undefined}
          />
        ))}
      </div>
    </div>
  );
}
