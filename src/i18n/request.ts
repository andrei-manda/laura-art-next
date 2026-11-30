import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { locale as localeParam } from 'next/root-params';
import { routing } from './routing';

/** The [locale] root param, or undefined where there is none (the global 404 page). */
async function rootLocale(): Promise<string | undefined> {
  try {
    return await localeParam();
  } catch {
    return undefined;
  }
}

// The locale comes from the [locale] root segment (next/root-params), not from
// request headers, so pages stay statically renderable. Only the global 404
// page, which renders outside [locale], falls back to the locale the proxy
// read from the address (next-intl's request header): that page is rendered
// per request anyway.
export default getRequestConfig(async (params) => {
  let requested = await rootLocale();
  // `requestLocale` is a getter that reads the request headers: touch it only
  // where there is no root param, or every page would render per request.
  if (!hasLocale(routing.locales, requested)) requested = await params.requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  return { locale };
});
