'use client';

import { createContext, useContext } from 'react';
import type { Locale } from '../lib/copy';

export type PublishLocales = (locales: readonly Locale[] | null) => void;

/**
 * Per entry page (internal pathname), the entries that exist in only some
 * languages, with those languages. A pathname that is absent is unknown (its
 * collection could not be read); one that is present lists every entry that
 * is not in all languages, so a slug missing from it is in all of them.
 */
export type EntryLocalesMap = Partial<Record<string, Record<string, readonly Locale[]>>>;

/** The languages the current page's entry exists in, as published by the page; `null` until it does. */
export const LocalesContext = createContext<readonly Locale[] | null>(null);

/** The map read with the layout, known from the first (server) render. */
export const EntryLocalesContext = createContext<EntryLocalesMap | null>(null);

/** Lets an entry page set (and later clear) its languages. */
export const PublishContext = createContext<PublishLocales>(() => {});

/**
 * What the map says about one entry: its languages; `all` when its
 * collection is in the map but the slug is not (it exists in every
 * language); `null` when unknown. Only own properties count: slugs are
 * visitor-supplied, and "constructor" or "__proto__" must not reach
 * Object.prototype. (The map stays a plain object — React refuses
 * null-prototype objects as client props — so every read uses Object.hasOwn.)
 */
export function entryLocalesFor(
  map: EntryLocalesMap | null,
  pathname: string,
  slug: string | undefined,
  all: readonly Locale[],
): readonly Locale[] | null {
  if (!map || !slug || !Object.hasOwn(map, pathname)) return null;
  const known = map[pathname];
  if (!known) return null;
  if (!Object.hasOwn(known, slug)) return all;
  const locales = known[slug];
  return Array.isArray(locales) ? locales : all;
}

/**
 * The languages the entry at `pathname`/`slug` exists in: what the page
 * published, else what the layout's map says (already in the server HTML),
 * else `null` (unknown, or not an entry page: all languages).
 */
export function useAvailableLocales(pathname: string, slug: string | undefined, all: readonly Locale[]): readonly Locale[] | null {
  const published = useContext(LocalesContext);
  const map = useContext(EntryLocalesContext);
  return published ?? entryLocalesFor(map, pathname, slug, all);
}
