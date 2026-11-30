interface Props {
  description?: string | null;
  price?: string | null;
}

/** Under a piece's title on its tile: a short description, held to two lines, and the price. */
export default function PieceMeta({ description, price }: Props) {
  if (!description && !price) return null;
  return (
    <div className="mt-1.5">
      {description && <p className="line-clamp-2 text-[12.5px] leading-[1.55] text-[#5A5C56]">{description}</p>}
      {price && <div className="mt-1.5 font-chakra text-[13px] font-semibold tracking-[.04em] text-ink">{price}</div>}
    </div>
  );
}
