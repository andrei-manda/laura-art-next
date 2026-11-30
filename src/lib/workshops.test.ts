import { describe, expect, it } from 'vitest';
import { cardWorkshop, withFreshPlaces } from './workshops';
import type { Workshop, WorkshopSlot } from './types';

const slot = (date: string, spotsLeft: number): WorkshopSlot => ({ date, time: '10:00', capacity: 6, spotsLeft });

const base: Workshop = {
  id: 1, documentId: 'w1', slug: 'vitraliu', title: 'Vitraliu', description: 'Text', details: 'Long text',
  workshopStatus: 'upcoming', sessions: [slot('2031-03-15', 3)], type: null, sortOrder: 1, createdAt: '2031-01-01T00:00:00.000Z',
  media: [{ id: 5, url: '/uploads/a.jpg', alternativeText: 'A', mime: 'image/jpeg', width: 800, height: 600 }],
};

describe('cardWorkshop', () => {
  it('keeps only what a card uses, and only the six media fields', () => {
    const extra = {
      ...base,
      media: [{ ...base.media[0], formats: { thumbnail: {} }, hash: 'abc', provider: 'local' }],
    } as unknown as Workshop;
    const card = cardWorkshop(extra);
    expect(card.media).toEqual([{ id: 5, url: '/uploads/a.jpg', alternativeText: 'A', mime: 'image/jpeg', width: 800, height: 600 }]);
    expect(card).not.toHaveProperty('details');
    expect(card).toMatchObject({ documentId: 'w1', slug: 'vitraliu', title: 'Vitraliu', description: 'Text', sessions: base.sessions });
  });
});

describe('withFreshPlaces', () => {
  it('replaces each workshop’s dates and places with the fresh ones, keeping everything else', () => {
    const fresh = [{ ...base, title: 'Renamed', sessions: [slot('2031-03-15', 1)] }];
    const [out] = withFreshPlaces([base], fresh);
    expect(out.sessions).toEqual([slot('2031-03-15', 1)]);
    expect(out.title).toBe('Vitraliu');
  });

  it('leaves no dates on a workshop the fresh read no longer lists', () => {
    expect(withFreshPlaces([base], [])[0].sessions).toEqual([]);
  });
});
