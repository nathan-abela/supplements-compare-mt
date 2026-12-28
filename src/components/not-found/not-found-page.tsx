import { ListSearchField } from "#/components/list-search-field";
import { Shell, useCategoryEntries } from "#/components/shell";
import { SiteFooter } from "#/components/site-footer";

import { RestDay } from "./rest-day";

/** Leaves out the catalogue, which is most of a page's weight, so the nav shows no counts. */
export function NotFoundPage(): React.ReactNode {
  const categories = useCategoryEntries();
  return (
    <Shell
      categories={categories}
      current={null}
      search={<ListSearchField />}
      footer={<SiteFooter />}
    >
      <RestDay />
    </Shell>
  );
}
