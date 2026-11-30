'use client';

import { useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { Locale } from '../lib/copy';
import type { EntryLocalesMap } from './availableLocalesContext';
import { EntryLocalesContext, LocalesContext, PublishContext } from './availableLocalesContext';

/**
 * Tells the layout's language switch which languages the current entry
 * exists in. `entryLocales` (the one-language entries, read with the layout
 * through cached, tagged fetches) answers from the first render, so the
 * server HTML already links the right page. `<AvailableLocales>` on entry
 * pages publishes the same fact after hydration: the fallback when the map
 * could not be read.
 */
export function AvailableLocalesProvider({ children, entryLocales = null }: { children: ReactNode; entryLocales?: EntryLocalesMap | null }) {
  const [locales, setLocales] = useState<readonly Locale[] | null>(null);
  return (
    <PublishContext.Provider value={setLocales}>
      <EntryLocalesContext.Provider value={entryLocales}>
        <LocalesContext.Provider value={locales}>{children}</LocalesContext.Provider>
      </EntryLocalesContext.Provider>
    </PublishContext.Provider>
  );
}

/**
 * Rendered by an entry page: tells the layout's language switch in which
 * languages this entry exists, and takes it back when the page goes away.
 * Renders nothing.
 */
export function AvailableLocales({ locales }: { locales: readonly Locale[] }) {
  const publish = useContext(PublishContext);
  const key = locales.join(',');
  useEffect(() => {
    publish(key ? (key.split(',') as Locale[]) : []);
    return () => publish(null);
  }, [key, publish]);
  return null;
}
