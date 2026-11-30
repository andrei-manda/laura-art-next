// @vitest-environment node
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchWorkshops, postData, SubmitError } from './client-strapi';

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_STRAPI_URL', 'https://cms.example.com/');
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const reply = (status: number, body: unknown) => ({
  ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body),
});

describe('fetchWorkshops', () => {
  it('reads the workshops in one language from the public Strapi address, bypassing the HTTP cache', async () => {
    fetchMock.mockResolvedValue(reply(200, { data: [{ documentId: 'w1' }] }));
    await expect(fetchWorkshops('en')).resolves.toEqual([{ documentId: 'w1' }]);
    expect(fetchMock).toHaveBeenCalledWith('https://cms.example.com/api/workshops?locale=en', { cache: 'no-store' });
  });

  it('throws on an error status or a response without a list', async () => {
    fetchMock.mockResolvedValueOnce(reply(500, null));
    await expect(fetchWorkshops('ro')).rejects.toThrow('500');
    fetchMock.mockResolvedValueOnce(reply(200, { data: null }));
    await expect(fetchWorkshops('ro')).rejects.toThrow();
  });
});

describe('postData', () => {
  it('posts the data envelope as JSON and returns the reply', async () => {
    fetchMock.mockResolvedValue(reply(200, { ok: true }));
    await expect(postData('workshop-bookings', { name: 'Ana' })).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith('https://cms.example.com/api/workshop-bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: { name: 'Ana' } }),
    });
  });

  it('throws a SubmitError carrying the status, the message and the field errors', async () => {
    fetchMock.mockResolvedValue(reply(400, {
      error: { message: 'Invalid', details: { errors: { email: 'Bad email' } } },
    }));
    const error = await postData('contact-submissions', {}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SubmitError);
    expect(error).toMatchObject({ status: 400, message: 'Invalid', fieldErrors: { email: 'Bad email' } });
  });

  it('copes with a reply that is not JSON', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 502, json: () => Promise.reject(new Error('not json')) });
    const error = await postData('contact-submissions', {}).catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 502, message: 'Request failed: 502', fieldErrors: {} });
  });
});

it('runs in the browser: never imports the server-only Strapi client or reads STRAPI_URL', () => {
  const source = readFileSync(new URL('./client-strapi.ts', import.meta.url), 'utf8');
  expect(source).not.toMatch(/server-only|from '\.\/strapi'|process\.env\.STRAPI_URL/);
});
