import { timingSafeEqual } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import type { Collection } from '../../../lib/strapi';

/**
 * Strapi webhook target (Settings → Webhooks). Clears the cached reads of the
 * collection that changed, so its pages regenerate on their next visit.
 */

const ALL_TAGS: Collection[] = [
  'jewelry-pieces',
  'diademe-pieces',
  'eco-glass-works',
  'decor-works',
  'workshops',
  'exhibitions',
];

/** Strapi model name → cache tag. `[]`: the site reads it in the browser, nothing cached. */
const TAGS_BY_MODEL: Record<string, Collection[]> = {
  'jewelry-piece': ['jewelry-pieces'],
  'diademe-piece': ['diademe-pieces'],
  'eco-glass-work': ['eco-glass-works'],
  'decor-work': ['decor-works'],
  workshop: ['workshops'],
  'workshop-type': ['workshops'],
  exhibition: ['exhibitions'],
  'workshop-booking': [],
  'contact-submission': [],
};

/** The value .env.example once shipped: never accepted, so a copied example file cannot open the endpoint. */
const PLACEHOLDER = 'change-me';

function secretMatches(given: string | null): boolean {
  const expected = process.env.REVALIDATE_SECRET;
  // No secret configured (or the placeholder): every request is refused.
  if (!expected || expected === PLACEHOLDER || given === null) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function modelOf(request: Request): Promise<string | undefined> {
  try {
    const body: unknown = await request.json();
    if (body && typeof body === 'object' && 'model' in body && typeof body.model === 'string') return body.model;
  } catch {
    // Unreadable body: treated like an unknown model, everything is cleared.
  }
  return undefined;
}

export async function POST(request: Request) {
  if (!secretMatches(request.headers.get('x-revalidate-secret'))) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }
  const model = await modelOf(request);
  const tags = (model !== undefined && Object.hasOwn(TAGS_BY_MODEL, model)) ? TAGS_BY_MODEL[model] : ALL_TAGS;
  // Webhooks come from outside a Server Action, so the docs' choice applies:
  // expire immediately, the next visit renders fresh content.
  for (const tag of tags) revalidateTag(tag, { expire: 0 });
  return Response.json({ revalidated: tags });
}
