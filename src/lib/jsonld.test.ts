import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { render } from '@testing-library/react';
import {
  breadcrumbLd, bucharestOffset, eventLd, exhibitionLd, futureSessions, personLd, productLd,
} from './jsonld';
import JsonLd from '../components/JsonLd';
import type { Exhibition, Workshop, WorkshopSlot } from './types';

beforeEach(() => {
  vi.stubEnv('SITE_URL', 'http://localhost:3000');
  vi.stubEnv('NEXT_PUBLIC_STRAPI_URL', 'https://cms.example.com');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

const slot = (date: string, time = '10:00'): WorkshopSlot => ({ date, time, capacity: 8, spotsLeft: 3 });

const workshop: Workshop = {
  id: 1, documentId: 'w1', title: 'Un inel de argint într-o zi', slug: 'inel', description: 'O zi la banc.',
  details: null, workshopStatus: 'upcoming', sessions: [slot('2031-03-15'), slot('2031-07-15')],
  media: [{ id: 5, url: '/uploads/w.jpg', mime: 'image/jpeg' }], type: null, sortOrder: 1, createdAt: '2026-01-01',
};

it('bucharestOffset is +02:00 in winter and +03:00 in summer', () => {
  expect(bucharestOffset('2031-03-15', '10:00')).toBe('+02:00');
  expect(bucharestOffset('2031-07-15', '10:00')).toBe('+03:00');
  expect(bucharestOffset('2031-12-24', '18:00')).toBe('+02:00');
});

it('bucharestOffset switches on the last Sunday of March at 03:00 local (01:00 UTC)', () => {
  // 2031: March 30 is the last Sunday.
  expect(bucharestOffset('2031-03-29', '12:00')).toBe('+02:00');
  expect(bucharestOffset('2031-03-30', '02:59')).toBe('+02:00');
  expect(bucharestOffset('2031-03-30', '04:00')).toBe('+03:00');
  expect(bucharestOffset('2031-03-31', '00:00')).toBe('+03:00');
  // 2032: March 28 (a leap year moves the date).
  expect(bucharestOffset('2032-03-27', '23:59')).toBe('+02:00');
  expect(bucharestOffset('2032-03-28', '10:00')).toBe('+03:00');
});

it('bucharestOffset switches back on the last Sunday of October at 04:00 summer time (01:00 UTC)', () => {
  // 2031: October 26 is the last Sunday.
  expect(bucharestOffset('2031-10-25', '12:00')).toBe('+03:00');
  expect(bucharestOffset('2031-10-26', '02:30')).toBe('+03:00');
  expect(bucharestOffset('2031-10-26', '04:00')).toBe('+02:00');
  expect(bucharestOffset('2031-10-27', '10:00')).toBe('+02:00');
  // 2032: October 31.
  expect(bucharestOffset('2032-10-30', '10:00')).toBe('+03:00');
  expect(bucharestOffset('2032-10-31', '10:00')).toBe('+02:00');
});

it('eventLd dates a session with the Bucharest offset of that day', () => {
  const url = 'http://localhost:3000/workshopuri/inel';
  expect(eventLd(workshop, slot('2031-03-15'), url).startDate).toBe('2031-03-15T10:00:00+02:00');
  expect(eventLd(workshop, slot('2031-07-15'), url).startDate).toBe('2031-07-15T10:00:00+03:00');
});

it('eventLd describes an in-person, scheduled event at the studio', () => {
  const ld = eventLd(workshop, slot('2031-03-15'), 'http://localhost:3000/workshopuri/inel');
  expect(ld).toMatchObject({
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: 'Un inel de argint într-o zi',
    description: 'O zi la banc.',
    url: 'http://localhost:3000/workshopuri/inel',
    image: ['https://cms.example.com/uploads/w.jpg'],
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    location: { '@type': 'Place', address: { '@type': 'PostalAddress', addressCountry: 'RO' } },
  });
  expect((ld.location as { name: string }).name).toBeTruthy();
});

it('futureSessions keeps only sessions that have not started, in date order', () => {
  const sessions = [slot('2031-07-15'), slot('2026-11-30', '09:00'), slot('2026-11-30', '20:00'), slot('2031-03-15')];
  const now = new Date('2026-11-30T12:00:00Z'); // 14:00 in Bucharest
  expect(futureSessions(sessions, now).map((s) => `${s.date} ${s.time}`)).toEqual([
    '2026-11-30 20:00', '2031-03-15 10:00', '2031-07-15 10:00',
  ]);
});

it('productLd names the piece, its picture and the maker, and never carries an offer', () => {
  // A whole piece, price included: the price must not become an offer.
  const piece = { title: 'Inel sigiliu cu onix', description: 'Alamă și onix.', priceText: '350 lei' };
  const ld = productLd(
    piece,
    'http://localhost:3000/bijuterii/inel',
    'https://cms.example.com/uploads/inel.jpg',
  );
  expect(ld).toMatchObject({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: 'Inel sigiliu cu onix',
    description: 'Alamă și onix.',
    url: 'http://localhost:3000/bijuterii/inel',
    image: ['https://cms.example.com/uploads/inel.jpg'],
    brand: { '@type': 'Brand', name: "L'AUR-A" },
  });
  expect(ld).not.toHaveProperty('offers');
});

it('breadcrumbLd numbers the steps from 1', () => {
  expect(breadcrumbLd([
    { name: 'Bijuterii', url: 'http://localhost:3000/bijuterii' },
    { name: 'Inel', url: 'http://localhost:3000/bijuterii/inel' },
  ])).toEqual({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Bijuterii', item: 'http://localhost:3000/bijuterii' },
      { '@type': 'ListItem', position: 2, name: 'Inel', item: 'http://localhost:3000/bijuterii/inel' },
    ],
  });
});

it('exhibitionLd is an ExhibitionEvent with its venue and banner', () => {
  const ex = {
    id: 1, documentId: 'e1', title: 'Lumină pliată', slug: 'lumina', description: 'Sticlă și lumină.',
    venue: 'Galeria Galateca', city: 'București', banner: { id: 2, url: '/uploads/b.jpg' },
    exhibitionStatus: 'upcoming', sortOrder: 1,
  } satisfies Exhibition;
  expect(exhibitionLd(ex, 'http://localhost:3000/expozitii/lumina')).toMatchObject({
    '@context': 'https://schema.org',
    '@type': 'ExhibitionEvent',
    name: 'Lumină pliată',
    description: 'Sticlă și lumină.',
    url: 'http://localhost:3000/expozitii/lumina',
    image: ['https://cms.example.com/uploads/b.jpg'],
    location: { '@type': 'Place', name: 'Galeria Galateca', address: 'București' },
  });
});

it('personLd names the artist with the home address and her profiles', () => {
  const ld = personLd('en');
  expect(ld).toMatchObject({ '@type': 'Person', name: "L'AUR-A", url: 'http://localhost:3000/en' });
  // Profiles come from SITE; none set yet → no empty `sameAs`.
  expect(((ld.sameAs as string[] | undefined) ?? []).every((u) => /^https:\/\//.test(u))).toBe(true);
  expect(ld).not.toHaveProperty('sameAs', []);
});

it('JsonLd renders a JSON-LD script that a "</script>" inside the data cannot close', () => {
  const { container } = render(createElement(JsonLd, { data: { name: 'Evil </script><script>alert(1)</script>' } }));
  const scripts = container.querySelectorAll('script');
  expect(scripts).toHaveLength(1);
  expect(scripts[0]).toHaveAttribute('type', 'application/ld+json');
  expect(scripts[0].innerHTML).not.toContain('</script');
  expect(scripts[0].innerHTML).toContain('\\u003c/script>');
  expect(JSON.parse(scripts[0].innerHTML)).toEqual({ name: 'Evil </script><script>alert(1)</script>' });
});

it('exhibitionLd and eventLd use the large format of the picture, not the original upload', () => {
  const formats = { large: { url: '/uploads/large_b.jpg', width: 1000, height: 600 }, medium: { url: '/uploads/medium_b.jpg', width: 750, height: 450 } };
  const ex = {
    id: 1, documentId: 'e1', title: 'Lumină pliată', slug: 'lumina', exhibitionStatus: 'upcoming', sortOrder: 1,
    banner: { id: 2, url: '/uploads/b.jpg', formats },
  } satisfies Exhibition;
  expect(exhibitionLd(ex, 'http://localhost:3000/expozitii/lumina').image).toEqual(['https://cms.example.com/uploads/large_b.jpg']);

  const workshop = {
    id: 1, documentId: 'w1', title: 'Inel', slug: 'inel', workshopStatus: 'upcoming', sortOrder: 1, createdAt: '2026-01-01',
    media: [{ id: 3, url: '/uploads/w.jpg', mime: 'image/jpeg', formats: { medium: formats.medium } }], sessions: [], type: null,
  } satisfies Workshop;
  expect(eventLd(workshop, { date: '2031-03-15', time: '10:00', capacity: 8, spotsLeft: 8 }, 'http://localhost:3000/workshopuri/inel').image)
    .toEqual(['https://cms.example.com/uploads/medium_b.jpg']);
});
