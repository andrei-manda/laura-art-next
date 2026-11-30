import { fireEvent, render } from '@testing-library/react';
import FillImage from './FillImage';

/** The source next/image was asked to optimize, read back from its loader URL. */
function sourceOf(img: HTMLImageElement): string | null {
  return new URL(img.getAttribute('src')!, 'http://localhost').searchParams.get('url');
}

it('renders nothing without a src', () => {
  const { container } = render(<FillImage src={null} />);
  expect(container.querySelector('img')).toBeNull();
});

it('renders an optimized fill image with a responsive srcset and the given sizes', () => {
  const { container } = render(<FillImage src="/images/home/hero.jpg" alt="Atelier" sizes="50vw" />);
  const img = container.querySelector('img')!;
  expect(sourceOf(img)).toBe('/images/home/hero.jpg');
  expect(img).toHaveAttribute('sizes', '50vw');
  expect(img.getAttribute('srcset')).toMatch(/\d+w/);
  expect(img).toHaveAttribute('alt', 'Atelier');
  expect(img.className).toContain('object-cover');
});

it('defaults sizes to the full viewport', () => {
  const { container } = render(<FillImage src="/images/home/hero.jpg" />);
  expect(container.querySelector('img')).toHaveAttribute('sizes', '100vw');
});

it('removes the image when it fails to load, leaving the parent tint', () => {
  const { container } = render(<FillImage src="/images/missing.jpg" />);
  fireEvent.error(container.querySelector('img')!);
  expect(container.querySelector('img')).toBeNull();
});

it('serves the file as-is when told it is unoptimizable (an SVG upload)', () => {
  const { container } = render(<FillImage src="https://cms.example.com/uploads/mark" alt="mark" unoptimized />);
  expect(container.querySelector('img')).toHaveAttribute('src', 'https://cms.example.com/uploads/mark');
});

it('can be preloaded as the page’s largest image', () => {
  const { container } = render(<FillImage src="/images/home/hero.jpg" preload />);
  expect(container.querySelector('img')).not.toHaveAttribute('loading', 'lazy');
});
