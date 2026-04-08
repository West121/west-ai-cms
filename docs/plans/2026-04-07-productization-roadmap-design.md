# Productization Roadmap Design

**Date:** 2026-04-07

## Goal

Turn the current runnable CMS skeleton into a complete product in staged increments, without collapsing architecture quality or verification rigor. The roadmap must preserve the existing modular monolith approach while introducing the missing product layers in an order that minimizes rework.

## Current Baseline

The repository already has:

- A monorepo with `apps/cms`, `apps/site`, and shared domain packages.
- Workspace-scoped content modeling, entry revisions, public delivery APIs, preview links, and AI abstractions.
- Basic workspace session signing helpers and demo login flow.
- Local Docker infrastructure for PostgreSQL, Redis, and MinIO.
- Full verification coverage for unit, type, build, and browser-level smoke paths.

What is still missing is not “a feature” but the productization of the platform. The remaining work falls into four dependent stages.

## Recommended Stage Order

The roadmap should be executed in dependency order rather than by feature popularity.

### Stage 1: Product Foundation

This stage makes the current system durable enough to support later product features without rewrites.

Included scope:

- Stage 1A: real session handling, workspace switching, and admin permission enforcement.
- Stage 1B: real media persistence path with MinIO/S3 integration and queue-backed asynchronous execution.
- Stage 1C: stable preview, publish, and rollback flow behavior on top of the hardened auth and execution model.

This stage is first because later work such as advanced publishing, localization, audit history, AI billing, or public integrations depends on a real identity and execution foundation.

### Stage 2: Content Operations

This stage turns the platform from “technically functional” into “editorially usable”.

Included scope:

- A production-grade field-driven content editor.
- Better model builder ergonomics and richer field configuration.
- Review, approval, publication history, and rollback UI.
- A real media library experience.
- Built-in management surfaces for pages, posts, and navigation.
- Localized content entries rather than only localized UI.
- AI-assisted writing, rewriting, translation, and quality checks embedded in the editor flow.

This stage is second because the editor, workflows, and localized content experience should sit on top of the stronger foundation from Stage 1.

### Stage 3: Platform Surfaces

This stage expands the product into a proper platform for consumers and integrators.

Included scope:

- API tokens with scoped access and usage visibility.
- Webhook management with signatures, delivery history, retries, and diagnostics.
- Search and filtering across entries and assets.
- Revision diffs and version comparison.
- Rich audit center views for admin activity, publishing, AI usage, and delivery events.
- Public API enhancements where current delivery endpoints are too narrow.

This stage is third because these capabilities are valuable, but they depend on mature content, auth, and workflow layers.

### Stage 4: Enterprise Delivery

This stage focuses on deployment, governance, and operational readiness.

Included scope:

- CI/CD and automated quality gates.
- Production deployment topology and environment strategy.
- Monitoring, alerting, and backup/recovery flows.
- Optional SSO and deeper enterprise permission controls.
- Hardening for production operation rather than only local development.

This stage is last because it should reflect the mature product surface rather than lead it.

## Why This Order

Three alternative orders were considered:

1. Content-first. Fastest visible UX gains, but it would force rework once session, permission, queue, and storage layers are hardened.
2. Platform-first. Better system internals early, but weak user-facing value and more speculative abstraction.
3. Dependency-first. Recommended. It gives the team a stable foundation, then a real editor experience, then public platform surfaces, and finally enterprise hardening.

The dependency-first order best fits a supervised multi-agent workflow because each stage exposes clean seams for parallel implementation and clear verification boundaries.

## Stage 1 Design

Stage 1 is the first active implementation stage and must end with a system that has a reliable auth and execution model.

### Stage 1A: Auth and Workspace Model

The current signed session cookie helpers are a good base, but the CMS still behaves like a demo environment. Stage 1 should formalize:

- login route behavior around workspace lookup and membership validation
- logout and invalid session handling
- workspace resolution for admin requests
- a reusable guard layer for admin route handlers
- a reusable permission evaluation layer for UI and server actions

The target is not a full external identity system yet. The target is a trustworthy first-party workspace session model that all later features can rely on.

### Stage 1B: Repository and Execution Path

The codebase already has repository seams and queue concepts. Stage 1 should make sure that:

- admin flows hit the durable repository path by default when infrastructure is configured
- media uploads use the storage adapter path consistently
- webhook and publish-related asynchronous work can be scheduled rather than only invoked inline
- preview and publication behavior is deterministic under real data

### Stage 1C: Preview and Publishing Hardening

After auth and execution paths are stable, the publication lifecycle should be tightened so that:

- review, approval, publish, archive, and restore transitions are validated against workspace permissions
- preview links are generated only for authorized actors and resolvable entries
- rollback and publication pointers remain consistent under real repository-backed data
- browser-level authoring flows reflect the hardened lifecycle without relying on demo shortcuts

### Stage 1 Non-Goals

Stage 1 should explicitly avoid pulling in later-stage concerns:

- no AI UX expansion beyond keeping current provider seams compatible
- no localized content-entry authoring yet
- no public token management surface yet
- no CI/CD or deployment topology work yet

### Verification Standard

Stage 1 should only be considered done when all of the following are true:

- `POST /api/auth/login` creates a valid session cookie and `POST /api/auth/logout` clears it
- protected admin APIs return `401` for missing sessions and `403` for insufficient permissions
- media upload persists a storage key, public URL, size, and workspace id through the storage adapter path
- webhook and queue jobs can be enqueued, claimed, retried, and completed in automated tests
- preview and publish transitions pass unit tests and browser authoring tests against real configured infrastructure paths

## Parallelization Strategy

Stage 1 is suitable for supervised parallel development because its work can be split by boundary:

- auth and workspace session layer
- admin permission guards and route enforcement
- media and storage finalization
- queue-backed execution and workflow hardening

These streams touch overlapping concepts, but they have disjoint enough write scopes to run with integration checkpoints.

## Exit Criteria For the Full Roadmap

The roadmap is complete when:

1. The CMS is trustworthy as a workspace product, not just a demo.
2. Editors can manage content, review, media, localization, and AI flows inside the admin UI.
3. Integrators can consume APIs, tokens, webhooks, search, and audit data with confidence.
4. The project can be deployed and operated repeatably with production-quality observability and governance.
