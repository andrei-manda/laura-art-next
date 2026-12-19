import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { CONTACT } from '../../../content/contact';
import { SITE, SITE_COPY } from '../../../content/site';
import { copy } from '../../../lib/copy';
import { routing } from '../../../i18n/routing';
import { Link } from '../../../i18n/navigation';
import { ACCENT_BG } from '../../../theme/accents';
import { staticPageMetadata } from '../../../lib/seo';
import CategoryHero from '../../../components/CategoryHero';
import FillImage from '../../../components/FillImage';
import ContactForm from '../../../components/ContactForm';

export async function generateMetadata({ params }: PageProps<'/[locale]/contact'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  return staticPageMetadata({ locale, page: 'contact', href: '/contact' });
}

/**
 * The contact page. All of its copy is server-rendered and the page is
 * generated ahead of time; only the form runs in the browser. The page never
 * reads the query (that would make it render per request): the form reads
 * `?piece=` itself.
 */
export default async function ContactPage({ params }: PageProps<'/[locale]/contact'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const page = copy(CONTACT, locale);
  const site = copy(SITE_COPY, locale);

  return (
    <div className="rise-in">
      <CategoryHero
        accent="ink"
        accentLabel={page.heroAccentLabel}
        title={page.heroTitle}
        paragraph={page.heroParagraph}
        specs={page.heroSpecs}
      />

      <div className="container-site pt-14">
        <div className="grid grid-cols-1 border border-ink/15 bg-white md:grid-cols-[1.35fr_1fr]">
          {/* form */}
          <div className="border-b border-ink/10 p-6 sm:p-8 md:border-b-0 md:border-r md:p-11">
            <div className="mb-7 flex items-center gap-3">
              <span className="h-[3px] w-8 bg-purple" />
              <span className="font-mono text-[11px] tracking-[.14em] text-muted">
                {page.formLabel}
              </span>
            </div>

            <ContactForm />
          </div>

          {/* studio details */}
          <div className="flex flex-col gap-8 p-6 sm:p-8 md:p-10">
            <div>
              <div className="mb-4 font-mono text-[11px] tracking-[.14em] text-muted">{page.studioLabel}</div>
              <address className="font-grotesk text-[clamp(18px,4.5vw,20px)] font-normal not-italic leading-[1.5]">
                {site.address.map((line) => <div key={line}>{line}</div>)}
              </address>
              {SITE.mapsUrl && (
                <a
                  href={SITE.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-block border-b-2 border-purple pb-1 font-chakra text-[11px] font-semibold uppercase tracking-[.14em] text-ink no-underline"
                >
                  {page.mapsLinkText} →
                </a>
              )}
            </div>

            <div className="border-t border-ink/10 pt-6">
              <div className="mb-4 font-mono text-[11px] tracking-[.14em] text-muted">{page.hoursLabel}</div>
              <div className="grid gap-2 font-mono text-[12px] text-body">
                {site.hours.map((h) => (
                  <div key={h.day} className="flex justify-between gap-4">
                    <span className="text-muted">{h.day}</span>
                    <span className={`text-right ${h.isOpen ? 'text-ink' : 'text-muted'}`}>{h.time}</span>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-[13px] leading-[1.7] text-[#5A5C56]">{site.hoursNote}</p>
            </div>

            <div className="border-t border-ink/10 pt-6">
              <div className="mb-4 font-mono text-[11px] tracking-[.14em] text-muted">{page.directLabel}</div>
              <div className="grid gap-2.5 text-[14px]">
                <div>
                  <span className="text-muted">{page.directRows.email}: </span>
                  <a href={`mailto:${SITE.email}`} className="break-all text-ink no-underline">{SITE.email}</a>
                </div>
                <div>
                  <span className="text-muted">{page.directRows.phone}: </span>
                  <a href={`tel:${SITE.phone.replace(/\s/g, '')}`} className="text-ink no-underline">{SITE.phone}</a>
                </div>
                {SITE.instagramUrl && (
                  <a
                    href={SITE.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-ink no-underline"
                  >
                    Instagram
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* three routes */}
      <div className="container-site pt-16">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {page.routeCards.map((card) => (
            <div key={card.label} className="border border-ink/15 bg-white p-6 sm:p-7">
              <div className="flex items-center gap-2 font-mono text-[10px] tracking-[.12em] text-muted">
                <span className={`h-1.5 w-1.5 rounded-full ${ACCENT_BG[card.colorKey]}`} />
                {card.label}
              </div>
              <div className="mt-3 font-grotesk text-[21px] font-medium">{card.title}</div>
              <p className="mt-2.5 text-[13.5px] leading-[1.7] text-[#5A5C56]">
                {card.paragraph}
                {card.linkPath && card.linkText && (
                  <>
                    {' '}
                    <Link href={card.linkPath} className="whitespace-nowrap text-purple no-underline">{card.linkText} →</Link>
                  </>
                )}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* visiting */}
      <div className="container-site pb-4 pt-16">
        <div className="grid grid-cols-1 border border-ink/15 bg-white md:grid-cols-2">
          <div className="p-6 sm:p-8 md:p-11">
            <div className="mb-4 font-mono text-[11px] tracking-[.14em] text-muted">{page.visitLabel}</div>
            <h2 className="font-grotesk text-[clamp(24px,4vw,34px)] font-normal leading-[1.1] tracking-[-.02em]">
              {page.visitHeadline}
            </h2>
            <p className="mt-4 text-[14.5px] leading-[1.75] text-body">{page.visitParagraph}</p>
            <div className="mt-6 grid gap-3 font-mono text-[11px] text-muted">
              {page.visitFacts.map((f) => (
                <div key={f.label} className="grid grid-cols-1 gap-1 sm:grid-cols-[110px_1fr] sm:gap-3.5">
                  <span>{f.label}</span>
                  <span className="text-ink">{f.value}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="relative min-h-[260px] bg-[#EDEEE9] md:min-h-[340px]">
            <FillImage src={page.visitImage} sizes="(min-width: 768px) 50vw, 100vw" />
            <span className="absolute left-0 top-0 h-1 w-[60px] bg-ink" />
          </div>
        </div>
      </div>
    </div>
  );
}
