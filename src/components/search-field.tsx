import { IconSearch, IconX } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "#/components/ui/input-group";

interface SearchFieldProps {
  /** The search text in the URL. */
  value: string;
  /** What the box searches, as its name and placeholder. */
  label?: string;
  /**
   * Left out until a search can be carried out, which makes the field read-only.
   * `isPasted` tells text that arrived in one piece from text typed key by key.
   */
  onChange?: (value: string, isPasted: boolean) => void;
  /** The Enter key. */
  onSubmit?: () => void;
  /** Whether the box has the cursor, each time that changes. */
  onFocusChange?: (isFocused: boolean) => void;
  /** Puts the cursor after the text on arrival, for a search that began on another page. */
  takesFocus?: boolean;
}

/**
 * The search box. What is typed is kept here and sent on at once, so the URL
 * never lags behind the keys. A URL value the box did not send itself is read
 * back, ex. after going back or clearing the search from the list.
 */
export function SearchField({
  value,
  label = "Search products",
  onChange,
  onSubmit,
  onFocusChange,
  takesFocus,
}: SearchFieldProps): React.ReactNode {
  const [text, setText] = useState(value);
  const input = useRef<HTMLInputElement>(null);
  const isPasting = useRef(false);
  /** What was sent and has not come back as the URL's value yet, oldest first. */
  const sent = useRef<string[]>([]);
  useEffect(() => {
    const echo = sent.current.indexOf(value);
    sent.current = sent.current.slice(echo + 1);
    if (echo === -1) setText(value);
  }, [value]);
  const send = (next: string, isPasted: boolean): void => {
    setText(next);
    const query = next.trim();
    if (query !== (sent.current.at(-1) ?? value)) sent.current.push(query);
    onChange?.(next, isPasted);
  };
  useEffect(() => {
    if (!takesFocus || !input.current) return;
    input.current.focus();
    input.current.setSelectionRange(input.current.value.length, input.current.value.length);
  }, [takesFocus]);

  return (
    <InputGroup className="h-10 max-w-130 border-transparent bg-muted">
      <InputGroupAddon>
        <IconSearch />
      </InputGroupAddon>
      <InputGroupInput
        ref={input}
        type="search"
        aria-label={label}
        placeholder={label}
        className="type-input md:text-base [&::-webkit-search-cancel-button]:hidden"
        enterKeyHint="search"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        value={text}
        readOnly={!onChange}
        onFocus={() => onFocusChange?.(true)}
        onBlur={(event) => {
          // A box the page takes away loses the cursor too, which is not the visitor leaving it.
          if (event.currentTarget.checkVisibility()) onFocusChange?.(false);
        }}
        onPaste={() => {
          isPasting.current = true;
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          onSubmit?.();
          // Puts the on-screen keyboard away, which covers the results.
          if (matchMedia("(pointer: coarse)").matches) event.currentTarget.blur();
        }}
        onChange={(event) => {
          send(event.target.value, isPasting.current);
          isPasting.current = false;
        }}
      />
      {text && onChange && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-sm"
            aria-label="Clear search"
            className="touch:h-10 touch:w-11"
            onClick={() => {
              send("", false);
              input.current?.focus();
            }}
          >
            <IconX />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}
