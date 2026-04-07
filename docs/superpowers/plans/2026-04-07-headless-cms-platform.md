# Headless CMS Platform Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a self-owned Next.js headless CMS platform with workspace multi-tenancy, admin UI, content modeling, revisioned publishing, public REST APIs, AI-assisted authoring, and an example website.

**Architecture:** Use a modular monolith monorepo with one Next.js application for the CMS/admin/API runtime and one Next.js example site. Keep core domain logic in packages so workspace scoping, permissions, revisions, publishing, and AI behavior are reusable and testable outside route handlers and UI components.

**Tech Stack:** Next.js, TypeScript, Turborepo, PostgreSQL, Prisma, Redis, S3-compatible storage, Tailwind CSS, shadcn/ui, Zod, OpenAI API, Vitest, Playwright.

---

## File Structure

### Workspace root

- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `turbo.json`
- Create: `tsconfig.base.json`
- Create: `.gitignore`
- Create: `.env.example`
- Create: `README.md`

### Apps

- Create: `apps/cms/package.json`
- Create: `apps/cms/next.config.ts`
- Create: `apps/cms/tsconfig.json`
- Create: `apps/cms/src/app/(marketing)/page.tsx`
- Create: `apps/cms/src/app/(auth)/login/page.tsx`
- Create: `apps/cms/src/app/(dashboard)/layout.tsx`
- Create: `apps/cms/src/app/(dashboard)/dashboard/page.tsx`
- Create: `apps/cms/src/app/api/...`
- Create: `apps/site/package.json`
- Create: `apps/site/next.config.ts`
- Create: `apps/site/tsconfig.json`
- Create: `apps/site/src/app/...`

### Shared packages

- Create: `packages/db/...`
- Create: `packages/core/...`
- Create: `packages/auth/...`
- Create: `packages/ai/...`
- Create: `packages/ui/...`
- Create: `packages/sdk/...`

### Tests

- Create: `apps/cms/tests/...`
- Create: `apps/site/tests/...`
- Create: `packages/*/tests/...`

## Chunk 1: Monorepo Foundation

### Task 1: Create workspace manifests

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `turbo.json`
- Create: `tsconfig.base.json`
- Create: `.gitignore`
- Create: `.env.example`
- Create: `README.md`
- Test: `package.json`

- [ ] **Step 1: Write the failing workspace validation**

Document the expected scripts in `README.md` before implementation:

```md
Expected scripts:
- pnpm dev
- pnpm build
- pnpm lint
- pnpm test
```

- [ ] **Step 2: Create the root manifests**

Add a root `package.json` with:

```json
{
  "name": "west-ai-cms",
  "private": true,
  "packageManager": "pnpm@10",
  "scripts": {
    "dev": "turbo dev",
    "build": "turbo build",
    "lint": "turbo lint",
    "test": "turbo test",
    "typecheck": "turbo typecheck"
  }
}
```

Add `pnpm-workspace.yaml`:

```yaml
packages:
  - apps/*
  - packages/*
```

Add `turbo.json`:

```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "dev": { "cache": false, "persistent": true },
    "build": { "dependsOn": ["^build"], "outputs": [".next/**", "dist/**"] },
    "lint": { "dependsOn": ["^lint"] },
    "test": { "dependsOn": ["^test"], "outputs": ["coverage/**"] },
    "typecheck": { "dependsOn": ["^typecheck"] }
  }
}
```

- [ ] **Step 3: Add environment and ignore rules**

Create `.env.example` with:

```bash
DATABASE_URL=
REDIS_URL=
S3_ENDPOINT=
S3_BUCKET=
S3_ACCESS_KEY=
S3_SECRET_KEY=
OPENAI_API_KEY=
AUTH_SECRET=
CMS_APP_URL=
SITE_APP_URL=
```

Create `.gitignore` including:

```gitignore
node_modules
.turbo
.next
dist
.env
.env.local
coverage
```

- [ ] **Step 4: Run dependency install scaffold check**

Run: `pnpm install`
Expected: root lockfile created successfully

- [ ] **Step 5: Commit**

```bash
git add package.json pnpm-workspace.yaml turbo.json tsconfig.base.json .gitignore .env.example README.md pnpm-lock.yaml
git commit -m "chore: bootstrap monorepo workspace"
```

### Task 2: Add shared TypeScript and lint scaffolding

**Files:**
- Modify: `tsconfig.base.json`
- Create: `packages/config-typescript/package.json`
- Create: `packages/config-eslint/package.json`
- Test: `tsconfig.base.json`

- [ ] **Step 1: Write the expected base tsconfig**

Use this exact config:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "resolveJsonModule": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "baseUrl": ".",
    "paths": {
      "@west-ai-cms/db/*": ["packages/db/src/*"],
      "@west-ai-cms/core/*": ["packages/core/src/*"],
      "@west-ai-cms/auth/*": ["packages/auth/src/*"],
      "@west-ai-cms/ai/*": ["packages/ai/src/*"],
      "@west-ai-cms/ui/*": ["packages/ui/src/*"],
      "@west-ai-cms/sdk/*": ["packages/sdk/src/*"]
    }
  }
}
```

- [ ] **Step 2: Create config packages**

Create lightweight shared config packages for future reuse in the apps and packages.

- [ ] **Step 3: Run type configuration sanity check**

Run: `pnpm typecheck`
Expected: exits successfully or only fails because no app/package tsconfig consumers exist yet

- [ ] **Step 4: Commit**

```bash
git add tsconfig.base.json packages/config-typescript packages/config-eslint
git commit -m "chore: add shared project configuration"
```

## Chunk 2: CMS and Site App Skeletons

### Task 3: Scaffold the CMS app

**Files:**
- Create: `apps/cms/package.json`
- Create: `apps/cms/tsconfig.json`
- Create: `apps/cms/next.config.ts`
- Create: `apps/cms/src/app/layout.tsx`
- Create: `apps/cms/src/app/globals.css`
- Create: `apps/cms/src/app/(marketing)/page.tsx`
- Create: `apps/cms/src/app/(auth)/login/page.tsx`
- Create: `apps/cms/src/app/(dashboard)/layout.tsx`
- Create: `apps/cms/src/app/(dashboard)/dashboard/page.tsx`
- Test: `apps/cms/src/app/(dashboard)/dashboard/page.tsx`

- [ ] **Step 1: Write a failing render test for the dashboard shell**

Create `apps/cms/tests/dashboard-shell.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import DashboardPage from "../src/app/(dashboard)/dashboard/page";

it("renders the workspace dashboard heading", () => {
  render(<DashboardPage />);
  expect(screen.getByRole("heading", { name: "Workspace Dashboard" })).toBeInTheDocument();
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @west-ai-cms/cms test dashboard-shell`
Expected: FAIL because the app and test config do not exist yet

- [ ] **Step 3: Create the CMS app skeleton**

Implement:

- marketing landing page
- login page shell
- protected dashboard layout shell
- dashboard page with `Workspace Dashboard` heading

- [ ] **Step 4: Run the dashboard test again**

Run: `pnpm --filter @west-ai-cms/cms test dashboard-shell`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/cms
git commit -m "feat: scaffold cms application shell"
```

### Task 4: Scaffold the example site app

**Files:**
- Create: `apps/site/package.json`
- Create: `apps/site/tsconfig.json`
- Create: `apps/site/next.config.ts`
- Create: `apps/site/src/app/layout.tsx`
- Create: `apps/site/src/app/page.tsx`
- Create: `apps/site/src/app/blog/page.tsx`
- Create: `apps/site/src/app/blog/[slug]/page.tsx`
- Test: `apps/site/tests/site-home.test.tsx`

- [ ] **Step 1: Write the failing site home test**

```tsx
import { render, screen } from "@testing-library/react";
import HomePage from "../src/app/page";

it("renders the example site headline", () => {
  render(<HomePage />);
  expect(screen.getByRole("heading", { name: "Example Website" })).toBeInTheDocument();
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @west-ai-cms/site test site-home`
Expected: FAIL because the app shell does not exist yet

- [ ] **Step 3: Implement the site shell**

Add:

- home page
- blog list page
- blog detail placeholder page

- [ ] **Step 4: Run the site test**

Run: `pnpm --filter @west-ai-cms/site test site-home`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/site
git commit -m "feat: scaffold example site application"
```

## Chunk 3: Database and Workspace Identity

### Task 5: Create the database package and Prisma schema

**Files:**
- Create: `packages/db/package.json`
- Create: `packages/db/tsconfig.json`
- Create: `packages/db/prisma/schema.prisma`
- Create: `packages/db/src/client.ts`
- Create: `packages/db/src/index.ts`
- Test: `packages/db/tests/schema-smoke.test.ts`

- [ ] **Step 1: Write a failing schema smoke test**

```ts
import { readFileSync } from "node:fs";

it("contains the Workspace model", () => {
  const schema = readFileSync("packages/db/prisma/schema.prisma", "utf8");
  expect(schema).toContain("model Workspace");
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @west-ai-cms/db test schema-smoke`
Expected: FAIL because the schema file does not exist yet

- [ ] **Step 3: Implement the initial Prisma schema**

Include these minimum models:

- `User`
- `Workspace`
- `Membership`
- `Role`
- `RolePermission`
- `AuditLog`

Every workspace-owned model should include:

```prisma
workspaceId String
workspace   Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
```

- [ ] **Step 4: Generate the Prisma client**

Run: `pnpm --filter @west-ai-cms/db prisma generate`
Expected: Prisma client generated successfully

- [ ] **Step 5: Commit**

```bash
git add packages/db
git commit -m "feat: add workspace identity database schema"
```

### Task 6: Implement authentication and workspace context resolution

**Files:**
- Create: `packages/auth/package.json`
- Create: `packages/auth/src/session.ts`
- Create: `packages/auth/src/permissions.ts`
- Create: `apps/cms/src/lib/auth.ts`
- Create: `apps/cms/src/lib/workspace-context.ts`
- Create: `apps/cms/tests/workspace-context.test.ts`
- Test: `apps/cms/tests/workspace-context.test.ts`

- [ ] **Step 1: Write a failing workspace context test**

```ts
import { resolveWorkspaceContext } from "../src/lib/workspace-context";

it("resolves the active workspace id from the request context", async () => {
  const result = await resolveWorkspaceContext({
    userId: "user_1",
    workspaceSlug: "alpha",
  });

  expect(result.workspaceSlug).toBe("alpha");
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @west-ai-cms/cms test workspace-context`
Expected: FAIL because the resolver does not exist yet

- [ ] **Step 3: Implement session and workspace resolution**

Add:

- session helper returning current user
- workspace resolution by slug
- membership lookup
- role/permission expansion

- [ ] **Step 4: Run the test**

Run: `pnpm --filter @west-ai-cms/cms test workspace-context`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/auth apps/cms/src/lib apps/cms/tests/workspace-context.test.ts
git commit -m "feat: add auth and workspace context resolution"
```

## Chunk 4: Permissions and Audit Logging

### Task 7: Implement fixed roles with overrideable permission points

**Files:**
- Modify: `packages/db/prisma/schema.prisma`
- Create: `packages/auth/src/default-role-template.ts`
- Create: `packages/auth/src/permission-check.ts`
- Create: `packages/auth/tests/permission-check.test.ts`
- Test: `packages/auth/tests/permission-check.test.ts`

- [ ] **Step 1: Write the failing permission test**

```ts
import { hasPermission } from "../src/permission-check";

it("allows a role override to grant publish_content", () => {
  expect(
    hasPermission({
      role: "EDITOR",
      overrides: ["publish_content"],
      permission: "publish_content",
    }),
  ).toBe(true);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @west-ai-cms/auth test permission-check`
Expected: FAIL because permission logic does not exist yet

- [ ] **Step 3: Implement role templates and overrides**

Support these permissions:

- `manage_workspace`
- `manage_members`
- `manage_models`
- `manage_media`
- `manage_tokens`
- `manage_webhooks`
- `create_content`
- `edit_content`
- `submit_review`
- `approve_content`
- `publish_content`
- `rollback_content`
- `use_ai`

- [ ] **Step 4: Run the permission test**

Run: `pnpm --filter @west-ai-cms/auth test permission-check`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/auth packages/db/prisma/schema.prisma
git commit -m "feat: add workspace roles and permission points"
```

### Task 8: Add audit logging primitives

**Files:**
- Create: `packages/core/src/audit/write-audit-log.ts`
- Create: `packages/core/tests/audit-log.test.ts`
- Test: `packages/core/tests/audit-log.test.ts`

- [ ] **Step 1: Write the failing audit test**

```ts
import { buildAuditLogInput } from "../src/audit/write-audit-log";

it("creates a structured audit record", () => {
  expect(
    buildAuditLogInput({
      workspaceId: "ws_1",
      actorId: "user_1",
      action: "entry.publish",
      targetType: "entry",
      targetId: "entry_1",
    }),
  ).toMatchObject({
    workspaceId: "ws_1",
    action: "entry.publish",
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @west-ai-cms/core test audit-log`
Expected: FAIL because the core package does not exist yet

- [ ] **Step 3: Implement the audit helper**

The helper should normalize a log payload that route handlers and services can persist consistently.

- [ ] **Step 4: Run the audit test**

Run: `pnpm --filter @west-ai-cms/core test audit-log`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/core
git commit -m "feat: add audit logging primitives"
```

## Chunk 5: Content Modeling Engine

### Task 9: Implement content type definitions

**Files:**
- Modify: `packages/db/prisma/schema.prisma`
- Create: `packages/core/src/content-types/types.ts`
- Create: `packages/core/src/content-types/create-content-type.ts`
- Create: `packages/core/tests/create-content-type.test.ts`
- Test: `packages/core/tests/create-content-type.test.ts`

- [ ] **Step 1: Write the failing content type test**

```ts
import { createContentTypeInputSchema } from "../src/content-types/create-content-type";

it("accepts a valid content type definition", () => {
  const parsed = createContentTypeInputSchema.parse({
    workspaceId: "ws_1",
    name: "Blog Post",
    slug: "posts",
    supportsDraftPublish: true,
  });

  expect(parsed.slug).toBe("posts");
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @west-ai-cms/core test create-content-type`
Expected: FAIL because the schema does not exist yet

- [ ] **Step 3: Implement database and service support**

Add Prisma models:

- `ContentType`
- `ContentField`
- `FieldValidation`

Implement a Zod schema and service for content-type creation.

- [ ] **Step 4: Run the test**

Run: `pnpm --filter @west-ai-cms/core test create-content-type`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/db/prisma/schema.prisma packages/core
git commit -m "feat: add content type definition engine"
```

### Task 10: Ship built-in system content types

**Files:**
- Create: `packages/core/src/content-types/system-types.ts`
- Create: `packages/db/src/seed/system-content-types.ts`
- Create: `packages/core/tests/system-types.test.ts`
- Test: `packages/core/tests/system-types.test.ts`

- [ ] **Step 1: Write the failing system types test**

```ts
import { systemContentTypes } from "../src/content-types/system-types";

it("includes the built-in pages and posts content types", () => {
  expect(systemContentTypes.map((type) => type.slug)).toEqual(
    expect.arrayContaining(["pages", "posts"]),
  );
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @west-ai-cms/core test system-types`
Expected: FAIL because the system content types are not defined yet

- [ ] **Step 3: Implement the system types**

Seed at least:

- pages
- posts
- categories
- tags
- navigation_menus
- media

- [ ] **Step 4: Run the test**

Run: `pnpm --filter @west-ai-cms/core test system-types`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/content-types/system-types.ts packages/db/src/seed/system-content-types.ts packages/core/tests/system-types.test.ts
git commit -m "feat: add built-in content models"
```

## Chunk 6: Entries, Revisions, and Publishing

### Task 11: Add entry and field value models

**Files:**
- Modify: `packages/db/prisma/schema.prisma`
- Create: `packages/core/src/entries/create-entry.ts`
- Create: `packages/core/src/entries/field-value-schema.ts`
- Create: `packages/core/tests/create-entry.test.ts`
- Test: `packages/core/tests/create-entry.test.ts`

- [ ] **Step 1: Write the failing entry creation test**

```ts
import { createEntryInputSchema } from "../src/entries/create-entry";

it("accepts entry input for a content type", () => {
  const parsed = createEntryInputSchema.parse({
    workspaceId: "ws_1",
    contentTypeSlug: "posts",
    values: {
      title: "Hello world",
      excerpt: "Short summary",
    },
  });

  expect(parsed.values.title).toBe("Hello world");
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @west-ai-cms/core test create-entry`
Expected: FAIL because the entry schema does not exist yet

- [ ] **Step 3: Implement entry models and schemas**

Add Prisma models:

- `Entry`
- `EntryFieldValue`

Support:

- workspace scoping
- content-type link
- slug metadata
- JSON field values

- [ ] **Step 4: Run the test**

Run: `pnpm --filter @west-ai-cms/core test create-entry`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/db/prisma/schema.prisma packages/core/src/entries packages/core/tests/create-entry.test.ts
git commit -m "feat: add content entries and field values"
```

### Task 12: Implement revision and publication models

**Files:**
- Modify: `packages/db/prisma/schema.prisma`
- Create: `packages/core/src/revisions/create-revision.ts`
- Create: `packages/core/src/publication/publish-entry.ts`
- Create: `packages/core/tests/publish-entry.test.ts`
- Test: `packages/core/tests/publish-entry.test.ts`

- [ ] **Step 1: Write the failing publication test**

```ts
import { transitionPublicationState } from "../src/publication/publish-entry";

it("transitions an approved revision into published state", () => {
  expect(
    transitionPublicationState({
      currentState: "approved",
      action: "publish",
    }),
  ).toBe("published");
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @west-ai-cms/core test publish-entry`
Expected: FAIL because the publication state logic does not exist yet

- [ ] **Step 3: Implement revision and publication support**

Add Prisma models:

- `EntryRevision`
- `EntryPublication`
- `ReleaseJob`

Support states:

- `draft`
- `in_review`
- `approved`
- `published`
- `archived`

- [ ] **Step 4: Run the publication test**

Run: `pnpm --filter @west-ai-cms/core test publish-entry`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/db/prisma/schema.prisma packages/core/src/revisions packages/core/src/publication packages/core/tests/publish-entry.test.ts
git commit -m "feat: add revisions and publication workflow"
```

### Task 13: Add preview and rollback logic

**Files:**
- Create: `packages/core/src/publication/preview-token.ts`
- Create: `packages/core/src/publication/rollback-publication.ts`
- Create: `packages/core/tests/rollback-publication.test.ts`
- Test: `packages/core/tests/rollback-publication.test.ts`

- [ ] **Step 1: Write the failing rollback test**

```ts
import { selectRollbackRevision } from "../src/publication/rollback-publication";

it("selects an earlier published revision for rollback", () => {
  expect(
    selectRollbackRevision([
      { id: "rev_1", publishedAt: "2026-01-01T00:00:00.000Z" },
      { id: "rev_2", publishedAt: "2026-01-02T00:00:00.000Z" },
    ], "rev_2"),
  ).toBe("rev_1");
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @west-ai-cms/core test rollback-publication`
Expected: FAIL because rollback logic does not exist yet

- [ ] **Step 3: Implement preview token and rollback helpers**

Keep preview token generation separate from route handlers so site preview flows can share the logic.

- [ ] **Step 4: Run the rollback test**

Run: `pnpm --filter @west-ai-cms/core test rollback-publication`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/publication packages/core/tests/rollback-publication.test.ts
git commit -m "feat: add preview and rollback support"
```

## Chunk 7: CMS APIs and Admin Features

### Task 14: Expose admin APIs for content types and entries

**Files:**
- Create: `apps/cms/src/app/api/admin/content-types/route.ts`
- Create: `apps/cms/src/app/api/admin/entries/route.ts`
- Create: `apps/cms/src/app/api/admin/entries/[entryId]/route.ts`
- Create: `apps/cms/tests/admin-entries-route.test.ts`
- Test: `apps/cms/tests/admin-entries-route.test.ts`

- [ ] **Step 1: Write the failing admin route test**

```ts
import { POST } from "../src/app/api/admin/entries/route";

it("returns 201 when a valid entry payload is submitted", async () => {
  const response = await POST(
    new Request("http://localhost/api/admin/entries", {
      method: "POST",
      body: JSON.stringify({
        workspaceId: "ws_1",
        contentTypeSlug: "posts",
        values: { title: "Hello world" },
      }),
    }),
  );

  expect(response.status).toBe(201);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @west-ai-cms/cms test admin-entries-route`
Expected: FAIL because the route does not exist yet

- [ ] **Step 3: Implement admin routes**

Add:

- content type creation/listing
- entry creation/listing
- entry update by id

- [ ] **Step 4: Run the admin route test**

Run: `pnpm --filter @west-ai-cms/cms test admin-entries-route`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/cms/src/app/api/admin apps/cms/tests/admin-entries-route.test.ts
git commit -m "feat: add admin content management apis"
```

### Task 15: Build the content model and entry admin UI

**Files:**
- Create: `apps/cms/src/app/(dashboard)/models/page.tsx`
- Create: `apps/cms/src/app/(dashboard)/models/[slug]/page.tsx`
- Create: `apps/cms/src/app/(dashboard)/content/[contentType]/page.tsx`
- Create: `packages/ui/src/forms/content-type-form.tsx`
- Create: `packages/ui/src/forms/entry-form.tsx`
- Create: `apps/cms/tests/model-builder-page.test.tsx`
- Test: `apps/cms/tests/model-builder-page.test.tsx`

- [ ] **Step 1: Write the failing model builder page test**

```tsx
import { render, screen } from "@testing-library/react";
import ModelsPage from "../src/app/(dashboard)/models/page";

it("renders the Content Models heading", () => {
  render(<ModelsPage />);
  expect(screen.getByRole("heading", { name: "Content Models" })).toBeInTheDocument();
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @west-ai-cms/cms test model-builder-page`
Expected: FAIL because the page does not exist yet

- [ ] **Step 3: Implement the dashboard pages and forms**

Add:

- content models list page
- content model detail page
- content entry list page
- content type form
- entry form

- [ ] **Step 4: Run the page test**

Run: `pnpm --filter @west-ai-cms/cms test model-builder-page`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/cms/src/app/(dashboard) packages/ui/src/forms apps/cms/tests/model-builder-page.test.tsx
git commit -m "feat: add content modeling and entry admin ui"
```

## Chunk 8: Public API and Example Site Consumption

### Task 16: Build public REST content APIs

**Files:**
- Create: `apps/cms/src/app/api/public/[workspace]/pages/[slug]/route.ts`
- Create: `apps/cms/src/app/api/public/[workspace]/posts/route.ts`
- Create: `apps/cms/src/app/api/public/[workspace]/navigation/[key]/route.ts`
- Create: `apps/cms/tests/public-posts-route.test.ts`
- Test: `apps/cms/tests/public-posts-route.test.ts`

- [ ] **Step 1: Write the failing public posts test**

```ts
import { GET } from "../src/app/api/public/[workspace]/posts/route";

it("returns 200 for published posts", async () => {
  const response = await GET(
    new Request("http://localhost/api/public/acme/posts"),
    { params: Promise.resolve({ workspace: "acme" }) },
  );

  expect(response.status).toBe(200);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @west-ai-cms/cms test public-posts-route`
Expected: FAIL because the public route does not exist yet

- [ ] **Step 3: Implement the public content routes**

Return only published content and support:

- pagination
- filter
- sort
- fields
- populate

- [ ] **Step 4: Run the public posts test**

Run: `pnpm --filter @west-ai-cms/cms test public-posts-route`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/cms/src/app/api/public apps/cms/tests/public-posts-route.test.ts
git commit -m "feat: add public content apis"
```

### Task 17: Connect the example site to the public and preview APIs

**Files:**
- Create: `packages/sdk/src/client.ts`
- Create: `apps/site/src/lib/cms-client.ts`
- Modify: `apps/site/src/app/page.tsx`
- Modify: `apps/site/src/app/blog/page.tsx`
- Modify: `apps/site/src/app/blog/[slug]/page.tsx`
- Create: `apps/site/tests/blog-page-data.test.ts`
- Test: `apps/site/tests/blog-page-data.test.ts`

- [ ] **Step 1: Write the failing site data test**

```ts
import { getPosts } from "../src/lib/cms-client";

it("requests published posts from the cms api", async () => {
  const result = await getPosts("acme");
  expect(Array.isArray(result)).toBe(true);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @west-ai-cms/site test blog-page-data`
Expected: FAIL because the client helper does not exist yet

- [ ] **Step 3: Implement the SDK and site client**

Support:

- page fetch by slug
- posts listing
- post fetch by slug
- navigation fetch
- preview token usage

- [ ] **Step 4: Run the data test**

Run: `pnpm --filter @west-ai-cms/site test blog-page-data`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/sdk apps/site/src/lib apps/site/src/app apps/site/tests/blog-page-data.test.ts
git commit -m "feat: connect example site to cms apis"
```

## Chunk 9: AI Features

### Task 18: Add AI provider abstraction and job models

**Files:**
- Modify: `packages/db/prisma/schema.prisma`
- Create: `packages/ai/package.json`
- Create: `packages/ai/src/provider.ts`
- Create: `packages/ai/src/job-schema.ts`
- Create: `packages/ai/tests/job-schema.test.ts`
- Test: `packages/ai/tests/job-schema.test.ts`

- [ ] **Step 1: Write the failing AI job schema test**

```ts
import { aiJobInputSchema } from "../src/job-schema";

it("accepts an ai generation request for an entry field", () => {
  const parsed = aiJobInputSchema.parse({
    workspaceId: "ws_1",
    actorId: "user_1",
    targetType: "entry_field",
    targetId: "entry_1:title",
    operation: "generate_summary",
  });

  expect(parsed.operation).toBe("generate_summary");
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @west-ai-cms/ai test job-schema`
Expected: FAIL because the AI package does not exist yet

- [ ] **Step 3: Implement AI models and provider interfaces**

Add Prisma models:

- `AiPrompt`
- `AiJob`
- `AiGeneration`
- `AiUsageLog`

Add a provider interface with one initial OpenAI implementation contract.

- [ ] **Step 4: Run the test**

Run: `pnpm --filter @west-ai-cms/ai test job-schema`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/db/prisma/schema.prisma packages/ai
git commit -m "feat: add ai provider abstraction and job models"
```

### Task 19: Implement AI editorial actions

**Files:**
- Create: `packages/ai/src/generate-field-value.ts`
- Create: `packages/ai/src/generate-entry-draft.ts`
- Create: `packages/ai/src/run-quality-check.ts`
- Create: `apps/cms/src/app/api/admin/ai/generate-field/route.ts`
- Create: `apps/cms/src/app/api/admin/ai/generate-draft/route.ts`
- Create: `apps/cms/src/app/api/admin/ai/check-entry/route.ts`
- Create: `packages/ai/tests/run-quality-check.test.ts`
- Test: `packages/ai/tests/run-quality-check.test.ts`

- [ ] **Step 1: Write the failing quality check test**

```ts
import { runQualityCheck } from "../src/run-quality-check";

it("flags missing seo description for publish readiness", async () => {
  const result = await runQualityCheck({
    contentType: "pages",
    values: {
      title: "Landing page",
      seoTitle: "Landing page",
    },
  });

  expect(result.issues).toContainEqual(
    expect.objectContaining({ code: "missing_seo_description" }),
  );
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @west-ai-cms/ai test run-quality-check`
Expected: FAIL because the checker does not exist yet

- [ ] **Step 3: Implement AI services and CMS endpoints**

Support:

- title/summary/seo/tag generation
- long-form draft generation
- structured field filling
- publish-readiness quality checks

- [ ] **Step 4: Run the quality check test**

Run: `pnpm --filter @west-ai-cms/ai test run-quality-check`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/ai apps/cms/src/app/api/admin/ai
git commit -m "feat: add ai editorial generation and quality checks"
```

## Chunk 10: Media, Webhooks, and Hardening

### Task 20: Add media upload metadata and S3 integration scaffolding

**Files:**
- Modify: `packages/db/prisma/schema.prisma`
- Create: `packages/core/src/media/media-object.ts`
- Create: `apps/cms/src/app/api/admin/media/upload/route.ts`
- Create: `packages/core/tests/media-object.test.ts`
- Test: `packages/core/tests/media-object.test.ts`

- [ ] **Step 1: Write the failing media test**

```ts
import { createMediaObjectInput } from "../src/media/media-object";

it("builds a media record for an uploaded image", () => {
  expect(
    createMediaObjectInput({
      workspaceId: "ws_1",
      filename: "hero.png",
      mimeType: "image/png",
      size: 1024,
    }),
  ).toMatchObject({
    filename: "hero.png",
    mimeType: "image/png",
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @west-ai-cms/core test media-object`
Expected: FAIL because media helpers do not exist yet

- [ ] **Step 3: Implement media metadata support**

Add Prisma media model support and upload route scaffolding.

- [ ] **Step 4: Run the media test**

Run: `pnpm --filter @west-ai-cms/core test media-object`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/db/prisma/schema.prisma packages/core/src/media apps/cms/src/app/api/admin/media/upload/route.ts packages/core/tests/media-object.test.ts
git commit -m "feat: add media asset support"
```

### Task 21: Add webhook definitions and delivery retries

**Files:**
- Modify: `packages/db/prisma/schema.prisma`
- Create: `packages/core/src/webhooks/build-delivery.ts`
- Create: `packages/core/src/webhooks/retry-policy.ts`
- Create: `apps/cms/src/app/api/admin/webhooks/route.ts`
- Create: `packages/core/tests/retry-policy.test.ts`
- Test: `packages/core/tests/retry-policy.test.ts`

- [ ] **Step 1: Write the failing retry policy test**

```ts
import { getNextRetryDelayMs } from "../src/webhooks/retry-policy";

it("uses capped exponential backoff for webhook retries", () => {
  expect(getNextRetryDelayMs(3)).toBeGreaterThan(0);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @west-ai-cms/core test retry-policy`
Expected: FAIL because webhook retry logic does not exist yet

- [ ] **Step 3: Implement webhook support**

Add Prisma models:

- `Webhook`
- `WebhookDelivery`

Support:

- publish event subscriptions
- signed outbound payloads
- retry scheduling

- [ ] **Step 4: Run the retry policy test**

Run: `pnpm --filter @west-ai-cms/core test retry-policy`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/db/prisma/schema.prisma packages/core/src/webhooks apps/cms/src/app/api/admin/webhooks/route.ts packages/core/tests/retry-policy.test.ts
git commit -m "feat: add publish webhooks"
```

### Task 22: Add end-to-end verification coverage

**Files:**
- Create: `apps/cms/tests/e2e/publish-flow.spec.ts`
- Create: `apps/site/tests/e2e/site-preview.spec.ts`
- Modify: `README.md`
- Test: `apps/cms/tests/e2e/publish-flow.spec.ts`
- Test: `apps/site/tests/e2e/site-preview.spec.ts`

- [ ] **Step 1: Write the failing publish flow E2E test**

Cover:

- create workspace seed user
- create content type
- create entry
- send to review
- approve
- publish
- verify on public site

- [ ] **Step 2: Run the E2E suite to verify it fails**

Run: `pnpm test`
Expected: FAIL because the end-to-end flows are not fully implemented yet

- [ ] **Step 3: Implement the missing glue needed by the E2E path**

Wire the remaining API and UI gaps revealed by the failing tests.

- [ ] **Step 4: Run verification**

Run these commands:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Expected:

- lint passes
- typecheck passes
- unit/integration/E2E tests pass
- both apps build successfully

- [ ] **Step 5: Commit**

```bash
git add README.md apps/cms/tests/e2e apps/site/tests/e2e
git commit -m "test: add end-to-end platform verification"
```

## Implementation Notes

- Every service that touches workspace-owned data must accept an explicit workspace context.
- Keep route handlers thin. They should validate input, resolve auth/workspace, call package services, and map errors to HTTP responses.
- Prefer server-side rendering for the admin shell and site pages unless a client component is necessary.
- Keep AI prompt templates versioned and explicit so generated behavior is auditable.
- Use optimistic UI sparingly in the admin interface until revision and publish state semantics are stable.
- Do not add GraphQL in this phase.
- Do not introduce a plugin system in this phase.

## Verification Checklist

- Admin auth blocks unauthorized access.
- Cross-workspace data access is rejected at service and route levels.
- Built-in content types seed correctly for new workspaces.
- Draft updates do not affect published content until publish action completes.
- Preview can render a non-published revision.
- Public API returns only published content by default.
- AI actions are recorded in usage and generation tables.
- Publish webhooks are delivered and retried deterministically.
- Example site reflects published CMS content and preview state correctly.

Plan complete and saved to `docs/superpowers/plans/2026-04-07-headless-cms-platform.md`. Ready to execute?
