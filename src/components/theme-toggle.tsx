import { IconMoon, IconSun } from "@tabler/icons-react";

import { Button } from "#/components/ui/button";
import { useTheme } from "#/hooks/use-theme";

export function ThemeToggle(): React.ReactNode {
  const [dark, setDark] = useTheme();
  return (
    <Button
      variant="ghost"
      size="icon-lg"
      className="touch:size-11"
      aria-label="Switch theme"
      onClick={() => setDark(!dark)}
    >
      {/* CSS picks the icon, since the prerendered page does not know the theme. */}
      <IconMoon className="dark:hidden" />
      <IconSun className="hidden dark:block" />
    </Button>
  );
}
