/**
 * Server-side reads from Strapi. Import only from server code (pages, layouts,
 * route handlers, metadata): it reads `STRAPI_URL` (else `NEXT_PUBLIC_STRAPI_URL`,
 * see lib/env), which is not exposed to the browser.
 *
 * Caching: each read is a `fetch` carrying `next.tags: [collection]` and
 * `next.revalidate: 300`, so it lands in Next's data cache under the
 * collection's tag (cleared by POST /api/revalidate) and goes stale after five
 * minutes at most. Next stores only `200` responses, and a rejected fetch
 * stores nothing, so a failed read is retried on the next render instead of
 * being served from the cache. Each read gives up after 10 s, so a hung Strapi
 * becomes a failed read rather than a stuck build.
 */
import 'server-only';
import type { Locale } from './copy';
import { strapiServerUrl } from './env';

export type Collection =
  | 'jewelry-pieces'
  | 'diademe-pieces'
  | 'eco-glass-works'
  | 'decor-works'
  | 'workshops'
  | 'exhibitions';

/** `ok: false` means Strapi could not be asked (or answered with an error). */
export type Read<T> = { ok: true; data: T } | { ok: false };

/** Fallback time-based revalidation, in seconds, for every Strapi read. */
const REVALIDATE_SECONDS = 300;
/** Strapi's `maxLimit` (backend config/api.ts): a larger pageSize is silently cut to it. */
const PAGE_SIZE = 100;
const TIMEOUT_MS = 10_000;
/** The most pages one list read fetches (5 000 entries): a bound on what Strapi's `meta` can ask for. */
const MAX_PAGES = 50;

/** Relations and media to populate per collection; workshops come pre-shaped. */
const POPULATE: Record<Collection, readonly string[]> = {
  'jewelry-pieces': ['photo', 'specs', 'gallery'],
  'diademe-pieces': ['photo', 'specs', 'gallery'],
  'eco-glass-works': ['photo', 'specs', 'gallery'],
  'decor-works': ['photo', 'specs', 'gallery'],
  exhibitions: ['banner', 'photos'],
  workshops: [],
};

/** `GET /api/workshops` is a custom endpoint: it takes only `?locale=` and returns shaped entries. */
const isCustom = (collection: Collection) => collection === 'workshops';

const populateQuery = (collection: Collection) =>
  POPULATE[collection].map((field, i) => `populate[${i}]=${field}`);

const join = (parts: (string | undefined)[]) => parts.filter(Boolean).join('&');

type Fetched = { status: 'ok'; body: unknown } | { status: 'not-found' } | { status: 'failed' };

/** One cached GET. Logs a failure once, with the path, and never throws. */
async function get(collection: Collection, path: string): Promise<Fetched> {
  const base = strapiServerUrl(process.env);
  try {
    const res = await fetch(`${base}${path}`, {
      next: { tags: [collection], revalidate: REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status === 404) return { status: 'not-found' };
    if (!res.ok) {
      console.error(`[strapi] GET ${path} failed: HTTP ${res.status}`);
      return { status: 'failed' };
    }
    return { status: 'ok', body: await res.json() };
  } catch (error) {
    console.error(`[strapi] GET ${path} failed: ${error instanceof Error ? error.message : String(error)}`);
    return { status: 'failed' };
  }
}

function dataOf(body: unknown): unknown {
  return body && typeof body === 'object' && 'data' in body ? (body as { data: unknown }).data : undefined;
}

/**
 * The page count Strapi reports, made safe to loop over: a whole number from
 * 1 to MAX_PAGES. Anything else (missing, fractional, non-finite, below 1,
 * absurdly large) counts as one page; a bad value is logged.
 */
function pageCountOf(body: unknown, path: string): number {
  const raw = (body as { meta?: { pagination?: { pageCount?: unknown } } }).meta?.pagination?.pageCount;
  if (raw === undefined) return 1;
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 1) {
    if (raw <= MAX_PAGES) return raw;
    if (raw <= MAX_PAGES * 10) {
      console.error(`[strapi] GET ${path}: pageCount ${raw} capped at ${MAX_PAGES}`);
      return MAX_PAGES;
    }
  }
  console.error(`[strapi] GET ${path}: ignoring implausible pageCount ${String(raw)}, reading one page`);
  return 1;
}

/** One page of a paginated list: its entries and how many pages there are; `null` when it failed (logged). */
async function readPage(collection: Collection, path: string): Promise<{ data: unknown[]; pageCount: number } | null> {
  const res = await get(collection, path);
  if (res.status === 'ok') {
    const data = dataOf(res.body);
    if (Array.isArray(data)) return { data, pageCount: pageCountOf(res.body, path) };
    console.error(`[strapi] GET ${path} failed: response has no data list`);
  } else if (res.status === 'not-found') {
    // A missing list endpoint is a misconfiguration, not an empty collection.
    console.error(`[strapi] GET ${path} failed: HTTP 404`);
  }
  return null;
}

/**
 * Every page of a core collection's list, in order: page 1 says how many
 * there are, the rest are read in parallel (each cached under the tag). Any
 * page failing makes the whole read fail, rather than a silently short list.
 */
async function readAllPages<T>(collection: Collection, before: string[], after: (string | undefined)[]): Promise<Read<T[]>> {
  const pathOf = (page: number) =>
    `/api/${collection}?${join([...before, `pagination[page]=${page}`, `pagination[pageSize]=${PAGE_SIZE}`, ...after])}`;
  const first = await readPage(collection, pathOf(1));
  if (!first) return { ok: false };
  const rest = await Promise.all(Array.from({ length: first.pageCount - 1 }, (_, i) => readPage(collection, pathOf(i + 2))));
  if (rest.some((p) => p === null)) return { ok: false };
  return { ok: true, data: [first, ...rest].flatMap((p) => p!.data) as T[] };
}

/** The custom workshops endpoint: one request, not paginated. */
async function readCustomList<T>(collection: Collection, locale: Locale, query?: string): Promise<Read<T[]>> {
  const path = `/api/${collection}?${join([`locale=${locale}`, query])}`;
  const page = await readPage(collection, path);
  return page ? { ok: true, data: page.data as T[] } : { ok: false };
}

const SORT = ['sort[0]=sortOrder', 'sort[1]=id'];

/**
 * All entries of a collection in one language, sorted by `sortOrder`, then
 * `id` (so entries with the same sortOrder keep a stable order), across all
 * pages. `query` is appended as-is (e.g. `filters[featured][$eq]=true`); the
 * custom workshops endpoint ignores it.
 */
export async function readList<T>(collection: Collection, locale: Locale, query?: string): Promise<Read<T[]>> {
  if (isCustom(collection)) return readCustomList<T>(collection, locale, query);
  return readAllPages<T>(collection, [...populateQuery(collection), ...SORT], [`locale=${locale}`, query]);
}

/**
 * What address-only callers need from an entry: its slug, its document (the
 * same in every language: two rows are one entry only when it matches) and
 * its last change (missing on workshops).
 */
export interface SlugEntry { slug: string; documentId: string; updatedAt?: string }

/**
 * Only the slugs (with their document and last change) of a collection in one
 * language, in list order: for the sitemap, static params and the language
 * map. No populate (Strapi always sends `documentId`).
 * Workshops come from their custom endpoint, already slim.
 */
export async function readSlugs(collection: Collection, locale: Locale): Promise<Read<SlugEntry[]>> {
  const read = isCustom(collection)
    ? await readCustomList<SlugEntry>(collection, locale)
    : await readAllPages<SlugEntry>(collection, ['fields[0]=slug', 'fields[1]=updatedAt', ...SORT], [`locale=${locale}`]);
  if (!read.ok) return read;
  return {
    ok: true,
    data: read.data.map(({ slug, documentId, updatedAt }) => ({
      slug: slug ?? '',
      documentId: documentId ?? '',
      ...(updatedAt ? { updatedAt } : {}),
    })),
  };
}

/**
 * One entry by its slug in one language. `data: null` means Strapi answered and
 * there is no such entry (in that language); `ok: false` means it could not be asked.
 */
export async function readBySlug<T>(collection: Collection, slug: string, locale: Locale): Promise<Read<T | null>> {
  // No entry is addressed by an empty slug (old entries may have one); don't ask.
  if (!slug) return { ok: true, data: null };
  const encoded = encodeURIComponent(slug);
  const path = isCustom(collection)
    ? `/api/${collection}/${encoded}?locale=${locale}`
    : `/api/${collection}?${join([`filters[slug][$eq]=${encoded}`, ...populateQuery(collection), `locale=${locale}`])}`;
  const res = await get(collection, path);
  if (res.status === 'not-found') {
    // The workshop endpoint answers 404 for an unknown slug. The others are
    // filtered lists: "no such entry" is an empty list, and a 404 means the
    // endpoint itself is missing (a misconfiguration), not a missing entry.
    if (isCustom(collection)) return { ok: true, data: null };
    console.error(`[strapi] GET ${path} failed: HTTP 404`);
    return { ok: false };
  }
  if (res.status === 'failed') return { ok: false };

  const data = dataOf(res.body);
  if (isCustom(collection)) {
    if (data && typeof data === 'object' && !Array.isArray(data)) return { ok: true, data: data as T };
    if (data === null) return { ok: true, data: null };
  } else if (Array.isArray(data)) {
    return { ok: true, data: (data[0] as T | undefined) ?? null };
  }
  console.error(`[strapi] GET ${path} failed: unexpected response shape`);
  return { ok: false };
}
