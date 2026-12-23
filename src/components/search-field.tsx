import { IconSearch } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import { InputGroup, InputGroupAddon, InputGroupInput } from "#/components/ui/input-group";

interface SearchFieldProps {
  /** The search text in the URL. */
  value: string;
  /** Left out while the page is loading, which makes the field read-only. */
  onChange?: (value: string) => void;
}

/**
 * The search box. What is typed is kept here and sent on at once, so the URL
 * never lags behind the keys. The URL is only read back while the box is not
 * in use, ex. after the search is cleared from the list.
 */
export function SearchField({ value, onChange }: SearchFieldProps): React.ReactNode {
  const [text, setText] = useState(value);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (document.activeElement !== input.current) setText(value);
  }, [value]);

  return (
    <InputGroup className="h-10 max-w-130 border-transparent bg-muted">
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
        onChange={(event) => {
          setText(event.target.value);
          onChange?.(event.target.value);
        }}
      />
    </InputGroup>
  );
}
