/**
 * Strapi as the browser talks to it: the workshops' live places and the form
 * posts. Runs in the browser, so it uses only the public address
 * (`NEXT_PUBLIC_STRAPI_URL`, inlined at build time); server code reads through
 * `strapi.ts` instead. Nothing here is cached: places must be current.
 */
import type { Locale } from './copy';
import type { Workshop } from './types';

const base = () => (process.env.NEXT_PUBLIC_STRAPI_URL ?? '').replace(/\/+$/, '');

/** Every workshop in one language, with its dates and places as they are now. */
export async function fetchWorkshops(locale: Locale): Promise<Workshop[]> {
  const res = await fetch(`${base()}/api/workshops?locale=${locale}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Strapi request failed: ${res.status} (workshops)`);
  const json = (await res.json()) as { data?: unknown } | null;
  if (!Array.isArray(json?.data)) throw new Error('Strapi request failed: response has no data list (workshops)');
  return json.data as Workshop[];
}

/** Thrown by postData. Carries the status and any per-field errors the API returned. */
export class SubmitError extends Error {
  status: number;
  fieldErrors: Record<string, string>;

  constructor(status: number, body: unknown) {
    const parsed = body as {
      error?: {
        message?: string;
        details?: { errors?: Record<string, string> };
      };
    } | null;
    super(parsed?.error?.message ?? `Request failed: ${status}`);
    this.name = 'SubmitError';
    this.status = status;
    this.fieldErrors = parsed?.error?.details?.errors ?? {};
  }
}

/** POSTs `{ data }` to `/api/<path>`; throws a SubmitError on any error status. */
export async function postData<T>(path: string, data: unknown): Promise<T> {
  const res = await fetch(`${base()}/api/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data }),
  });
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) throw new SubmitError(res.status, json);
  return json as T;
}
