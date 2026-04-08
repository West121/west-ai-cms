# Product Foundation Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the current CMS skeleton into a durable product foundation with real workspace session handling, admin permission enforcement, stable preview/publish execution, and finalized local media/storage behavior.

**Status:** Completed on 2026-04-07 after auth/session hardening, shared admin guards, media/webhook permission enforcement, webhook delivery persistence updates, local worker runtime wiring, and full typecheck/test/build/browser verification.

**Architecture:** Keep the existing modular monolith boundaries. Strengthen the auth and workspace seam in `packages/auth` and `apps/cms`, push admin behavior through reusable guards, and finalize async execution/storage through the already existing repository, queue, and media abstractions rather than inventing new subsystems.

**Tech Stack:** Next.js, TypeScript, Prisma, PostgreSQL, Redis, MinIO/S3-compatible storage, Vitest, Playwright.

---

## File Structure

### Auth and workspace flow

- Modify: `packages/auth/src/session.ts`
- Modify: `packages/auth/src/permissions.ts`
- Modify: `apps/cms/src/lib/auth.ts`
- Modify: `apps/cms/src/lib/auth-store.ts`
- Modify: `apps/cms/src/lib/current-workspace.ts`
- Modify: `apps/cms/src/lib/workspace-context.ts`
- Modify: `apps/cms/src/app/api/auth/login/route.ts`
- Modify: `apps/cms/src/app/api/auth/logout/route.ts`
- Modify: `apps/cms/src/middleware.ts`
- Test: `apps/cms/tests/auth-session-route.test.ts`
- Test: `apps/cms/tests/workspace-context.test.ts`
- Create: `apps/cms/tests/admin-auth-guards.test.ts`

### Admin authorization and route guards

- Create: `apps/cms/src/lib/admin-guard.ts`
- Modify: `apps/cms/src/app/api/admin/content-types/route.ts`
- Modify: `apps/cms/src/app/api/admin/entries/route.ts`
- Modify: `apps/cms/src/app/api/admin/entries/[id]/preview-link/route.ts`
- Modify: `apps/cms/src/app/api/admin/ai/check-entry/route.ts`
- Modify: `apps/cms/src/app/api/admin/ai/generate-draft/route.ts`
- Modify: `apps/cms/src/app/api/admin/ai/generate-field/route.ts`
- Test: `apps/cms/tests/admin-content-types-route.test.ts`
- Test: `apps/cms/tests/admin-entries-route.test.ts`
- Test: `apps/cms/tests/admin-preview-link-route.test.ts`
- Test: `apps/cms/tests/admin-ai-routes.test.ts`

### Media and workflow execution

- Modify: `packages/core/src/media/s3-storage.ts`
- Modify: `packages/core/src/cms/service.ts`
- Modify: `packages/core/src/jobs/queue.ts`
- Modify: `packages/core/src/jobs/worker.ts`
- Modify: `packages/core/src/webhooks/deliver-webhook.ts`
- Modify: `apps/cms/src/lib/cms-backend.ts`
- Modify: `apps/cms/src/app/api/admin/media/upload/route.ts`
- Modify: `apps/cms/src/app/api/admin/webhooks/route.ts`
- Test: `packages/core/tests/media-storage.test.ts`
- Test: `packages/core/tests/queue-jobs.test.ts`
- Test: `packages/core/tests/deliver-webhook.test.ts`

### UI and end-to-end hardening

- Modify: `apps/cms/src/components/content/entries-admin-shell.tsx`
- Modify: `apps/cms/src/components/models/content-models-manager.tsx`
- Modify: `apps/cms/tests/e2e/cms-authoring.spec.ts`
- Modify: `apps/site/tests/e2e/site-preview.spec.ts`
- Test: `apps/cms/tests/dashboard-shell.test.tsx`
- Test: `apps/cms/tests/e2e/cms-authoring.spec.ts`
- Test: `apps/site/tests/e2e/site-preview.spec.ts`

## Task 1: Formalize workspace session and workspace resolution

**Files:**
- Modify: `packages/auth/src/session.ts`
- Modify: `apps/cms/src/lib/auth.ts`
- Modify: `apps/cms/src/lib/auth-store.ts`
- Modify: `apps/cms/src/lib/current-workspace.ts`
- Modify: `apps/cms/src/lib/workspace-context.ts`
- Modify: `apps/cms/src/app/api/auth/login/route.ts`
- Modify: `apps/cms/src/app/api/auth/logout/route.ts`
- Modify: `apps/cms/src/middleware.ts`
- Test: `apps/cms/tests/auth-session-route.test.ts`
- Test: `apps/cms/tests/workspace-context.test.ts`

- [ ] **Step 1: Extend tests around session lifecycle and workspace switching**

Add or update tests to cover:

- valid login creates a cookie-backed workspace session
- invalid workspace or membership is rejected
- logout clears the cookie
- workspace context rejects mismatched workspace access

- [ ] **Step 2: Run the focused auth tests to confirm gaps**

Run: `pnpm --dir apps/cms exec vitest run tests/auth-session-route.test.ts tests/workspace-context.test.ts`

- [ ] **Step 3: Implement the minimal auth and workspace fixes**

Ensure the route and helpers consistently:

- load secret safely
- resolve workspace by slug
- bind membership to the active workspace
- clear invalid or missing session state

- [ ] **Step 4: Re-run the focused auth tests**

Run: `pnpm --dir apps/cms exec vitest run tests/auth-session-route.test.ts tests/workspace-context.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/auth/src/session.ts apps/cms/src/lib/auth.ts apps/cms/src/lib/auth-store.ts apps/cms/src/lib/current-workspace.ts apps/cms/src/lib/workspace-context.ts apps/cms/src/app/api/auth/login/route.ts apps/cms/src/app/api/auth/logout/route.ts apps/cms/src/middleware.ts apps/cms/tests/auth-session-route.test.ts apps/cms/tests/workspace-context.test.ts
git commit -m "feat(auth): 完善工作区会话与上下文解析"
```

## Task 2: Add reusable admin authorization guards

**Files:**
- Create: `apps/cms/src/lib/admin-guard.ts`
- Modify: `apps/cms/src/app/api/admin/content-types/route.ts`
- Modify: `apps/cms/src/app/api/admin/entries/route.ts`
- Modify: `apps/cms/src/app/api/admin/entries/[id]/preview-link/route.ts`
- Modify: `apps/cms/src/app/api/admin/media/upload/route.ts`
- Modify: `apps/cms/src/app/api/admin/webhooks/route.ts`
- Modify: `apps/cms/src/app/api/admin/ai/check-entry/route.ts`
- Modify: `apps/cms/src/app/api/admin/ai/generate-draft/route.ts`
- Modify: `apps/cms/src/app/api/admin/ai/generate-field/route.ts`
- Create: `apps/cms/tests/admin-auth-guards.test.ts`
- Modify: `apps/cms/tests/admin-content-types-route.test.ts`
- Modify: `apps/cms/tests/admin-entries-route.test.ts`
- Modify: `apps/cms/tests/admin-preview-link-route.test.ts`
- Modify: `apps/cms/tests/admin-ai-routes.test.ts`

- [ ] **Step 1: Write missing guard tests first**

Add explicit cases for:

- anonymous request rejected
- wrong workspace request rejected
- insufficient permission rejected
- permitted request succeeds

- [ ] **Step 2: Run only guard and admin route tests**

Run: `pnpm --dir apps/cms exec vitest run tests/admin-auth-guards.test.ts tests/admin-content-types-route.test.ts tests/admin-entries-route.test.ts tests/admin-preview-link-route.test.ts tests/admin-ai-routes.test.ts`

- [ ] **Step 3: Implement a shared admin guard helper**

Create a small reusable helper that:

- parses session
- resolves workspace context
- checks permission keys
- returns a consistent error response shape

- [ ] **Step 4: Refactor admin routes onto the shared guard**

Keep route handlers thin and avoid duplicated auth logic.

- [ ] **Step 5: Re-run the focused admin tests**

Run: `pnpm --dir apps/cms exec vitest run tests/admin-auth-guards.test.ts tests/admin-content-types-route.test.ts tests/admin-entries-route.test.ts tests/admin-preview-link-route.test.ts tests/admin-ai-routes.test.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add apps/cms/src/lib/admin-guard.ts apps/cms/src/app/api/admin/content-types/route.ts apps/cms/src/app/api/admin/entries/route.ts apps/cms/src/app/api/admin/entries/[id]/preview-link/route.ts apps/cms/src/app/api/admin/ai/check-entry/route.ts apps/cms/src/app/api/admin/ai/generate-draft/route.ts apps/cms/src/app/api/admin/ai/generate-field/route.ts apps/cms/tests/admin-auth-guards.test.ts apps/cms/tests/admin-content-types-route.test.ts apps/cms/tests/admin-entries-route.test.ts apps/cms/tests/admin-preview-link-route.test.ts apps/cms/tests/admin-ai-routes.test.ts
git commit -m "feat(auth): 增加后台接口权限守卫"
```

## Task 3: Finalize media storage and queued workflow execution

**Files:**
- Modify: `packages/core/src/media/s3-storage.ts`
- Modify: `packages/core/src/cms/service.ts`
- Modify: `packages/core/src/jobs/queue.ts`
- Modify: `packages/core/src/jobs/worker.ts`
- Modify: `packages/core/src/webhooks/deliver-webhook.ts`
- Modify: `apps/cms/src/lib/cms-backend.ts`
- Modify: `apps/cms/src/app/api/admin/media/upload/route.ts`
- Modify: `apps/cms/src/app/api/admin/webhooks/route.ts`
- Modify: `packages/core/tests/media-storage.test.ts`
- Modify: `packages/core/tests/queue-jobs.test.ts`
- Modify: `packages/core/tests/deliver-webhook.test.ts`
- Modify: `apps/cms/tests/admin-media-route.test.ts`
- Modify: `apps/cms/tests/admin-webhooks-route.test.ts`

- [ ] **Step 1: Add failing tests for real execution paths**

Cover:

- media asset creation through the storage adapter
- queued job enqueue/dequeue behavior
- webhook delivery retry semantics

- [ ] **Step 2: Run the focused core tests**

Run: `pnpm --dir packages/core exec vitest run tests/media-storage.test.ts tests/queue-jobs.test.ts tests/deliver-webhook.test.ts`

- [ ] **Step 3: Implement the minimal execution-path fixes**

Use the existing abstractions. Avoid inventing another queue or storage layer.

- [ ] **Step 4: Ensure CMS backend wiring uses the finalized adapters**

The CMS route layer should not bypass the shared media or queue behavior.

- [ ] **Step 5: Re-run focused core tests**

Run: `pnpm --dir packages/core exec vitest run tests/media-storage.test.ts tests/queue-jobs.test.ts tests/deliver-webhook.test.ts`
Expected: PASS

- [ ] **Step 6: Re-run admin media and webhook route tests**

Run: `pnpm --dir apps/cms exec vitest run tests/admin-media-route.test.ts tests/admin-webhooks-route.test.ts`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add packages/core/src/media/s3-storage.ts packages/core/src/cms/service.ts packages/core/src/jobs/queue.ts packages/core/src/jobs/worker.ts packages/core/src/webhooks/deliver-webhook.ts apps/cms/src/lib/cms-backend.ts apps/cms/src/app/api/admin/media/upload/route.ts apps/cms/src/app/api/admin/webhooks/route.ts packages/core/tests/media-storage.test.ts packages/core/tests/queue-jobs.test.ts packages/core/tests/deliver-webhook.test.ts apps/cms/tests/admin-media-route.test.ts apps/cms/tests/admin-webhooks-route.test.ts
git commit -m "feat(core): 完善媒体存储与异步执行链路"
```

## Task 4: Re-harden browser flows against the stronger foundation

**Files:**
- Modify: `apps/cms/src/components/content/entries-admin-shell.tsx`
- Modify: `apps/cms/src/components/models/content-models-manager.tsx`
- Modify: `apps/cms/tests/e2e/cms-authoring.spec.ts`
- Modify: `apps/site/tests/e2e/site-preview.spec.ts`

- [ ] **Step 1: Update E2E expectations for the finalized auth and route behavior**

Keep selectors precise and tied to visible workflow actions.

- [ ] **Step 2: Run the browser tests and confirm failures first if behavior shifted**

Run:

- `pnpm --dir apps/cms exec playwright test --config playwright.config.ts --reporter=line`
- `pnpm --dir apps/site exec playwright test --config playwright.config.ts --reporter=line`
- `pnpm --dir apps/cms exec vitest run tests/admin-preview-link-route.test.ts`

- [ ] **Step 3: Apply the minimal UI fixes needed to restore green flows**

Do not redesign the UI in this phase. Only fix what is necessary for reliable flows.

- [ ] **Step 4: Re-run browser verification**

Run:

- `pnpm --dir apps/cms exec playwright test --config playwright.config.ts --reporter=line`
- `pnpm --dir apps/site exec playwright test --config playwright.config.ts --reporter=line`
- `pnpm --dir apps/cms exec vitest run tests/admin-preview-link-route.test.ts`
Expected: PASS

- [ ] **Step 5: Re-run cross-package type verification**

Run:

- `pnpm --dir apps/cms exec tsc -p tsconfig.typecheck.json --noEmit`
- `pnpm --dir packages/core exec tsc --noEmit`
- `pnpm --dir packages/auth exec tsc --noEmit`

- [ ] **Step 6: Commit**

```bash
git add apps/cms/src/components/content/entries-admin-shell.tsx apps/cms/src/components/models/content-models-manager.tsx apps/cms/tests/e2e/cms-authoring.spec.ts apps/site/tests/e2e/site-preview.spec.ts
git commit -m "test: 收紧基础产品化阶段浏览器验证"
```

## Final Verification

- [ ] Run `pnpm typecheck`
- [ ] Run `pnpm test`
- [ ] Run `pnpm build`
- [ ] Run `pnpm --dir apps/cms exec playwright test --config playwright.config.ts --reporter=line`
- [ ] Run `pnpm --dir apps/site exec playwright test --config playwright.config.ts --reporter=line`
- [ ] Run `git status --short` and confirm only intended files changed
