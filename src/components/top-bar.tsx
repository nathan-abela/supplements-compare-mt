import { Link } from "@tanstack/react-router";

import { Logo } from "#/components/logo";
import { ThemeToggle } from "#/components/theme-toggle";

/**
 * The bar across the top of every screen. The search field goes in as its child, with
 * the theme toggle right after it. Its bottom line is a shadow and
 * not a border, so the bar keeps an even inner height and what it centres lands on whole pixels. The line spans
 * the screen, and what the bar holds stays inside the page's frame.
 */
export function TopBar({ children }: { children: React.ReactNode }): React.ReactNode {
  return (
    <header className="sticky top-0 z-10 bg-background shadow-[inset_0_-1px_var(--border)]">
      <div className="mx-auto flex h-15 max-w-frame items-center gap-3 pr-2 md:h-14 md:pr-6 ultra:max-w-frame-ultra wide:max-w-frame-wide">
        <Link
          to="/"
          className="flex h-11 shrink-0 items-center gap-2.5 pl-4 type-wordmark max-md:-mr-2 max-md:pr-2 pinned:w-66 pinned:pl-5"
        >
          <Logo />
          <span className="max-md:sr-only">
            Supplement Prices <span className="font-normal">Malta</span>
          </span>
        </Link>
        <div className="w-full max-w-130 min-w-0 pinned:ml-5">{children}</div>
        <ThemeToggle />
      </div>
    </header>
  );
}
