/**
 * The site's environment, read in one place: the public address, Strapi's
 * address for server reads, the warnings printed at build and start, the
 * image hosts the optimizer accepts and the old-address redirects. Pure:
 * every function takes the environment as an argument (callers pass
 * `process.env`), so next.config.ts, the server code and the tests share it.
 */
import type { NextConfig } from 'next';

export type Env = Readonly<Record<string, string | undefined>>;

type RemotePattern = NonNullable<NonNullable<NextConfig['images']>['remotePatterns']>[number];

/** Matches .env.example: the address used when SITE_URL is not set (locally). */
export const DEV_SITE_URL = 'http://localhost:3000';

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

const trimSlash = (url: string) => url.replace(/\/+$/, '');

function parse(value: string | undefined): URL | null {
  if (!value) return null;
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

/** True for an address on this machine (localhost, 127.0.0.1, [::1]). */
export const isLoopback = (url: URL) => LOOPBACK.has(url.hostname);

/**
 * The public address of the site, without a trailing slash: canonicals,
 * alternates, the sitemap and previews are built on it.
 *
 * In a Vercel production build (`VERCEL_ENV=production`) an unset or loopback
 * `SITE_URL` would ship localhost addresses to search engines: it gives way to
 * `https://<VERCEL_PROJECT_PRODUCTION_URL>`, and without that the build fails.
 * Elsewhere an unset `SITE_URL` means local development (a warning says so).
 */
export function siteUrlFrom(env: Env): string {
  const given = env.SITE_URL?.trim();
  if (env.VERCEL_ENV === 'production') {
    const parsed = parse(given);
    if (!parsed || isLoopback(parsed)) {
      const host = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
      if (host) return trimSlash(/^https?:\/\//.test(host) ? host : `https://${host}`);
      throw new Error(
        `[config] SITE_URL is ${given ? `a local address (${given})` : 'not set'} in a Vercel production build, ` +
          'and VERCEL_PROJECT_PRODUCTION_URL is not available. Set SITE_URL to the public address ' +
          '(e.g. https://l-aur-a.art) in the Vercel project, then redeploy.',
      );
    }
  }
  return trimSlash(given || DEV_SITE_URL);
}

/** Strapi as the Next server reaches it: `STRAPI_URL`, else the public `NEXT_PUBLIC_STRAPI_URL`; '' when neither is set. */
export function strapiServerUrl(env: Env): string {
  return trimSlash(env.STRAPI_URL?.trim() || env.NEXT_PUBLIC_STRAPI_URL?.trim() || '');
}

/** What is missing or inconsistent in the environment, one message each (printed at build and start). */
export function configWarnings(env: Env): string[] {
  const warnings: string[] = [];
  if (!env.STRAPI_URL && !env.NEXT_PUBLIC_STRAPI_URL) {
    warnings.push(
      '[config] Neither STRAPI_URL nor NEXT_PUBLIC_STRAPI_URL is set: every Strapi read fails, ' +
        'and the pages show "could not load". Set them (see .env.example).',
    );
  } else if (!env.NEXT_PUBLIC_STRAPI_URL) {
    warnings.push(
      '[config] NEXT_PUBLIC_STRAPI_URL is not set: Strapi media get relative /uploads/… addresses, ' +
        'which this site does not serve. Previews fall back to the band images. Set it (see .env.example).',
    );
  }
  if (!env.SITE_URL) {
    warnings.push(
      env.VERCEL_ENV === 'production' && env.VERCEL_PROJECT_PRODUCTION_URL
        ? `[config] SITE_URL is not set: using https://${env.VERCEL_PROJECT_PRODUCTION_URL} (Vercel's production address). Set SITE_URL to be explicit.`
        : `[config] SITE_URL is not set: canonicals, alternates and the sitemap use ${DEV_SITE_URL}. ` +
            'Set it to the public address (see .env.example).',
    );
  }
  let site: URL | null = null;
  try {
    site = parse(siteUrlFrom(env));
  } catch {
    // siteUrlFrom's own error stops the build with its message.
  }
  const strapi = parse(env.NEXT_PUBLIC_STRAPI_URL);
  if (site?.protocol === 'https:' && strapi?.protocol === 'http:') {
    warnings.push(
      `[config] The site is served over https (${site.origin}) but NEXT_PUBLIC_STRAPI_URL is http ` +
        `(${strapi.origin}): browsers block the workshop and contact forms and the availability reads. Use Strapi's https address.`,
    );
  }
  return warnings;
}

/** Strapi's configured addresses, parsed (unset or invalid ones skipped). */
export function strapiUrls(env: Env): URL[] {
  return [env.STRAPI_URL, env.NEXT_PUBLIC_STRAPI_URL].flatMap((value) => parse(value) ?? []);
}

/**
 * Only Strapi's uploads may be optimized: its configured hosts, each with its
 * exact port (an empty port means "none"). Outside production a local Strapi
 * on any port is allowed too, for convenience in development.
 */
export function imageRemotePatterns(env: Env): RemotePattern[] {
  return [
    ...strapiUrls(env).map((url) => ({
      protocol: url.protocol.replace(':', '') as 'http' | 'https',
      hostname: url.hostname,
      port: url.port,
      pathname: '/uploads/**',
    })),
    ...(env.NODE_ENV !== 'production'
      ? [{ protocol: 'http', hostname: 'localhost', pathname: '/uploads/**' } satisfies RemotePattern]
      : []),
  ];
}

/**
 * The old site's addresses, sent permanently to the new Romanian ones. Exact
 * paths: they never match an /en/… address, and none starts with /ro, so
 * next-intl's own /ro → / redirect is untouched. /diademe and /decor kept
 * their address. An old /workshops/<documentId> lands on /workshopuri/<id>,
 * which the workshop page itself redirects to the slug address.
 */
export const OLD_ADDRESSES: readonly (readonly [string, string])[] = [
  ['/jewelry', '/bijuterii'],
  ['/eco-glass', '/sticla-eco'],
  ['/workshops', '/workshopuri'],
  ['/workshops/:id', '/workshopuri/:id'],
  ['/exhibitions', '/expozitii'],
  ['/exhibitions/:slug', '/expozitii/:slug'],
];

/** next.config `redirects()`: each old address, permanently. */
export function oldAddressRedirects() {
  return OLD_ADDRESSES.map(([source, destination]) => ({ source, destination, permanent: true }));
}
