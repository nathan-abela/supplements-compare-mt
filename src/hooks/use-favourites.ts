import { useMemo, useSyncExternalStore } from "react";

const STORAGE_KEY = "favourites";
const NONE = "[]";

const listeners = new Set<() => void>();

/** Another tab's change arrives as a storage event, this tab's own through `listeners`. */
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function read(): string {
  return localStorage.getItem(STORAGE_KEY) ?? NONE;
}

/** The product keys in the saved text. Anything else that ended up there counts as none. */
function parse(saved: string): ReadonlySet<string> {
  try {
    const keys: unknown = JSON.parse(saved);
    return new Set(Array.isArray(keys) ? keys.filter((key) => typeof key === "string") : []);
  } catch {
    return new Set();
  }
}

/** The keys of the products saved in this browser. Empty on the server. */
export function useFavourites(): ReadonlySet<string> {
  const saved = useSyncExternalStore(subscribe, read, () => NONE);
  return useMemo(() => parse(saved), [saved]);
}

/** Saves a product, or takes it out when it is saved already. */
export function toggleFavourite(key: string): void {
  const keys = new Set(parse(read()));
  if (!keys.delete(key)) keys.add(key);
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...keys]));
  for (const listener of listeners) listener();
}
