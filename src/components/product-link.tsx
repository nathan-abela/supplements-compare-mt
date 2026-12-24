import { Link } from "@tanstack/react-router";

import type { Product } from "#/lib/catalogue";

interface ProductLinkProps extends Omit<React.ComponentProps<"a">, "href"> {
  product: Product;
  /** The amount to open the page with, see `amountValue`. */
  amount: number | undefined;
  /**
   * Where the link sits. From the list it marks the visit, so the page's back
   * link can return to the list as it was. From another product page it takes
   * that page's place in the history, so back still leads to the list.
   */
  origin: "list" | "product";
}

/** A link to a product's own page. */
export function ProductLink({
  product,
  amount,
  origin,
  ...props
}: ProductLinkProps): React.ReactNode {
  return (
    <Link
      {...props}
      to="/p/$key"
      params={{ key: product.key }}
      search={{ amount }}
      state={origin === "list" ? { fromList: true } : true}
      replace={origin === "product"}
    />
  );
}
