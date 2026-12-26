import { defineConfig } from "vite-plus";

import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";

import viteReact from "@vitejs/plugin-react";

import { catalogue } from "./catalogue-plugin.ts";

const config = defineConfig({
  base: "/supplements-compare-mt/",
  lint: {
    ignorePatterns: ["src/routeTree.gen.ts", "design/**"],
    options: { typeAware: true, typeCheck: true },
  },
  fmt: { ignorePatterns: ["src/routeTree.gen.ts", "design/**", "design.md", "data/**"] },
  staged: { "*": "vp check --fix" },
  resolve: { tsconfigPaths: true },
  plugins: [
    tailwindcss(),
    tanstackStart({
      prerender: { enabled: true, crawlLinks: true },
      spa: { enabled: true, maskPath: "/404", prerender: { outputPath: "/404.html" } },
    }),
    viteReact(),
    catalogue(),
  ],
});

export default config;
