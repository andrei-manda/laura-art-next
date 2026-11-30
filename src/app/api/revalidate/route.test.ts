// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const revalidateTag = vi.fn();
vi.mock('next/cache', () => ({ revalidateTag: (...args: unknown[]) => revalidateTag(...args) }));

const { POST } = await import('./route');

const ALL = ['jewelry-pieces', 'diademe-pieces', 'eco-glass-works', 'decor-works', 'workshops', 'exhibitions'];

beforeEach(() => vi.stubEnv('REVALIDATE_SECRET', 's3cret'));
afterEach(() => {
  revalidateTag.mockReset();
  vi.unstubAllEnvs();
});

function post(body: unknown, secret: string | null = 's3cret') {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (secret !== null) headers['x-revalidate-secret'] = secret;
  return POST(new Request('http://localhost:3000/api/revalidate', {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  }));
}

const tagsRevalidated = () => revalidateTag.mock.calls.map((c) => c[0]);

it('rejects a missing secret with 401 and revalidates nothing', async () => {
  const res = await post({ model: 'jewelry-piece' }, null);
  expect(res.status).toBe(401);
  expect(revalidateTag).not.toHaveBeenCalled();
});

it('rejects a wrong secret with 401 and revalidates nothing', async () => {
  const res = await post({ model: 'jewelry-piece' }, 'wrong');
  expect(res.status).toBe(401);
  expect(revalidateTag).not.toHaveBeenCalled();
});

it('rejects every request when no secret is configured', async () => {
  vi.stubEnv('REVALIDATE_SECRET', '');
  const res = await post({ model: 'jewelry-piece' }, '');
  expect(res.status).toBe(401);
  expect(revalidateTag).not.toHaveBeenCalled();
});

it('revalidates exactly the jewelry-pieces tag for a jewelry-piece event', async () => {
  const res = await post({ event: 'entry.update', model: 'jewelry-piece' });
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ revalidated: ['jewelry-pieces'] });
  expect(tagsRevalidated()).toEqual(['jewelry-pieces']);
});

it('maps workshop-type to the workshops tag', async () => {
  const res = await post({ model: 'workshop-type' });
  expect(await res.json()).toEqual({ revalidated: ['workshops'] });
  expect(tagsRevalidated()).toEqual(['workshops']);
});

it('revalidates all six tags when the model is missing (e.g. media events)', async () => {
  const res = await post({});
  expect(await res.json()).toEqual({ revalidated: ALL });
  expect(tagsRevalidated()).toEqual(ALL);
});

it('revalidates all six tags for an unknown model or an unreadable body', async () => {
  expect(await (await post({ model: 'something-new' })).json()).toEqual({ revalidated: ALL });
  revalidateTag.mockReset();
  const res = await POST(new Request('http://localhost:3000/api/revalidate', {
    method: 'POST',
    headers: { 'x-revalidate-secret': 's3cret' },
    body: 'not json',
  }));
  expect(await res.json()).toEqual({ revalidated: ALL });
});

it('revalidates nothing for bookings and contact submissions', async () => {
  expect(await (await post({ model: 'workshop-booking' })).json()).toEqual({ revalidated: [] });
  expect(await (await post({ model: 'contact-submission' })).json()).toEqual({ revalidated: [] });
  expect(revalidateTag).not.toHaveBeenCalled();
});

it('rejects every request while the secret is the placeholder "change-me", even one sending it', async () => {
  vi.stubEnv('REVALIDATE_SECRET', 'change-me');
  const res = await post({ model: 'jewelry-piece' }, 'change-me');
  expect(res.status).toBe(401);
  expect(revalidateTag).not.toHaveBeenCalled();
});
