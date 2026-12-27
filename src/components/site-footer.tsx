import { Link } from "@tanstack/react-router";

/** Where the code lives, and where a wrong price is reported. */
const REPOSITORY = "https://github.com/nathan-abela/supplements-compare-mt";
/** What every footer says about where its prices come from. */
export const DISCLAIMER = "Prices come from each shop's own site. Not affiliated with any shop.";
const LINK =
  "flex h-11 items-center rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring";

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
      <a href={`${REPOSITORY}/issues/new`} target="_blank" rel="noreferrer" className={className}>
        Report a wrong price
      </a>
      <a href={REPOSITORY} target="_blank" rel="noreferrer" className={className}>
        GitHub
      </a>
    </>
  );
}

/** The compact footer, for a page that is scanned and not read to its end. It goes in the shell's `footer`. */
export function SiteFooter(): React.ReactNode {
  return (
    <footer className="flex flex-wrap items-center gap-x-10 border-t px-4 max-md:flex-col-reverse max-md:items-stretch max-md:gap-y-2 max-md:pt-4 max-md:pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:px-8 md:py-1.5">
      <p className="type-meta text-muted-foreground">{DISCLAIMER}</p>
      <nav
        aria-label="About this site"
        className="flex flex-wrap gap-x-6 max-md:grid max-md:grid-cols-2 max-md:gap-x-4 md:ml-auto"
      >
        <AboutLinks className={LINK} />
      </nav>
    </footer>
  );
}
