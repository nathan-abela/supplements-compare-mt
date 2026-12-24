import { IconSearch } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import { InputGroup, InputGroupAddon, InputGroupInput } from "#/components/ui/input-group";

interface SearchFieldProps {
  /** The search text in the URL. */
  value: string;
  /**
   * Left out while the page is loading, which makes the field read-only.
   * `isPasted` tells text that arrived in one piece from text typed key by key.
   */
  onChange?: (value: string, isPasted: boolean) => void;
  /** The Enter key. */
  onSubmit?: () => void;
  /** Puts the cursor after the text on arrival, for a search that began on another page. */
  takesFocus?: boolean;
}

/**
 * The search box. What is typed is kept here and sent on at once, so the URL
 * never lags behind the keys. The URL is only read back while the box is not
 * in use, ex. after the search is cleared from the list.
 */
export function SearchField({
  value,
  onChange,
  onSubmit,
  takesFocus,
}: SearchFieldProps): React.ReactNode {
  const [text, setText] = useState(value);
  const input = useRef<HTMLInputElement>(null);
  const isPasting = useRef(false);
  useEffect(() => {
    if (document.activeElement !== input.current) setText(value);
  }, [value]);
  useEffect(() => {
    if (!takesFocus || !input.current) return;
    input.current.focus();
    input.current.setSelectionRange(input.current.value.length, input.current.value.length);
  }, [takesFocus]);

  return (
    <InputGroup className="h-11 max-w-130 border-transparent bg-muted md:h-10">
      <InputGroupAddon>
        <IconSearch />
      </InputGroupAddon>
      <InputGroupInput
        ref={input}
        type="search"
        aria-label="Search products"
        placeholder="Search products"
        className="type-input md:text-base"
        value={text}
        readOnly={!onChange}
        onPaste={() => {
          isPasting.current = true;
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") onSubmit?.();
        }}
        onChange={(event) => {
          setText(event.target.value);
          onChange?.(event.target.value, isPasting.current);
          isPasting.current = false;
        }}
      />
    </InputGroup>
  );
}
