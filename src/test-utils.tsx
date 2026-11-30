import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import type { Locale } from './lib/copy';

/** Renders inside the next-intl provider, as the [locale] layout does. */
export function renderWithIntl(ui: ReactElement, locale: Locale = 'ro') {
  return render(
    <NextIntlClientProvider locale={locale} messages={{}}>
      {ui}
    </NextIntlClientProvider>,
  );
}

/** The props Next hands a page under [locale]. */
export function localeProps(locale: Locale) {
  return { params: Promise.resolve({ locale }), searchParams: Promise.resolve({}) };
}

/** Renders an async server page: awaits its element, then renders it inside the provider. */
export async function renderPage(
  page: (props: ReturnType<typeof localeProps>) => Promise<ReactElement>,
  locale: Locale = 'ro',
) {
  return renderWithIntl(await page(localeProps(locale)), locale);
}

/** The source next/image was asked to optimize, read back from its loader URL. */
export function imageSource(img: Element): string | null {
  return new URL(img.getAttribute('src')!, 'http://localhost').searchParams.get('url');
}
