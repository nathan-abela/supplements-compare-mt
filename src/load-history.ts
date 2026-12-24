import type { ShopHistory } from "#/lib/offer-schema";
import type { ShopId } from "#/lib/shops";

const HISTORIES = import.meta.glob<ShopHistory>("../data/history/*.json", { import: "default" });
const loaded = new Map<ShopId, Promise<ShopHistory>>();

/** One shop's price history. Fetched once per visit, and only for the shops a page asks for. */
export function loadHistory(shop: ShopId): Promise<ShopHistory> {
  const history = loaded.get(shop) ?? HISTORIES[`../data/history/${shop}.json`]();
  loaded.set(shop, history);
  return history;
}
