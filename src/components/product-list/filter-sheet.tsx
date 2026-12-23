import { IconFilter2, IconX } from "@tabler/icons-react";

import { Button } from "#/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "#/components/ui/sheet";

function Count({ count }: { count: number }): React.ReactNode {
  if (count === 0) return null;
  return (
    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 type-unit font-semibold text-primary-foreground">
      <span className="sr-only">in use: </span>
      {count}
    </span>
  );
}

interface FiltersButtonProps {
  /** How many filters are in force. */
  count: number;
  onClick: () => void;
}

/** The toolbar's button on screens where the sidebar is not pinned and a phone's pill is not used. */
export function FiltersButton({ count, onClick }: FiltersButtonProps): React.ReactNode {
  return (
    <Button
      variant="outline"
      className="hidden h-9 px-3 md:max-pinned:inline-flex"
      aria-haspopup="dialog"
      onClick={onClick}
    >
      <IconFilter2 data-icon="inline-start" />
      Filters
      <Count count={count} />
    </Button>
  );
}

/** The phone's pill, pinned above the home bar. */
export function FiltersPill({ count, onClick }: FiltersButtonProps): React.ReactNode {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-10 inline-flex h-12 -translate-x-1/2 items-center gap-2 rounded-full bg-foreground pr-5 pl-4.5 text-base font-semibold text-background shadow-float outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 md:hidden"
      onClick={onClick}
    >
      <IconFilter2 className="size-4.5" />
      Filters
      <Count count={count} />
    </button>
  );
}

interface FilterSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** From the bottom on a phone, from the left on wider screens. */
  side: "bottom" | "left";
  /** How many filters are in force. Clear shows from one. */
  count: number;
  onClear: () => void;
  /** The button that closes the sheet, ex. "Show 17 products". */
  doneLabel: string;
  children: React.ReactNode;
}

/** The filter groups in a sheet, for screens where the sidebar is not pinned. */
export function FilterSheet({
  open,
  onOpenChange,
  side,
  count,
  onClear,
  doneLabel,
  children,
}: FilterSheetProps): React.ReactNode {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={side}
        showCloseButton={false}
        className="gap-0 type-body data-[side=bottom]:max-h-[calc(100dvh-3rem)] data-[side=bottom]:rounded-t-xl data-[side=left]:w-80 max-md:text-base"
      >
        <SheetHeader className="h-14 shrink-0 flex-row items-center gap-1 border-b py-0 pr-1.5 pl-5">
          <SheetTitle className="flex-1 type-name font-bold">Filters</SheetTitle>
          {count > 0 && (
            <button
              type="button"
              className="h-11 rounded-sm px-2 font-medium text-link outline-none select-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={onClear}
            >
              Clear
            </button>
          )}
          <SheetClose render={<Button variant="ghost" size="icon" className="size-11" />}>
            <IconX />
            <span className="sr-only">Close</span>
          </SheetClose>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 [scrollbar-width:thin]">
          {children}
        </div>
        <SheetFooter className="border-t px-5 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <SheetClose
            render={
              <Button className="h-11 w-full type-body font-semibold max-md:h-12 max-md:text-base" />
            }
          >
            {doneLabel}
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
