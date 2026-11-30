'use client';

import type { ReactNode } from 'react';
import type { AccentKey } from '../theme/accents';
import { useShowMore } from '../hooks/useShowMore';
import ShowMore from './ShowMore';

interface Props {
  /** Already-rendered cards (each with its own key), e.g. from a server component. */
  items: ReactNode[];
  initial: number;
  step: number;
  accent: AccentKey;
  /** The grid's classes. */
  className: string;
}

/**
 * A grid that shows the first `initial` cards and a "Show more — N more ↓"
 * button for the rest. Every card is in the server HTML (links and titles
 * for crawlers); the tail is hidden with a class until "show more". Each card
 * sits in a `display: contents` wrapper, so it stays the grid's own item.
 */
export default function ShowMoreGrid({ items, initial, step, accent, className }: Props) {
  const { isHidden, hasMore, remaining, showMore } = useShowMore(items.length, initial, step);
  return (
    <>
      <div className={className}>
        {items.map((item, i) => (
          // The cards come in a fixed order from the server, so the index is a stable key.
          <div key={i} className={isHidden(i) ? 'hidden' : 'contents'}>{item}</div>
        ))}
      </div>
      {hasMore && <ShowMore remaining={remaining} accent={accent} onClick={showMore} />}
    </>
  );
}
