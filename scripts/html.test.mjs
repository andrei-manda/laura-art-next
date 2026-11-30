// Run with `node --test scripts/` (plain Node, no dependencies).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  bodyOf, decodeEntities, elementContents, findTags, headOf, jsonLdBlocks, jsonLdImages, parseArgs, parseAttrs, parseSitemap, textOf,
} from './html.mjs';

test('decodeEntities: named, decimal and hex references; unknown ones stay', () => {
  assert.equal(decodeEntities('L&#x27;AUR-A &amp; co &quot;x&quot; &#259; &bogus;'), 'L\'AUR-A & co "x" ă &bogus;');
});

test('parseAttrs: quoted, unquoted and bare attributes, names lowercased', () => {
  assert.deepEqual(parseAttrs(' rel="alternate" hrefLang=ro href=\'/a?b=1&amp;c=2\' hidden'), {
    rel: 'alternate', hreflang: 'ro', href: '/a?b=1&c=2', hidden: '',
  });
});

test('findTags: a quoted ">" does not end the tag; the name must be whole', () => {
  const html = '<meta content="a > b" name="description"/><metadata x="1"><META NAME="x" content=y>';
  assert.deepEqual(findTags(html, 'meta'), [
    { content: 'a > b', name: 'description' },
    { name: 'x', content: 'y' },
  ]);
});

test('elementContents and headOf', () => {
  const html = '<html><head><title>A &amp; B</title></head><body><h1 class="x">One</h1><h1>Two</h1></body></html>';
  assert.deepEqual(elementContents(html, 'h1'), ['One', 'Two']);
  assert.equal(headOf(html), '<title>A &amp; B</title>');
});

test('jsonLdBlocks: only ld+json scripts, whatever the attribute order', () => {
  const html = '<script>var a=1</script><script id="x" type="application/ld+json">{"a":1}</script>';
  assert.deepEqual(jsonLdBlocks(html), ['{"a":1}']);
});

test('textOf: drops scripts, comments and tags, decodes, collapses', () => {
  const html = '<p>Inel <b>sigiliu</b><!-- -->&nbsp;cu onix</p><script>"Inel secret"</script>';
  assert.equal(textOf(html), 'Inel sigiliu cu onix');
});

test('jsonLdImages: strings, lists and ImageObjects at any depth', () => {
  const data = [{ image: 'a' }, { '@graph': [{ image: ['b', { url: 'c' }] }], logo: 'not-an-image-key' }];
  assert.deepEqual(jsonLdImages(data), ['a', 'b', 'c']);
});

test('parseSitemap: loc, lastmod and alternates per url', () => {
  const xml = `<urlset><url>
<loc>http://x/bijuterii/a&amp;b</loc>
<xhtml:link rel="alternate" hreflang="ro" href="http://x/bijuterii/a" />
<xhtml:link rel="alternate" hreflang="x-default" href="http://x/bijuterii/a" />
<lastmod>2026-01-01T00:00:00.000Z</lastmod>
</url><url><loc>http://x/en</loc></url></urlset>`;
  assert.deepEqual(parseSitemap(xml), [
    { loc: 'http://x/bijuterii/a&b', lastmod: '2026-01-01T00:00:00.000Z', alternates: { ro: 'http://x/bijuterii/a', 'x-default': 'http://x/bijuterii/a' } },
    { loc: 'http://x/en', lastmod: null, alternates: {} },
  ]);
});

test('bodyOf: the <body> only, so a <title> never counts as page text', () => {
  const html = '<html><head><title>Inel sigiliu — L&#x27;AUR-A</title></head><body class="x"><h1>Bijuterii</h1></body></html>';
  assert.equal(bodyOf(html), '<h1>Bijuterii</h1>');
  assert.equal(textOf(bodyOf(html)).includes('Inel sigiliu'), false);
  // No <body> tag: everything after </head>.
  assert.equal(bodyOf('<head><title>T</title></head><p>P</p>'), '<p>P</p>');
});

test('parseArgs: the base URL and flags, in any order', () => {
  assert.deepEqual(parseArgs(['http://localhost:3000', '--allow-duplicate-titles']), { base: 'http://localhost:3000', flags: new Set(['--allow-duplicate-titles']) });
  assert.deepEqual(parseArgs(['--allow-duplicate-titles', 'http://x']), { base: 'http://x', flags: new Set(['--allow-duplicate-titles']) });
  assert.deepEqual(parseArgs([]), { base: undefined, flags: new Set() });
});
