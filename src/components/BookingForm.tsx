'use client';

import { useId, useState } from 'react';
import type { ChangeEvent } from 'react';
import { useLocale } from 'next-intl';
import { postData, SubmitError } from '../lib/client-strapi';
import type { Workshop, WorkshopSlot } from '../lib/types';
import { NOTES_MAX, WORKSHOPS } from '../content/workshops';
import { SITE } from '../content/site';
import { copy } from '../lib/copy';
import { slotId } from '../lib/slots';
import Field, { EMAIL_RE, FIELD_BASE } from './Field';

// Same rule as the server; it stays the authority.
const PHONE_RE = /^[+\d][\d\s().-]*$/;

type Fields = 'name' | 'email' | 'phone' | 'notes';

const fieldClass = (error?: string) =>
  `${FIELD_BASE} ${error ? 'border-[#B4443E]' : 'border-ink/20 focus:border-ink/45'}`;

/** Server field names that differ from the form's. */
const FROM_SERVER: Record<string, Fields> = { message: 'notes' };

interface Props {
  workshop: Pick<Workshop, 'documentId'>;
  slot: WorkshopSlot;
  onDone: () => void;
  /** The slot filled up (`full`, 409) or no longer exists (`gone`, 404) before this sign-up landed. */
  onConflict: (reason: 'full' | 'gone') => void;
}

/** Sign-up for one place on one workshop date. */
export default function BookingForm({ workshop, slot, onDone, onConflict }: Props) {
  const page = copy(WORKSHOPS, useLocale());
  const uid = useId();
  const [values, setValues] = useState<Record<Fields, string>>({ name: '', email: '', phone: '', notes: '' });
  const [hpConfirm, setHpConfirm] = useState(''); // honeypot
  const [sending, setSending] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({});
  const [formError, setFormError] = useState('');

  // A message about the previous date no longer applies once another is picked.
  const [errorSlot, setErrorSlot] = useState(slotId(slot));
  if (errorSlot !== slotId(slot)) {
    setErrorSlot(slotId(slot));
    setFormError('');
  }

  function set(field: Fields, value: string) {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => (prev[field] ? { ...prev, [field]: '' } : prev));
  }

  function validate() {
    const v = { name: values.name.trim(), email: values.email.trim(), phone: values.phone.trim(), notes: values.notes.trim() };
    const next: Partial<Record<Fields, string>> = {};
    if (!v.name || v.name.length > 120) next.name = page.errors.name;
    if (!EMAIL_RE.test(v.email) || v.email.length > 200) next.email = page.errors.email;
    if (v.phone.length < 6 || v.phone.length > 30 || !PHONE_RE.test(v.phone)) next.phone = page.errors.phone;
    if (v.notes.length > NOTES_MAX) next.notes = page.errors.notes;
    return { v, next };
  }

  async function submit() {
    const { v, next } = validate();
    setErrors(next);
    setFormError('');
    if (Object.keys(next).length > 0) return;

    setSending(true);
    try {
      await postData('workshop-bookings', {
        workshopDocumentId: workshop.documentId,
        date: slot.date,
        time: slot.time,
        name: v.name,
        phone: v.phone,
        email: v.email,
        people: 1,
        message: v.notes,
        hp_confirm: hpConfirm,
      });
      onDone();
    } catch (e) {
      setSending(false);
      // The card shows these, so the message survives the re-read closing this form.
      if (e instanceof SubmitError && e.status === 409) {
        onConflict('full');
      } else if (e instanceof SubmitError && e.status === 404) {
        onConflict('gone');
      } else if (e instanceof SubmitError && e.status === 429) {
        setFormError(page.errors.tooMany);
      } else if (e instanceof SubmitError && Object.keys(e.fieldErrors).length > 0) {
        const mapped: Partial<Record<Fields, string>> = {};
        for (const [key, msg] of Object.entries(e.fieldErrors)) {
          const field = FROM_SERVER[key] ?? key;
          if (field in values) mapped[field as Fields] = msg;
        }
        if (Object.keys(mapped).length > 0) setErrors(mapped);
        else setFormError(page.errors.generic(SITE.email));
      } else {
        setFormError(page.errors.generic(SITE.email));
      }
    }
  }

  const input = (field: Fields) => ({
    id: `${uid}-${field}`,
    name: field,
    value: values[field],
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(field, e.target.value),
    'aria-invalid': Boolean(errors[field]),
    'aria-describedby': errors[field] ? `${uid}-${field}-error` : undefined,
    className: fieldClass(errors[field]),
  });

  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }} className="grid gap-6">
      <Field id={`${uid}-name`} label={page.form.name} error={errors.name}>
        <input {...input('name')} autoComplete="name" />
      </Field>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <Field id={`${uid}-email`} label={page.form.email} error={errors.email}>
          <input {...input('email')} type="email" inputMode="email" autoComplete="email" />
        </Field>
        <Field id={`${uid}-phone`} label={page.form.phone} error={errors.phone}>
          <input {...input('phone')} type="tel" inputMode="tel" autoComplete="tel" />
        </Field>
      </div>
      <Field id={`${uid}-notes`} label={page.form.notes} error={errors.notes}>
        <textarea {...input('notes')} rows={3} className={`${fieldClass(errors.notes)} resize-y leading-[1.7]`} />
      </Field>

      {/* Honeypot, as on the contact form: off-screen, never focused by people. */}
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

      <button
        type="submit"
        disabled={sending}
        className="inline-flex cursor-pointer items-center justify-center gap-3 self-start border-0 bg-ink px-6 py-3.5 font-chakra text-[12px] font-semibold uppercase tracking-[.16em] text-paper transition-colors hover:bg-purple disabled:cursor-default disabled:opacity-60 disabled:hover:bg-ink"
      >
        {sending ? page.sendingText : <>{page.submit} <span aria-hidden="true">→</span></>}
      </button>
    </form>
  );
}
