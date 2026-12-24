import { Link } from "@tanstack/react-router";

import { formatDate } from "#/lib/dates";

const REPOSITORY = "https://github.com/nathan-abela/supplements-compare-mt";
const LINK =
  "inline-flex h-11 items-center rounded-sm font-medium text-link outline-none focus-visible:ring-2 focus-visible:ring-ring";

interface SiteFooterProps {
  /** The day of the latest crawl, as an ISO date. */
  checkedAt: string;
}

/** The strip that ends a page. It fills its container, so it goes inside the page's own width limit. */
export function SiteFooter({ checkedAt }: SiteFooterProps): React.ReactNode {
  return (
    <footer className="mt-12 border-t">
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-6 max-md:flex-col max-md:items-start max-md:pt-4 max-md:pb-2">
        <p>Prices checked {formatDate(checkedAt)}</p>
        <nav
          aria-label="About this site"
          className="flex flex-wrap gap-x-6 max-md:flex-col max-md:items-start"
        >
          <Link to="/about" className={LINK}>
            How prices are compared
          </Link>
          <Link to="/privacy" className={LINK}>
            Privacy
          </Link>
          <a href={REPOSITORY} target="_blank" rel="noreferrer" className={LINK}>
            Source on GitHub
          </a>
          <a href={`${REPOSITORY}/issues/new`} target="_blank" rel="noreferrer" className={LINK}>
            Report a wrong price
          </a>
        </nav>
      </div>
      <p className="type-meta text-muted-foreground">
        Prices come from each shop's own site. This site is not affiliated with any of them.
      </p>
    </footer>
  );
}
