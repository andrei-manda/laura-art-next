import { screen, fireEvent } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import TextModal from './TextModal';
import { renderWithIntl } from '../test-utils';

const TEXT = 'Primul paragraf.\nAl doilea paragraf.';

it('shows the title as the dialog name and the text with its line breaks', () => {
  renderWithIntl(<TextModal title="Despre workshop" text={TEXT} onClose={() => {}} />);
  const dialog = screen.getByRole('dialog', { name: 'Despre workshop' });
  expect(dialog).toHaveAttribute('aria-modal', 'true');
  expect(screen.getByText(/Primul paragraf\./)).toHaveClass('whitespace-pre-line');
});

it('renders on <body> and stops the page from scrolling while open', () => {
  const { container, unmount } = renderWithIntl(<TextModal title="T" text={TEXT} onClose={() => {}} />);
  expect(container).not.toContainElement(screen.getByRole('dialog'));
  expect(document.body).toHaveClass('no-scroll');
  unmount();
  expect(document.body).not.toHaveClass('no-scroll');
});

it('focuses the close button, labelled in the page language', () => {
  renderWithIntl(<TextModal title="T" text={TEXT} onClose={() => {}} />, 'en');
  expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
});

it('closes on Escape, on the × and on a click outside, but not on a click inside', () => {
  const onClose = vi.fn();
  renderWithIntl(<TextModal title="T" text={TEXT} onClose={onClose} />);
  fireEvent.click(screen.getByRole('dialog'));
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.keyDown(window, { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: 'Închide' }));
  fireEvent.click(screen.getByRole('dialog').parentElement!);
  expect(onClose).toHaveBeenCalledTimes(3);
});
