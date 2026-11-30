import type { ReactNode } from 'react';

// Mirrors the server's rule so the common case never round-trips. The server
// stays the authority.
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// 16px is deliberate: anything smaller makes iOS Safari zoom the page in when
// the field takes focus.
export const FIELD_BASE =
  'peer w-full border-0 border-b bg-transparent pb-2.5 pt-1 text-[16px] text-ink outline-none transition-colors placeholder:text-ink/25 focus:outline-none';

/** A labelled field with an accent underline that draws in on focus. Works in server and client components. */
export default function Field({
  id, label, error, hint, children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="font-mono text-[10px] tracking-[.14em] text-muted">
          {label}
        </label>
        {hint}
      </div>
      <div className="relative">
        {children}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left scale-x-0 bg-purple transition-transform duration-300 peer-focus:scale-x-100"
        />
      </div>
      {error && (
        <div id={`${id}-error`} role="alert" className="mt-2 font-mono text-[10px] leading-[1.5] text-[#B4443E]">
          {error}
        </div>
      )}
    </div>
  );
}
