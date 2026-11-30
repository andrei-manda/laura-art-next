'use client';

import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useLocale } from 'next-intl';
import { UI } from '../content/ui';
import { copy } from '../lib/copy';

interface Props {
  title: string;
  text: string;
  onClose: () => void;
}

/** A titled block of text over the page; Escape, the × and a click outside all close it. */
export default function TextModal({ title, text, onClose }: Props) {
  const ui = copy(UI, useLocale());
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Keep the page behind from scrolling, and hand focus back where it came from.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    document.body.classList.add('no-scroll');
    closeRef.current?.focus();
    return () => {
      document.body.classList.remove('no-scroll');
      previous?.focus?.();
    };
  }, []);

  // Rendered on <body>: the page wrapper animates its transform, and a transformed
  // ancestor would make "fixed" mean "fixed to the page", not to the screen.
  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[200] flex items-center justify-center bg-[rgba(18,19,22,.72)] p-4 backdrop-blur-sm md:p-10"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-full w-full max-w-[640px] flex-col bg-white shadow-[0_24px_70px_rgba(0,0,0,.35)]"
      >
        <span className="absolute left-0 top-0 h-[3px] w-11 bg-purple" />
        <div className="flex items-start justify-between gap-4 px-6 pb-4 pt-7 sm:px-8">
          <h2 id={titleId} className="font-grotesk text-[clamp(22px,3.4vw,28px)] font-medium leading-[1.15] tracking-[-.01em]">
            {title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            aria-label={ui.close}
            onClick={onClose}
            className="-mr-2 -mt-2 flex h-10 w-10 flex-none cursor-pointer items-center justify-center border border-ink/20 bg-transparent text-xl text-ink hover:border-purple hover:bg-purple hover:text-paper"
          >
            ×
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-8 sm:px-8">
          <p className="whitespace-pre-line text-[15px] leading-[1.8] text-body">{text}</p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
