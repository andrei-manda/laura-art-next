import { expect, it } from 'vitest';
import { entryLocalesFor } from './availableLocalesContext';
import type { Locale } from '../lib/copy';

const all = ['ro', 'en'] as const;
const map = { '/jewelry/[slug]': { 'signet-ring': ['en'] as const } };

it('gives the languages of a one-language entry, and all languages for an entry not in the map', () => {
  expect(entryLocalesFor(map, '/jewelry/[slug]', 'signet-ring', all)).toEqual(['en']);
  expect(entryLocalesFor(map, '/jewelry/[slug]', 'verigheta', all)).toEqual(all);
});

it('is unknown (null) without a map, without a slug, or for a collection missing from the map', () => {
  expect(entryLocalesFor(null, '/jewelry/[slug]', 'signet-ring', all)).toBeNull();
  expect(entryLocalesFor(map, '/jewelry/[slug]', undefined, all)).toBeNull();
  expect(entryLocalesFor(map, '/decor/[slug]', 'x', all)).toBeNull();
});

it('never reads inherited properties: slugs named like Object.prototype members mean "all languages"', () => {
  for (const slug of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf']) {
    expect(entryLocalesFor(map, '/jewelry/[slug]', slug, all)).toEqual(all);
  }
});

it('never reads inherited properties at the pathname level either', () => {
  for (const pathname of ['constructor', 'toString', '__proto__']) {
    expect(entryLocalesFor(map, pathname, 'x', all)).toBeNull();
  }
});

it('reads a slug literally named "__proto__" when the map holds it as its own key', () => {
  const withProto = { '/jewelry/[slug]': Object.fromEntries<readonly Locale[]>([['__proto__', ['ro']]]) };
  expect(entryLocalesFor(withProto, '/jewelry/[slug]', '__proto__', all)).toEqual(['ro']);
});
