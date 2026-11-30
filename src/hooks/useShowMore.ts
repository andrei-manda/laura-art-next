import { useCallback, useState } from 'react';

/**
 * Paging state for the "Show more — N more ↓" lists. Nothing is sliced away:
 * every item stays rendered (so it is in the server HTML, for crawlers), and
 * `isHidden(i)` says which ones to hide with the `hidden` class until the
 * visitor asks for more.
 */
export function useShowMore(total: number, initial: number, step: number) {
  const [n, setN] = useState(initial);
  const reset = useCallback(() => setN(initial), [initial]);
  const showMore = useCallback(() => setN((v) => v + step), [step]);

  return {
    /** How many items are visible. */
    visible: Math.min(n, total),
    isHidden: (index: number) => index >= n,
    hasMore: total > n,
    remaining: Math.max(0, total - n),
    showMore,
    reset,
  };
}
