// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { previewImage, slimMedia, slimPhotos } from './media';
import type { Media } from './types';

beforeEach(() => vi.stubEnv('NEXT_PUBLIC_STRAPI_URL', 'https://cms.example.com'));
afterEach(() => vi.unstubAllEnvs());

const original: Media = { id: 1, url: '/uploads/ring.jpg', alternativeText: 'Inel', mime: 'image/jpeg', width: 4000, height: 3000 };
const large = { url: '/uploads/large_ring.jpg', width: 1000, height: 750 };
const medium = { url: '/uploads/medium_ring.jpg', width: 750, height: 563 };

it('previewImage prefers the large format, with its size', () => {
  expect(previewImage({ ...original, formats: { large, medium } })).toEqual({
    url: 'https://cms.example.com/uploads/large_ring.jpg', width: 1000, height: 750,
  });
});

it('previewImage takes the medium format when there is no large one', () => {
  expect(previewImage({ ...original, formats: { medium } })).toEqual({
    url: 'https://cms.example.com/uploads/medium_ring.jpg', width: 750, height: 563,
  });
});

it('previewImage falls back to the original upload (a small image has no formats)', () => {
  expect(previewImage(original)).toEqual({ url: 'https://cms.example.com/uploads/ring.jpg', width: 4000, height: 3000 });
  expect(previewImage({ ...original, formats: null })).toEqual({ url: 'https://cms.example.com/uploads/ring.jpg', width: 4000, height: 3000 });
});

it('previewImage leaves out a size it does not know', () => {
  expect(previewImage({ id: 2, url: 'https://cdn.example.com/a.jpg' })).toEqual({ url: 'https://cdn.example.com/a.jpg' });
});

it('previewImage is null without media', () => {
  expect(previewImage(null)).toBeNull();
  expect(previewImage(undefined)).toBeNull();
});

it('slimMedia and slimPhotos never pass formats on to client components', () => {
  const fat = { ...original, formats: { large, medium } };
  expect(slimMedia(fat)).not.toHaveProperty('formats');
  const slim = slimPhotos({ photo: fat, gallery: [fat] });
  expect(slim.photo).not.toHaveProperty('formats');
  expect(slim.gallery![0]).not.toHaveProperty('formats');
});
