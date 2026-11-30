'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocale } from 'next-intl';
import { postData, SubmitError } from '../lib/client-strapi';
import { CONTACT, MESSAGE_MAX } from '../content/contact';
import { copy } from '../lib/copy';
import Field, { EMAIL_RE, FIELD_BASE } from './Field';

/** The longest piece name taken from the address. */
const PIECE_MAX = 120;

/**
 * The piece name from `?piece=`, made safe to put in the message: format
 * characters are dropped, control characters and line breaks become spaces, runs of whitespace collapse, and
 * it is cut to 120 characters. Empty → null. It only ever becomes the
 * textarea's value (text, never markup).
 */
function cleanPiece(raw: string | null): string | null {
  if (!raw) return null;
  const flat = raw
    // Invisible format characters (bidi overrides, zero-width spaces, soft hyphens): gone, not spaced.
    .replace(/\p{Cf}/gu, '')
    // Control characters (C0, DEL, C1 \u2014 incl. CR/LF/tab) and the Unicode line/paragraph separators.
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // By code point, so a cut never splits a surrogate pair.
  const cut = Array.from(flat).slice(0, PIECE_MAX).join('').trim();
  return cut || null;
}

/**
 * Reads `?piece=` and hands it up. On its own, inside a Suspense boundary: a
 * statically generated page can't know the query, so only this (empty) part is
 * rendered in the browser and the form itself stays in the server HTML.
 */
function PieceFromAddress({ onPiece }: { onPiece: (piece: string) => void }) {
  const piece = cleanPiece(useSearchParams().get('piece'));
  useEffect(() => {
    if (piece) onPiece(piece);
  }, [piece, onPiece]);
  return null;
}

/**
 * The contact form: name, email and message, with a honeypot. Posts to Strapi
 * from the browser. Arriving from a piece's page (`/contact?piece=<title>`),
 * the message starts as "I'm interested in the piece …".
 */
export default function ContactForm() {
  const page = copy(CONTACT, useLocale());
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [hpConfirm, setHpConfirm] = useState(''); // honeypot
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');

  // The piece already used to start a message: each one fills the field once,
  // and never over something the visitor has typed.
  const prefilled = useRef<string | null>(null);
  const { pieceMessage } = page;
  const prefill = useCallback((piece: string) => {
    if (prefilled.current === piece) return;
    prefilled.current = piece;
    setMessage((current) => current || pieceMessage(piece));
  }, [pieceMessage]);

  /** Clears a field's error as soon as the visitor starts correcting it. */
  function clearError(field: string) {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: '' } : prev));
  }

  function validate(): Record<string, string> {
    const next: Record<string, string> = {};
    if (!name.trim() || name.trim().length > 120) {
      next.name = page.errors.name;
    }
    if (!EMAIL_RE.test(email.trim()) || email.trim().length > 200) {
      next.email = page.errors.email;
    }
    if (!message.trim() || message.trim().length > MESSAGE_MAX) {
      next.message = page.errors.message;
    }
    return next;
  }

  async function submit() {
    const next = validate();
    setErrors(next);
    setFormError('');
    if (Object.keys(next).length > 0) return;

    setStatus('sending');
    try {
      await postData('contact-submissions', {
        name: name.trim(),
        email: email.trim(),
        message: message.trim(),
        hp_confirm: hpConfirm,
      });
      setStatus('sent');
    } catch (e) {
      setStatus('idle');
      if (e instanceof SubmitError && e.status === 429) {
        setFormError(page.errors.tooMany);
      } else if (e instanceof SubmitError && Object.keys(e.fieldErrors).length > 0) {
        setErrors(e.fieldErrors);
      } else {
        setFormError(page.errors.generic);
      }
    }
  }

  function reset() {
    setStatus('idle');
    setName(''); setEmail(''); setMessage(''); setHpConfirm('');
    setErrors({}); setFormError('');
  }

  const fieldClass = (field: string) =>
    `${FIELD_BASE} ${errors[field] ? 'border-[#B4443E]' : 'border-ink/20 focus:border-ink/45'}`;

  if (status === 'sent') {
    return (
      <div className="rise-in border border-purple/35 bg-purple/5 p-6 sm:p-8">
        <div className="font-mono text-[11px] tracking-[.12em] text-purple">{page.successLabel}</div>
        <div className="mt-3 font-grotesk text-[clamp(22px,5vw,26px)] font-normal tracking-[-.01em]">
          {page.successHeadline}
        </div>
        <p className="mt-3 text-[14px] leading-[1.7] text-body">{page.successParagraph}</p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 cursor-pointer border-0 border-b-2 border-purple bg-transparent pb-1 font-chakra text-[11px] font-semibold uppercase tracking-[.14em] text-purple"
        >
          {page.successResetText} →
        </button>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={(e) => { e.preventDefault(); void submit(); }}
      className="grid gap-7"
    >
      <Suspense fallback={null}>
        <PieceFromAddress onPiece={prefill} />
      </Suspense>

      <div className="grid grid-cols-1 gap-7 sm:grid-cols-2">
        <Field id="contact-name" label={page.fields.name.label} error={errors.name}>
          <input
            id="contact-name"
            name="name"
            autoComplete="name"
            value={name}
            onChange={(e) => { setName(e.target.value); clearError('name'); }}
            placeholder={page.fields.name.placeholder}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'contact-name-error' : undefined}
            className={fieldClass('name')}
          />
        </Field>
        <Field id="contact-email" label={page.fields.email.label} error={errors.email}>
          <input
            id="contact-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => { setEmail(e.target.value); clearError('email'); }}
            placeholder={page.fields.email.placeholder}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'contact-email-error' : undefined}
            className={fieldClass('email')}
          />
        </Field>
      </div>

      <Field
        id="contact-message"
        label={page.fields.message.label}
        error={errors.message}
        hint={
          <span
            className={`font-mono text-[10px] tabular-nums ${
              message.length > MESSAGE_MAX ? 'text-[#B4443E]' : 'text-muted/70'
            }`}
          >
            {message.length}/{MESSAGE_MAX}
          </span>
        }
      >
        <textarea
          id="contact-message"
          name="message"
          rows={6}
          value={message}
          onChange={(e) => { setMessage(e.target.value); clearError('message'); }}
          placeholder={page.fields.message.placeholder}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? 'contact-message-error' : undefined}
          className={`${fieldClass('message')} resize-y leading-[1.7]`}
        />
      </Field>

      {/* Honeypot: positioned off-screen rather than display:none, which
          some bots skip. Real people never focus or fill it. */}
      <input
        type="text"
        name="hp_confirm"
        value={hpConfirm}
        onChange={(e) => setHpConfirm(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute left-[-9999px] h-0 w-0 opacity-0"
      />

      {formError && (
        <div
          role="alert"
          className="border-l-2 border-[#B4443E] bg-[#B4443E]/5 px-3.5 py-3 font-mono text-[11px] leading-[1.6] text-[#B4443E]"
        >
          {formError}
        </div>
      )}

      <div className="flex flex-col items-stretch gap-5 border-t border-ink/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-[280px] font-mono text-[10px] leading-[1.7] tracking-[.04em] text-muted">
          {page.privacyNote}
        </div>
        <button
          type="submit"
          disabled={status === 'sending'}
          className="group inline-flex cursor-pointer items-center justify-center gap-3 border-0 bg-ink px-7 py-4 font-chakra text-[12px] font-semibold uppercase tracking-[.16em] text-paper transition-colors hover:bg-purple disabled:cursor-default disabled:opacity-60 disabled:hover:bg-ink"
        >
          {status === 'sending' ? (
            <>
              <span
                aria-hidden="true"
                className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-paper/35 border-t-paper"
              />
              {page.sendingText}
            </>
          ) : (
            <>
              {page.sendButtonText}
              <span aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1">
                →
              </span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
