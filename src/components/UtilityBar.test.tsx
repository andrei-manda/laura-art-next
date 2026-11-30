import { screen } from '@testing-library/react';
import { describe, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import UtilityBar from './UtilityBar';
import { NextIntlClientProvider } from 'next-intl';
import { renderWithIntl } from '../test-utils';
import { AvailableLocales, AvailableLocalesProvider } from './AvailableLocales';

// The browser address; next-intl turns it into the internal path.
const nav = vi.hoisted(() => ({ pathname: '/bijuterii', params: { locale: 'ro' } as Record<string, string> }));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => nav.pathname,
  useParams: () => nav.params,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

it('links the current page in both languages, marking the current one (ro)', () => {
  nav.pathname = '/bijuterii';
  nav.params = { locale: 'ro' };
  renderWithIntl(<UtilityBar />, 'ro');
  const ro = screen.getByRole('link', { name: 'ro' });
  const en = screen.getByRole('link', { name: 'en' });
  expect(ro).toHaveAttribute('href', '/bijuterii');
  expect(en).toHaveAttribute('href', '/en/jewelry');
  expect(ro).toHaveAttribute('aria-current', 'true');
  expect(en).not.toHaveAttribute('aria-current');
});

it('marks English as current on an English page, keeping slug params', () => {
  nav.pathname = '/en/tiaras/crown';
  nav.params = { locale: 'en', slug: 'crown' };
  renderWithIntl(<UtilityBar />, 'en');
  expect(screen.getByRole('link', { name: 'ro' })).toHaveAttribute('href', '/diademe/crown');
  expect(screen.getByRole('link', { name: 'en' })).toHaveAttribute('href', '/en/tiaras/crown');
  expect(screen.getByRole('link', { name: 'en' })).toHaveAttribute('aria-current', 'true');
});

it('on an entry that exists only in Romanian, links English to the English list page', () => {
  nav.pathname = '/bijuterii/inel-sigiliu';
  nav.params = { locale: 'ro', slug: 'inel-sigiliu' };
  renderWithIntl(
    <AvailableLocalesProvider>
      <UtilityBar />
      <AvailableLocales locales={['ro']} />
    </AvailableLocalesProvider>,
    'ro',
  );
  expect(screen.getByRole('link', { name: 'ro' })).toHaveAttribute('href', '/bijuterii/inel-sigiliu');
  expect(screen.getByRole('link', { name: 'en' })).toHaveAttribute('href', '/en/jewelry');
});

it('on an English-only entry, links Romanian to the Romanian list page', () => {
  nav.pathname = '/en/workshops/silver-ring';
  nav.params = { locale: 'en', slug: 'silver-ring' };
  renderWithIntl(
    <AvailableLocalesProvider>
      <UtilityBar />
      <AvailableLocales locales={['en']} />
    </AvailableLocalesProvider>,
    'en',
  );
  expect(screen.getByRole('link', { name: 'ro' })).toHaveAttribute('href', '/workshopuri');
  expect(screen.getByRole('link', { name: 'en' })).toHaveAttribute('href', '/en/workshops/silver-ring');
});

it('forgets the entry\'s languages once its page is gone', () => {
  nav.pathname = '/bijuterii/inel-sigiliu';
  nav.params = { locale: 'ro', slug: 'inel-sigiliu' };
  const { rerender } = renderWithIntl(
    <AvailableLocalesProvider>
      <UtilityBar />
      <AvailableLocales locales={['ro']} />
    </AvailableLocalesProvider>,
    'ro',
  );
  nav.pathname = '/bijuterii/alt-inel';
  nav.params = { locale: 'ro', slug: 'alt-inel' };
  rerender(
    <NextIntlClientProvider locale="ro" messages={{}}>
      <AvailableLocalesProvider>
        <UtilityBar />
      </AvailableLocalesProvider>
    </NextIntlClientProvider>,
  );
  expect(screen.getByRole('link', { name: 'en' })).toHaveAttribute('href', '/en/jewelry/alt-inel');
});

it('on an address no route claims (the 404 page), links each language\'s home page', () => {
  nav.pathname = '/nu-exista/deloc';
  nav.params = { locale: 'ro', rest: ['nu-exista', 'deloc'] } as unknown as Record<string, string>;
  renderWithIntl(<UtilityBar />, 'ro');
  expect(screen.getByRole('link', { name: 'ro' })).toHaveAttribute('href', '/');
  expect(screen.getByRole('link', { name: 'en' })).toHaveAttribute('href', '/en');
});

describe('seeded with the one-language entries (server HTML, first render)', () => {
  const seed = { '/jewelry/[slug]': { 'signet-ring': ['en'] as const, 'inel-sigiliu': ['ro'] as const } };

  // renderToString runs no effects: what it returns is exactly the server HTML.
  const html = (locale: 'ro' | 'en', entryLocales?: object) =>
    renderToString(
      <NextIntlClientProvider locale={locale} messages={{}}>
        <AvailableLocalesProvider entryLocales={entryLocales as never}>
          <UtilityBar />
        </AvailableLocalesProvider>
      </NextIntlClientProvider>,
    );
  const hrefOf = (markup: string, lang: string) => markup.match(new RegExp(`lang="${lang}"[^>]*href="([^"]*)"|href="([^"]*)"[^>]*lang="${lang}"`))!.slice(1).find(Boolean);

  it('links the list page for the missing language of a Romanian-only entry', () => {
    nav.pathname = '/bijuterii/inel-sigiliu';
    nav.params = { locale: 'ro', slug: 'inel-sigiliu' };
    const markup = html('ro', seed);
    expect(hrefOf(markup, 'en')).toBe('/en/jewelry');
    expect(hrefOf(markup, 'ro')).toBe('/bijuterii/inel-sigiliu');
  });

  it('links the list page for the missing language of an English-only entry', () => {
    nav.pathname = '/en/jewelry/signet-ring';
    nav.params = { locale: 'en', slug: 'signet-ring' };
    expect(hrefOf(html('en', seed), 'ro')).toBe('/bijuterii');
  });

  it('keeps the same slug for an entry in both languages (not in the map)', () => {
    nav.pathname = '/bijuterii/verigheta';
    nav.params = { locale: 'ro', slug: 'verigheta' };
    expect(hrefOf(html('ro', seed), 'en')).toBe('/en/jewelry/verigheta');
  });

  it('without a map (Strapi unreachable) behaves as before: same slug until the page says otherwise', () => {
    nav.pathname = '/en/jewelry/signet-ring';
    nav.params = { locale: 'en', slug: 'signet-ring' };
    expect(hrefOf(html('en'), 'ro')).toBe('/bijuterii/signet-ring');
    // A collection missing from the map is "unknown" too.
    expect(hrefOf(html('en', { '/decor/[slug]': {} }), 'ro')).toBe('/bijuterii/signet-ring');
  });
});

describe('server render of a Romanian entry page (the address is the internal route there)', () => {
  // During prerender the router's pathname is the rewritten internal route,
  // which next-intl cannot match against the Romanian templates.
  for (const internal of ['/jewelry/verigheta', '/ro/jewelry/verigheta']) {
    it(`resolves ${internal} to the entry route, not to an unknown address`, () => {
      nav.pathname = internal;
      nav.params = { locale: 'ro', slug: 'verigheta' };
      renderWithIntl(<UtilityBar />, 'ro');
      expect(screen.getByRole('link', { name: 'ro' })).toHaveAttribute('href', '/bijuterii/verigheta');
      expect(screen.getByRole('link', { name: 'en' })).toHaveAttribute('href', '/en/jewelry/verigheta');
    });
  }
});

describe('seeded map: hostile slugs and the prerender form of the path', () => {
  const seed = { '/jewelry/[slug]': { 'signet-ring': ['en'] as const, 'inel-sigiliu': ['ro'] as const } };
  const html = (locale: 'ro' | 'en') =>
    renderToString(
      <NextIntlClientProvider locale={locale} messages={{}}>
        <AvailableLocalesProvider entryLocales={seed as never}>
          <UtilityBar />
        </AvailableLocalesProvider>
      </NextIntlClientProvider>,
    );
  const hrefs = (markup: string) =>
    Object.fromEntries(Array.from(markup.matchAll(/<a lang="([a-z]+)"[^>]*href="([^"]*)"/g), (m) => [m[1], m[2]]));

  for (const slug of ['constructor', 'toString', 'hasOwnProperty', '__proto__']) {
    it(`does not throw for the slug "${slug}" and links the same slug in both languages`, () => {
      nav.pathname = `/bijuterii/${slug}`;
      nav.params = { locale: 'ro', slug };
      expect(hrefs(html('ro'))).toEqual({ ro: `/bijuterii/${slug}`, en: `/en/jewelry/${slug}` });
    });
  }

  it('prerender form of a Romanian one-language entry + map → the English link is the list page', () => {
    nav.pathname = '/ro/jewelry/inel-sigiliu';
    nav.params = { locale: 'ro', slug: 'inel-sigiliu' };
    expect(hrefs(html('ro'))).toEqual({ ro: '/bijuterii/inel-sigiliu', en: '/en/jewelry' });
  });

  const prerendered: [string, 'ro' | 'en', Record<string, string>][] = [
    ['/ro', 'ro', { ro: '/', en: '/en' }],
    ['/en', 'en', { ro: '/', en: '/en' }],
    ['/ro/jewelry', 'ro', { ro: '/bijuterii', en: '/en/jewelry' }],
    ['/en/jewelry', 'en', { ro: '/bijuterii', en: '/en/jewelry' }],
  ];
  for (const [path, locale, expected] of prerendered) {
    it(`prerender form ${path} links ${expected.ro} and ${expected.en}`, () => {
      nav.pathname = path;
      nav.params = { locale };
      expect(hrefs(html(locale))).toEqual(expected);
    });
  }
});

it('tells crawlers and assistive tech each switch link\'s language (hreflang and lang), in the server HTML', () => {
  nav.pathname = '/bijuterii';
  nav.params = { locale: 'ro' };
  const html = renderToString(
    <NextIntlClientProvider locale="ro" messages={{}}>
      <UtilityBar />
    </NextIntlClientProvider>,
  );
  expect(html).toMatch(/<a [^>]*href="\/bijuterii"[^>]*hrefLang="ro"|<a [^>]*hrefLang="ro"[^>]*href="\/bijuterii"/i);
  expect(html).toMatch(/<a [^>]*href="\/en\/jewelry"[^>]*hrefLang="en"|<a [^>]*hrefLang="en"[^>]*href="\/en\/jewelry"/i);
});
