import { PreviewCard } from "@base-ui/react/preview-card";

import { PackPicture } from "#/components/pack-picture";
import type { Pictured } from "#/components/pack-picture";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "#/components/ui/hover-card";
import { useMediaQuery } from "#/hooks/use-media-query";
import { thumbnailUrl } from "#/lib/catalogue/images";

/** The side of the enlarged picture, in CSS pixels. */
const PREVIEW_SIZE = 240;
/** Long enough that a pointer crossing the picture on its way elsewhere opens nothing. */
const OPEN_DELAY_MS = 250;

interface Preview {
  picture: Pictured;
  /** The side of the small picture the pointer rests on, when it shows the same picture. */
  shownAt?: number;
}

const previews = PreviewCard.createHandle<Preview>();

/**
 * For a trigger that is a link to the page its row opens. The link is left out
 * of the tab order and the accessibility tree, where the row's own link
 * already is.
 */
export const PREVIEW_LINK = {
  tabIndex: -1,
  "aria-hidden": true,
  className: "relative z-1 block shrink-0 rounded-lg",
} as const;

/** Whether a pointer can rest on a picture. A touch screen gets no enlarged pictures. */
export function useCanHover(): boolean {
  return useMediaQuery("(hover: hover) and (pointer: fine)");
}

/** Whether there is a shop's picture to enlarge. A drawn pack has nothing more to show. */
export function hasPreview({ imageUrl }: Pick<Pictured, "imageUrl">): boolean {
  return thumbnailUrl(imageUrl, PREVIEW_SIZE) !== null;
}

interface PicturePreviewTriggerProps {
  /** What to enlarge. */
  picture: Pictured;
  /**
   * The side of the small picture inside, in CSS pixels. It stands in for the
   * enlarged one while that loads. Left out when the small picture shows
   * something else, ex. a bundle's first item for its poster.
   */
  shownAt?: number;
  /**
   * The element that carries the hover: a link with `PREVIEW_LINK` in a row,
   * or a plain element inside a card that is a link already.
   */
  render: React.ReactElement;
  children: React.ReactNode;
}

/** Starts loading the enlarged picture, so it is there when the card opens. */
function preload({ imageUrl }: Pictured): void {
  const src = thumbnailUrl(imageUrl, PREVIEW_SIZE);
  if (!src) return;
  const image = new Image();
  image.referrerPolicy = "no-referrer";
  image.src = src;
}

/** Wraps a small picture so that resting the pointer on it opens the enlarged one. */
export function PicturePreviewTrigger({
  picture,
  shownAt,
  render,
  children,
}: PicturePreviewTriggerProps): React.ReactNode {
  return (
    <HoverCardTrigger
      handle={previews}
      payload={{ picture, shownAt }}
      delay={OPEN_DELAY_MS}
      closeDelay={0}
      onPointerEnter={shownAt === undefined ? () => preload(picture) : undefined}
      render={render}
    >
      {children}
    </HoverCardTrigger>
  );
}

/**
 * The enlarged picture, one for the whole site, mounted by the shell. It
 * opens away from the name, so the name stays readable, and flips over when
 * there is no room. The small picture stands in for it until it arrives.
 * Where the small picture shows something else, the enlarged one starts
 * loading as the pointer arrives.
 */
export function PicturePreview(): React.ReactNode {
  const canHover = useCanHover();
  if (!canHover) return null;
  return (
    <HoverCard handle={previews}>
      {({ payload }) =>
        payload && (
          <HoverCardContent side="left" align="start" sideOffset={8} className="w-auto p-0">
            <PackPicture
              key={payload.picture.imageUrl}
              product={payload.picture}
              size={PREVIEW_SIZE}
              placeholderSize={payload.shownAt}
            />
          </HoverCardContent>
        )
      }
    </HoverCard>
  );
}
