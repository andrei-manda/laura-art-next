// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { sortSlots, hasFreeSlot, slotId, formatSlot, nextSlotDate, formatNextDate } from './slots';
import type { Workshop, WorkshopSlot } from './types';

const slot = (date: string, time: string, spotsLeft = 3): WorkshopSlot => ({ date, time, capacity: 6, spotsLeft });
const workshop = (sessions: WorkshopSlot[]): Workshop => ({
  id: 1, documentId: 'w1', slug: 'w', title: 'W', media: [], sessions, type: null, workshopStatus: 'upcoming', sortOrder: 0, createdAt: '2031-01-01T00:00:00.000Z',
});

const pad = (n: number) => String(n).padStart(2, '0');
/** 9–15 March 2031 runs Sunday to Saturday. */
const WEEK = [9, 10, 11, 12, 13, 14, 15].map((d) => `2031-03-${pad(d)}`);
/** The 15th of every month of 2031. */
const MONTHS = Array.from({ length: 12 }, (_, m) => `2031-${pad(m + 1)}-15`);

describe('sortSlots', () => {
  it('orders by date then time without mutating the input', () => {
    const input = [slot('2031-03-22', '10:00'), slot('2031-03-15', '15:00'), slot('2031-03-15', '10:00')];
    const copy = [...input];
    const out = sortSlots(input);
    expect(out.map(slotId)).toEqual(['2031-03-15T10:00', '2031-03-15T15:00', '2031-03-22T10:00']);
    expect(input).toEqual(copy);
    expect(out).not.toBe(input);
  });
});

describe('hasFreeSlot', () => {
  it('is false with no sessions or all full', () => {
    expect(hasFreeSlot(workshop([]))).toBe(false);
    expect(hasFreeSlot(workshop([slot('2031-03-15', '10:00', 0), slot('2031-03-22', '10:00', 0)]))).toBe(false);
  });
  it('is true when one slot has a spot', () => {
    expect(hasFreeSlot(workshop([slot('2031-03-15', '10:00', 0), slot('2031-03-22', '10:00', 1)]))).toBe(true);
  });
});

describe('slotId', () => {
  it('joins date and time', () => {
    expect(slotId(slot('2031-03-15', '10:00'))).toBe('2031-03-15T10:00');
  });
});

describe('formatSlot', () => {
  it('formats in Romanian, exactly', () => {
    expect(formatSlot(slot('2031-03-15', '10:00'), 'ro')).toBe('sâmbătă, 15 martie · 10:00');
  });
  it('formats in English, exactly', () => {
    expect(formatSlot(slot('2031-03-15', '10:00'), 'en')).toBe('Saturday 15 March · 10:00');
  });
  it('names every weekday as Node writes them', () => {
    expect(WEEK.map((d) => formatSlot(slot(d, '10:00'), 'ro'))).toEqual([
      'duminică, 9 martie · 10:00', 'luni, 10 martie · 10:00', 'marți, 11 martie · 10:00', 'miercuri, 12 martie · 10:00',
      'joi, 13 martie · 10:00', 'vineri, 14 martie · 10:00', 'sâmbătă, 15 martie · 10:00',
    ]);
    expect(WEEK.map((d) => formatSlot(slot(d, '10:00'), 'en'))).toEqual([
      'Sunday 9 March · 10:00', 'Monday 10 March · 10:00', 'Tuesday 11 March · 10:00', 'Wednesday 12 March · 10:00',
      'Thursday 13 March · 10:00', 'Friday 14 March · 10:00', 'Saturday 15 March · 10:00',
    ]);
  });
  it('names every month as Node writes them', () => {
    expect(MONTHS.map((d) => formatSlot(slot(d, '09:30'), 'ro'))).toEqual([
      'miercuri, 15 ianuarie', 'sâmbătă, 15 februarie', 'sâmbătă, 15 martie', 'marți, 15 aprilie', 'joi, 15 mai', 'duminică, 15 iunie',
      'marți, 15 iulie', 'vineri, 15 august', 'luni, 15 septembrie', 'miercuri, 15 octombrie', 'sâmbătă, 15 noiembrie', 'luni, 15 decembrie',
    ].map((s) => `${s} · 09:30`));
    expect(MONTHS.map((d) => formatSlot(slot(d, '09:30'), 'en'))).toEqual([
      'Wednesday 15 January', 'Saturday 15 February', 'Saturday 15 March', 'Tuesday 15 April', 'Thursday 15 May', 'Sunday 15 June',
      'Tuesday 15 July', 'Friday 15 August', 'Monday 15 September', 'Wednesday 15 October', 'Saturday 15 November', 'Monday 15 December',
    ].map((s) => `${s} · 09:30`));
  });
});

describe('nextSlotDate', () => {
  it('skips a full earlier slot', () => {
    const ws = [workshop([slot('2031-03-10', '10:00', 0), slot('2031-03-22', '10:00')]), workshop([slot('2031-03-15', '10:00')])];
    expect(nextSlotDate(ws)).toBe('2031-03-15');
  });
  it('returns null for no workshops', () => {
    expect(nextSlotDate([])).toBeNull();
  });
});

describe('formatNextDate', () => {
  it('writes the date day-first, upper-cased, exactly', () => {
    expect(formatNextDate('2031-03-15', 'ro')).toBe('SÂM., 15 MAR. 2031');
    expect(formatNextDate('2031-03-15', 'en')).toBe('SAT, 15 MAR 2031');
    expect(formatNextDate('2026-12-08', 'ro')).toBe('MAR., 08 DEC. 2026');
    expect(formatNextDate('2026-12-08', 'en')).toBe('TUE, 08 DEC 2026');
  });
  it('abbreviates every weekday as Node does', () => {
    expect(WEEK.map((d) => formatNextDate(d, 'ro'))).toEqual([
      'DUM., 09 MAR. 2031', 'LUN., 10 MAR. 2031', 'MAR., 11 MAR. 2031', 'MIE., 12 MAR. 2031', 'JOI, 13 MAR. 2031', 'VIN., 14 MAR. 2031', 'SÂM., 15 MAR. 2031',
    ]);
    expect(WEEK.map((d) => formatNextDate(d, 'en'))).toEqual([
      'SUN, 09 MAR 2031', 'MON, 10 MAR 2031', 'TUE, 11 MAR 2031', 'WED, 12 MAR 2031', 'THU, 13 MAR 2031', 'FRI, 14 MAR 2031', 'SAT, 15 MAR 2031',
    ]);
  });
  it('abbreviates every month as Node does', () => {
    expect(MONTHS.map((d) => formatNextDate(d, 'ro'))).toEqual([
      'MIE., 15 IAN. 2031', 'SÂM., 15 FEB. 2031', 'SÂM., 15 MAR. 2031', 'MAR., 15 APR. 2031', 'JOI, 15 MAI 2031', 'DUM., 15 IUN. 2031',
      'MAR., 15 IUL. 2031', 'VIN., 15 AUG. 2031', 'LUN., 15 SEPT. 2031', 'MIE., 15 OCT. 2031', 'SÂM., 15 NOV. 2031', 'LUN., 15 DEC. 2031',
    ]);
    expect(MONTHS.map((d) => formatNextDate(d, 'en'))).toEqual([
      'WED, 15 JAN 2031', 'SAT, 15 FEB 2031', 'SAT, 15 MAR 2031', 'TUE, 15 APR 2031', 'THU, 15 MAY 2031', 'SUN, 15 JUN 2031',
      'TUE, 15 JUL 2031', 'FRI, 15 AUG 2031', 'MON, 15 SEPT 2031', 'WED, 15 OCT 2031', 'SAT, 15 NOV 2031', 'MON, 15 DEC 2031',
    ]);
  });
});

it('formats dates without Intl, so the server and the browser always write the same text', () => {
  const source = readFileSync(fileURLToPath(new URL('./slots.ts', import.meta.url)), 'utf8');
  expect(source).not.toMatch(/\bIntl\.|toLocale/);
});
