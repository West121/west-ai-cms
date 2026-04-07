import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  retries: 0,
  webServer: [
    {
      command: "pnpm --dir ../cms exec next dev --port 3000",
      url: "http://localhost:3000",
      reuseExistingServer: true,
      timeout: 120_000,
      env: {
        AUTH_SECRET: "playwright-auth-secret",
        PREVIEW_TOKEN_SECRET: "playwright-preview-secret",
        CMS_DEMO_MODE: "true",
        CMS_DEMO_EMAIL: "admin@acme.test",
        CMS_DEMO_WORKSPACE_SLUG: "acme",
        CMS_DEMO_WORKSPACE_ID: "workspace_acme",
        CMS_DEMO_WORKSPACE_NAME: "Acme Publishing"
      }
    },
    {
      command: "pnpm exec next dev --port 3001",
      url: "http://localhost:3001/en",
      reuseExistingServer: true,
      timeout: 120_000,
      env: {
        CMS_APP_URL: "http://localhost:3000",
        CMS_DEMO_MODE: "true"
      }
    }
  ],
  use: {
    baseURL: process.env.SITE_APP_URL ?? "http://localhost:3001",
    trace: "on-first-retry",
    screenshot: "only-on-failure"
  }
});
