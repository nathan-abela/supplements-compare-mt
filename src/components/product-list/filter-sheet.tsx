import { IconFilter2, IconX } from "@tabler/icons-react";
import { useEffect, useRef } from "react";

import { Button } from "#/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "#/components/ui/drawer";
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
      className="hidden h-9 px-3 md:max-pinned:inline-flex touch:h-11"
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

function ClearButton({ onClick }: { onClick: () => void }): React.ReactNode {
  return (
    <button
      type="button"
      className="h-11 rounded-sm px-2 font-medium text-link outline-none select-none focus-visible:ring-2 focus-visible:ring-ring"
      onClick={onClick}
    >
      Clear
    </button>
  );
}

function CloseLabel(): React.ReactNode {
  return (
    <>
      <IconX />
      <span className="sr-only">Close</span>
    </>
  );
}

const HEADER_CLASS = "h-14 shrink-0 flex-row items-center gap-1 border-b py-0 pr-1.5 pl-5";
const TITLE_CLASS = "flex-1 text-left type-name font-bold";
const BODY_CLASS =
  "min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 [scrollbar-width:thin]";
/**
 * How long a press on a close button is ignored after the drawer opens, in
 * milliseconds. The button lands where the pill was, so the second tap of a
 * double tap would close it again.
 */
const DOUBLE_TAP_MS = 600;
const FOOTER_CLASS = "border-t px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]";

/**
 * The filter groups on screens where the sidebar is not pinned: a drawer that
 * can be dragged down to close on a phone, a sheet on wider screens.
 */
export function FilterSheet({
  open,
  onOpenChange,
  side,
  count,
  onClear,
  doneLabel,
  children,
}: FilterSheetProps): React.ReactNode {
  const openedAt = useRef(0);
  useEffect(() => {
    if (open) openedAt.current = performance.now();
  }, [open]);

  if (side === "bottom") {
    return (
      <Drawer
        open={open}
        onOpenChange={(next, details) => {
          const isDoubleTap =
            details.reason === "close-press" &&
            performance.now() - openedAt.current < DOUBLE_TAP_MS;
          if (isDoubleTap) details.cancel();
          else onOpenChange(next);
        }}
      >
        <DrawerContent className="pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] text-base data-[swipe-axis=y]:[--drawer-content-max-height:calc(100dvh-3rem)]">
          <DrawerHeader className={HEADER_CLASS}>
            <DrawerTitle className={TITLE_CLASS}>Filters</DrawerTitle>
            {count > 0 && <ClearButton onClick={onClear} />}
            <DrawerClose render={<Button variant="ghost" size="icon" className="size-11" />}>
              <CloseLabel />
            </DrawerClose>
          </DrawerHeader>
          <div className={BODY_CLASS}>{children}</div>
          <DrawerFooter className={FOOTER_CLASS}>
            <DrawerClose render={<Button className="h-12 w-full text-base font-semibold" />}>
              {doneLabel}
            </DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        showCloseButton={false}
        className="gap-0 pl-[env(safe-area-inset-left)] type-body data-[side=left]:w-[calc(20rem+env(safe-area-inset-left))]"
      >
        <SheetHeader className={HEADER_CLASS}>
          <SheetTitle className={TITLE_CLASS}>Filters</SheetTitle>
          {count > 0 && <ClearButton onClick={onClear} />}
          <SheetClose render={<Button variant="ghost" size="icon" className="size-11" />}>
            <CloseLabel />
          </SheetClose>
        </SheetHeader>
        <div className={BODY_CLASS}>{children}</div>
        <SheetFooter className={FOOTER_CLASS}>
          <SheetClose render={<Button className="h-11 w-full type-body font-semibold" />}>
            {doneLabel}
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
