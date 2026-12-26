import { cn } from "cn";
import { useState } from "react";

import { AmountControl } from "#/components/amount-control";
import { PackPicture } from "#/components/pack-picture";
import { PictureZoom } from "#/components/picture-zoom";
import { WasPrice } from "#/components/product-list/price-parts";
import { ProductLink } from "#/components/product-link";
import { Button } from "#/components/ui/button";
import { AMOUNT_PRESETS, makeUp } from "#/lib/products/amount";
import type { Product } from "#/lib/catalogue/catalogue";
import { amountValue } from "#/lib/search/list-search";
import { formatEuro } from "#/lib/money";
import { flavourNote, sizeLabel } from "#/lib/products/product-list";
import type { ShopRow, SizeRow } from "#/lib/products/product-page";
import { shopById } from "#/lib/model/shops";

function standing(product: Product, { price }: ShopRow): string {
  const stocked = product.shops.filter((shop) => shop.inStock).length;
  if (!price.inStock)
    return product.shops.length > 1 ? "Out of stock at every shop" : "Out of stock";
  return stocked > 1 ? `Cheapest of ${stocked} shops in stock` : "In stock";
}

/** The side of the product's picture and of one flavour's picture under it, in CSS pixels. */
const PICTURE_SIZE = 200;
const FLAVOUR_SIZE = 36;

interface FlavourPicturesProps {
  product: Product;
  pictures: Record<string, string>;
  /** The flavour the large picture shows, if one is picked. */
  picked: string | null;
  onPick: (flavour: string | null) => void;
  /** Shows a flavour in the large picture while the pointer rests on it. */
  onPeek: (flavour: string | null) => void;
}

/** One small picture per flavour. Picking one shows it in the product's large picture. */
function FlavourPictures({
  product,
  pictures,
  picked,
  onPick,
  onPeek,
}: FlavourPicturesProps): React.ReactNode {
  return (
    <ul
      aria-label="Flavours"
      className="flex flex-wrap gap-1 max-md:max-w-full max-md:flex-nowrap max-md:overflow-x-auto max-md:p-0.5"
    >
      {product.flavours
        .filter((flavour) => pictures[flavour])
        .map((flavour) => (
          <li key={flavour}>
            <button
              type="button"
              title={flavour}
              aria-label={flavour}
              aria-pressed={picked === flavour}
              onClick={() => onPick(picked === flavour ? null : flavour)}
              onPointerEnter={(event) => event.pointerType === "mouse" && onPeek(flavour)}
              onPointerLeave={() => onPeek(null)}
              className="block shrink-0 cursor-pointer rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-foreground"
            >
              <PackPicture
                product={{ ...product, imageUrl: pictures[flavour] }}
                size={FLAVOUR_SIZE}
                className="rounded-md touch:size-11!"
              />
            </button>
          </li>
        ))}
    </ul>
  );
}

interface FlavoursProps {
  /** What the flavours have in common, when it needs saying. */
  label?: string;
  names: string[];
  /** The flavour the large picture shows, if any. */
  shown: string | null;
}

function Flavours({ label, names, shown }: FlavoursProps): React.ReactNode {
  return (
    <p className="type-meta text-pretty text-muted-foreground">
      {label && `${label} `}
      {names.map((name, index) => (
        <span key={name}>
          {index > 0 && "\u00a0· "}
          <span className={cn(name === shown && "font-semibold text-foreground")}>{name}</span>
        </span>
      ))}
    </p>
  );
}

interface ProductSummaryProps {
  product: Product;
  /** A picture per flavour. Null when the product has none. */
  pictures: Record<string, string> | null;
  /** The cheapest shop's row, which the verdict is about. */
  best: ShopRow;
  /** Another size of the product that reaches the amount for less, if there is one. */
  cheaper: SizeRow | null;
  /** The amounts worth offering for this product. */
  presets: readonly number[];
  amount: number;
  onAmount: (amount: number) => void;
}

/** What the product is and what it costs today: picture, name, amount control, verdict and the way out. */
export function ProductSummary({
  product,
  pictures,
  best,
  cheaper,
  presets,
  amount,
  onAmount,
}: ProductSummaryProps): React.ReactNode {
  const { packSize, form, flavours, soldOutFlavours = [] } = product;
  const isSoldOut = !best.price.inStock;
  const buyable = isSoldOut ? flavours : flavours.filter((name) => !soldOutFlavours.includes(name));
  const { price, plan, unitCents } = best;
  const shop = shopById(price.shop).name;
  const size = sizeLabel(product);
  const flavour = flavourNote(product);
  const [picked, setPicked] = useState<string | null>(null);
  const [peeked, setPeeked] = useState<string | null>(null);
  const shown = peeked ?? picked;
  const picture = shown && pictures?.[shown] ? { ...product, imageUrl: pictures[shown] } : product;

  return (
    <section className="flex min-w-0 gap-7 max-md:flex-col max-md:gap-5">
      <div className="flex w-50 shrink-0 flex-col gap-2 max-md:w-full max-md:items-center">
        <PictureZoom picture={picture} shownAt={PICTURE_SIZE} className="rounded-xl">
          <PackPicture
            key={picture.imageUrl}
            product={picture}
            size={PICTURE_SIZE}
            placeholderSize={shown ? FLAVOUR_SIZE : undefined}
            dimmed={!price.inStock}
            className="rounded-xl"
          />
        </PictureZoom>
        {pictures && (
          <FlavourPictures
            product={product}
            pictures={pictures}
            picked={picked}
            onPick={setPicked}
            onPeek={setPeeked}
          />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-4">
        <div>
          {product.brand && <p className="text-muted-foreground">{product.brand}</p>}
          <h1 className="type-title text-balance">{product.name}</h1>
          {(size ?? flavour) && (
            <p className="mt-0.5 text-muted-foreground">
              {size && <span className="font-semibold text-foreground">{size}</span>}
              {size && flavour && " · "}
              {flavour}
            </p>
          )}
        </div>

        {packSize && presets.length > 1 && (
          <div className="@container w-full">
            <AmountControl
              family={packSize.family}
              presets={presets}
              amount={amount}
              onAmount={onAmount}
            />
          </div>
        )}

        <div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <p className={cn("type-verdict", !price.inStock && "text-muted-foreground")}>
              {formatEuro(best.costCents)}
            </p>
            <div>
              <p className="type-name font-semibold">
                {plan && packSize ? `${makeUp(plan, packSize, form)} at ${shop}` : `at ${shop}`}
              </p>
              <p className="type-meta text-muted-foreground">{standing(product, best)}</p>
            </div>
          </div>
          {packSize && (
            <p className="mt-2 flex flex-wrap items-center gap-x-2 text-muted-foreground">
              {formatEuro(price.priceCents)} each
              {unitCents !== null &&
                ` · ${formatEuro(Math.round(unitCents))}/${AMOUNT_PRESETS[packSize.family].unitLabel}`}
              <WasPrice price={price} />
            </p>
          )}
          {!packSize && (
            <p className="mt-2 empty:hidden">
              <WasPrice price={price} />
            </p>
          )}
          {cheaper && packSize && (
            <p className="mt-1">
              <ProductLink
                product={cheaper.product}
                amount={amountValue(amount, packSize.family)}
                origin="product"
                className="rounded-sm font-medium text-link outline-none focus-visible:ring-2 focus-visible:ring-ring touch:-my-3 touch:inline-block touch:py-3"
              >
                {formatEuro(cheaper.costCents)} as{" "}
                {cheaper.plan && cheaper.product.packSize
                  ? makeUp(cheaper.plan, cheaper.product.packSize, cheaper.product.form)
                  : sizeLabel(cheaper.product)}
              </ProductLink>
            </p>
          )}
        </div>

        <Button
          className="h-11 gap-2 px-5 type-name font-semibold max-md:h-12 max-md:w-full"
          nativeButton={false}
          render={<a href={price.url} target="_blank" rel="noreferrer" />}
        >
          View at {shop}
        </Button>

        {flavours.length > 1 && buyable.length > 0 && <Flavours names={buyable} shown={shown} />}
        {!isSoldOut && soldOutFlavours.length > 0 && (
          <Flavours label="Out of stock:" names={soldOutFlavours} shown={shown} />
        )}
      </div>
    </section>
  );
}
