'use client';

import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import { mediaUrl } from '../lib/media';
import type { WorkshopMedia } from '../lib/types';
import type { CardWorkshop } from '../lib/workshops';
import { WORKSHOPS } from '../content/workshops';
import { copy } from '../lib/copy';
import { formatSlot, hasFreeSlot, slotId, sortSlots } from '../lib/slots';
import { WORKSHOP_TINT as TINT } from '../theme/accents';
import BookingForm from './BookingForm';
import FillImage from './FillImage';
import TextModal from './TextModal';

/** One photo or clip filling its tinted, positioned parent; a missing file leaves the tint. */
function MediaFill({ media, sizes }: { media: WorkshopMedia; sizes: string }) {
  const src = mediaUrl(media);
  const [failed, setFailed] = useState(false);
  if (!media.mime.startsWith('video/')) {
    return <FillImage src={src} alt={media.alternativeText ?? ''} sizes={sizes} unoptimized={media.mime === 'image/svg+xml'} />;
  }
  if (!src || failed) return null;
  return (
    <video
      controls
      preload="metadata"
      src={src}
      onError={() => setFailed(true)}
      aria-label={media.alternativeText || undefined}
      className="absolute inset-0 h-full w-full bg-ink object-cover"
    />
  );
}

function MediaArea({ media, badge }: { media: WorkshopMedia[]; badge?: string }) {
  const [first, ...rest] = media;
  return (
    <div>
      <div className={`relative aspect-[16/10] ${TINT}`}>
        {first && <MediaFill media={first} sizes="(min-width: 1024px) 50vw, 100vw" />}
        <span className="absolute left-0 top-0 h-[3px] w-11 bg-purple" />
        {badge && (
          <span className="absolute left-3.5 top-3.5 bg-paper/90 px-2.5 py-1 font-mono text-[9px] tracking-[.12em] text-ink">
            {badge}
          </span>
        )}
      </div>
      {rest.length > 0 && (
        <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto px-2 pt-2">
          {rest.map((m) => (
            <div key={m.id} className={`relative aspect-[4/3] w-[38%] flex-none snap-start ${TINT}`}>
              <MediaFill media={m} sizes="(min-width: 1024px) 20vw, 40vw" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Lines of description a card shows before "read all". */
const CLAMP = 'line-clamp-4';
/** Where the layout cannot be measured, a description this long is taken to overflow four lines. */
const LONG_TEXT = 240;

/**
 * The description, held to four lines so every card keeps the same shape. When
 * the text does not fit, "read all" opens the whole of it in a modal.
 */
function Description({ title, text }: { title: string; text: string }) {
  const page = copy(WORKSHOPS, useLocale());
  const ref = useRef<HTMLParagraphElement>(null);
  const [clipped, setClipped] = useState(false);
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      // No layout (not rendered yet, or a test DOM): fall back on the length of the text.
      if (el.clientHeight === 0) setClipped(text.length > LONG_TEXT || text.split('\n').length > 4);
      else setClipped(el.scrollHeight > el.clientHeight + 1);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text]);

  return (
    <>
      <p ref={ref} className={`mt-2.5 whitespace-pre-line text-[14px] leading-[1.7] text-[#5A5C56] ${CLAMP}`}>{text}</p>
      {clipped && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-2 cursor-pointer self-start border-0 bg-transparent p-0 font-chakra text-[11px] font-semibold uppercase tracking-[.14em] text-purple"
        >
          {page.readAll} <span aria-hidden="true">→</span>
        </button>
      )}
      {open && <TextModal title={title} text={text} onClose={() => setOpen(false)} />}
    </>
  );
}

interface Props {
  workshop: CardWorkshop;
  /** Bookings changed the free places; the list re-reads them. */
  onChanged: () => void;
}

/** An upcoming workshop: its photos, description, dates with places, and the sign-up form. */
export default function WorkshopCard({ workshop, onChanged }: Props) {
  const locale = useLocale();
  const page = copy(WORKSHOPS, locale);
  const uid = useId();
  const slots = sortSlots(workshop.sessions);
  const free = slots.filter((s) => s.spotsLeft > 0);
  const [selected, setSelected] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  // Why the last sign-up was refused; held here so it outlives the form and the re-read.
  const [conflict, setConflict] = useState<'full' | 'gone' | null>(null);
  // A re-read (on mount, or after a sign-up attempt) can fill the date the visitor
  // chose. Then the choice is dropped, the form closes, and the card says the
  // place was just taken (unless a refusal already said why); the visitor picks
  // again. The form never moves to another date by itself. After a successful
  // sign-up the choice is dropped quietly.
  // `dropped`: a choice was taken away; no date is offered until the visitor picks one.
  const [dropped, setDropped] = useState(false);
  if (selected !== null && !free.some((s) => slotId(s) === selected)) {
    setSelected(null);
    setOpen(false);
    if (!done) {
      setDropped(true);
      if (conflict === null) setConflict('full');
    }
  }
  // The visitor's choice, or, while they have made none, the only free date.
  const slot = selected !== null
    ? free.find((s) => slotId(s) === selected) ?? null
    : !dropped && free.length === 1 ? free[0] : null;

  /** Open the form on the current date, holding it as the visitor's choice. */
  function openOn(current: typeof slot) {
    if (current) setSelected(slotId(current));
    setOpen(true);
  }

  function finish() {
    setDone(true);
    setConflict(null);
    onChanged();
  }

  function refused(reason: 'full' | 'gone') {
    setConflict(reason);
    onChanged();
  }

  function pick(id: string) {
    setSelected(id);
    setDropped(false);
    setConflict(null);
  }

  function another() {
    setDone(false);
    openOn(slot);
  }

  const conflictMessage = conflict && (
    <div
      role="alert"
      className="mb-4 border-l-2 border-[#B4443E] bg-[#B4443E]/5 px-3.5 py-3 font-mono text-[11px] leading-[1.6] text-[#B4443E]"
    >
      {conflict === 'full' ? page.conflict : page.gone}
    </div>
  );

  return (
    <article aria-labelledby={`${uid}-title`} className="flex flex-col border border-ink/15 bg-white">
      <MediaArea media={workshop.media} badge={workshop.type?.name.toUpperCase()} />

      <div className="flex flex-1 flex-col px-5 pb-6 pt-5 sm:px-6">
        <h3 id={`${uid}-title`} className="font-grotesk text-[24px] font-medium tracking-[-.01em]">
          {workshop.title}
        </h3>
        {workshop.description && <Description title={workshop.title} text={workshop.description} />}

        <div className="mt-5 border-t border-ink/10 pt-4">
          {done ? (
            <>
              <div role="status" className="rise-in border border-purple/35 bg-purple/5 p-5 text-[14px] leading-[1.7] text-body">
                {page.success}
              </div>
              <button
                type="button"
                onClick={another}
                className="mt-5 cursor-pointer border-0 border-b-2 border-purple bg-transparent px-0 pb-1 font-chakra text-[12px] font-semibold uppercase tracking-[.16em] text-ink"
              >
                {page.another} <span aria-hidden="true">→</span>
              </button>
            </>
          ) : !hasFreeSlot(workshop) ? (
            <>
              {conflictMessage}
              <p className="font-mono text-[11px] tracking-[.04em] text-muted">{page.noDates}</p>
            </>
          ) : (
            <>
              {conflictMessage}
              <div id={`${uid}-dates`} className="mb-3 font-mono text-[10px] uppercase tracking-[.14em] text-muted">
                {page.datesLabel}
              </div>
              <div role="radiogroup" aria-labelledby={`${uid}-dates`} className="grid gap-2">
                {slots.map((s) => {
                  const id = slotId(s);
                  const isFull = s.spotsLeft === 0;
                  const isSelected = slot !== null && slotId(slot) === id;
                  return (
                    <label
                      key={id}
                      className={`flex items-center gap-3 border px-3.5 py-2.5 font-mono text-[12px] ${
                        isFull
                          ? 'cursor-default border-ink/10 text-muted'
                          : isSelected
                            ? 'cursor-pointer border-purple bg-purple/5 text-ink'
                            : 'cursor-pointer border-ink/15 text-ink hover:border-purple/50'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`${uid}-slot`}
                        value={id}
                        checked={isSelected}
                        disabled={isFull}
                        onChange={() => pick(id)}
                        className="accent-purple"
                      />
                      {/* On a phone the places go under the date; side by side from sm up. */}
                      <span className="flex flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                        <span className={isFull ? 'line-through' : ''}>{formatSlot(s, locale)}</span>
                        <span className={`text-[11px] sm:text-[12px] ${isFull ? '' : 'text-purple'}`}>
                          {isFull ? page.full : page.spots(s.spotsLeft)}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>

              {open && slot ? (
                <div className="mt-6">
                  <BookingForm workshop={workshop} slot={slot} onDone={finish} onConflict={refused} />
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!slot}
                  onClick={() => openOn(slot)}
                  className="mt-5 cursor-pointer border-0 border-b-2 border-purple bg-transparent px-0 pb-1 font-chakra text-[12px] font-semibold uppercase tracking-[.16em] text-ink disabled:cursor-default disabled:opacity-40"
                >
                  {page.signUp} <span aria-hidden="true">→</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
}
