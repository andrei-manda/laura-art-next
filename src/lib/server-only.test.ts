// @vitest-environment node
import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

it('the Strapi client is marked server-only', () => {
  const source = readFileSync(new URL('./strapi.ts', import.meta.url), 'utf8');
  expect(source).toMatch(/^import 'server-only';$/m);
});
