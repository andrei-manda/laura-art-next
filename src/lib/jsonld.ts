/**
 * Structured data (schema.org, as JSON-LD) for the pages. Pure builders: they
 * take the entry and the page's absolute address and return a plain object
 * for `<JsonLd>`. Dates are worked out without `Intl`, so the output is the
 * same on every runtime.
 */
import type { Locale } from './copy';
import type { Exhibition, Workshop, WorkshopSlot } from './types';
import { previewImage } from './media';
import { absoluteUrl, excerpt } from './seo';
import { SITE } from '../content/site';
import { SITE_NAME } from '../content/seo';

export type JsonLdObject = Record<string, unknown>;

const CONTEXT = 'https://schema.org';

/** Descriptions in structured data: a summary, not the whole text. */
const LD_TEXT_MAX = 500;

/** Leaves out empty fields, so no `"image": null` or `"description": ""` reaches the page. */
function compact<T extends JsonLdObject>(object: T): T {
  return Object.fromEntries(
    Object.entries(object).filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0)),
  ) as T;
}

/** Only absolute http(s) images belong in structured data (Strapi's large copy, see previewImage). */
const images = (...urls: (string | null | undefined)[]) => urls.filter((u): u is string => Boolean(u && /^https?:\/\//.test(u)));

const JOB_TITLE: Record<Locale, string> = { ro: 'Artistă', en: 'Artist' };

/** The artist behind the studio, on the home page. */
export function personLd(locale: Locale): JsonLdObject {
  return compact({
    '@context': CONTEXT,
    '@type': 'Person',
    name: SITE_NAME,
    url: absoluteUrl(locale, '/'),
    jobTitle: JOB_TITLE[locale],
    email: `mailto:${SITE.email}`,
    sameAs: [SITE.instagramUrl, SITE.pinterestUrl].filter((u) => /^https:\/\//.test(u)),
  });
}

/** The steps above and including a page, each with its absolute address. */
export function breadcrumbLd(items: { name: string; url: string }[]): JsonLdObject {
  return {
    '@context': CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, item: item.url })),
  };
}

/**
 * A piece as a product: name, picture, description and maker. No `offers`:
 * the price is free text ("350 lei", "la cerere"), not a number to mark up.
 */
export function productLd(
  piece: { title: string; description?: string | null },
  url: string,
  image: string | null,
): JsonLdObject {
  return compact({
    '@context': CONTEXT,
    '@type': 'Product',
    name: piece.title,
    url,
    image: images(image),
    description: excerpt(piece.description, LD_TEXT_MAX),
    brand: { '@type': 'Brand', name: SITE_NAME },
  });
}

/** The studio as the place where workshops are held. */
function studioPlace(): JsonLdObject {
  const { name, ...address } = SITE.studio;
  return { '@type': 'Place', name, address: compact({ '@type': 'PostalAddress', ...address }) };
}

/** The last Sunday of a month (0-based), as a day of the month. */
function lastSunday(year: number, month: number): number {
  const last = new Date(Date.UTC(year, month + 1, 0));
  return last.getUTCDate() - last.getUTCDay();
}

const HOUR = 3_600_000;

/**
 * Bucharest's UTC offset for a local date and time: +03:00 in summer time
 * (EU rule: from the last Sunday of March, 01:00 UTC, to the last Sunday of
 * October, 01:00 UTC), +02:00 otherwise. A local time in the skipped hour
 * counts as summer time; one in the repeated hour, as its first (summer) occurrence.
 */
export function bucharestOffset(date: string, time: string): '+02:00' | '+03:00' {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const local = Date.UTC(y, m - 1, d, hh, mm);
  const start = Date.UTC(y, 2, lastSunday(y, 2), 1);
  const end = Date.UTC(y, 9, lastSunday(y, 9), 1);
  const summer = local - 2 * HOUR >= start && local - 3 * HOUR < end;
  return summer ? '+03:00' : '+02:00';
}

/** A session's start as ISO 8601 with Bucharest's offset ("2031-03-15T10:00:00+02:00"). */
export function sessionStart(slot: Pick<WorkshopSlot, 'date' | 'time'>): string {
  return `${slot.date}T${slot.time}:00${bucharestOffset(slot.date, slot.time)}`;
}

/** The sessions that have not started at `now`, earliest first. */
export function futureSessions<S extends Pick<WorkshopSlot, 'date' | 'time'>>(sessions: S[], now: Date): S[] {
  return sessions
    .map((s) => ({ s, at: Date.parse(sessionStart(s)) }))
    .filter(({ at }) => at > now.getTime())
    .sort((a, b) => a.at - b.at)
    .map(({ s }) => s);
}

/** One dated session of a workshop, held in person at the studio. */
export function eventLd(workshop: Workshop, slot: WorkshopSlot, url: string): JsonLdObject {
  const picture = workshop.media.find((m) => m.mime.startsWith('image/'));
  return compact({
    '@context': CONTEXT,
    '@type': 'Event',
    name: workshop.title,
    description: excerpt(workshop.description || workshop.details, LD_TEXT_MAX),
    url,
    image: images(previewImage(picture)?.url),
    startDate: sessionStart(slot),
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    location: studioPlace(),
    organizer: { '@type': 'Person', name: SITE_NAME, url: url.replace(/^(https?:\/\/[^/]+).*$/, '$1') },
  });
}

/** An exhibition: its name, text, venue and banner. Dates are free text, so none are marked up. */
export function exhibitionLd(exhibition: Exhibition, url: string): JsonLdObject {
  const venue = exhibition.venue || exhibition.location;
  return compact({
    '@context': CONTEXT,
    '@type': 'ExhibitionEvent',
    name: exhibition.title,
    description: excerpt(exhibition.description || exhibition.detailIntro, LD_TEXT_MAX),
    url,
    image: images(previewImage(exhibition.banner)?.url),
    location: venue ? compact({ '@type': 'Place', name: venue, address: exhibition.city }) : undefined,
  });
}
