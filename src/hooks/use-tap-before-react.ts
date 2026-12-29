import { useEffect, useState } from "react";

import { useIsClient } from "#/hooks/use-is-client";

declare global {
  interface Window {
    /** Set by `TAP_BEFORE_REACT_SCRIPT`. Stops listening and gives the label of the control last tapped. */
    takeTapBeforeReact?: () => string | undefined;
  }
}

/**
 * Remembers the last control tapped in the prerendered page, which shows its
 * buttons before React runs. Links are left out, since they already work.
 */
export const TAP_BEFORE_REACT_SCRIPT = `(()=>{let l;const f=e=>{const c=e.target.closest?.("a,button,input");if(c&&c.tagName!=="A")l=c.getAttribute("aria-label")||c.textContent};addEventListener("click",f,true);window.takeTapBeforeReact=()=>{removeEventListener("click",f,true);window.takeTapBeforeReact=undefined;return l}})()`;

/**
 * Carries out the tap made before React ran, on the control with the same label.
 * React first takes over the prerendered page and then replaces it with a copy
 * of its own. Only the copy acts, since a menu opened before it would be lost.
 */
export function useTapBeforeReact(): void {
  const isClient = useIsClient();
  const [isPrerendered] = useState(!isClient);
  useEffect(() => {
    if (isPrerendered) return;
    const label = window.takeTapBeforeReact?.();
    if (!label) return;
    const control = [...document.querySelectorAll<HTMLElement>("button, input")].find(
      (candidate) =>
        (candidate.getAttribute("aria-label") || candidate.textContent) === label &&
        candidate.checkVisibility(),
    );
    if (control instanceof HTMLInputElement) control.focus();
    else control?.click();
  }, [isPrerendered]);
}
