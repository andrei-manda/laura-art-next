import { getPathname } from './navigation';

it('maps internal paths to the Romanian addresses, unprefixed', () => {
  expect(getPathname({ href: '/jewelry', locale: 'ro' })).toBe('/bijuterii');
  expect(getPathname({ href: { pathname: '/tiaras/[slug]', params: { slug: 'x' } }, locale: 'ro' })).toBe('/diademe/x');
  expect(getPathname({ href: '/', locale: 'ro' })).toBe('/');
});

it('maps internal paths to the English addresses under /en', () => {
  expect(getPathname({ href: '/jewelry', locale: 'en' })).toBe('/en/jewelry');
  expect(getPathname({ href: '/', locale: 'en' })).toBe('/en');
});
