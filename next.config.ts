import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import {
  configWarnings,
  imageRemotePatterns,
  isLoopback,
  oldAddressRedirects,
  siteUrlFrom,
  strapiUrls,
} from "./src/lib/env";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// A Vercel production build without a usable public address stops here, with
// a clear message (see siteUrlFrom), instead of shipping localhost canonicals
siteUrlFrom(process.env);

// Addresses that end up in canonicals, previews and the sitemap: say so once,
// at build and at startup, instead of shipping relative or wrong URLs quietly.
for (const warning of configWarnings(process.env)) console.warn(warning);

const nextConfig: NextConfig = {
  experimental: {
    // app/global-not-found.tsx: [locale] is the root layout, so a missing
    // address needs its own 404 document (with <html lang> and the site frame).
    globalNotFound: true,
  },
  async redirects() {
    return oldAddressRedirects();
  },
  images: {
    remotePatterns: imageRemotePatterns(process.env),
    // The optimizer refuses hosts that resolve to private addresses. Allow that
    // only when Strapi itself is configured on this machine; the patterns
    // still limit it to Strapi's /uploads/ paths.
    dangerouslyAllowLocalIP: strapiUrls(process.env).some(isLoopback),
  },
};

export default withNextIntl(nextConfig);
