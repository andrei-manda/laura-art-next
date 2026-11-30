import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { expect, it } from 'vitest';
import ShowMoreGrid from './ShowMoreGrid';
import { renderWithIntl } from '../test-utils';

const cards = (n: number) =>
  Array.from({ length: n }, (_, i) => (
    <a key={i} href={`/expozitii/arhiva-${i + 1}`} data-testid="card">{`Arhiva ${i + 1}`}</a>
  ));

const grid = (n: number) => (
  <ShowMoreGrid items={cards(n)} initial={3} step={3} accent="ink" className="grid" />
);

/** The wrapper of the card with this title (the grid item the "hidden" class goes on). */
const wrapperOf = (title: string) => screen.getByText(title).parentElement!;

it('puts every card in the server HTML, links and titles included', () => {
  const html = renderToString(
    <NextIntlClientProvider locale="ro" messages={{}}>{grid(8)}</NextIntlClientProvider>,
  );
  for (let i = 1; i <= 8; i++) {
    expect(html).toContain(`href="/expozitii/arhiva-${i}"`);
    expect(html).toContain(`Arhiva ${i}<`);
  }
});

it('hides the cards past the first three with a class, and leaves the first three visible', () => {
  renderWithIntl(grid(8));
  for (let i = 1; i <= 3; i++) expect(wrapperOf(`Arhiva ${i}`)).not.toHaveClass('hidden');
  for (let i = 4; i <= 8; i++) expect(wrapperOf(`Arhiva ${i}`)).toHaveClass('hidden');
  // The wrapper does not change the grid: visible cards stay its direct grid items.
  expect(wrapperOf('Arhiva 1')).toHaveClass('contents');
});

it('reveals the next batch on "show more", then drops the button', async () => {
  const user = userEvent.setup();
  renderWithIntl(grid(8));

  await user.click(screen.getByRole('button', { name: /Arată mai multe — încă 5/ }));
  for (let i = 1; i <= 6; i++) expect(wrapperOf(`Arhiva ${i}`)).not.toHaveClass('hidden');
  for (let i = 7; i <= 8; i++) expect(wrapperOf(`Arhiva ${i}`)).toHaveClass('hidden');

  await user.click(screen.getByRole('button', { name: /Arată mai multe — încă 2/ }));
  for (let i = 1; i <= 8; i++) expect(wrapperOf(`Arhiva ${i}`)).not.toHaveClass('hidden');
  expect(screen.queryByRole('button')).toBeNull();
});

it('shows no button when everything fits', () => {
  renderWithIntl(grid(3));
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.getAllByTestId('card')).toHaveLength(3);
});
