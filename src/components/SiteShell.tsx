import type { ReactNode } from 'react';
import UtilityBar from './UtilityBar';
import Header from './Header';
import Footer from './Footer';
import { AvailableLocalesProvider } from './AvailableLocales';
import type { EntryLocalesMap } from './availableLocalesContext';

/**
 * The frame around every page: utility bar, header, the page, footer. Used by
 * the [locale] layout and by the global 404 page. Entry pages tell the
 * language switch which languages they exist in (AvailableLocalesProvider);
 * `entryLocales` lets it know from the server render.
 */
export default function SiteShell({ children, entryLocales }: { children: ReactNode; entryLocales?: EntryLocalesMap | null }) {
  return (
    <AvailableLocalesProvider entryLocales={entryLocales}>
      <div className="min-h-screen bg-paper font-grotesk text-ink">
        <UtilityBar />
        <Header />
        <main>{children}</main>
        <Footer />
      </div>
    </AvailableLocalesProvider>
  );
}
