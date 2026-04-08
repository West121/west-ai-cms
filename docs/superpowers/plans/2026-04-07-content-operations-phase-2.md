# Content Operations Phase 2 Implementation Plan

**Goal:** Turn the CMS from “technically usable” into an editor-facing product by adding localized content entry support, richer content-model field configuration, and locale-aware public content delivery.

**Status:** In progress on 2026-04-08. Slice 2A and Slice 2B are complete. Slice 2C now includes revision history, rollback, explicit workflow feedback, media-library UX, and scoped admin entry surfaces for built-in content types.

## Scope Order

### Slice 2A: Localized content fields

- content models can mark fields as `localized`
- entry editor can switch locale and edit locale-specific field values
- revision payloads preserve localized values without breaking non-localized fields
- public page/post/navigation delivery resolves content by locale with fallback

**Status:** Complete

### Slice 2B: Editor ergonomics

- content model builder exposes `localized` and `aiEnabled`
- field editor shows clearer controls for required/localized/AI-enabled fields
- entries shell makes active locale visible and keeps preview/AI actions working

**Status:** Complete

### Slice 2C: Workflow surfaces

- review/approval/publish history panel
- rollback affordance in admin UI
- more explicit transition feedback

**Status:** In progress
- revision history panel is now present in the editor
- rollback is available in admin UI and repository-backed routes
- workflow actions now render explicit summaries of status/revision changes
- media library now has a dedicated dashboard page with upload/list/error states
- built-in content types now expose scoped admin entry surfaces for pages, posts, and navigation menus

## Verification Standard For Slice 2A/2B

- localized field config is included in model-creation payloads
- localized entry edits store separate values for `zh-CN` and `en`
- non-localized fields remain single-source values
- `/api/public/:workspace/pages/:slug?locale=en` returns the English body when available
- `/api/public/:workspace/navigation/:key?locale=en` returns locale-specific labels when available
- site pages under `/en/...` consume English CMS content and `/zh-CN/...` consume Chinese CMS content
- `pnpm typecheck`, `pnpm test`, and both Playwright suites remain green

## Verified So Far

- localized model fields are persisted through content-model creation and entry updates
- entry editing supports `zh-CN` and `en` locale switching without breaking non-localized fields
- public pages, posts, and navigation endpoints resolve locale-specific content with fallback
- site locale routing passes the selected locale through the CMS client
- entry workflow UI shows revision history and supports rollback where revision history exists
- media assets can be uploaded and reviewed from a dedicated admin page
- pages, posts, and navigation menus now have dedicated dashboard routes backed by the shared editor shell
- verification executed successfully:
  - `pnpm typecheck`
  - `pnpm test`
  - `pnpm build`
  - `pnpm --dir apps/cms exec playwright test --config playwright.config.ts --reporter=line`
  - `pnpm --dir apps/site exec playwright test --config playwright.config.ts --reporter=line`
