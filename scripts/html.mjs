/**
 * Small, dependency-free readers for the raw HTML and XML the site returns.
 * Not a general parser: just enough for check-html.mjs, which reads markup
 * produced by React/Next (quoted attributes, escaped text). Tested in
 * html.test.mjs (`node --test scripts/`).
 */

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Decodes the character references React and Next write (named, decimal, hex). */
export function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (whole, ref) => {
    if (ref[0] === '#') {
      const code = ref[1] === 'x' || ref[1] === 'X' ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
    }
    return NAMED[ref.toLowerCase()] ?? whole;
  });
}

/** The attributes of one start tag's inside (`a href="x" lang=en hidden`), names lowercased, values decoded. */
export function parseAttrs(inside) {
  const attrs = {};
  const re = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const m of inside.matchAll(re)) {
    const value = m[2] ?? m[3] ?? m[4] ?? '';
    attrs[m[1].toLowerCase()] = decodeEntities(value);
  }
  return attrs;
}

/**
 * Every start tag `<name …>` in `html`, as its attribute map. Quoted values
 * may contain `>`. The tag name must be followed by space, `/` or `>`, so
 * `link` does not match `<linkfoo>`.
 */
export function findTags(html, name) {
  const re = new RegExp(`<${name}(?=[\\s/>])((?:[^>"']|"[^"]*"|'[^']*')*)>`, 'gi');
  return [...html.matchAll(re)].map((m) => parseAttrs(m[1]));
}

/** Contents of every `<name …>…</name>` element (not nested), raw. */
export function elementContents(html, name) {
  const re = new RegExp(`<${name}(?=[\\s>])(?:[^>"']|"[^"]*"|'[^']*')*>([\\s\\S]*?)</${name}\\s*>`, 'gi');
  return [...html.matchAll(re)].map((m) => m[1]);
}

/** The document's `<head>` (empty string when there is none). */
export function headOf(html) {
  const m = html.match(/<head(?=[\s>])[^>]*>([\s\S]*?)<\/head\s*>/i);
  return m ? m[1] : '';
}

/**
 * The document's `<body>` contents: what a page shows, without its `<head>`
 * (so the `<title>` never passes for page text). Without a `<body>` tag,
 * everything after `</head>`.
 */
export function bodyOf(html) {
  const m = html.match(/<body(?=[\s>])(?:[^>"']|"[^"]*"|'[^']*')*>([\s\S]*?)(?:<\/body\s*>|$)/i);
  if (m) return m[1];
  const end = html.search(/<\/head\s*>/i);
  return end < 0 ? html : html.slice(end).replace(/^<\/head\s*>/i, '');
}

/** check-html.mjs's command line: the first non-flag argument is the base URL; `--x` arguments are flags. */
export function parseArgs(argv) {
  return { base: argv.find((a) => !a.startsWith('--')), flags: new Set(argv.filter((a) => a.startsWith('--'))) };
}

/** The JSON text of each `<script type="application/ld+json">`. */
export function jsonLdBlocks(html) {
  const re = /<script(?=[\s>])((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/script\s*>/gi;
  return [...html.matchAll(re)]
    .filter((m) => (parseAttrs(m[1]).type ?? '').toLowerCase() === 'application/ld+json')
    .map((m) => m[2]);
}

/** `html` without comments, scripts, styles and templates: what a reader sees, still as markup. */
export function stripNonContent(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|template|noscript)(?=[\s>])[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ');
}

/** The visible text of `html`: tags removed, references decoded, whitespace collapsed. */
export function textOf(html) {
  return collapse(decodeEntities(stripNonContent(html).replace(/<[^>]*>/g, ' ')));
}

/** Whitespace (including no-break spaces) collapsed to single spaces and trimmed. */
export function collapse(text) {
  return text.replace(/[\s ]+/g, ' ').trim();
}

/** Every string under an `image` key (string, list, or `{ url }` object) anywhere in a JSON-LD value. */
export function jsonLdImages(value, out = []) {
  if (Array.isArray(value)) {
    for (const item of value) jsonLdImages(item, out);
  } else if (value && typeof value === 'object') {
    for (const [key, inner] of Object.entries(value)) {
      if (key === 'image') collectImage(inner, out);
      else jsonLdImages(inner, out);
    }
  }
  return out;
}

function collectImage(value, out) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectImage(v, out));
  else if (value && typeof value === 'object') {
    if (typeof value.url === 'string') out.push(value.url);
    if (typeof value.contentUrl === 'string') out.push(value.contentUrl);
  }
}

/**
 * The `<url>` entries of a sitemap: `loc`, `lastmod` (or null) and the
 * `xhtml:link rel="alternate"` entries as `{ hreflang: href }`.
 */
export function parseSitemap(xml) {
  return elementContents(xml, 'url').map((block) => {
    const loc = elementContents(block, 'loc')[0];
    const lastmod = elementContents(block, 'lastmod')[0];
    const alternates = {};
    for (const attrs of findTags(block, 'xhtml:link')) {
      if (attrs.rel === 'alternate' && attrs.hreflang) alternates[attrs.hreflang] = attrs.href;
    }
    return {
      loc: loc === undefined ? null : decodeEntities(loc.trim()),
      lastmod: lastmod === undefined ? null : decodeEntities(lastmod.trim()),
      alternates,
    };
  });
}
