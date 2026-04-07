import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  esbuild: {
    jsxInject: 'import React from "react"'
  },
  resolve: {
    alias: {
      "@west-ai-cms/sdk/client": path.resolve(__dirname, "../../packages/sdk/src/client.ts")
    }
  },
  test: {
    environment: "jsdom",
    globals: true,
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
    setupFiles: ["./vitest.setup.ts"]
  }
});
