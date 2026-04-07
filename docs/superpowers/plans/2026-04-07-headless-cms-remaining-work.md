# Headless CMS Remaining Work

> **Status:** completed on 2026-04-07. This file is retained as a closeout record.

**Goal:** Close the remaining site-preview/E2E gap and confirm the full verification matrix is green.

**Current Status**

- Implemented: auth/session, workspace context, media storage adapter, webhook delivery, queue primitives, preview token helpers, structured entry editing, AI audit logging, CMS E2E coverage, site preview-link rendering, and local multi-origin Playwright config.
- Remaining: none for the currently scoped platform build.

## Closeout Notes

- Resolved site preview rendering by exposing a public preview-link endpoint for consumer pages instead of calling an authenticated admin route from the site app.
- Normalized seeded in-memory and Prisma entry IDs to deterministic values used across fallback content, preview URLs, and tests.
- Added `allowedDevOrigins` to both Next.js apps so local Playwright runs do not depend on implicit warning-mode cross-origin behavior.
- Final verification matrix:
  - `pnpm test`
  - `pnpm typecheck`
  - `pnpm build`
  - `pnpm --dir apps/cms exec playwright test --config playwright.config.ts`
  - `pnpm --dir apps/site exec playwright test --config playwright.config.ts`
