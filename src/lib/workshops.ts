import type { Workshop, WorkshopMedia } from './types';
import { slimMedia } from './media';

export { slimMedia };

/** What an upcoming workshop's card needs: the workshop without its page-only text. */
export type CardWorkshop = Omit<Workshop, 'details'>;

/** A workshop trimmed to what its card renders, for handing to a client component. */
export function cardWorkshop(w: Workshop): CardWorkshop {
  return {
    id: w.id, documentId: w.documentId, slug: w.slug, title: w.title, description: w.description,
    workshopStatus: w.workshopStatus, sessions: w.sessions, type: w.type,
    sortOrder: w.sortOrder, createdAt: w.createdAt,
    media: w.media.map((m) => slimMedia<WorkshopMedia>(m)),
  };
}

/**
 * The cards as rendered, with each workshop's dates and places taken from a
 * fresh read. A workshop the fresh read no longer lists has no dates left.
 */
export function withFreshPlaces<T extends Pick<Workshop, 'documentId' | 'sessions'>>(
  current: T[],
  fresh: Pick<Workshop, 'documentId' | 'sessions'>[],
): T[] {
  const byId = new Map(fresh.map((w) => [w.documentId, w.sessions]));
  return current.map((w) => ({ ...w, sessions: byId.get(w.documentId) ?? [] }));
}
