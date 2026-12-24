import { IconArrowUpRight } from "@tabler/icons-react";
import { cn } from "cn";

import { AmountControl } from "#/components/amount-control";
import { PackPicture } from "#/components/pack-picture";
import { WasPrice } from "#/components/product-list/price-parts";
import { ProductLink } from "#/components/product-link";
import { Button } from "#/components/ui/button";
import { AMOUNT_PRESETS, makeUp } from "#/lib/amount";
import type { Product } from "#/lib/catalogue";
import { amountValue } from "#/lib/list-search";
import { formatEuro } from "#/lib/money";
import { flavourNote, sizeLabel } from "#/lib/product-list";
import type { ShopRow, SizeRow } from "#/lib/product-page";
import { shopById } from "#/lib/shops";

function standing(product: Product, { price }: ShopRow): string {
  const stocked = product.shops.filter((shop) => shop.inStock).length;
  if (!price.inStock)
    return product.shops.length > 1 ? "Out of stock at every shop" : "Out of stock";
  return stocked > 1 ? `Cheapest of ${stocked} shops in stock` : "In stock";
}

interface ProductSummaryProps {
  product: Product;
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
  best,
  cheaper,
  presets,
  amount,
  onAmount,
}: ProductSummaryProps): React.ReactNode {
  const { packSize, form, flavours } = product;
  const { price, plan, unitCents } = best;
  const shop = shopById(price.shop).name;
  const size = sizeLabel(product);
  const flavour = flavourNote(product);

  return (
    <section className="flex gap-7 max-md:flex-col max-md:gap-5">
      <PackPicture
        product={product}
        size={200}
        dimmed={!price.inStock}
        className="rounded-xl max-md:self-center"
      />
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
          {flavours.length > 1 && (
            <p className="mt-1 type-meta text-pretty text-muted-foreground">
              {flavours.join("\u00a0· ")}
            </p>
          )}
        </div>

        {packSize && presets.length > 1 && (
          <AmountControl
            family={packSize.family}
            presets={presets}
            amount={amount}
            onAmount={onAmount}
          />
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
          {cheaper && packSize && (
            <p className="mt-1">
              <ProductLink
                product={cheaper.product}
                amount={amountValue(amount, packSize.family)}
                origin="product"
                className="rounded-sm font-medium text-link outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:-my-3 max-md:inline-block max-md:py-3"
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
          Open at {shop}
          <IconArrowUpRight data-icon="inline-end" />
        </Button>
      </div>
    </section>
  );
}
