import { fireEvent, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import PieceGallery from './PieceGallery';
import type { Media } from '../lib/types';
import { renderWithIntl } from '../test-utils';

const image = (id: number): Media => ({ id, url: `/uploads/p${id}.jpg`, mime: 'image/jpeg' });
const clip = (id: number): Media => ({ id, url: `/uploads/c${id}.mp4`, mime: 'video/mp4' });

const render = (photo: Media | null, gallery: Media[]) =>
  renderWithIntl(<PieceGallery title="Vas" photo={photo} gallery={gallery} accent="teal" tone="ph" />);

it('without a main photo, the first gallery photo takes the main place and the rest are thumbnails', () => {
  render(null, [image(1), image(2), image(3)]);
  const buttons = within(screen.getByTestId('piece-gallery')).getAllByRole('button', { name: /Vezi fotografia \d/ });
  expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(['Vezi fotografia 1', 'Vezi fotografia 2', 'Vezi fotografia 3']);
  // The main picture is the full-size one, outside the thumbnail grid.
  expect(buttons[0].className).toContain('aspect-[4/5]');
  expect(buttons[1].className).toContain('aspect-square');
});

it('with clips only, the first clip plays in the main place instead of an empty area', () => {
  const { container } = render(null, [clip(1), clip(2)]);
  const videos = container.querySelectorAll('video');
  expect(videos).toHaveLength(2);
  expect(videos[0]).toHaveAttribute('src', expect.stringContaining('/uploads/c1.mp4'));
  expect(videos[0].className).toContain('aspect-[4/5]');
  expect(videos[1].className).toContain('aspect-square');
  // No placeholder tile next to the clips.
  expect(container.querySelectorAll('.bg-ph')).toHaveLength(2);
});

it('shows a picture once, even when the main photo is also in the gallery', () => {
  render(image(1), [image(1), image(2), clip(3), clip(3)]);
  const gallery = screen.getByTestId('piece-gallery');
  expect(within(gallery).getAllByRole('button', { name: /Vezi fotografia \d/ })).toHaveLength(2);
  expect(gallery.querySelectorAll('video')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Vezi fotografia 1' }));
  expect(within(screen.getByRole('dialog')).getByText('1 / 2')).toBeInTheDocument();
});
