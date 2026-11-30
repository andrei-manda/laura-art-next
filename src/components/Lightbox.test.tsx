import { screen, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import Lightbox from './Lightbox';
import { renderWithIntl } from '../test-utils';

const items = [
  { src: null, title: 'One', caption: 'c1' },
  { src: null, title: 'Two', caption: 'c2' },
  { src: null, title: 'Three', caption: 'c3' },
];

it('renders title, caption and counter', () => {
  renderWithIntl(<Lightbox items={items} index={1} accentHoverClass="" onClose={() => {}} onIndex={() => {}} />);
  expect(screen.getByText('Two')).toBeInTheDocument();
  expect(screen.getByText('2 / 3')).toBeInTheDocument();
});

it('renders on <body>, outside the tree it was opened from', () => {
  const { container } = renderWithIntl(<Lightbox items={items} index={0} accentHoverClass="" onClose={() => {}} onIndex={() => {}} />);
  const dialog = screen.getByRole('dialog');
  expect(container).not.toContainElement(dialog);
  expect(dialog.parentElement).toBe(document.body);
});

it('Escape closes, arrows step with wrap-around', () => {
  const onClose = vi.fn();
  const onIndex = vi.fn();
  renderWithIntl(<Lightbox items={items} index={2} accentHoverClass="" onClose={onClose} onIndex={onIndex} />);
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(onIndex).toHaveBeenCalledWith(0); // wraps 2 -> 0
  fireEvent.keyDown(window, { key: 'ArrowLeft' });
  expect(onIndex).toHaveBeenCalledWith(1);
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(onClose).toHaveBeenCalled();
});

it('clicking the backdrop closes; clicking content does not', () => {
  const onClose = vi.fn();
  renderWithIntl(<Lightbox items={items} index={0} accentHoverClass="" onClose={onClose} onIndex={() => {}} />);
  fireEvent.click(screen.getByText('One'));
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('dialog'));
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('labels its buttons in the page language', () => {
  renderWithIntl(<Lightbox items={items} index={0} accentHoverClass="" onClose={() => {}} onIndex={() => {}} />, 'en');
  expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument();
});

it('shows spec rows under the caption', () => {
  const withSpecs = [{ src: null, title: 'One', caption: 'c1', specs: [{ label: 'MATERIAL', value: 'ALAMĂ' }] }];
  renderWithIntl(<Lightbox items={withSpecs} index={0} accentHoverClass="" onClose={() => {}} onIndex={() => {}} />);
  expect(screen.getByText('MATERIAL')).toBeInTheDocument();
  expect(screen.getByText('ALAMĂ')).toBeInTheDocument();
});

it('renders no spec block when the item has none', () => {
  renderWithIntl(<Lightbox items={items} index={0} accentHoverClass="" onClose={() => {}} onIndex={() => {}} />);
  expect(screen.queryByTestId('lightbox-specs')).toBeNull();
});

it('puts description, price and specs in a column of their own beside the photo', () => {
  const detailed = [{
    src: '/ring.jpg', title: 'Signet Ring', caption: 'Inele · alamă',
    description: 'Alamă forjată, cu piatră montată.', price: '350 lei',
    specs: Array.from({ length: 12 }, (_, i) => ({ label: `SPEC ${i + 1}`, value: `V${i + 1}` })),
  }];
  renderWithIntl(<Lightbox items={detailed} index={0} accentHoverClass="" onClose={() => {}} onIndex={() => {}} />);

  const details = screen.getByTestId('lightbox-details');
  for (const text of ['Signet Ring', 'Inele · alamă', 'Alamă forjată, cu piatră montată.', '350 lei', 'SPEC 12']) {
    expect(details).toHaveTextContent(text);
  }
  expect(screen.getByTestId('lightbox-specs')).toHaveTextContent('Specificații');
  // The column scrolls by itself, so a long spec list cannot push the photo away.
  expect(details).toHaveClass('md:overflow-y-auto');
  expect(details).not.toContainElement(screen.getByRole('img', { name: 'Signet Ring' }));
});

it('keeps the plain centred layout for a photo with only a title and caption', () => {
  renderWithIntl(<Lightbox items={items} index={0} accentHoverClass="" onClose={() => {}} onIndex={() => {}} />);
  expect(screen.queryByTestId('lightbox-details')).toBeNull();
  expect(screen.getByText('c1')).toBeInTheDocument();
});
