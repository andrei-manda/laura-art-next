import { createNavigation } from 'next-intl/navigation';
import { routing } from './routing';

/** Locale-aware wrappers around Next's navigation APIs. They take internal paths. */
export const { Link, redirect, permanentRedirect, usePathname, useRouter, getPathname } = createNavigation(routing);

/** Any internal address `getPathname` accepts: a static path, or a dynamic one with its params. */
export type Href = Parameters<typeof getPathname>[0]['href'];
