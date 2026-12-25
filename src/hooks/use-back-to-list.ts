import { useRouter, useRouterState } from "@tanstack/react-router";

interface BackToList {
  /** Whether the visit began at a list, so going back returns to it as it was. */
  fromList: boolean;
  /** For a link to the list: goes back instead when the visit began there. */
  onClick: (event: React.MouseEvent) => void;
}

/** Makes a page's back link return to the list with its order, filters and place kept. */
export function useBackToList(): BackToList {
  const router = useRouter();
  const fromList = useRouterState({
    select: (state) => state.location.state.fromList ?? false,
  });
  return {
    fromList,
    onClick: (event) => {
      if (!fromList) return;
      event.preventDefault();
      router.history.back();
    },
  };
}
