import { useMemo } from "react";

import { ListSearchField } from "#/components/list-search-field";
import { SearchField } from "#/components/search-field";
import { categoryEntries, Shell } from "#/components/shell";
import { ShelfFooter } from "#/components/shelf-footer";
import type { Catalogue } from "#/lib/catalogue";

interface TextPageProps {
  title: string;
  /** Left out while it loads. The page then has no counts in its nav and no footer, and its text is what gets prerendered. */
  catalogue?: Catalogue;
  children: React.ReactNode;
}

/**
 * A page of running text inside the shell, ex. the about and privacy pages.
 * Its sections stand side by side once the main column has room for two or three.
 */
export function TextPage({ title, catalogue, children }: TextPageProps): React.ReactNode {
  const categories = useMemo(() => categoryEntries(catalogue), [catalogue]);
  return (
    <Shell
      categories={categories}
      current={null}
      search={catalogue ? <ListSearchField /> : <SearchField value="" />}
      footer={catalogue && <ShelfFooter catalogue={catalogue} />}
    >
      <article className="flex flex-col gap-8 pt-6">
        <h1 className="type-title">{title}</h1>
        <div className="grid gap-x-14 gap-y-8 min-[1400px]:grid-cols-2 ultra:grid-cols-3">
          {children}
        </div>
      </article>
    </Shell>
  );
}

interface TextSectionProps {
  title: string;
  children: React.ReactNode;
}

export function TextSection({ title, children }: TextSectionProps): React.ReactNode {
  return (
    <section className="flex max-w-[68ch] flex-col gap-2">
      <h2 className="type-name font-bold">{title}</h2>
      {children}
    </section>
  );
}
