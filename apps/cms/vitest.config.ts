import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  esbuild: {
    jsxInject: 'import React from "react"'
  },
  resolve: {
    alias: {
      "@west-ai-cms/ai/index": path.resolve(__dirname, "../../packages/ai/src/index.ts"),
      "@west-ai-cms/core/cms/service": path.resolve(
        __dirname,
        "../../packages/core/src/cms/service.ts"
      ),
      "@west-ai-cms/core/index": path.resolve(__dirname, "../../packages/core/src/index.ts")
    }
  },
  test: {
    environment: "jsdom",
    globals: true,
    include: [
      "tests/**/*.test.ts",
      "tests/**/*.test.tsx",
      "src/**/*.test.ts",
      "src/**/*.test.tsx"
    ],
    setupFiles: ["./vitest.setup.ts"]
  }
});
