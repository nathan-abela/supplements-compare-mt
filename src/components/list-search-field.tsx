import { useRouter } from "@tanstack/react-router";

import { SearchField } from "#/components/search-field";
import { ALL_CATEGORIES } from "#/lib/search/list-search";

/** The search box of every page but the list. A search that starts here carries on in the list, across every category. */
export function ListSearchField(): React.ReactNode {
  const router = useRouter();
  return (
    <SearchField
      value=""
      onChange={(text) => {
        if (!text.trim()) return;
        void router.navigate({
          to: "/",
          search: { cat: ALL_CATEGORIES, q: text.trim() },
          state: { focusSearch: true },
        });
      }}
    />
  );
}
