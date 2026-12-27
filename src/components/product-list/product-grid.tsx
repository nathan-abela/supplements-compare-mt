import { cn } from "cn";
import { memo, useLayoutEffect, useState } from "react";

import { FavouriteMark } from "#/components/favourite";
import { PackPicture } from "#/components/pack-picture";
import { hasPreview, PicturePreviewTrigger, useCanHover } from "#/components/picture-preview";
import { ProductLink } from "#/components/product-link";
import { LowestTag, WasPrice } from "#/components/product-list/price-parts";
import { useVirtualRows } from "#/hooks/use-virtual-rows";
import { AMOUNT_PRESETS, formatAmount, makeUp } from "#/lib/products/amount";
import { amountValue } from "#/lib/search/list-search";
import { formatEuro } from "#/lib/money";
import { rowKey, shopsNote, sizeLabel, sizesNote } from "#/lib/products/product-list";
import type { ListRow } from "#/lib/products/product-list";
import { shopById } from "#/lib/model/shops";
import type { UnitFamily } from "#/lib/model/units";

const CARD_MIN_WIDTH = 354;
const CARD_HEIGHT = 124;
const GAP = 12;
/** From this price up, a card has no room for the struck price beside the new one, so only the tag shows. */
const LONG_PRICE_CENTS = 100_00;

interface ProductCardProps {
  row: ListRow;
  family: UnitFamily | null;
  amount: number;
  isLowest: boolean;
  isFavourite: boolean;
  /** Whether a pointer can rest on the picture, see `useCanHover`. */
  canHover: boolean;
}

const ProductCard = memo(function ProductCard({
  row,
  family,
  amount,
  isLowest,
  isFavourite,
  canHover,
}: ProductCardProps) {
  const { product, best, plan, unitCents } = row;
  const shop = shopById(best.shop).name;
  const out = !best.inStock;
  const size = sizeLabel(product);
  const sizes = sizesNote(row);
  const others = out ? null : shopsNote(row);
  const lead = plan ? formatEuro(plan.costCents) : family ? "-" : formatEuro(best.priceCents);
  const picture = (
    <FavouriteMark isFavourite={isFavourite}>
      <PackPicture product={product} size={84} dimmed={out} />
    </FavouriteMark>
  );

  return (
    <li>
      <ProductLink
        product={product}
        amount={amountValue(amount, family)}
        origin="list"
        title={product.name}
        className="flex h-31 items-center gap-3 rounded-xl border px-3 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      >
        {canHover && hasPreview(product) ? (
          <PicturePreviewTrigger
            picture={product}
            shownAt={84}
            render={<span className="shrink-0" />}
          >
            {picture}
          </PicturePreviewTrigger>
        ) : (
          picture
        )}
        <div className="min-w-0 flex-1 type-meta text-muted-foreground">
          <div className={cn("truncate type-name text-foreground", out && "text-muted-foreground")}>
            {product.name}
          </div>
          <div className="truncate">
            {product.brand}
            {product.brand && size && " · "}
            {size && <span className={cn(!out && "text-foreground")}>{size}</span>}
            {sizes && ` · ${sizes}`}
            {product.flavour && ` · ${product.flavour}`}
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate">
              {shop}
              {others && ` · ${others}`}
            </span>
            <strong
              className={cn(
                "type-lead text-foreground",
                (out || !plan) && family && "text-muted-foreground",
              )}
            >
              {lead}
            </strong>
          </div>
          <div className="flex h-5 items-center justify-between gap-2">
            {out ? (
              <span className="font-semibold">Out of stock</span>
            ) : isLowest && family ? (
              <LowestTag amountLabel={formatAmount(amount, family)} compact />
            ) : (
              <span />
            )}
            {plan && product.packSize && (
              <span className="whitespace-nowrap">
                {makeUp(plan, product.packSize, product.form)}
              </span>
            )}
          </div>
          <div className="flex h-5 items-center justify-between gap-2">
            <WasPrice price={best} compact={(best.compareAtCents ?? 0) >= LONG_PRICE_CENTS} />
            {family && (
              <span className="ml-auto whitespace-nowrap">
                {formatEuro(best.priceCents)}
                {unitCents !== null &&
                  ` · ${formatEuro(Math.round(unitCents))}/${AMOUNT_PRESETS[family].unitLabel}`}
              </span>
            )}
          </div>
        </div>
      </ProductLink>
    </li>
  );
});

interface ProductGridProps {
  rows: ListRow[];
  /** Null for a list that is not ranked by amount. Its pack price is then the lead figure. */
  family: UnitFamily | null;
  amount: number;
  /** Key of the product that carries the green tag, or null. */
  lowestKey: string | null;
  /** The rows that hold a favourite, by `rowKey`. */
  favourites: ReadonlySet<string>;
}

/**
 * The results as cards that fill the width, in the same order as the list.
 * Only the card rows near the viewport are rendered.
 */
export function ProductGrid({
  rows,
  family,
  amount,
  lowestKey,
  favourites,
}: ProductGridProps): React.ReactNode {
  const [columns, setColumns] = useState(1);
  const canHover = useCanHover();
  const lines = Math.ceil(rows.length / columns);
  const { ref, items, before, after } = useVirtualRows<HTMLUListElement>(lines, CARD_HEIGHT, GAP);

  useLayoutEffect(() => {
    const list = ref.current;
    if (!list) return;
    const fit = (width: number): void =>
      setColumns(Math.max(1, Math.floor((width + GAP) / (CARD_MIN_WIDTH + GAP))));
    fit(list.clientWidth);
    const observer = new ResizeObserver(([entry]) => fit(entry.contentRect.width));
    observer.observe(list);
    return () => observer.disconnect();
  }, [ref]);

  return (
    <>
      <ul
        ref={ref}
        className="grid gap-3"
        style={{
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          paddingTop: before,
          paddingBottom: after,
        }}
      >
        {items.flatMap(({ index }) =>
          rows
            .slice(index * columns, (index + 1) * columns)
            .map((row) => (
              <ProductCard
                key={row.product.key}
                row={row}
                family={family}
                amount={amount}
                isLowest={row.product.key === lowestKey}
                isFavourite={favourites.has(rowKey(row.product))}
                canHover={canHover}
              />
            )),
        )}
      </ul>
    </>
  );
}
