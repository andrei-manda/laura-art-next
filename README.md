# Laura Art — site

The public site for LAURA (l-aur-a.art): Next.js 16 App Router, Romanian at `/`
and English at `/en`. Content comes from the Strapi backend in
`../laura-art-backend`.

## Run

```sh
npm install
cp .env.example .env.local   # then fill in the values below
npm run dev                  # http://localhost:3000
```

Production:

```sh
npm run build
npm start                    # next start --port 3000
```

Checks: `npm test`, `npm run lint`, `npm run typecheck`.

The build does not need Strapi to be running. Pages built while Strapi is
unreachable show a "could not load" line in place of the entries and are
regenerated on a later visit (at most five minutes later, or as soon as Strapi
sends a webhook).

## Environment

| Variable | Used by | Example |
| --- | --- | --- |
| `SITE_URL` | Server: canonical URLs, sitemap, `hreflang`. No trailing slash. Unset → `http://localhost:3000` (with a warning). In a Vercel production build an unset or loopback value falls back to `https://$VERCEL_PROJECT_PRODUCTION_URL`, and without that the build fails. | `https://l-aur-a.art` |
| `STRAPI_URL` | Server only: Strapi as the Next server reaches it, for **data reads** (page content). May be an internal address. Optional: unset → `NEXT_PUBLIC_STRAPI_URL`. | `http://localhost:1338` |
| `NEXT_PUBLIC_STRAPI_URL` | Server and browser: Strapi's **public** address. Every image URL is built on it (pages, og:image, structured data, sitemap), and the browser uses it for form posts and workshop availability. In production it must be reachable from the internet over https. | `https://cms.l-aur-a.art` |
| `REVALIDATE_SECRET` | Server only: shared secret Strapi sends to `/api/revalidate`. Empty (or the old placeholder `change-me`) → the endpoint answers 401 to everything. | a long random string |

The two Strapi variables may differ (e.g. an internal `STRAPI_URL` next to a
public `NEXT_PUBLIC_STRAPI_URL`); in local development both are
`http://localhost:1338`. `STRAPI_URL` and `REVALIDATE_SECRET` are never sent to
the browser. The environment is read in one place (`src/lib/env.ts`); the
build and the server print a `[config]` warning when `SITE_URL` is unset, when
neither Strapi address is set, when `NEXT_PUBLIC_STRAPI_URL` is unset, and when
an `https` site points the browser at an `http` Strapi (browsers block the
forms).

Images under `/uploads/` on the configured Strapi hosts (exact host and port) go
through Next's image optimizer (`next.config.ts`); set the variables before
`npm run build`, since the allowed hosts are fixed at build time. Optimizing
images from a local (private) IP is enabled only when a configured Strapi URL
is loopback (`localhost`, `127.0.0.1`, `[::1]`).

## Content updates (Strapi webhook)

Pages cache what they read from Strapi for up to five minutes. To publish
changes immediately, add a webhook in Strapi's admin:

1. **Settings → Webhooks → Create new webhook**.
2. **Name:** `Site revalidation`.
3. **URL:** `<SITE_URL>/api/revalidate`, e.g. `https://l-aur-a.art/api/revalidate`.
4. **Headers:** key `x-revalidate-secret`, value the site's `REVALIDATE_SECRET`.
5. **Events:** under **Entry** tick create, update, delete, publish and
   unpublish; under **Media** tick create, update and delete.
6. Save, then use **Trigger** to test: the response is `{"revalidated":[…]}`.

The endpoint clears the cache of the collection that changed (a media event
clears all of them). Workshop bookings and contact messages clear nothing: the
site reads workshop availability in the browser.

## Whole-site check

`scripts/check-html.mjs` reads the raw HTML of a running build (no JavaScript
runs) and checks every page kind in both languages: status, `<html lang>`, one
`<h1>`, title, description, canonical, `hreflang`, Open Graph, JSON-LD, the
language switch, every internal link, the preview images, the sitemap,
`robots.txt`, 404s and the old-address redirects. It picks real entries from
Strapi (`STRAPI_URL`) and only sends GET/HEAD requests: no form is submitted.

```sh
npm run build && npm start                         # in one terminal
node scripts/check-html.mjs http://localhost:3000  # in another; exits 1 on any failure
```

Against a deployed site, pass its public address (the build's `SITE_URL`:
canonicals are expected under it) and the Strapi it reads:

```sh
STRAPI_URL=https://cms.example.org node scripts/check-html.mjs https://l-aur-a.art
```

`WARN` lines are not failures: they name things the site's code does not
control. `SKIP` lines name a check the data gave nothing to apply to (e.g. no
upcoming workshop with a free place), and `found N` lines show how much was
checked. Two Strapi entries with the same title in one language (so the same
`<title>`) are a failure; against development data pass
`--allow-duplicate-titles` to report them as warnings instead.
The reader helpers are tested with `node --test scripts/html.test.mjs`.

## Before going live

- **Vercel environment variables** (Production, and Preview if used), set
  before the build: `SITE_URL` (the public address, `https://…`, no trailing
  slash), `STRAPI_URL`, `NEXT_PUBLIC_STRAPI_URL` (Strapi's public `https`
  address: images, previews and form posts use it), `REVALIDATE_SECRET` (a long
  random string). The image hosts and the address in canonicals are fixed at
  build time: change a variable → redeploy.
- **Strapi webhook**: set it up once as described above, with the production
  `SITE_URL` and the same `REVALIDATE_SECRET`; use **Trigger** to test it.
- **Old addresses** (`/jewelry`, `/eco-glass`, `/workshops`, `/workshops/<id>`,
  `/exhibitions`, `/exhibitions/<slug>`) redirect permanently, but only for
  links that point at the domain this site is served on: they help once it
  replaces the old site on the same domain and Vercel project.
- **Still empty in `src/content/site.ts`**: the studio's postcode
  (`SITE.studio.postalCode`), `instagramUrl` and `pinterestUrl` (the footer shows
  the two names without a link until they are set). The studio fields also feed
  the structured data.
- **Duplicate titles**: two entries with the same title in one language share a
  `<title>` in search results. Rename one of them in Strapi (the development
  data has two English exhibitions titled "Light, Folded"). The whole-site
  check fails on them unless `--allow-duplicate-titles` is passed.
- Run the whole-site check against the deployed address (without
  `--allow-duplicate-titles`).
- Outside this app: Strapi's uploads live on the Railway service's disk; mount a
  volume at `public/uploads` or a redeploy of Strapi deletes every photo.

## Known limits

- **Unknown slug under a real route** (`/bijuterii/nu-exista`): status 404 and
  `noindex` are correct, but the body is Next's minimal error document; the
  site's own 404 page appears only after the browser renders it. An address no
  route matches (`/nu-exista`) gets the full server-rendered 404 page.
- **`experimental.globalNotFound`** (`next.config.ts`) powers that full 404
  page; it is an experimental Next flag and may change between Next releases.
- **Duplicate `Location` header**: under `next start` (16.4), the first request
  to an old `/workshops/<documentId>` address that is generated on demand
  answers its 308 with the `Location` header twice (same value; Next appends
  its cached headers). Browsers and crawlers follow it; later requests send one.
  The check script warns about it.
- **Structured data**: products have no `offers` (prices are free text), and
  exhibitions have no `startDate` (Strapi stores their dates as free text), so
  neither is eligible for those rich results.
- **Home and contact when Strapi is down**: they keep their written copy and
  stay indexable (home simply leaves out the pictures and featured entries it
  could not read); the list and entry pages show the load-error line and are
  `noindex` until the next regeneration.
- **Slugs must not contain dots.** The request interception (`src/proxy.ts`)
  skips every path with a dot in it (files such as `/sitemap.xml`), so an
  address like `/bijuterii/inel-v1.2` would bypass the language routing and
  404. Strapi generates slugs without dots; do not type one in by hand.
