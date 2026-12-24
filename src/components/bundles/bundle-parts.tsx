import { Link } from "@tanstack/react-router";
import { cn } from "cn";

import { PackPicture } from "#/components/pack-picture";
import type { Pictured } from "#/components/pack-picture";
import type { PricedBundle } from "#/lib/bundles";
import { formatEuro } from "#/lib/money";
import type { Bundle } from "#/lib/offer-schema";

/** A link to a bundle's own page. */
export function BundleLink({
  bundle,
  ...props
}: { bundle: Bundle } & Omit<React.ComponentProps<"a">, "href">): React.ReactNode {
  return <Link {...props} to="/b/$id" params={{ id: bundle.id }} />;
}

interface BundlePictureProps {
  bundle: Bundle;
  /** The side of the square tile, in CSS pixels. */
  size: number;
  className?: string;
}

/** A bundle as something to draw: the shop's own picture of it, under the bundle's title. */
export function posterOf(bundle: Bundle): Pictured {
  return { imageUrl: bundle.imageUrl, brand: null, name: bundle.title, form: null };
}

/** The shop's own picture of a bundle, or a drawn box. */
export function BundlePicture({ bundle, size, className }: BundlePictureProps): React.ReactNode {
  return (
    <PackPicture
      product={posterOf(bundle)}
      size={size}
      dimmed={!bundle.inStock}
      className={className}
    />
  );
}

/**
 * A bundle's picture for a row. A shop's own picture is a poster that reads as
 * a blur at this size, so the first item the shop sells on its own stands in
 * for it.
 */
export function BundleThumb({
  priced,
  size,
}: {
  priced: PricedBundle;
  size: number;
}): React.ReactNode {
  const product = priced.lines.find((line) => line.product)?.product;
  if (!product) return <BundlePicture bundle={priced.bundle} size={size} />;
  return <PackPicture product={product} size={size} dimmed={!priced.bundle.inStock} />;
}

/**
 * What a bundle saves against its singles: the euro figure in green with the
 * percent under it. A bundle that costs more shows the difference in grey, and
 * one whose contents are not known shows a dash.
 */
export function Saving({ priced }: { priced: PricedBundle }): React.ReactNode {
  const { savingCents, savingPercent } = priced;
  if (savingCents === null || savingPercent === null) {
    return <span className="text-muted-foreground">-</span>;
  }
  const saves = savingCents > 0 && priced.bundle.inStock;
  return (
    <>
      <div className={cn("font-semibold", saves ? "text-good" : "text-muted-foreground")}>
        {savingCents < 0 && "+"}
        {formatEuro(Math.abs(savingCents))}
      </div>
      <div className={cn("type-meta", saves ? "text-good" : "text-muted-foreground")}>
        {savingPercent > 0 ? "-" : "+"}
        {Math.abs(savingPercent)}%
      </div>
    </>
  );
}
