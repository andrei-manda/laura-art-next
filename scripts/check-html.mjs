#!/usr/bin/env node
/**
 * Whole-site check against a running build: `node scripts/check-html.mjs <baseUrl>`.
 *
 * Reads raw HTML (no JavaScript runs) and prints one line per assertion
 * (`ok` / `FAIL`), then a summary; exits 1 on any failure. Only GET and HEAD
 * requests: nothing is posted to the site or to Strapi.
 *
 * It discovers real entries from Strapi (`STRAPI_URL`, default
 * http://localhost:1338): per collection one entry that exists in both
 * languages and, where the data has them, one only in Romanian and one only in
 * English. `<baseUrl>` must be the address the build was made for (its
 * `SITE_URL`): canonicals and alternates are expected under it.
 *
 * Flags: `--allow-duplicate-titles` turns two entries with the same title in
 * one language (hence the same <title>) from a failure into a warning. Use it
 * only against development data; before going live, rename them in Strapi.
 */
import {
  bodyOf, collapse, decodeEntities, elementContents, findTags, headOf, jsonLdBlocks, jsonLdImages, parseArgs, parseSitemap, textOf,
} from './html.mjs';

const ARGS = parseArgs(process.argv.slice(2));
const KNOWN_FLAGS = new Set(['--allow-duplicate-titles']);
const unknownFlags = [...ARGS.flags].filter((flag) => !KNOWN_FLAGS.has(flag));
if (unknownFlags.length) {
  console.error(`Unknown flag(s): ${unknownFlags.join(', ')}. Known: ${[...KNOWN_FLAGS].join(', ')}`);
  process.exit(2);
}
const ALLOW_DUPLICATE_TITLES = ARGS.flags.has('--allow-duplicate-titles');
const BASE = (ARGS.base || process.env.SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const STRAPI = (process.env.STRAPI_URL || 'http://localhost:1338').replace(/\/+$/, '');
const ORIGIN = new URL(BASE).origin;
const SITE_NAME = "L'AUR-A";
const LOCALES = ['ro', 'en'];
const CONCURRENCY = 6;

// ---------------------------------------------------------------- reporting

let passed = 0;
const failures = [];

function check(condition, what, where, detail) {
  if (condition) {
    passed += 1;
    console.log(`ok    ${what} — ${where}`);
  } else {
    const line = `FAIL  ${what} — ${where}${detail === undefined ? '' : ` (${detail})`}`;
    failures.push(line);
    console.log(line);
  }
  return Boolean(condition);
}

const show = (value) => JSON.stringify(value);

/** A check that could not apply to this data, said out loud rather than passed silently. */
function skip(what, where, why) {
  console.log(`SKIP  ${what} — ${where} (${why})`);
}

/** A minimum-count guard: prints how many were found, and fails below `min`. */
function atLeast(count, what, where, min = 1) {
  console.log(`found ${count} ${what} — ${where}`);
  return check(count >= min, `at least ${min} ${what}`, where, `found ${count}`);
}

/** Not failures: facts this site's code cannot change, printed as found and again in the summary. */
const warnings = [];
function warn(what, where) {
  const line = `WARN  ${what} — ${where}`;
  if (warnings.includes(line)) return;
  warnings.push(line);
  console.log(line);
}

// ---------------------------------------------------------------- fetching

/** One GET (or HEAD) without following redirects; cached per method and URL. */
const cache = new Map();
function request(url, method = 'GET') {
  const key = `${method} ${url}`;
  if (!cache.has(key)) {
    cache.set(key, (async () => {
      try {
        const res = await fetch(url, { method, redirect: 'manual', signal: AbortSignal.timeout(30_000) });
        const body = method === 'HEAD' ? '' : await res.text();
        return { url, status: res.status, headers: res.headers, body };
      } catch (error) {
        return { url, status: 0, headers: new Headers(), body: '', error: error.message };
      }
    })());
  }
  return cache.get(key);
}

/**
 * A response's Location. `next start` (16.4) sends the header twice, same
 * value, when a page that redirects is generated on demand (cache MISS): it
 * appends the cached headers to those the render already set. fetch joins
 * them with ", ". Identical copies are read as one, with a warning; different
 * values stay joined (and so fail).
 */
function locationOf(res) {
  const raw = res.headers.get('location');
  if (!raw) return null;
  const parts = raw.split(', ');
  if (parts.length > 1 && parts.every((p) => p === parts[0])) {
    warn(`${parts.length} identical Location headers (Next on-demand redirect, cache MISS)`, new URL(res.url).pathname);
    return parts[0];
  }
  return raw;
}

/** Follows redirects by hand (at most `maxHops`); every hop of the chain. */
async function follow(url, maxHops = 5) {
  const chain = [];
  let current = url;
  for (let hop = 0; hop <= maxHops; hop += 1) {
    const res = await request(current);
    chain.push(res);
    const location = locationOf(res);
    if (res.status < 300 || res.status >= 400 || !location) break;
    current = new URL(location, current).href;
  }
  return chain;
}

/** Runs `task` over `items`, `CONCURRENCY` at a time, keeping order. */
async function pool(items, task) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await task(items[i], i);
    }
  }));
  return results;
}

async function strapiJson(path) {
  const res = await fetch(`${STRAPI}${path}`, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`Strapi GET ${path}: HTTP ${res.status}`);
  return res.json();
}

const abs = (path) => `${BASE}${path}`;
/** URLs compared as the URL parser writes them (`http://x` and `http://x/` are the same page). */
const same = (a, b) => {
  try {
    return new URL(a).href === new URL(b).href;
  } catch {
    return false;
  }
};

// ---------------------------------------------------------------- the site's map

const COLLECTIONS = [
  { api: 'jewelry-pieces', label: 'jewelry', ro: '/bijuterii', en: '/en/jewelry' },
  { api: 'diademe-pieces', label: 'tiaras', ro: '/diademe', en: '/en/tiaras' },
  { api: 'eco-glass-works', label: 'eco-glass', ro: '/sticla-eco', en: '/en/eco-glass' },
  { api: 'decor-works', label: 'decor', ro: '/decor', en: '/en/decor' },
  { api: 'workshops', label: 'workshops', ro: '/workshopuri', en: '/en/workshops', custom: true },
  { api: 'exhibitions', label: 'exhibitions', ro: '/expozitii', en: '/en/exhibitions' },
];

const STATIC_PAGES = [
  { label: 'home', ro: '/', en: '/en' },
  ...COLLECTIONS.map(({ label, ro, en }) => ({ label: `${label} list`, ro, en })),
  { label: 'contact', ro: '/contact', en: '/en/contact' },
];

const entryPath = (collection, locale, slug) => `${collection[locale]}/${encodeURIComponent(slug)}`;

/** Every entry of a collection in one language, in list order: `{ slug, title, updatedAt, … }`. */
async function strapiEntries(collection, locale) {
  if (collection.custom) return (await strapiJson(`/api/${collection.api}?locale=${locale}`)).data;
  const entries = [];
  for (let page = 1; page <= 50; page += 1) {
    const body = await strapiJson(
      `/api/${collection.api}?fields[0]=slug&fields[1]=title&fields[2]=updatedAt&sort[0]=sortOrder&sort[1]=id` +
        `&pagination[page]=${page}&pagination[pageSize]=100&locale=${locale}`,
    );
    entries.push(...body.data);
    if (page >= (body.meta?.pagination?.pageCount ?? 1)) break;
  }
  return entries;
}

/** Per collection: entries per language, and slug → { ro?, en? } for those with a slug. */
async function discover() {
  const out = [];
  for (const collection of COLLECTIONS) {
    const byLocale = {};
    const bySlug = new Map();
    for (const locale of LOCALES) {
      byLocale[locale] = await strapiEntries(collection, locale);
      for (const entry of byLocale[locale]) {
        if (!entry.slug) continue;
        bySlug.set(entry.slug, { ...bySlug.get(entry.slug), [locale]: entry });
      }
    }
    const pick = (test) => [...bySlug].find(([, e]) => test(e))?.[0] ?? null;
    out.push({
      collection,
      byLocale,
      bySlug,
      // Both languages of ONE document: a slug shared by two documents is two entries.
      both: pick((e) => e.ro && e.en && e.ro.documentId === e.en.documentId),
      roOnly: pick((e) => e.ro && !e.en),
      enOnly: pick((e) => e.en && !e.ro),
    });
  }
  return out;
}

// ---------------------------------------------------------------- one page

/** What a checked page is expected to be. */
function staticPage(page, locale) {
  const alternates = { ro: abs(page.ro), en: abs(page.en), 'x-default': abs(page.ro) };
  return { label: page.label, locale, path: page[locale], alternates, switchTo: { ro: page.ro, en: page.en } };
}

function entryPage(found, slug, locale) {
  const { collection, bySlug } = found;
  const exists = bySlug.get(slug);
  // The languages of this page's document (another document sharing the slug is not a translation).
  const langs = LOCALES.filter((code) => exists[code] && exists[code].documentId === exists[locale].documentId);
  const alternates = {};
  for (const code of langs) alternates[code] = abs(entryPath(collection, code, slug));
  if (langs.includes('ro')) alternates['x-default'] = alternates.ro;
  const switchTo = Object.fromEntries(
    LOCALES.map((code) => [code, langs.includes(code) ? entryPath(collection, code, slug) : collection[code]]),
  );
  return {
    label: `${collection.label} entry (${langs.join('+')})`,
    locale,
    path: entryPath(collection, locale, slug),
    alternates,
    switchTo,
    detail: true,
    title: exists[locale].title,
  };
}

const titles = { ro: new Map(), en: new Map() };
let countDates = 0; // workshop session dates checked in the list HTML
let countPlaces = 0; // and their "N places left" strings
const ogImages = new Map(); // url → where
const ldImages = new Map();
const internalLinks = new Map(); // absolute url → first page it was found on

async function checkPage(spec) {
  const where = `${spec.locale} ${spec.path}`;
  const res = await request(abs(spec.path));
  if (!check(res.status === 200, 'status 200', where, `got ${res.status}${res.error ? ` ${res.error}` : ''}`)) return;
  const html = res.body;
  const head = headOf(html);
  const meta = (key, value) => findTags(head, 'meta').find((m) => m[key] === value)?.content;

  // Response headers: the language is never remembered nor announced in a header.
  const cookie = res.headers.get('set-cookie') ?? '';
  check(!/locale/i.test(cookie), 'no locale cookie set', where, cookie);
  const link = res.headers.get('link') ?? '';
  check(!/hreflang/i.test(link), 'no hreflang Link header', where, link);

  const htmlTag = findTags(html, 'html')[0] ?? {};
  check(htmlTag.lang === spec.locale, `<html lang="${spec.locale}">`, where, `got ${show(htmlTag.lang)}`);

  const h1s = elementContents(html, 'h1');
  check(h1s.length === 1, 'exactly one <h1>', where, `got ${h1s.length}`);

  const titleTags = elementContents(head, 'title');
  const title = collapse(decodeEntities(titleTags[0] ?? ''));
  check(titleTags.length === 1, 'one <title> in <head>', where, `got ${titleTags.length}`);
  if (spec.label === 'home') {
    check(title.startsWith(`${SITE_NAME} — `) && title.length > SITE_NAME.length + 3, `<title> ${show(title)} starts with ${SITE_NAME}`, where);
  } else {
    check(title.endsWith(` — ${SITE_NAME}`) && title.length > SITE_NAME.length + 3, `<title> ${show(title)} ends in ${SITE_NAME}`, where);
  }
  if (title) {
    const seen = titles[spec.locale].get(title);
    const page = { path: spec.path, source: spec.title ?? null };
    titles[spec.locale].set(title, seen ? [...seen, page] : [page]);
  }

  const description = meta('name', 'description');
  check(Boolean(description?.trim()), 'meta description', where);
  const robots = meta('name', 'robots') ?? '';
  check(!/noindex/i.test(robots), 'not noindex', where, robots);

  const canonical = findTags(head, 'link').find((l) => l.rel === 'canonical')?.href;
  check(same(canonical, abs(spec.path)), 'canonical is its own address', where, `got ${show(canonical)}`);

  const alternates = {};
  for (const l of findTags(head, 'link')) if (l.rel === 'alternate' && l.hreflang) alternates[l.hreflang] = l.href;
  const expectedKeys = Object.keys(spec.alternates).sort();
  const altOk = show(Object.keys(alternates).sort()) === show(expectedKeys)
    && expectedKeys.every((k) => same(alternates[k], spec.alternates[k]));
  check(altOk, `hreflang ${expectedKeys.join(', ')}`, where, `got ${show(alternates)}`);
  check(Object.values(alternates).some((href) => same(href, abs(spec.path))), 'hreflang includes itself', where);

  const ogTitle = meta('property', 'og:title');
  check(Boolean(ogTitle?.trim()), 'og:title', where);
  const ogImage = meta('property', 'og:image');
  check(/^https?:\/\//.test(ogImage ?? ''), 'og:image absolute', where, `got ${show(ogImage)}`);
  if (ogImage && !ogImages.has(ogImage)) ogImages.set(ogImage, where);

  // Page text is the <body> only: the <title> in <head> must not pass for it.
  const text = textOf(bodyOf(html));
  if (spec.title) {
    check(text.includes(collapse(spec.title)), `title text ${show(spec.title)} in body`, where);
    if (spec.detail) {
      const h1 = h1s.length === 1 ? textOf(h1s[0]) : '';
      check(h1.includes(collapse(spec.title)), `<h1> contains the entry title ${show(spec.title)}`, where, `got ${show(h1)}`);
    }
  }
  for (const expected of spec.texts ?? []) check(text.includes(expected), `text ${show(expected)} in body`, where);
  if (spec.texts) {
    countDates += spec.dates ?? 0;
    countPlaces += spec.places ?? 0;
  }

  // A list page: every entry of the collection in this language, title and link, in the raw HTML.
  if (spec.entries) {
    const hrefs = new Set(
      findTags(html, 'a').flatMap((a) => (a.href === undefined ? [] : [new URL(a.href, abs(spec.path)).pathname])),
    );
    console.log(`found ${spec.entries.length} entries in Strapi for ${spec.label} (${spec.locale}), each checked in the HTML`);
    for (const entry of spec.entries) {
      check(text.includes(entry.title), `entry ${show(entry.title)} listed`, where);
      if (entry.href) check(hrefs.has(entry.href), `entry link ${entry.href}`, where);
    }
  }

  const blocks = jsonLdBlocks(html);
  if (spec.detail || spec.label === 'home') check(blocks.length > 0, 'has JSON-LD', where);
  blocks.forEach((block, i) => {
    let data;
    try {
      data = JSON.parse(block);
    } catch (error) {
      check(false, `JSON-LD block ${i + 1} parses`, where, error.message);
      return;
    }
    check(true, `JSON-LD block ${i + 1} parses`, where);
    for (const image of jsonLdImages(data)) if (!ldImages.has(image)) ldImages.set(image, where);
  });

  // The language switch: one link per language, to the expected page.
  const anchors = findTags(html, 'a');
  for (const code of LOCALES) {
    const links = anchors.filter((a) => a.lang === code && a.href !== undefined);
    const hrefs = [...new Set(links.map((a) => a.href))];
    check(
      hrefs.length === 1 && same(new URL(hrefs[0], abs(spec.path)).href, abs(spec.switchTo[code])),
      `language switch "${code}" → ${spec.switchTo[code]}`,
      where,
      `got ${show(hrefs)}`,
    );
    if (hrefs.length === 1) {
      const chain = await follow(new URL(hrefs[0], abs(spec.path)).href);
      const last = chain.at(-1);
      check(last.status === 200, `language switch "${code}" returns 200`, where, `${hrefs[0]} → ${last.status}`);
    }
  }

  for (const a of anchors) {
    const href = a.href;
    if (!href || href.startsWith('#') || /^(mailto|tel|javascript):/i.test(href)) continue;
    const url = new URL(href, abs(spec.path));
    if (url.origin !== ORIGIN) continue;
    url.hash = '';
    if (!internalLinks.has(url.href)) internalLinks.set(url.href, where);
  }
}

// ---------------------------------------------------------------- 404s and redirects

async function checkNotFound(path, { lang } = {}) {
  const res = await request(abs(path));
  check(res.status === 404, 'status 404', path, `got ${res.status}`);
  const robots = findTags(res.body, 'meta').find((m) => m.name === 'robots')?.content ?? '';
  check(/noindex/i.test(robots), 'noindex', path, `got ${show(robots)}`);
  if (lang) {
    const htmlTag = findTags(res.body, 'html')[0] ?? {};
    check(htmlTag.lang === lang, `404 page <html lang="${lang}">`, path, `got ${show(htmlTag.lang)}`);
  }
}

async function checkRedirect(from, to, status) {
  const res = await request(abs(from));
  const location = locationOf(res);
  const target = location ? new URL(location, abs(from)) : null;
  const statusOk = status ? res.status === status : res.status >= 300 && res.status < 400;
  check(
    statusOk && target?.origin === ORIGIN && target.pathname === to,
    `redirect ${status ?? `3xx (got ${res.status})`} → ${to}`,
    from,
    `got ${res.status} ${show(location)}`,
  );
}

// ---------------------------------------------------------------- workshops

const DATE_NAMES = {
  ro: {
    weekdays: ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'],
    months: ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'],
    separator: ', ',
  },
  en: {
    weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    separator: ' ',
  },
};
const SPOTS = {
  ro: (n) => (n === 1 ? '1 loc liber' : `${n} locuri libere`),
  en: (n) => (n === 1 ? '1 place left' : `${n} places left`),
};
const FULL = { ro: 'complet', en: 'full' };

/** "sâmbătă, 15 martie · 10:00" / "Saturday 15 March · 10:00", as the cards write a session. */
function formatSlot({ date, time }, locale) {
  const [y, m, d] = date.split('-').map(Number);
  const names = DATE_NAMES[locale];
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${names.weekdays[weekday]}${names.separator}${d} ${names.months[m - 1]} · ${time}`;
}

/** What the workshops list must say in its raw HTML: titles, and for upcoming ones each date and its places. */
function workshopTexts(workshops, locale) {
  const texts = [];
  let dates = 0;
  let places = 0;
  for (const w of workshops) {
    texts.push(collapse(w.title));
    if (w.workshopStatus === 'past' || !w.sessions?.some((s) => s.spotsLeft > 0)) continue;
    for (const s of w.sessions) {
      texts.push(formatSlot(s, locale));
      dates += 1;
      if (s.spotsLeft > 0) places += 1;
      texts.push(s.spotsLeft > 0 ? SPOTS[locale](s.spotsLeft) : FULL[locale]);
    }
  }
  return { texts, dates, places };
}

/** An upcoming workshop with a free place: its dates and places must then be in the list HTML. */
const hasOpenWorkshop = (workshops) => workshops.some((w) => w.workshopStatus !== 'past' && w.sessions?.some((s) => s.spotsLeft > 0));

// ---------------------------------------------------------------- main

async function main() {
  console.log(`Checking ${BASE} (Strapi ${STRAPI})\n`);
  const found = await discover();

  // Pages: every static page in both languages, then the chosen entries.
  const specs = [];
  for (const page of STATIC_PAGES) for (const locale of LOCALES) specs.push(staticPage(page, locale));
  for (const f of found) {
    const listIndex = specs.findIndex((s) => s.label === `${f.collection.label} list`);
    for (const locale of LOCALES) {
      const list = specs[listIndex + LOCALES.indexOf(locale)];
      if (f.collection.custom) {
        const { texts, dates, places } = workshopTexts(f.byLocale[locale], locale);
        Object.assign(list, { texts, dates, places });
      }
      // Every entry with a slug, title and localized link. Upcoming workshops are
      // sign-up cards without a link to their page: their title is checked, not a link.
      list.entries = f.byLocale[locale].filter((e) => e.slug).map((e) => ({
        title: collapse(e.title),
        href: f.collection.custom && e.workshopStatus !== 'past' ? null : entryPath(f.collection, locale, e.slug),
      }));
    }
    console.log(`# ${f.collection.label}: both=${f.both ?? '-'} ro-only=${f.roOnly ?? '-'} en-only=${f.enOnly ?? '-'}`);
    check(Boolean(f.both), 'Strapi has an entry in both languages', f.collection.label);
    if (f.both) for (const locale of LOCALES) specs.push(entryPage(f, f.both, locale));
    if (f.roOnly) specs.push(entryPage(f, f.roOnly, 'ro'));
    if (f.enOnly) specs.push(entryPage(f, f.enOnly, 'en'));
  }
  console.log('');

  for (const spec of specs) await checkPage(spec);

  // Titles are unique within one language (home and contact share theirs across languages by design).
  for (const locale of LOCALES) {
    const dupes = [...titles[locale]].filter(([, pages]) => pages.length > 1);
    // Two entries Laura gave the same title in Strapi get the same <title>: a
    // content fact, not a site bug. Any other duplicate fails.
    const sameSource = ([, pages]) => pages.every((p) => p.source !== null && collapse(p.source) === collapse(pages[0].source));
    for (const [title, pages] of dupes.filter(sameSource)) {
      const what = `entries titled alike in Strapi share the <title> ${show(title)}: ${pages.map((p) => p.path).join(', ')}`;
      // Allowed only on request (development data); before going live, rename them in Strapi.
      if (ALLOW_DUPLICATE_TITLES) warn(`${what} (allowed by --allow-duplicate-titles)`, locale);
      else check(false, what, locale, 'rename one in Strapi, or pass --allow-duplicate-titles for development data');
    }
    const real = dupes.filter((d) => !sameSource(d)).map(([title, pages]) => [title, pages.map((p) => p.path)]);
    check(real.length === 0, `titles unique across ${titles[locale].size} ${locale} pages`, locale, show(real));
  }

  // The other language of a one-language entry does not exist.
  for (const f of found) {
    if (f.roOnly) await checkNotFound(entryPath(f.collection, 'en', f.roOnly));
    if (f.enOnly) await checkNotFound(entryPath(f.collection, 'ro', f.enOnly));
  }

  // Unknown addresses: no route at all → the site's own 404 document in the address's language.
  await checkNotFound('/nu-exista', { lang: 'ro' });
  await checkNotFound('/en/nu-exista', { lang: 'en' });
  // Unknown slug under a real route → 404 + noindex (Next's error shell; accepted).
  for (const path of [
    '/bijuterii/nu-exista', '/en/jewelry/nu-exista', '/workshopuri/nu-exista',
    '/bijuterii/constructor', '/en/jewelry/toString', '/bijuterii/__proto__',
  ]) await checkNotFound(path);

  // Old addresses.
  await checkRedirect('/jewelry', '/bijuterii', 308);
  await checkRedirect('/eco-glass', '/sticla-eco', 308);
  await checkRedirect('/exhibitions', '/expozitii', 308);
  await checkRedirect('/workshops', '/workshopuri', 308);
  const exhibitions = found.find((f) => f.collection.api === 'exhibitions');
  const exhibitionSlug = exhibitions.both ?? exhibitions.roOnly;
  if (exhibitionSlug) await checkRedirect(`/exhibitions/${exhibitionSlug}`, `/expozitii/${exhibitionSlug}`, 308);
  await checkRedirect('/ro', '/');
  await checkRedirect('/ro/bijuterii', '/bijuterii');
  const workshops = found.find((f) => f.collection.custom);
  const workshop = workshops.bySlug.get(workshops.both ?? workshops.roOnly ?? '')?.ro;
  if (check(Boolean(workshop), 'a Romanian workshop to test /workshops/<documentId>', 'workshops')) {
    const from = `/workshops/${workshop.documentId}`;
    const chain = await follow(abs(from), 4);
    const hops = chain.length - 1;
    const last = chain.at(-1);
    check(
      hops >= 1 && hops <= 2 && last.status === 200 && new URL(last.url).pathname === `/workshopuri/${workshop.slug}`,
      `≤ 2 hops to /workshopuri/${workshop.slug}`,
      from,
      chain.map((r) => `${new URL(r.url).pathname} ${r.status}`).join(' → '),
    );
    check(chain.slice(0, -1).every((r) => r.status === 308), 'every hop is permanent (308)', from,
      chain.map((r) => r.status).join(' → '));
  }

  // Workshop dates and places: checked only when Strapi has an upcoming workshop with a free place.
  const workshopsFound = found.find((f) => f.collection.custom);
  if (LOCALES.some((locale) => hasOpenWorkshop(workshopsFound.byLocale[locale]))) {
    atLeast(countDates, 'workshop session dates checked in the list HTML', 'workshops');
    atLeast(countPlaces, 'workshop "places left" strings checked in the list HTML', 'workshops');
  } else {
    skip('workshop dates and places in the list HTML', 'workshops', 'Strapi has no upcoming workshop with a free place');
  }

  // robots.txt and the sitemap.
  const robots = await request(abs('/robots.txt'));
  check(robots.status === 200, 'status 200', '/robots.txt', `got ${robots.status}`);
  check(robots.body.split(/\r?\n/).some((l) => l.trim() === `Sitemap: ${BASE}/sitemap.xml`), 'sitemap line', '/robots.txt', robots.body);

  const sitemap = await request(abs('/sitemap.xml'));
  check(sitemap.status === 200, 'status 200', '/sitemap.xml', `got ${sitemap.status}`);
  const urls = parseSitemap(sitemap.body);
  const locs = new Set(urls.map((u) => u.loc));
  atLeast(locs.size, 'sitemap <loc> entries', '/sitemap.xml');
  const jewelry = found[0];
  for (const locale of LOCALES) {
    const url = abs(entryPath(jewelry.collection, locale, jewelry.both));
    check(locs.has(url), `lists the checked jewelry piece (${locale})`, '/sitemap.xml', url);
  }
  // Exactly the pages that exist: static pages, plus each entry in each language it has.
  const expected = new Map(); // loc → { alternates, updatedAt }
  for (const page of STATIC_PAGES) {
    const alternates = { ro: abs(page.ro), en: abs(page.en), 'x-default': abs(page.ro) };
    for (const locale of LOCALES) expected.set(abs(page[locale]), { alternates, updatedAt: null });
  }
  for (const f of found) {
    for (const slug of f.bySlug.keys()) {
      for (const locale of LOCALES) {
        const entry = f.bySlug.get(slug)[locale];
        if (!entry) continue;
        const { alternates } = entryPage(f, slug, locale);
        expected.set(abs(entryPath(f.collection, locale, slug)), { alternates, updatedAt: entry.updatedAt ?? null });
      }
    }
  }
  const missing = [...expected.keys()].filter((loc) => !locs.has(loc));
  const extra = [...locs].filter((loc) => !expected.has(loc));
  check(missing.length === 0, `lists all ${expected.size} existing pages`, '/sitemap.xml', `missing ${show(missing)}`);
  check(extra.length === 0, 'lists nothing else', '/sitemap.xml', `extra ${show(extra)}`);
  check(urls.length === locs.size, 'no <loc> twice', '/sitemap.xml', `${urls.length} urls, ${locs.size} distinct`);
  for (const u of urls) {
    const want = expected.get(u.loc);
    if (!want) continue;
    const altOk = show(Object.keys(u.alternates).sort()) === show(Object.keys(want.alternates).sort())
      && Object.keys(want.alternates).every((k) => same(u.alternates[k], want.alternates[k]));
    check(altOk, 'alternates = the languages it exists in', `sitemap ${u.loc}`, `got ${show(u.alternates)}`);
    if (want.updatedAt) {
      check(u.lastmod !== null && Date.parse(u.lastmod) === Date.parse(want.updatedAt), 'lastmod = Strapi updatedAt',
        `sitemap ${u.loc}`, `got ${show(u.lastmod)}, Strapi ${want.updatedAt}`);
    }
  }
  await pool(urls, async (u) => {
    const res = await request(u.loc);
    check(res.status === 200, '<loc> returns 200 (no redirect)', `sitemap ${u.loc}`, `got ${res.status}`);
  });

  // Every internal link found on the checked pages resolves.
  atLeast(internalLinks.size, 'distinct internal links', 'checked pages');
  await pool([...internalLinks], async ([url, foundOn]) => {
    const chain = await follow(url);
    const last = chain.at(-1);
    check(last.status === 200, 'internal link resolves to 200', url.replace(ORIGIN, ''),
      `${chain.map((r) => r.status).join(' → ')}, found on ${foundOn}`);
  });

  // Preview and structured-data images: absolute, served, images.
  const images = new Map([...ldImages, ...ogImages]);
  atLeast(images.size, 'distinct preview and structured-data images', 'checked pages');
  await pool([...images], async ([url, foundOn]) => {
    const isAbs = /^https?:\/\//.test(url);
    check(isAbs, 'image URL absolute', url, `found on ${foundOn}`);
    if (!isAbs) return;
    let res = await request(url, 'HEAD');
    if (res.status !== 200) res = await request(url);
    const type = res.headers.get('content-type') ?? '';
    check(res.status === 200 && type.startsWith('image/'), 'image returns 200 image/*', url, `got ${res.status} ${show(type)}, found on ${foundOn}`);
  });

  console.log(`\n${passed} passed, ${failures.length} failed, ${warnings.length} warnings`);
  if (warnings.length) {
    console.log('\nWarnings (not failures):');
    for (const line of warnings) console.log(line);
  }
  if (failures.length) {
    console.log('\nFailures:');
    for (const line of failures) console.log(line);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 2;
});
