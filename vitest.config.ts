import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Next resolves `server-only` itself (no package installed); in tests, server
    // modules get the same no-op Next gives server bundles.
    alias: { 'server-only': 'next/dist/compiled/server-only/empty.js' },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test-setup.ts',
    include: ['src/**/*.test.{ts,tsx}'],
    // next-intl imports `next/navigation`, which Node's ESM resolver can't find
    // without an extension; next-intl's testing docs say to inline it.
    server: { deps: { inline: ['next-intl'] } },
  },
});
