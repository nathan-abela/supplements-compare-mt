import { Link } from "@tanstack/react-router";

import { ThemeToggle } from "#/components/theme-toggle";

function Mark(): React.ReactNode {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="size-5 shrink-0">
      <rect x="3" y="2" width="14" height="4.5" rx="1.2" className="fill-foreground" />
      <rect x="4" y="6.5" width="12" height="11.5" rx="2" className="fill-primary" />
      <rect x="4" y="10" width="12" height="4" className="fill-primary-foreground" />
    </svg>
  );
}

/** The bar across the top of every screen. The search field goes in as its child. */
export function TopBar({ children }: { children: React.ReactNode }): React.ReactNode {
  return (
    <header className="sticky top-0 z-10 flex h-13 items-center gap-3 border-b bg-background pr-2 md:h-14 md:pr-6">
      <Link
        to="/"
        className="flex h-11 shrink-0 items-center gap-2.5 pl-4 type-wordmark max-md:-mr-2 max-md:pr-2 pinned:w-66 pinned:pl-5"
      >
        <Mark />
        <span className="max-md:sr-only">
          Supplement Prices <span className="font-normal text-muted-foreground">Malta</span>
        </span>
      </Link>
      <div className="min-w-0 flex-1 pinned:pl-5">{children}</div>
      <ThemeToggle />
    </header>
  );
}
