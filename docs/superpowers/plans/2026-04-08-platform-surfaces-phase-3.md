# Platform Surfaces Phase 3 Implementation Plan

**Goal:** 将 CMS 从“可编辑的后台”推进到“可集成的平台”，优先补齐审计、搜索、API Token 与 Webhook 诊断这些对外和对管理员都直接有价值的能力。

**Status:** Completed on 2026-04-08.

## Scope Order

### Slice 3A: Audit Center

- repository/service 增加审计日志读写能力
- 关键后台动作写入审计事件
- CMS 后台新增审计中心页面
- 审计列表支持基础筛选：action / targetType / actorId

### Slice 3B: Search Surfaces

- CMS 后台新增统一搜索入口
- 支持在 entries / media 两类资源上按关键词搜索
- 搜索结果返回基础类型、标题、slug、更新时间、跳转入口

### Slice 3C: API Tokens + Webhook Diagnostics

- workspace 级 API Token 数据模型、创建与列出接口
- Token 支持 scope 与启停状态
- 为公开 API 增加 Bearer Token 鉴权能力（默认兼容匿名读取）
- Webhook 页面补 delivery 历史与状态可见性

## Execution Strategy

- 先做 `3A + 3B`，因为它们不需要改动公开消费链路，风险更低。
- `3C` 放在第二批实现，涉及 Prisma schema、repository、route guard 与公开 API 认证。
- 所有切片都必须保留 memory repository 与 Prisma repository 的双路径兼容。

## Verification Standard

- `pnpm typecheck`
- `pnpm test`
- `pnpm build`
- `pnpm --dir apps/cms exec playwright test --config playwright.config.ts --reporter=line`
- `pnpm --dir apps/site exec playwright test --config playwright.config.ts --reporter=line`
- 新增的审计中心和搜索页面至少有 Vitest 组件/路由覆盖

## Completed Outcome

- 审计中心已落地：repository/service/API/UI 全链路可用，并支持按 `action`、`targetType`、`actorId` 筛选。
- 统一搜索已落地：支持在 entries / media 上按关键词检索，并返回类型、标题、slug、更新时间与后台跳转入口。
- API Token 已落地：workspace 级 token 支持创建、列出、scope、启停以及公开 API 的 Bearer 校验；同时保留匿名公开访问兼容路径。
- Webhook 诊断已落地：Webhook 页面可见 delivery 历史、状态、HTTP 响应码与响应摘要。
- memory repository 与 Prisma repository 均保持双路径兼容。

## Final Verification

- `pnpm db:generate`
- `pnpm --dir apps/cms exec vitest run tests/admin-audit-route.test.ts tests/audit-center-page.test.tsx tests/admin-search-route.test.ts tests/search-center-page.test.tsx tests/admin-tokens-route.test.ts tests/tokens-page.test.tsx tests/admin-webhooks-route.test.ts tests/webhooks-page.test.tsx tests/public-posts-route.test.ts tests/public-pages-route.test.ts --reporter=dot`
- `pnpm --dir apps/cms exec tsc -p tsconfig.typecheck.json --noEmit`
- `pnpm typecheck`
- `pnpm test`
- `pnpm build`
- `pnpm --dir apps/cms exec playwright test --config playwright.config.ts --reporter=line`
- `pnpm --dir apps/site exec playwright test --config playwright.config.ts --reporter=line`
