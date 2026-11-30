import type { MetadataRoute } from 'next';
import { siteUrl } from '../lib/seo';

/** Everything may be crawled except the site's own API; the sitemap lists every page. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
