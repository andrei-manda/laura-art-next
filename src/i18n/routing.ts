import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  locales: ['ro', 'en'],
  defaultLocale: 'ro',
  // Romanian lives at the root, English under /en.
  localePrefix: 'as-needed',
  // The address alone decides the language: no cookie or Accept-Language redirects.
  localeDetection: false,
  // Nothing remembers the language: no NEXT_LOCALE cookie on responses.
  localeCookie: false,
  // No `Link: …hreflang` response header: alternates come from each page's
  // metadata, which knows when an entry exists in one language only.
  alternateLinks: false,
  pathnames: {
    '/': '/',
    '/jewelry': { ro: '/bijuterii', en: '/jewelry' },
    '/jewelry/[slug]': { ro: '/bijuterii/[slug]', en: '/jewelry/[slug]' },
    '/eco-glass': { ro: '/sticla-eco', en: '/eco-glass' },
    '/eco-glass/[slug]': { ro: '/sticla-eco/[slug]', en: '/eco-glass/[slug]' },
    '/tiaras': { ro: '/diademe', en: '/tiaras' },
    '/tiaras/[slug]': { ro: '/diademe/[slug]', en: '/tiaras/[slug]' },
    '/decor': '/decor',
    '/decor/[slug]': '/decor/[slug]',
    '/workshops': { ro: '/workshopuri', en: '/workshops' },
    '/workshops/[slug]': { ro: '/workshopuri/[slug]', en: '/workshops/[slug]' },
    '/exhibitions': { ro: '/expozitii', en: '/exhibitions' },
    '/exhibitions/[slug]': { ro: '/expozitii/[slug]', en: '/exhibitions/[slug]' },
    '/contact': '/contact',
  },
});

/** Every internal path the app knows. */
export type AppPathname = keyof typeof routing.pathnames;

/** Internal paths without a dynamic segment — usable as a plain `href` string. */
export type StaticPathname = Exclude<AppPathname, `${string}[${string}`>;

declare module 'next-intl' {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
  }
}
