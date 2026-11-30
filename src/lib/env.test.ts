// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { configWarnings, imageRemotePatterns, OLD_ADDRESSES, oldAddressRedirects, siteUrlFrom, strapiServerUrl } from './env';

describe('siteUrlFrom', () => {
  it('uses SITE_URL without its trailing slash', () => {
    expect(siteUrlFrom({ SITE_URL: 'https://l-aur-a.art/' })).toBe('https://l-aur-a.art');
  });

  it('falls back to http://localhost:3000 outside a Vercel production build', () => {
    expect(siteUrlFrom({})).toBe('http://localhost:3000');
    expect(siteUrlFrom({ VERCEL_ENV: 'preview' })).toBe('http://localhost:3000');
  });

  it('on Vercel production, an unset SITE_URL gives way to the project production address', () => {
    expect(siteUrlFrom({ VERCEL_ENV: 'production', VERCEL_PROJECT_PRODUCTION_URL: 'l-aur-a.art' })).toBe('https://l-aur-a.art');
  });

  it('on Vercel production, a loopback SITE_URL is replaced the same way', () => {
    for (const SITE_URL of ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://[::1]:3000']) {
      expect(siteUrlFrom({ VERCEL_ENV: 'production', SITE_URL, VERCEL_PROJECT_PRODUCTION_URL: 'l-aur-a.art' })).toBe('https://l-aur-a.art');
    }
  });

  it('on Vercel production, a real SITE_URL wins', () => {
    expect(siteUrlFrom({ VERCEL_ENV: 'production', SITE_URL: 'https://www.l-aur-a.art', VERCEL_PROJECT_PRODUCTION_URL: 'x.vercel.app' }))
      .toBe('https://www.l-aur-a.art');
  });

  it('on Vercel production with neither, fails with a message naming SITE_URL', () => {
    expect(() => siteUrlFrom({ VERCEL_ENV: 'production' })).toThrow(/SITE_URL/);
    expect(() => siteUrlFrom({ VERCEL_ENV: 'production', SITE_URL: 'http://localhost:3000' })).toThrow(/SITE_URL/);
  });
});

describe('strapiServerUrl', () => {
  it('prefers STRAPI_URL, without a trailing slash', () => {
    expect(strapiServerUrl({ STRAPI_URL: 'http://internal:1338/', NEXT_PUBLIC_STRAPI_URL: 'https://cms.example' })).toBe('http://internal:1338');
  });

  it('falls back to NEXT_PUBLIC_STRAPI_URL when STRAPI_URL is unset', () => {
    expect(strapiServerUrl({ NEXT_PUBLIC_STRAPI_URL: 'https://cms.example' })).toBe('https://cms.example');
  });

  it('is empty when both are unset', () => {
    expect(strapiServerUrl({})).toBe('');
  });
});

describe('configWarnings', () => {
  const good = { SITE_URL: 'https://l-aur-a.art', STRAPI_URL: 'http://internal:1338', NEXT_PUBLIC_STRAPI_URL: 'https://cms.l-aur-a.art' };

  it('says nothing about a complete production setup', () => {
    expect(configWarnings(good)).toEqual([]);
  });

  it('warns when SITE_URL is unset (locally)', () => {
    expect(configWarnings({ ...good, SITE_URL: undefined }).join('\n')).toMatch(/SITE_URL is not set/);
  });

  it('warns when NEXT_PUBLIC_STRAPI_URL is unset', () => {
    expect(configWarnings({ ...good, NEXT_PUBLIC_STRAPI_URL: undefined }).join('\n')).toMatch(/NEXT_PUBLIC_STRAPI_URL is not set/);
  });

  it('warns when neither Strapi address is set', () => {
    expect(configWarnings({ SITE_URL: 'https://l-aur-a.art' }).join('\n')).toMatch(/Neither STRAPI_URL nor NEXT_PUBLIC_STRAPI_URL/);
  });

  it('does not warn about STRAPI_URL alone when NEXT_PUBLIC_STRAPI_URL stands in', () => {
    expect(configWarnings({ ...good, STRAPI_URL: undefined })).toEqual([]);
  });

  it('warns when an https site would post to an http Strapi (browsers block it)', () => {
    const warnings = configWarnings({ ...good, NEXT_PUBLIC_STRAPI_URL: 'http://cms.l-aur-a.art' });
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/https.*http/);
  });

  it('does not warn about http Strapi on an http (local) site', () => {
    expect(configWarnings({ SITE_URL: 'http://localhost:3000', STRAPI_URL: 'http://localhost:1338', NEXT_PUBLIC_STRAPI_URL: 'http://localhost:1338' })).toEqual([]);
  });
});

describe('imageRemotePatterns', () => {
  it('allows each configured Strapi host with its exact port, /uploads only', () => {
    expect(imageRemotePatterns({ STRAPI_URL: 'http://internal:1338', NEXT_PUBLIC_STRAPI_URL: 'https://cms.l-aur-a.art', NODE_ENV: 'production' })).toEqual([
      { protocol: 'http', hostname: 'internal', port: '1338', pathname: '/uploads/**' },
      { protocol: 'https', hostname: 'cms.l-aur-a.art', port: '', pathname: '/uploads/**' },
    ]);
  });

  it('skips unset and invalid addresses', () => {
    expect(imageRemotePatterns({ STRAPI_URL: 'not a url', NODE_ENV: 'production' })).toEqual([]);
  });

  it('adds any local Strapi port outside production', () => {
    expect(imageRemotePatterns({ NODE_ENV: 'development' })).toEqual([
      { protocol: 'http', hostname: 'localhost', pathname: '/uploads/**' },
    ]);
  });
});

describe('old addresses', () => {
  it('sends each old path permanently to its Romanian address', () => {
    expect(oldAddressRedirects()).toEqual(OLD_ADDRESSES.map(([source, destination]) => ({ source, destination, permanent: true })));
    expect(Object.fromEntries(OLD_ADDRESSES)).toEqual({
      '/jewelry': '/bijuterii',
      '/eco-glass': '/sticla-eco',
      '/workshops': '/workshopuri',
      '/workshops/:id': '/workshopuri/:id',
      '/exhibitions': '/expozitii',
      '/exhibitions/:slug': '/expozitii/:slug',
    });
  });

  it('never touches /ro or an /en address', () => {
    for (const [source] of OLD_ADDRESSES) {
      expect(source.startsWith('/ro')).toBe(false);
      expect(source.startsWith('/en')).toBe(false);
    }
  });
});
