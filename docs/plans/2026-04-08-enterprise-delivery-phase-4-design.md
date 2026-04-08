# Enterprise Delivery Phase 4 Design

**Date:** 2026-04-08

## Goal

将当前已具备产品能力的 CMS 收口为可重复交付、可容器化运行、可做基础运维排障的系统。第四阶段不再扩展编辑器或平台功能，而是补齐交付与运维底座。

## Current Baseline

仓库已经具备：

- monorepo 结构，含 `apps/cms`、`apps/site`、共享包、Prisma 数据模型与 worker。
- 本地 Docker 基础设施：Postgres、Redis、MinIO。
- 完整的 `typecheck / test / build` 验证链路。
- CMS 与 site 的 Playwright 浏览器 smoke 覆盖。
- 前三阶段产品能力：内容工作流、多语言、审计中心、搜索、API Token、Webhook 诊断。

缺口在于：

- 没有 CI 工作流来自动执行这些质量门。
- 没有面向生产运行的容器镜像和编排入口。
- 没有统一的健康检查和基础运维自检脚本。
- README 仍偏本地开发视角，没有生产交付文档。

## Approaches Considered

### 方案 A：只补 GitHub Actions

优点是最轻量，能立刻把验证自动化。缺点是生产运行仍然只能靠人工拼接本地脚本，交付价值不足。

### 方案 B：CI + 生产容器 + 基础健康检查，推荐

把第四阶段聚焦在“最低可交付闭环”：

- GitHub Actions 作为质量门
- `cms/site/worker` 的 Dockerfile
- 生产 `docker compose` 编排
- `health` / `ready` API 与自检脚本
- 部署与运维文档

这套组合最适合当前仓库规模，既不引入过重平台依赖，也能把项目从“本地可跑”推进到“可部署、可自检、可持续验证”。

### 方案 C：一步到位接入完整监控栈

例如 Prometheus、Grafana、Sentry、OpenTelemetry 全部落地。它更完整，但对当前阶段来说会大幅抬高环境复杂度，而且还没有真实线上运行场景来校准告警阈值。

## Recommended Scope

推荐采用方案 B，并拆成三条可并行切片：

### Slice 4A: CI/CD Gate

- 新增 GitHub Actions workflow
- 自动执行 `pnpm install`、`pnpm db:generate`、`pnpm typecheck`、`pnpm test`、`pnpm build`
- 跑 CMS 和 site 的 Playwright smoke
- 明确浏览器依赖安装和缓存策略

### Slice 4B: Production Container Entry

- 为 `apps/cms`、`apps/site`、worker 增加 Dockerfile
- 补充生产 `compose` 文件，运行 `cms + site + worker + postgres + redis + minio`
- 提供独立的生产 `.env` 示例
- 保留现有本地开发 `docker-compose.yml`，不破坏本地联调体验

### Slice 4C: Health + Ops Surface

- CMS 新增 `/api/health` 与 `/api/ready`
- site 新增 `/api/health` 与 `/api/ready`
- `ready` 至少检查关键运行条件：URL、密钥、数据库/Redis/S3 可达性
- 补充一键自检脚本和 README 运维章节

## Architectural Notes

- 健康检查不应依赖后台 session；必须始终可匿名访问。
- `health` 只回答“进程活着”，`ready` 才回答“依赖可用、实例可接流量”。
- 生产容器不应复用本地 `next dev` 和 `dev-with-infra.sh`，而应使用 `next build` + `next start`。
- CI 里的浏览器测试要优先复用现有 Playwright 配置，避免再维护一套独立 smoke 脚本。

## Non-Goals

- 不在本阶段引入 Prometheus/Grafana/Sentry/OpenTelemetry。
- 不在本阶段实现 SSO。
- 不把部署绑定到某一个云厂商。
- 不重做现有本地开发基础设施。

## Verification Standard

第四阶段完成时必须重新验证：

- `pnpm db:generate`
- `pnpm typecheck`
- `pnpm test`
- `pnpm build`
- `pnpm --dir apps/cms exec playwright test --config playwright.config.ts --reporter=line`
- `pnpm --dir apps/site exec playwright test --config playwright.config.ts --reporter=line`
- `docker compose -f docker-compose.prod.yml config`
- 新增的健康检查与运维脚本应有最小自动化覆盖
