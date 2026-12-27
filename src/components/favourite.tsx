import { IconHeart, IconHeartFilled } from "@tabler/icons-react";

import { Button } from "#/components/ui/button";
import { toggleFavourite, useFavourites } from "#/hooks/use-favourites";

/** Saves the product to this browser's favourites, or takes it out again. It sits on the corner of the product's picture. */
export function FavouriteButton({ productKey }: { productKey: string }): React.ReactNode {
  const isFavourite = useFavourites().has(productKey);
  return (
    <Button
      variant="ghost"
      aria-label="Favourite"
      aria-pressed={isFavourite}
      title={isFavourite ? "Remove from favourites" : "Add to favourites"}
      className="absolute top-1.5 right-1.5 size-9 rounded-full bg-background text-muted-foreground hover:bg-background hover:text-foreground aria-pressed:text-primary touch:size-11 [&_svg]:size-5"
      onClick={() => toggleFavourite(productKey)}
    >
      {isFavourite ? <IconHeartFilled /> : <IconHeart />}
    </Button>
  );
}

/** Puts a small heart on the corner of a favourite's picture. */
export function FavouriteMark({
  isFavourite,
  children,
}: {
  isFavourite: boolean;
  children: React.ReactNode;
}): React.ReactNode {
  if (!isFavourite) return children;
  return (
    <span className="relative block shrink-0">
      {children}
      <span className="pointer-events-none absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-background text-primary">
        <IconHeartFilled className="size-3.5" aria-hidden="true" />
        <span className="sr-only">Favourite</span>
      </span>
    </span>
  );
}
