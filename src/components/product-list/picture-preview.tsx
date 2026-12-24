import { PreviewCard } from "@base-ui/react/preview-card";

import { PackPicture } from "#/components/pack-picture";
import { ProductLink } from "#/components/product-link";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "#/components/ui/hover-card";
import type { Product } from "#/lib/catalogue";
import { thumbnailUrl } from "#/lib/images";

/** The side of the enlarged picture, in CSS pixels. */
const PREVIEW_SIZE = 240;
/** Long enough that a pointer crossing the picture on its way elsewhere opens nothing. */
const OPEN_DELAY_MS = 250;

const previews = PreviewCard.createHandle<Product>();

/** Whether a product has a shop's picture to enlarge. A drawn pack has nothing more to show. */
export function hasPreview(product: Product): boolean {
  return thumbnailUrl(product.imageUrl, PREVIEW_SIZE) !== null;
}

interface PicturePreviewTriggerProps {
  product: Product;
  /** The amount to open the product page with, see `amountValue`. */
  amount: number | undefined;
  children: React.ReactNode;
}

/**
 * Wraps a row's picture so that resting the pointer on it opens the enlarged
 * one. It links to the product page like the row does, and is left out of the
 * tab order and the accessibility tree, where the row's own link already is.
 */
export function PicturePreviewTrigger({
  product,
  amount,
  children,
}: PicturePreviewTriggerProps): React.ReactNode {
  return (
    <HoverCardTrigger
      handle={previews}
      payload={product}
      delay={OPEN_DELAY_MS}
      closeDelay={0}
      render={
        <ProductLink
          product={product}
          amount={amount}
          origin="list"
          tabIndex={-1}
          aria-hidden="true"
          className="relative z-1 block shrink-0 rounded-lg"
        />
      }
    >
      {children}
    </HoverCardTrigger>
  );
}

/**
 * The enlarged picture, one for the whole list. It opens away from the row, so
 * the name stays readable, and flips over when there is no room. The picture
 * is only requested when the card opens.
 */
export function PicturePreview(): React.ReactNode {
  return (
    <HoverCard handle={previews}>
      {({ payload }) =>
        payload && (
          <HoverCardContent side="left" align="start" sideOffset={8} className="w-auto p-0">
            <PackPicture key={payload.key} product={payload} size={PREVIEW_SIZE} />
          </HoverCardContent>
        )
      }
    </HoverCard>
  );
}
