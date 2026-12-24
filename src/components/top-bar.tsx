import { Link } from "@tanstack/react-router";

import { Logo } from "#/components/logo";
import { ThemeToggle } from "#/components/theme-toggle";

/**
 * The bar across the top of every screen. The search field goes in as its child. Its bottom line is a shadow and
 * not a border, so the bar keeps an even inner height and what it centres lands on whole pixels.
 */
export function TopBar({ children }: { children: React.ReactNode }): React.ReactNode {
  return (
    <header className="sticky top-0 z-10 flex h-13 items-center gap-3 bg-background pr-2 shadow-[inset_0_-1px_var(--border)] md:h-14 md:pr-6">
      <Link
        to="/"
        className="flex h-11 shrink-0 items-center gap-2.5 pl-4 type-wordmark max-md:-mr-2 max-md:pr-2 pinned:w-66 pinned:pl-5"
      >
        <Logo />
        <span className="max-md:sr-only">
          Supplement Prices <span className="font-normal">Malta</span>
        </span>
      </Link>
      <div className="min-w-0 flex-1 pinned:pl-5">{children}</div>
      <ThemeToggle />
    </header>
  );
}
