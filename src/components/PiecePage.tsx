import { useLocale } from 'next-intl';
import type { PieceKind, Piece } from '../lib/pieces';
import { COLLECTIONS, categoryOf } from '../lib/pieces';
import type { CuratedWork } from '../lib/types';
import type { Locale } from '../lib/copy';
import type { JsonLdObject } from '../lib/jsonld';
import type { CatalogPageContent, CuratedPageContent, SpecRow } from '../content/types';
import { ACCENT_BORDER, ACCENT_TEXT } from '../theme/accents';
import { Link } from '../i18n/navigation';
import { UI } from '../content/ui';
import { PIECE } from '../content/piece';
import { copy } from '../lib/copy';
import LoadError from './LoadError';
import PieceGallery from './PieceGallery';
import PieceTile from './PieceTile';
import SpecRows from './SpecRows';
import JsonLd from './JsonLd';
import { AvailableLocales } from './AvailableLocales';

interface Props {
  kind: PieceKind;
  /** `null`: the piece could not be read (Strapi unreachable); the page shows the load error. */
  piece: Piece | null;
  /** The "other pieces" tiles, already chosen (see `related`). */
  related: Piece[];
  /** The languages the piece exists in, for the language switch. */
  locales?: Locale[];
  /** Structured data for search engines (breadcrumb, product). */
  jsonLd?: JsonLdObject[];
}

/** "02 — INELE" → "INELE": the category label without its section number. */
const bareLabel = (label: string) => label.replace(/^\s*\d+\s*—\s*/, '').trim();

/**
 * A piece's own page, the same for the four collections in that collection's
 * accent. Server component; only the gallery (and its lightbox) runs in the browser.
 */
export default function PiecePage({ kind, piece, related, locales, jsonLd }: Props) {
  const locale = useLocale();
  const ui = copy(UI, locale);
  const t = copy(PIECE, locale);
  const config = COLLECTIONS[kind];
  const content = copy<CatalogPageContent | CuratedPageContent>(config.content, locale);
  const { accent, tone, listPath } = config;

  const category = piece ? categoryOf(piece) : undefined;
  const section = category && 'categorySections' in content
    ? content.categorySections.find((s) => s.slug === category)
    : undefined;

  const breadcrumb = (
    <nav aria-label={t.breadcrumbLabel} className={`font-mono text-[11px] tracking-[.14em] ${ACCENT_TEXT[accent]}`}>
      <ol className="flex flex-wrap items-center gap-2 uppercase">
        <li>
          <Link href={listPath} className="text-inherit no-underline hover:underline">{ui.nav[config.navKey]}</Link>
        </li>
        {section && (
          <li className="flex items-center gap-2">
            <span aria-hidden="true">·</span>
            <Link href={{ pathname: listPath, hash: section.slug }} className="text-inherit no-underline hover:underline">
              {bareLabel(section.label)}
            </Link>
          </li>
        )}
      </ol>
    </nav>
  );

  if (!piece) {
    return (
      <div className="rise-in container-site pt-10 md:pt-12">
        {breadcrumb}
        <h1 className="mt-6 font-grotesk text-[clamp(28px,5vw,48px)] font-normal leading-[1.06] tracking-[-.02em]">
          {t.notLoadedTitle}
        </h1>
        <LoadError inline />
      </div>
    );
  }

  // Eco glass and décor (no category sections) are curated works, with their own fixed fields.
  const work = 'categorySections' in content ? null : (piece as CuratedWork);
  const caption = piece.caption || work?.materialLine;
  const specRows: SpecRow[] = [
    // Curated works: the fixed rows first, as on their featured card (the price is shown above).
    ...(work
      ? [
          { label: ui.featuredSpecs.source, value: work.source ?? '' },
          { label: ui.featuredSpecs.dimensions, value: work.dimensions ?? '' },
          { label: ui.featuredSpecs.year, value: String(work.year ?? '') },
        ].filter((r) => r.value)
      : []),
    ...(piece.specs ?? []),
  ];

  return (
    <div className="rise-in">
      {locales && <AvailableLocales locales={locales} />}
      {jsonLd && jsonLd.length > 0 && <JsonLd data={jsonLd} />}
      <div className="container-site pt-10 md:pt-12">
        {breadcrumb}

        <div className="mt-6 grid grid-cols-1 items-start gap-8 md:mt-8 md:grid-cols-2 md:gap-12">
          <PieceGallery title={piece.title} photo={piece.photo} gallery={piece.gallery} accent={accent} tone={tone} />

          <div>
            <h1 className="font-grotesk text-[clamp(28px,5vw,48px)] font-normal leading-[1.06] tracking-[-.02em]">
              {piece.title}
            </h1>
            {caption && <div className="mt-3 font-mono text-[11px] tracking-[.06em] text-muted">{caption}</div>}
            {piece.description && (
              <p className="mt-6 max-w-[520px] whitespace-pre-line text-[15px] leading-[1.75] text-body">{piece.description}</p>
            )}
            {piece.priceText && (
              <div className="mt-6 font-chakra text-[18px] font-semibold tracking-[.04em] text-ink">{piece.priceText}</div>
            )}
            {specRows.length > 0 && (
              <section className="mt-8">
                <h2 className="mb-2 font-mono text-[10px] font-normal uppercase tracking-[.16em] text-muted">{ui.specsTitle}</h2>
                <SpecRows rows={specRows} />
              </section>
            )}
            <div className="mt-8">
              <Link
                // A pre-encoded query: spaces as %20 (an object query would give "+"); both decode the same.
                href={{ pathname: '/contact', query: `piece=${encodeURIComponent(piece.title)}` }}
                className={`inline-block border-b-2 pb-1 font-chakra text-[12px] font-semibold uppercase tracking-[.16em] text-ink no-underline ${ACCENT_BORDER[accent]}`}
              >
                {t.contactCta} →
              </Link>
            </div>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="container-site pt-16 pb-4 md:pt-20">
          <h2 className={`mb-6 border-t border-ink/15 pt-4 font-mono text-[11px] font-normal tracking-[.14em] ${ACCENT_TEXT[accent]}`}>
            {category ? t.relatedLabel.category : t.relatedLabel.collection}
          </h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6">
            {related.map((p) => (
              <PieceTile key={p.id} piece={p} pathname={config.detailPath} accent={accent} tone={tone} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
