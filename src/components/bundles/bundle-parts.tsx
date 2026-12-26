import { Link } from "@tanstack/react-router";
import { cn } from "cn";

import { PackPicture } from "#/components/pack-picture";
import type { Pictured } from "#/components/pack-picture";
import type { PricedBundle } from "#/lib/bundles/bundles";
import { formatEuro } from "#/lib/money";
import type { Bundle } from "#/lib/model/offer-schema";

interface BundleLinkProps extends Omit<React.ComponentProps<"a">, "href"> {
  bundle: Bundle;
  /** Whether it sits in the bundles list, which the page's back link then returns to as it was. */
  fromList: boolean;
}

/** A link to a bundle's own page. */
export function BundleLink({ bundle, fromList, ...props }: BundleLinkProps): React.ReactNode {
  return <Link {...props} to="/b/$id" params={{ id: bundle.id }} state={{ fromList }} />;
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

interface SavingProps {
  priced: PricedBundle;
  /** Puts "Save" before the figure, for a place without a header that says so. */
  labelled?: boolean;
}

/**
 * What a bundle saves against its singles: the euro figure in green with the
 * percent under it. A bundle that costs more shows the difference in grey, and
 * one whose contents are not known shows a dash.
 */
export function Saving({ priced, labelled }: SavingProps): React.ReactNode {
  const { savingCents, savingPercent } = priced;
  if (savingCents === null || savingPercent === null) {
    return <span className="text-muted-foreground">-</span>;
  }
  const saves = savingCents > 0 && priced.bundle.inStock;
  return (
    <>
      <div className={cn("font-semibold", saves ? "text-good" : "text-muted-foreground")}>
        {savingCents < 0 ? "+" : labelled && "Save "}
        {formatEuro(Math.abs(savingCents))}
      </div>
      <div className={cn("type-meta", saves ? "text-good" : "text-muted-foreground")}>
        {savingPercent > 0 ? "-" : "+"}
        {Math.abs(savingPercent)}%
      </div>
    </>
  );
}
