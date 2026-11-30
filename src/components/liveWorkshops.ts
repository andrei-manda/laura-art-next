'use client';

import { createContext, useContext } from 'react';
import type { CardWorkshop } from '../lib/workshops';

export interface Live {
  /** The upcoming workshops, with their places as last read. */
  workshops: CardWorkshop[];
  /** Read the places again (after a sign-up or a refusal). */
  reread: () => void;
}

/** Provided by <WorkshopsLive>. */
export const LiveContext = createContext<Live | null>(null);

/** The live upcoming workshops; only inside <WorkshopsLive>. */
export function useLiveWorkshops(): Live {
  const live = useContext(LiveContext);
  if (!live) throw new Error('useLiveWorkshops must be used inside <WorkshopsLive>');
  return live;
}
