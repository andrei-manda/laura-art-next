import '../site-styles';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { routing } from '../../i18n/routing';
import SiteShell from '../../components/SiteShell';
import { siteMetadata } from '../../lib/seo';
import { oneLanguageEntries } from '../../lib/entries';

/**
 * Site-wide metadata (see siteMetadata). Each page sets its own title,
 * description, canonical and alternates (see lib/seo).
 */
export const metadata: Metadata = siteMetadata();

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  // Which entries lack a language, so the language switch never links a
  // missing page, already in the server HTML. Cached, tagged slug-only reads
  // (300 s), shared by every page: the layout stays static.
  const entryLocales = await oneLanguageEntries(locale);

  return (
    <html lang={locale}>
      <body>
        {/* Copy lives in src/content, not in next-intl messages: the provider only
            hands the locale to client components. */}
        <NextIntlClientProvider messages={null}>
          <SiteShell entryLocales={entryLocales}>{children}</SiteShell>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
