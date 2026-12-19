import './site-styles';
import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale } from 'next-intl/server';
import SiteShell from '../components/SiteShell';
import NotFoundContent from '../components/NotFoundContent';
import { UI } from '../content/ui';
import { copy } from '../lib/copy';
import { fullTitle, siteMetadata } from '../lib/seo';

/**
 * The 404 page for an address no route matches (/nu-exista, /en/a/b): Next
 * serves it directly, outside the [locale] layout, so it is a whole document:
 * <html lang>, styles, the site's frame. Its language is the address's
 * (/en/… → English), taken from the proxy's request header since there is no
 * [locale] param here (see i18n/request); so it renders per request. Status
 * 404, and `noindex` from its own metadata.
 *
 * An unknown entry under a real route (/bijuterii/<unknown>) is a notFound()
 * thrown while rendering that route: Next 16.4 answers 404 + noindex with its
 * own minimal error document for those (titled by the entry pages'
 * notFoundMetadata), and the browser then renders [locale]/not-found.tsx.
 */
export async function generateMetadata(): Promise<Metadata> {
  const ui = copy(UI, await getLocale());
  return {
    ...siteMetadata(),
    title: { absolute: fullTitle(ui.notFound.title) },
    // Stated here, not left to Next: on Vercel this page is served without the
    // noindex tag Next adds to its own 404 documents.
    robots: { index: false, follow: true },
  };
}

export default async function GlobalNotFound() {
  const locale = await getLocale();
  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider locale={locale} messages={null}>
          <SiteShell>
            <NotFoundContent locale={locale} />
          </SiteShell>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
