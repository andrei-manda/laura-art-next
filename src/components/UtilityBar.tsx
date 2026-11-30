'use client';

import { useLocale } from 'next-intl';
import NextLink from 'next/link';
import { useParams } from 'next/navigation';
import { SITE_COPY } from '../content/site';
import { UI } from '../content/ui';
import type { Locale } from '../lib/copy';
import { copy } from '../lib/copy';
import type { AppPathname, StaticPathname } from '../i18n/routing';
import { routing } from '../i18n/routing';
import type { Href } from '../i18n/navigation';
import { getPathname, usePathname } from '../i18n/navigation';
import { useAvailableLocales } from './availableLocalesContext';

/** The internal paths of entry pages: the only routes with a param of their own. */
type EntryPathname = Extract<AppPathname, `${string}/[slug]`>;

/** Each entry page's list page: where the switch goes when the entry lacks a language. */
const LIST_OF: Record<EntryPathname, StaticPathname> = {
  '/jewelry/[slug]': '/jewelry',
  '/eco-glass/[slug]': '/eco-glass',
  '/tiaras/[slug]': '/tiaras',
  '/decor/[slug]': '/decor',
  '/workshops/[slug]': '/workshops',
  '/exhibitions/[slug]': '/exhibitions',
};

const isKnown = (pathname: string): pathname is AppPathname => Object.hasOwn(routing.pathnames, pathname);
const isEntry = (pathname: AppPathname): pathname is EntryPathname => Object.hasOwn(LIST_OF, pathname);

/**
 * The route's internal path. next-intl gives it ("/jewelry/[slug]") for the
 * browser's address, but while a Romanian entry page is prerendered the
 * router's path is the rewritten internal route with the real slug
 * ("/jewelry/inel" or "/ro/jewelry/inel"), which matches no Romanian
 * template. Strip a locale prefix and put the slug back as "[slug]".
 * Anything still unknown is an address no route claims (the 404 page).
 */
function internalPathname(pathname: string, slug: string | undefined, locale: Locale): string {
  if (isKnown(pathname)) return pathname;
  const prefix = `/${locale}`;
  const bare = pathname === prefix ? '/' : pathname.startsWith(`${prefix}/`) ? pathname.slice(prefix.length) : pathname;
  if (isKnown(bare)) return bare;
  if (slug && bare.endsWith(`/${encodeURIComponent(slug)}`)) {
    const template = `${bare.slice(0, -encodeURIComponent(slug).length)}[slug]`;
    if (isKnown(template)) return template;
  }
  return pathname;
}

/**
 * Where the switch to `target` leads from the current page: the same page in
 * that language; for an entry missing in that language, its list page; for an
 * address no route claims (the 404 page), the home page. Only the `slug`
 * param is ever used: the 404 route's catch-all param is not an address part.
 */
function switchHref(pathname: string, slug: string | undefined, target: Locale, available: readonly Locale[] | null): Href {
  if (!isKnown(pathname)) return '/';
  if (!isEntry(pathname)) return pathname;
  // Only a real list narrows the languages; anything else means "unknown".
  if (!slug || (Array.isArray(available) && !available.includes(target))) return LIST_OF[pathname];
  return { pathname, params: { slug } };
}

export default function UtilityBar() {
  const locale = useLocale();
  // The internal path ("/jewelry/[slug]"); an unknown address comes back as it is.
  const routed: string = usePathname();
  const params = useParams<{ slug?: string | string[] }>();
  const slug = typeof params.slug === 'string' ? params.slug : undefined;
  const pathname = internalPathname(routed, slug, locale);
  const available = useAvailableLocales(pathname, slug, routing.locales);
  const site = copy(SITE_COPY, locale);
  const ui = copy(UI, locale);
  return (
    <div className="border-b border-ink/10 font-mono text-[10px] tracking-[.08em] text-muted">
      <div className="container-site flex items-center justify-between gap-4 py-2">
        <span className="min-w-0 truncate">{site.utilityLeft}</span>
        <span className="flex shrink-0 items-center gap-3 sm:gap-5">
          {/* Secondary on a phone: the language switch matters more than the note. */}
          <span className="hidden sm:inline">{site.utilityRight}</span>
          <span role="group" aria-label={ui.language} className="flex items-center">
            {routing.locales.map((code, i) => (
              <span key={code} className="flex items-center">
                {i > 0 && <span aria-hidden="true">/</span>}
                <NextLink
                  // The bare address is canonical (no /ro prefix): a plain Next link to getPathname's result.
                  href={getPathname({ href: switchHref(pathname, slug, code, available), locale: code })}
                  lang={code}
                  hrefLang={code}
                  aria-current={code === locale ? 'true' : undefined}
                  // The padding is the tap target (~28px); the negative margin keeps the bar slim.
                  className={`-my-2 cursor-pointer border-0 bg-transparent px-1.5 py-2 font-mono text-[10px] tracking-[.08em] uppercase ${
                    code === locale ? 'text-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  {code}
                </NextLink>
              </span>
            ))}
          </span>
        </span>
      </div>
    </div>
  );
}
