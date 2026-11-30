import { fireEvent, screen } from '@testing-library/react';
import AccentImage from './AccentImage';
import { renderWithIntl } from '../test-utils';

/** The source next/image was asked to optimize, read back from its loader URL. */
function sourceOf(img: HTMLElement): string | null {
  return new URL(img.getAttribute('src')!, 'http://localhost').searchParams.get('url');
}

it('renders a placeholder block without an img when media is missing', () => {
  const { container } = renderWithIntl(<AccentImage media={null} />);
  expect(container.querySelector('img')).toBeNull();
});

it('renders the image with resolved URL when media is present', () => {
  renderWithIntl(<AccentImage media={{ id: 1, url: '/uploads/a.jpg', alternativeText: 'ring' }} />);
  expect(sourceOf(screen.getByAltText('ring'))).toMatch(/\/uploads\/a\.jpg$/);
});

it('passes sizes through, defaulting to half the viewport on wide screens', () => {
  renderWithIntl(<AccentImage src="/images/a.jpg" alt="default" />);
  expect(screen.getByAltText('default')).toHaveAttribute('sizes', '(min-width: 768px) 50vw, 100vw');
  renderWithIntl(<AccentImage src="/images/a.jpg" alt="given" sizes="33vw" />);
  expect(screen.getByAltText('given')).toHaveAttribute('sizes', '33vw');
});

it('keeps the tinted placeholder when the image fails to load', () => {
  const { container } = renderWithIntl(<AccentImage src="/images/missing.jpg" alt="x" tone="ph" />);
  fireEvent.error(container.querySelector('img')!);
  expect(container.querySelector('img')).toBeNull();
  expect(container.firstElementChild!.className).toContain('relative');
});

it('renders an SVG upload unoptimized so it does not fall back to the placeholder', () => {
  renderWithIntl(
    <AccentImage media={{ id: 2, url: 'https://cms.example.com/uploads/mark', mime: 'image/svg+xml', alternativeText: 'mark' }} />,
  );
  expect(screen.getByAltText('mark')).toHaveAttribute('src', 'https://cms.example.com/uploads/mark');
});

it('optimizes raster uploads', () => {
  renderWithIntl(
    <AccentImage media={{ id: 3, url: 'https://cms.example.com/uploads/photo', mime: 'image/jpeg', alternativeText: 'photo' }} />,
  );
  expect(sourceOf(screen.getByAltText('photo'))).toBe('https://cms.example.com/uploads/photo');
});
