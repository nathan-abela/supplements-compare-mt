import { ListSearchField } from "#/components/list-search-field";
import { SearchField } from "#/components/search-field";
import { Shell, useCategoryEntries } from "#/components/shell";
import { ShelfFooter } from "#/components/shelf-footer";
import type { Catalogue } from "#/lib/catalogue/catalogue";

interface TextPageProps {
  title: string;
  /** A line about the whole page, shown under its title, ex. when the text last changed. */
  note?: React.ReactNode;
  /** Left out while it loads. The page then has no counts in its nav and no footer, and its text is what gets prerendered. */
  catalogue?: Catalogue;
  children: React.ReactNode;
}

/**
 * A page of running text inside the shell, ex. the about and privacy pages.
 * Its sections follow each other down the page, a hairline between them.
 */
export function TextPage({ title, note, catalogue, children }: TextPageProps): React.ReactNode {
  const categories = useCategoryEntries(catalogue);
  return (
    <Shell
      categories={categories}
      current={null}
      search={catalogue ? <ListSearchField /> : <SearchField value="" />}
      footer={catalogue && <ShelfFooter catalogue={catalogue} />}
    >
      <article className="max-w-210 pt-6">
        <header className="pb-6">
          <h1 className="type-title">{title}</h1>
          {note && <p className="mt-0.5 text-muted-foreground">{note}</p>}
        </header>
        {children}
      </article>
    </Shell>
  );
}

interface TextSectionProps {
  title: string;
  children: React.ReactNode;
}

/**
 * One section of a text page. From 1280px its title stands in a column of its
 * own, level with the first line of the text. The text keeps to 544px, about
 * 75 characters a line.
 */
export function TextSection({ title, children }: TextSectionProps): React.ReactNode {
  return (
    <section className="grid gap-x-14 gap-y-2 border-t py-6 last:pb-0 xl:grid-cols-[15rem_minmax(0,34rem)] xl:items-baseline">
      <h2 className="type-prose font-bold">{title}</h2>
      <div className="flex max-w-136 flex-col gap-4 type-prose text-pretty">{children}</div>
    </section>
  );
}

/** A link inside running text. */
export function TextLink(props: React.ComponentProps<"a">): React.ReactNode {
  return (
    <a
      {...props}
      className="rounded-sm font-medium text-link outline-none focus-visible:ring-2 focus-visible:ring-ring"
    />
  );
}
