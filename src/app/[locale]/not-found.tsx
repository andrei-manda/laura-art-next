import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';
import NotFoundContent from '../../components/NotFoundContent';
import { notFoundMetadata } from '../../lib/seo';

/** The 404 title, in the address's language (Next adds `noindex`). */
export async function generateMetadata(): Promise<Metadata> {
  return notFoundMetadata(await getLocale());
}

/**
 * A notFound() below [locale] (an unknown entry slug): shown inside the site's
 * layout on client-side navigation, and by the browser after Next's 404
 * response for a full page load. Addresses no route matches get
 * app/global-not-found.tsx instead.
 */
export default async function NotFound() {
  return <NotFoundContent locale={await getLocale()} />;
}
