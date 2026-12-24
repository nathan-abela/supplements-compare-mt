import { Link } from "@tanstack/react-router";

import { formatDate } from "#/lib/dates";

/** Where the code lives, and where a wrong price is reported. */
const REPOSITORY = "https://github.com/nathan-abela/supplements-compare-mt";
/** What every footer says about where its prices come from. */
export const DISCLAIMER =
  "Prices come from each shop's own site. This site is not affiliated with any of them.";
const LINK =
  "inline-flex h-11 items-center rounded-sm font-medium text-link outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The site's own pages and its repository, each link styled by the footer it sits in. */
export function AboutLinks({ className }: { className: string }): React.ReactNode {
  return (
    <>
      <Link to="/about" className={className}>
        How prices are compared
      </Link>
      <Link to="/privacy" className={className}>
        Privacy
      </Link>
      <a href={REPOSITORY} target="_blank" rel="noreferrer" className={className}>
        Source on GitHub
      </a>
      <a href={`${REPOSITORY}/issues/new`} target="_blank" rel="noreferrer" className={className}>
        Report a wrong price
      </a>
    </>
  );
}

interface SiteFooterProps {
  /** The day of the latest crawl, as an ISO date. */
  checkedAt: string;
}

/** The strip that ends a list. It fills its container, so it goes inside the page's own width limit. */
export function SiteFooter({ checkedAt }: SiteFooterProps): React.ReactNode {
  return (
    <footer className="mt-12 border-t">
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-6 max-md:flex-col max-md:items-start max-md:pt-4 max-md:pb-2">
        <p>Prices checked {formatDate(checkedAt)}</p>
        <nav
          aria-label="About this site"
          className="flex flex-wrap gap-x-6 max-md:flex-col max-md:items-start"
        >
          <AboutLinks className={LINK} />
        </nav>
      </div>
      <p className="type-meta text-muted-foreground">{DISCLAIMER}</p>
    </footer>
  );
}
