import { defineConfig } from "vite-plus";

import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";

import viteReact from "@vitejs/plugin-react";

import { catalogue } from "./catalogue-plugin.ts";

const config = defineConfig({
  base: "/supplements-compare-mt/",
  lint: {
    ignorePatterns: ["src/routeTree.gen.ts", "design/**", "brand/video/**"],
    options: { typeAware: true, typeCheck: true },
  },
  fmt: { ignorePatterns: ["src/routeTree.gen.ts", "design/**", "design.md", "data/**"] },
  staged: { "*": "vp check --fix" },
  resolve: { tsconfigPaths: true },
  plugins: [
    tailwindcss(),
    tanstackStart({
      prerender: {
        enabled: true,
        crawlLinks: true,
        // The front page links to a few products. They are served by 404.html like every other one.
        filter: ({ path }) => !path.includes("/p/"),
      },
      spa: { enabled: true, maskPath: "/404", prerender: { outputPath: "/404.html" } },
    }),
    viteReact(),
    catalogue(),
  ],
});

export default config;
