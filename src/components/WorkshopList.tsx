'use client';

import WorkshopCard from './WorkshopCard';
import { useLiveWorkshops } from './liveWorkshops';

/**
 * The upcoming workshops' cards, from the live data of the enclosing
 * <WorkshopsLive>: rendered from the server's data at once (titles,
 * descriptions and dates are in the page's HTML), with the places replaced by
 * each browser re-read. A sign-up or a refusal asks for a new read.
 */
export default function WorkshopList() {
  const { workshops, reread } = useLiveWorkshops();
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      {workshops.map((w) => <WorkshopCard key={w.documentId} workshop={w} onChanged={reread} />)}
    </div>
  );
}
