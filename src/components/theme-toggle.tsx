import { IconMoon, IconSun } from "@tabler/icons-react";

import { Button } from "#/components/ui/button";
import { useTheme } from "#/hooks/use-theme";

export function ThemeToggle(): React.ReactNode {
  const [dark, setDark] = useTheme();
  return (
    <Button
      variant="ghost"
      size="icon-lg"
      className="max-md:size-11"
      aria-label={dark ? "Use light theme" : "Use dark theme"}
      onClick={() => setDark(!dark)}
    >
      {dark ? <IconSun /> : <IconMoon />}
    </Button>
  );
}
