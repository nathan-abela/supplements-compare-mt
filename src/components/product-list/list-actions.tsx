/**
 * A list's Filters button and sort menu, side by side. On a phone they are a row
 * that sticks under the top bar for as long as the element around it is on screen.
 */
export function ListActions({ children }: { children: React.ReactNode }): React.ReactNode {
  return (
    <div className="flex items-center gap-3 max-md:sticky max-md:top-15 max-md:z-10 max-md:-mx-4 max-md:-mb-px max-md:border-b max-md:bg-background max-md:px-4 max-md:py-2">
      {children}
    </div>
  );
}
