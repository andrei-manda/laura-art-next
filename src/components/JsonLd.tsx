/**
 * Structured data for search engines: one `<script type="application/ld+json">`.
 * Every "<" is written as <, so text from Strapi (e.g. "</script>") can't
 * end the script early; JSON parsers read it back unchanged.
 */
export default function JsonLd({ data }: { data: object | object[] }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
