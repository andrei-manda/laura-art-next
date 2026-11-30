import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

// Next 16's request-interception file (formerly middleware.ts): maps localized
// addresses (/bijuterii, /en/jewelry) onto the [locale] routes and sends /ro/* to
// the unprefixed address.
export default createMiddleware(routing);

export const config = {
  // Everything except Next internals, API routes and files with an extension.
  matcher: '/((?!api|_next|_vercel|.*\\..*).*)',
};
