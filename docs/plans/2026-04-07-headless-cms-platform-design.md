# Headless CMS Platform Design

**Date:** 2026-04-07

## Goal

Build a fully self-hosted, multi-tenant, headless CMS platform with an admin console, public content APIs, an example website, revisioned publishing workflows, and AI-assisted authoring capabilities. The platform should support built-in content use cases such as pages, blog posts, taxonomy, navigation, and media, while also allowing teams to define custom content models.

## Product Scope

The first release targets three primary use cases:

- General content management for pages, articles, categories, tags, navigation, and media.
- Marketing or SaaS websites that need page content, blog content, navigation, SEO fields, and preview support.
- Custom content modeling through an internal content-type builder.

The platform will be fully self-built rather than layered on top of an existing CMS such as Strapi or Payload. The reasoning is architectural control: the project needs first-class ownership over multi-tenancy, workflows, schema modeling, revisioning, permissions, API shape, and AI features. Existing CMS products can accelerate basic CRUD, but they become constraints once the CMS itself is the product.

## Architecture Direction

The recommended architecture is a modular monolith in a monorepo:

- `apps/cms`: admin console, internal APIs, public REST APIs, preview APIs, auth endpoints, AI entry points, webhook management.
- `apps/site`: example public website consuming the published content APIs and preview APIs.
- `packages/db`: Prisma schema, migrations, seeders, database access helpers.
- `packages/core`: content modeling, entry lifecycle, revision management, publication logic, validation, query shaping.
- `packages/auth`: sessions, workspace membership, roles, permission checks.
- `packages/ai`: prompt templates, structured generation, editorial assistance, quality checks, provider abstraction.
- `packages/ui`: reusable admin UI components.
- `packages/sdk`: typed client helpers for public content APIs.

This structure keeps the runtime simple for the first release while preserving clear boundaries for later extraction into services if required.

## Technical Stack

- Next.js for admin UI, example site, and HTTP APIs.
- TypeScript for all application code.
- PostgreSQL as the system of record.
- Prisma as the ORM and migration tool.
- Redis for queueing, cache support, rate limits, and webhook retry state.
- S3-compatible object storage for media assets.
- Tailwind CSS and shadcn/ui for the admin interface.
- Zod for input validation and content-type-safe request parsing.
- Session-based authentication integrated into the Next.js app.
- OpenAI as the first AI provider, behind an internal provider abstraction.

## Multi-Tenancy Model

The platform will use shared-table multi-tenancy with explicit workspace scoping. This is the fastest and most flexible model for a first product release.

Rules:

- Every core business table carries `workspace_id`.
- Every read and write operation is scoped through a workspace context before touching content data.
- Unique constraints are workspace-aware, such as `workspace_id + slug`.
- API tokens are bound to a workspace and constrained by permission and content-type access.
- Admin UI navigation, filters, and audit logs are always shown within the active workspace context.

The platform will treat `workspace` as the top-level tenant boundary. This is preferable to a thin `tenant_id` flag because future billing, settings, environments, and collaboration features naturally hang off the workspace concept.

## Content Modeling Strategy

The platform needs both built-in content use cases and a flexible content-type builder. The core design principle is a unified content engine rather than dynamically creating physical tables for each model.

Recommended model groups:

- Workspace and identity:
  - `users`
  - `workspaces`
  - `memberships`
  - `roles`
  - `role_permissions`
- Content modeling:
  - `content_types`
  - `content_fields`
  - `field_validations`
- Content entries:
  - `entries`
  - `entry_field_values`
- Revisions and publishing:
  - `entry_revisions`
  - `entry_publications`
  - `release_jobs`
- AI:
  - `ai_prompts`
  - `ai_jobs`
  - `ai_generations`
  - `ai_usage_logs`
- Delivery and integrations:
  - `api_tokens`
  - `webhooks`
  - `webhook_deliveries`
- Audit:
  - `audit_logs`
  - `activity_events`

Built-in content such as pages, blog posts, categories, tags, navigation menus, and media should be shipped as system-defined content types rather than bespoke subsystems. This keeps the platform coherent: built-in models and user-defined models share lifecycle rules, versioning, AI support, permissions, and API behavior.

The content value strategy should be a hybrid model:

- Stable metadata on `entries`.
- Structured field definitions on `content_fields`.
- Field values stored in a flexible but queryable representation, centered on JSONB with typed support where needed.

Avoid dynamic per-model tables in the first release. They complicate migrations, query planning, permissions, AI flows, and schema evolution.

## Permission Model

The first release will use fixed workspace roles with customizable permission points.

Default roles:

- Owner
- Admin
- Editor
- Author
- Viewer

Overrideable permission points:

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

This model is stronger than simple fixed-role access, but lighter than a fully user-defined RBAC policy engine.

## Publishing Workflow

The first release should support a real revision-based editorial workflow without becoming an enterprise BPM system. Recommended state flow:

- `draft`
- `in_review`
- `approved`
- `published`
- `archived`

Rules:

- Edits create or update draft revisions.
- Review and approval operate on revisions, not on mutable live rows.
- The published version always points to a specific revision.
- Preview uses either a revision id or a draft token.
- Rollback repoints publication to an older revision.
- Scheduled publishing runs through background jobs.

This model gives the platform:

- Stable live content.
- Predictable previews.
- Clear audit history.
- Reversible publishing.

## API Design

The first release will prioritize REST rather than GraphQL.

API classes:

- Admin APIs for internal management operations.
- Public content APIs for published content delivery.
- Preview APIs for draft or revision rendering.

Public API expectations:

- Pagination
- Filter
- Sort
- Field selection
- Relationship population
- Locale support
- Publication state controls for preview mode

Example shape:

- `GET /api/public/:workspace/pages/:slug`
- `GET /api/public/:workspace/posts`
- `GET /api/public/:workspace/navigation/main`
- `GET /api/preview/:workspace/entries/:id`

REST is the best first-release choice because it lowers query complexity, simplifies authorization, and keeps performance characteristics easier to control.

## AI Feature Set

The first release will ship AI in three areas: editorial assistance, content generation, and structured content intelligence.

Included capabilities:

- Field generation:
  - title suggestions
  - summary generation
  - SEO title and description generation
  - tag suggestions
  - slug suggestions
- Content drafting:
  - article draft generation
  - page section draft generation
- Structured generation:
  - generate values mapped to fields in a content type
- Quality checks:
  - publish-readiness review
  - missing required content
  - weak SEO metadata
  - broken structure or incomplete calls to action
- Transformations:
  - rewrite
  - expand
  - shorten
  - translate

AI should be implemented as auditable jobs rather than one-off button handlers. For each generation or check, the system should record:

- initiating user
- workspace
- target entry or field
- prompt template version
- model/provider
- job status
- output summary
- whether the result was accepted

This preserves transparency and makes future billing or usage limits possible.

Deferred from the first release:

- autonomous agents modifying schema
- automatic publishing
- multi-step AI approval flows
- advanced retrieval-augmented knowledge systems

## Example Website

The example site is not just a demo. It is the reference consumer for the platform and proves the public API and preview model.

The first release should include:

- home page
- generic content pages
- blog listing
- blog detail page
- shared navigation
- SEO metadata rendering
- preview mode
- publish-triggered revalidation or cache invalidation

## MVP Definition

The MVP is successful when one workspace can:

1. Manage members and permissions.
2. Define content types and fields.
3. Create and edit built-in and custom entries.
4. Move entries through review and publishing.
5. Preview unpublished revisions.
6. Consume published content via REST.
7. Power the example website with published content.
8. Use AI to generate and improve content.
9. Trigger webhooks on publish events.

## Out of Scope for the First Release

- GraphQL APIs
- enterprise SSO
- plugin marketplace
- full visual page builder
- multiple delivery environments per workspace
- cross-workspace content sharing
- advanced analytics or billing

## Recommended Delivery Sequence

1. Repository and runtime foundation
2. Authentication and workspace model
3. Permissions and audit logging
4. Content-type builder
5. Entry and revision engine
6. Publishing workflow and preview
7. Public REST API
8. Example website integration
9. AI generation and content checks
10. Webhooks, media, and production hardening

## Final Recommendation

Build a self-owned Next.js-based modular monolith with shared-table workspace multi-tenancy, a unified content engine, revision-based publishing, public REST APIs, and auditable AI authoring features. This direction provides the product flexibility needed for a serious CMS platform without taking on the operational cost of early service decomposition.
