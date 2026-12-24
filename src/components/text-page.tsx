import { useMemo } from "react";

import { ListSearchField } from "#/components/list-search-field";
import { SearchField } from "#/components/search-field";
import { categoryEntries, Shell } from "#/components/shell";
import { SiteFooter } from "#/components/site-footer";
import type { Catalogue } from "#/lib/catalogue";

interface TextPageProps {
  title: string;
  /** Left out while it loads. The page then has no counts in its nav and no footer, and its text is what gets prerendered. */
  catalogue?: Catalogue;
  children: React.ReactNode;
}

/** A page of running text inside the shell, ex. the about and privacy pages. */
export function TextPage({ title, catalogue, children }: TextPageProps): React.ReactNode {
  const categories = useMemo(() => categoryEntries(catalogue), [catalogue]);
  return (
    <Shell
      categories={categories}
      current={null}
      search={catalogue ? <ListSearchField /> : <SearchField value="" />}
    >
      <div className="max-w-190 pt-6">
        <article className="flex max-w-[68ch] flex-col gap-8">
          <h1 className="type-title">{title}</h1>
          {children}
        </article>
        {catalogue && <SiteFooter checkedAt={catalogue.checkedAt} />}
      </div>
    </Shell>
  );
}

interface TextSectionProps {
  title: string;
  children: React.ReactNode;
}

export function TextSection({ title, children }: TextSectionProps): React.ReactNode {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="type-name font-bold">{title}</h2>
      {children}
    </section>
  );
}
