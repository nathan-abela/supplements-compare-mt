import { defineConfig } from "vite-plus";

import { tanstackStart } from "@tanstack/react-start/plugin/vite";

import viteReact from "@vitejs/plugin-react";

const config = defineConfig({
  lint: {
    ignorePatterns: ["src/routeTree.gen.ts", "design/**"],
    options: { typeAware: true, typeCheck: true },
  },
  fmt: { ignorePatterns: ["src/routeTree.gen.ts", "design/**", "design.md"] },
  resolve: { tsconfigPaths: true },
  plugins: [tanstackStart(), viteReact()],
});

export default config;
