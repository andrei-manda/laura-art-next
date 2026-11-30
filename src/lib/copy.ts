export type Locale = 'ro' | 'en';

/** A piece of copy written once per language. */
export type Localized<T> = Record<Locale, T>;

/**
 * The given language's half of a { ro, en } content object. A plain function,
 * so server components can call it; client components pass `useLocale()`.
 */
export function copy<T>(content: Localized<T>, locale: Locale): T {
  return content[locale];
}
