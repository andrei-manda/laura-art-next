// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { readBySlug, readList, readSlugs } from './strapi';
import { mediaUrl } from './media';

const fetchMock = vi.fn();
const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

beforeEach(() => {
  vi.stubEnv('STRAPI_URL', 'http://strapi.internal:1337');
  vi.stubEnv('NEXT_PUBLIC_STRAPI_URL', 'https://cms.example.com');
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  fetchMock.mockReset();
  errorSpy.mockClear();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

it('readList builds the populate/sort/pagination/locale query, tags the read and returns the data', async () => {
  const pieces = [{ id: 1, title: 'Inel', slug: 'inel' }];
  fetchMock.mockResolvedValueOnce(json({ data: pieces }));

  const result = await readList('jewelry-pieces', 'ro');

  expect(result).toEqual({ ok: true, data: pieces });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe(
    'http://strapi.internal:1337/api/jewelry-pieces?populate[0]=photo&populate[1]=specs&populate[2]=gallery&sort[0]=sortOrder&sort[1]=id&pagination[page]=1&pagination[pageSize]=100&locale=ro',
  );
  expect(init).toMatchObject({ next: { tags: ['jewelry-pieces'], revalidate: 300 } });
});

it('readList populates exhibitions with banner and photos, and appends an extra query', async () => {
  fetchMock.mockResolvedValueOnce(json({ data: [] }));
  await readList('exhibitions', 'en', 'filters[featured][$eq]=true');
  expect(fetchMock.mock.calls[0][0]).toBe(
    'http://strapi.internal:1337/api/exhibitions?populate[0]=banner&populate[1]=photos&sort[0]=sortOrder&sort[1]=id&pagination[page]=1&pagination[pageSize]=100&locale=en&filters[featured][$eq]=true',
  );
});

it('readList on workshops uses the custom endpoint with only the locale', async () => {
  fetchMock.mockResolvedValueOnce(json({ data: [] }));
  await readList('workshops', 'ro');
  expect(fetchMock.mock.calls[0][0]).toBe('http://strapi.internal:1337/api/workshops?locale=ro');
  expect(fetchMock.mock.calls[0][1]).toMatchObject({ next: { tags: ['workshops'], revalidate: 300 } });
});

it('readBySlug filters by the encoded slug and returns the first entry', async () => {
  const piece = { id: 2, title: 'Onyx Signet Ring', slug: 'onyx signet/ring' };
  fetchMock.mockResolvedValueOnce(json({ data: [piece] }));

  const result = await readBySlug('jewelry-pieces', 'onyx signet/ring', 'en');

  expect(result).toEqual({ ok: true, data: piece });
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toContain('filters[slug][$eq]=onyx%20signet%2Fring');
  expect(url).toContain('populate[0]=photo&populate[1]=specs&populate[2]=gallery');
  expect(url).toContain('locale=en');
  expect(init).toMatchObject({ next: { tags: ['jewelry-pieces'], revalidate: 300 } });
});

it('readBySlug returns data: null when Strapi answers with an empty list', async () => {
  fetchMock.mockResolvedValueOnce(json({ data: [] }));
  expect(await readBySlug('decor-works', 'nope', 'ro')).toEqual({ ok: true, data: null });
});

it('readBySlug on a core collection treats a 404 as a misconfiguration ({ ok: false }), not a missing entry', async () => {
  for (const collection of ['jewelry-pieces', 'diademe-pieces', 'eco-glass-works', 'decor-works', 'exhibitions'] as const) {
    fetchMock.mockResolvedValueOnce(json({ data: null, error: { status: 404 } }, 404));
    await expect(readBySlug(collection, 'x', 'ro')).resolves.toEqual({ ok: false });
  }
  expect(errorSpy).toHaveBeenCalledTimes(5);
  expect(String(errorSpy.mock.calls[0][0])).toContain('HTTP 404');
});

it('readBySlug answers data: null for an empty slug without asking Strapi', async () => {
  expect(await readBySlug('workshops', '', 'ro')).toEqual({ ok: true, data: null });
  expect(await readBySlug('jewelry-pieces', '', 'ro')).toEqual({ ok: true, data: null });
  expect(fetchMock).not.toHaveBeenCalled();
});

it('readBySlug on workshops asks the custom single endpoint; 404 means no such entry', async () => {
  const workshop = { id: 3, slug: 'vitraliu' };
  fetchMock.mockResolvedValueOnce(json({ data: workshop }));
  expect(await readBySlug('workshops', 'vitraliu', 'ro')).toEqual({ ok: true, data: workshop });
  expect(fetchMock.mock.calls[0][0]).toBe('http://strapi.internal:1337/api/workshops/vitraliu?locale=ro');

  fetchMock.mockResolvedValueOnce(json({ data: null, error: { status: 404 } }, 404));
  expect(await readBySlug('workshops', 'nope', 'en')).toEqual({ ok: true, data: null });
  expect(errorSpy).not.toHaveBeenCalled();
});

it('a rejected fetch returns { ok: false } without throwing and logs the path once', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
  await expect(readList('eco-glass-works', 'ro')).resolves.toEqual({ ok: false });
  expect(errorSpy).toHaveBeenCalledTimes(1);
  expect(String(errorSpy.mock.calls[0][0])).toContain('/api/eco-glass-works');
});

it('a 500 returns { ok: false } for lists and single reads', async () => {
  fetchMock.mockResolvedValueOnce(json({ error: 'boom' }, 500));
  await expect(readList('diademe-pieces', 'ro')).resolves.toEqual({ ok: false });
  fetchMock.mockResolvedValueOnce(json({ error: 'boom' }, 500));
  await expect(readBySlug('exhibitions', 'x', 'ro')).resolves.toEqual({ ok: false });
  expect(errorSpy).toHaveBeenCalledTimes(2);
});

it('a 404 from a list endpoint returns { ok: false } (a misconfiguration, not an empty list)', async () => {
  fetchMock.mockResolvedValueOnce(json({ data: null, error: { status: 404 } }, 404));
  await expect(readList('decor-works', 'en')).resolves.toEqual({ ok: false });
  expect(errorSpy).toHaveBeenCalledTimes(1);
});

it('a read that times out after 10 s returns { ok: false }', async () => {
  // AbortSignal.timeout runs on Node's own timers; hand out a signal the test controls.
  const controller = new AbortController();
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal);
  try {
    // Behaves like fetch against a hung server: never answers, rejects when its signal aborts.
    fetchMock.mockImplementationOnce((_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal!.addEventListener('abort', () => reject(init.signal!.reason));
      }));
    const pending = readList('workshops', 'ro');
    expect(timeout).toHaveBeenCalledWith(10_000);
    controller.abort(new DOMException('The operation was aborted due to timeout', 'TimeoutError'));
    await expect(pending).resolves.toEqual({ ok: false });
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(String(errorSpy.mock.calls[0][0])).toContain('/api/workshops?locale=ro');
  } finally {
    timeout.mockRestore();
  }
});

it('mediaUrl leaves absolute URLs alone and prefixes relative ones with the public Strapi address', () => {
  expect(mediaUrl({ id: 1, url: 'https://cdn.example.com/a.jpg' })).toBe('https://cdn.example.com/a.jpg');
  expect(mediaUrl({ id: 1, url: '/uploads/a.jpg' })).toBe('https://cms.example.com/uploads/a.jpg');
  expect(mediaUrl(null)).toBeNull();
});

it('mediaUrl gives the same URL on the server and in the browser, whatever STRAPI_URL is', () => {
  const media = { id: 1, url: '/uploads/a.jpg' };
  const onServer = mediaUrl(media);
  vi.stubEnv('STRAPI_URL', 'http://another-internal-host:9999');
  expect(mediaUrl(media)).toBe(onServer);
  vi.stubGlobal('window', {});
  expect(mediaUrl(media)).toBe(onServer);
  expect(onServer).toBe('https://cms.example.com/uploads/a.jpg');
});

const page = (data: unknown[], n: number, pageCount: number) =>
  json({ data, meta: { pagination: { page: n, pageSize: 100, pageCount, total: 0 } } });

it('readList fetches every page (Strapi caps a page at 100) and joins them in order, all under the tag', async () => {
  fetchMock
    .mockResolvedValueOnce(page([{ id: 1 }, { id: 2 }], 1, 2))
    .mockResolvedValueOnce(page([{ id: 3 }], 2, 2));
  await expect(readList('jewelry-pieces', 'ro')).resolves.toEqual({ ok: true, data: [{ id: 1 }, { id: 2 }, { id: 3 }] });
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(fetchMock.mock.calls[1][0]).toContain('pagination[page]=2&pagination[pageSize]=100');
  for (const [, init] of fetchMock.mock.calls) {
    expect(init).toMatchObject({ next: { tags: ['jewelry-pieces'], revalidate: 300 } });
  }
});

it('readList is { ok: false } when a later page fails, rather than a silently short list', async () => {
  fetchMock
    .mockResolvedValueOnce(page([{ id: 1 }], 1, 2))
    .mockResolvedValueOnce(json({ error: 'boom' }, 500));
  await expect(readList('decor-works', 'en')).resolves.toEqual({ ok: false });
});

it('readSlugs asks only for slug and updatedAt (Strapi adds documentId), without populate, over every page', async () => {
  fetchMock
    .mockResolvedValueOnce(page([{ id: 1, documentId: 'da', slug: 'a', updatedAt: '2026-01-01T00:00:00.000Z' }], 1, 2))
    .mockResolvedValueOnce(page([{ id: 2, documentId: 'db', slug: 'b', updatedAt: '2026-02-01T00:00:00.000Z' }], 2, 2));
  await expect(readSlugs('eco-glass-works', 'en')).resolves.toEqual({
    ok: true,
    data: [
      { slug: 'a', documentId: 'da', updatedAt: '2026-01-01T00:00:00.000Z' },
      { slug: 'b', documentId: 'db', updatedAt: '2026-02-01T00:00:00.000Z' },
    ],
  });
  const url = fetchMock.mock.calls[0][0] as string;
  expect(url).toBe(
    'http://strapi.internal:1337/api/eco-glass-works?fields[0]=slug&fields[1]=updatedAt&sort[0]=sortOrder&sort[1]=id&pagination[page]=1&pagination[pageSize]=100&locale=en',
  );
  expect(url).not.toContain('populate');
  expect(fetchMock.mock.calls[0][1]).toMatchObject({ next: { tags: ['eco-glass-works'], revalidate: 300 } });
});

it('readSlugs on workshops uses the custom endpoint in one request', async () => {
  fetchMock.mockResolvedValueOnce(json({ data: [{ id: 1, documentId: 'dw', slug: 'vitraliu', title: 'V', media: [] }] }));
  await expect(readSlugs('workshops', 'ro')).resolves.toEqual({ ok: true, data: [{ slug: 'vitraliu', documentId: 'dw' }] });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls[0][0]).toBe('http://strapi.internal:1337/api/workshops?locale=ro');
});

it('caps the page count at 50 (5 000 entries), logging it', async () => {
  fetchMock.mockImplementation(async () => page([{ id: 1 }], 1, 60));
  const result = await readList('jewelry-pieces', 'ro');
  expect(result.ok).toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(50);
  expect(String(errorSpy.mock.calls[0][0])).toContain('capped at 50');
});

for (const bad of [Infinity, 1e6, -1, 2.5, Number.NaN]) {
  it(`treats an absurd page count (${bad}) as one page and logs it once`, async () => {
    fetchMock.mockImplementation(async () => page([{ id: 1 }], 1, bad));
    await expect(readList('decor-works', 'en')).resolves.toEqual({ ok: true, data: [{ id: 1 }] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(String(errorSpy.mock.calls[0][0])).toContain('pageCount');
  });
}

it('reads from NEXT_PUBLIC_STRAPI_URL when STRAPI_URL is unset', async () => {
  vi.stubEnv('STRAPI_URL', undefined);
  fetchMock.mockResolvedValueOnce(json({ data: [] }));
  await readSlugs('decor-works', 'ro');
  expect(String(fetchMock.mock.calls[0][0])).toMatch(/^https:\/\/cms\.example\.com\/api\/decor-works\?/);
});
