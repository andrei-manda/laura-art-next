'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useLocale } from 'next-intl';
import { fetchWorkshops } from '../lib/client-strapi';
import type { CardWorkshop } from '../lib/workshops';
import { withFreshPlaces } from '../lib/workshops';
import { formatNextDate, nextSlotDate } from '../lib/slots';
import { WORKSHOPS } from '../content/workshops';
import { copy } from '../lib/copy';
import CategoryHero from './CategoryHero';
import { LiveContext, useLiveWorkshops } from './liveWorkshops';

/**
 * Holds the upcoming workshops for the parts of the workshops page that show
 * places: the hero's next date and count, and the cards. Everything starts from
 * the server's data (so it is in the HTML); the places can be older than the
 * page, so they are re-read from Strapi in the browser on mount and after every
 * sign-up or refusal. Only the latest read is applied, so a slow older answer
 * never overwrites a newer one; a failed read keeps what is shown. Strapi still
 * refuses a date that is full. Renders no markup of its own.
 */
export function WorkshopsLive({ workshops, children }: { workshops: CardWorkshop[]; children: ReactNode }) {
  const locale = useLocale();
  const [live, setLive] = useState(workshops);
  const latest = useRef(0);
  const mounted = useRef(false);

  const reread = useCallback(() => {
    const request = ++latest.current;
    fetchWorkshops(locale).then(
      (fresh) => {
        if (request === latest.current && mounted.current) setLive((current) => withFreshPlaces(current, fresh));
      },
      () => {},
    );
  }, [locale]);

  // On mount: the page may be older than the places.
  useEffect(() => {
    mounted.current = true;
    reread();
    return () => { mounted.current = false; };
  }, [reread]);

  return <LiveContext.Provider value={{ workshops: live, reread }}>{children}</LiveContext.Provider>;
}

/** The workshops page's hero, its next date and count following the live places. */
export function WorkshopHero() {
  const locale = useLocale();
  const page = copy(WORKSHOPS, locale);
  const { workshops } = useLiveWorkshops();
  const next = nextSlotDate(workshops);
  const facts = page.heroFacts;
  // Live facts beside the title, so the hero is not a lone column of text.
  const specs = [
    { label: facts.next, value: next ? formatNextDate(next, locale) : facts.nextFallback },
    { label: facts.count, value: String(workshops.length).padStart(2, '0') },
    { label: facts.where, value: facts.whereValue },
  ];
  return (
    <CategoryHero
      accent="purple"
      accentLabel={page.heroAccentLabel}
      title={page.heroTitle}
      paragraph={page.heroParagraph}
      specs={specs}
    />
  );
}
