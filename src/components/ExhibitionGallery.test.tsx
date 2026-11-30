import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import ExhibitionGallery from './ExhibitionGallery';
import type { Media } from '../lib/types';
import { renderWithIntl } from '../test-utils';

const photo = (n: number): Media => ({ id: n, url: `/uploads/p${n}.jpg`, alternativeText: `Vedere ${n}`, mime: 'image/jpeg' });
const photos = Array.from({ length: 14 }, (_, i) => photo(i + 1));

beforeEach(() => vi.stubEnv('NEXT_PUBLIC_STRAPI_URL', 'http://cms.test'));
afterEach(() => vi.unstubAllEnvs());

const thumbs = () => screen.getAllByRole('button', { name: /^Vezi fotografia/ });

it('puts every photo button in the server HTML, lazily loaded', () => {
  const html = renderToString(
    <NextIntlClientProvider locale="ro" messages={{}}>
      <ExhibitionGallery title="Lumină, pliată" photos={photos} />
    </NextIntlClientProvider>,
  );
  for (let n = 1; n <= 14; n++) {
    expect(html).toContain(`aria-label="Vezi fotografia ${n}"`);
    expect(html).toContain(`alt="Vedere ${n}"`);
  }
  const imgs = html.match(/<img [^>]*>/g) ?? [];
  expect(imgs).toHaveLength(14);
  for (const img of imgs) expect(img).toContain('loading="lazy"');
});

it('hides the photos past the first twelve with a class; "load more" reveals them', async () => {
  const user = userEvent.setup();
  renderWithIntl(<ExhibitionGallery title="Lumină, pliată" photos={photos} />);

  const all = thumbs();
  expect(all).toHaveLength(14);
  all.slice(0, 12).forEach((b) => expect(b).not.toHaveClass('hidden'));
  all.slice(12).forEach((b) => expect(b).toHaveClass('hidden'));

  await user.click(screen.getByRole('button', { name: /Încarcă mai multe — încă 2/ }));
  thumbs().forEach((b) => expect(b).not.toHaveClass('hidden'));
  expect(screen.getByText('— SFÂRȘITUL GALERIEI —')).toBeInTheDocument();
});
