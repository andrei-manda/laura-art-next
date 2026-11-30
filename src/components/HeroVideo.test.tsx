import { fireEvent, screen } from '@testing-library/react';
import { vi } from 'vitest';
import HeroVideo from './HeroVideo';
import { renderWithIntl } from '../test-utils';

const props = { src: '/videos/home.mp4', poster: '/images/home/hero.jpg', alt: 'Atelier' };

afterEach(() => vi.unstubAllGlobals());

/** The source next/image was asked to optimize, read back from its loader URL. */
const sourceOf = (img: HTMLElement) => new URL(img.getAttribute('src')!, 'http://localhost').searchParams.get('url');

it('renders a muted looping inline video with the poster', () => {
  const { container } = renderWithIntl(<HeroVideo {...props} />);
  const video = container.querySelector('video')!;
  expect(video.muted).toBe(true);
  expect(video.loop).toBe(true);
  expect(video).toHaveAttribute('playsinline');
  expect(video).toHaveAttribute('poster', '/images/home/hero.jpg');
  expect(video).toHaveAttribute('aria-label', 'Atelier');
});

it('falls back to the poster image when the video errors', () => {
  const { container } = renderWithIntl(<HeroVideo {...props} />);
  fireEvent.error(container.querySelector('video')!);
  expect(container.querySelector('video')).toBeNull();
  expect(sourceOf(screen.getByRole('img', { name: 'Atelier' }))).toBe('/images/home/hero.jpg');
});

it('shows only the poster when reduced motion is preferred', () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }));
  const { container } = renderWithIntl(<HeroVideo {...props} />);
  expect(container.querySelector('video')).toBeNull();
  expect(sourceOf(screen.getByRole('img', { name: 'Atelier' }))).toBe('/images/home/hero.jpg');
});

it('preloads the poster fallback and sizes it for the hero column', () => {
  const { container } = renderWithIntl(<HeroVideo {...props} />);
  fireEvent.error(container.querySelector('video')!);
  const img = screen.getByRole('img', { name: 'Atelier' });
  expect(img).toHaveAttribute('sizes', '(min-width: 768px) 60vw, 100vw');
  expect(img).not.toHaveAttribute('loading', 'lazy');
});
