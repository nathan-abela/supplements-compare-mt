import { HeadContent, Scripts, createRootRoute } from "@tanstack/react-router";

import { NotFound } from "#/components/not-found";
import { THEME_SCRIPT } from "#/hooks/use-theme";
import { pageMeta, SITE_DESCRIPTION, siteMeta } from "#/lib/site";

import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
      },
      {
        name: "theme-color",
        content: "#ffffff",
      },
      {
        name: "robots",
        content: "noindex, nofollow",
      },
      ...pageMeta({ description: SITE_DESCRIPTION }),
      ...siteMeta(),
    ],
    links: [
      {
        rel: "icon",
        type: "image/png",
        sizes: "48x48",
        href: `${import.meta.env.BASE_URL}favicon.png`,
      },
      {
        rel: "icon",
        type: "image/svg+xml",
        href: `${import.meta.env.BASE_URL}favicon.svg`,
      },
      {
        rel: "apple-touch-icon",
        href: `${import.meta.env.BASE_URL}apple-touch-icon.png`,
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  shellComponent: RootDocument,
  notFoundComponent: NotFound,
});

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {children}

        <Scripts />
      </body>
    </html>
  );
}
