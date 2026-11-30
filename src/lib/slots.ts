import type { Workshop, WorkshopSlot } from './types';
import type { Locale } from './copy';

/**
 * Workshop dates: ordering, ids and formatting. Pure functions, used on the
 * server and in the browser alike.
 *
 * Dates are written from the tables below, not through `Intl`: the server and
 * the browser render the same cards during hydration, and JavaScript runtimes
 * ship different date-name data (e.g. "Tuesday 8 December" vs "Tuesday, 8
 * December"), which would make the two disagree. The tables reproduce Node's
 * ro-RO / en-GB output.
 */

interface DateNames {
  /** Sunday first, as `getUTCDay()` counts. */
  weekdays: readonly string[];
  weekdaysShort: readonly string[];
  months: readonly string[];
  monthsShort: readonly string[];
  /** Between the weekday and the day in the long form ("sâmbătă, 15 martie" / "Saturday 15 March"). */
  weekdaySeparator: string;
}

const DATE_NAMES: Record<Locale, DateNames> = {
  ro: {
    weekdays: ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'],
    weekdaysShort: ['dum.', 'lun.', 'mar.', 'mie.', 'joi', 'vin.', 'sâm.'],
    months: ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'],
    monthsShort: ['ian.', 'feb.', 'mar.', 'apr.', 'mai', 'iun.', 'iul.', 'aug.', 'sept.', 'oct.', 'nov.', 'dec.'],
    weekdaySeparator: ', ',
  },
  en: {
    weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    weekdaysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'],
    weekdaySeparator: ' ',
  },
};

/** A YYYY-MM-DD date's parts, read as a UTC calendar date. */
function parts(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return { year: y, month: m - 1, day: d, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

export function sortSlots(slots: WorkshopSlot[]): WorkshopSlot[] {
  return [...slots].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
}

export function hasFreeSlot(workshop: Pick<Workshop, 'sessions'>): boolean {
  return workshop.sessions.some((s) => s.spotsLeft > 0);
}

export function slotId(slot: WorkshopSlot): string {
  return `${slot.date}T${slot.time}`;
}

/** A date row on a card: "sâmbătă, 15 martie · 10:00" / "Saturday 15 March · 10:00". */
export function formatSlot(slot: WorkshopSlot, locale: Locale): string {
  const names = DATE_NAMES[locale];
  const { month, day, weekday } = parts(slot.date);
  return `${names.weekdays[weekday]}${names.weekdaySeparator}${day} ${names.months[month]} · ${slot.time}`;
}

/** The earliest date that still has a free place, across the given workshops. */
export function nextSlotDate(workshops: Pick<Workshop, 'sessions'>[]): string | null {
  let best: string | null = null;
  for (const w of workshops) {
    for (const s of w.sessions) {
      if (s.spotsLeft > 0 && (best === null || s.date < best)) best = s.date;
    }
  }
  return best;
}

/** A YYYY-MM-DD date as e.g. "SÂM., 15 MAR. 2031" / "SAT, 15 MAR 2031". */
export function formatNextDate(date: string, locale: Locale): string {
  const names = DATE_NAMES[locale];
  const { year, month, day, weekday } = parts(date);
  return `${names.weekdaysShort[weekday]}, ${String(day).padStart(2, '0')} ${names.monthsShort[month]} ${year}`.toUpperCase();
}
