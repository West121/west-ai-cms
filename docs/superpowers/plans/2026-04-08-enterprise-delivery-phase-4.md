# Enterprise Delivery Phase 4 Implementation Plan

**Goal:** 为项目补齐自动化质量门、生产容器入口、健康检查、监控告警、恢复演练与基础运维文档，使仓库具备最小可交付能力。

**Status:** Complete on 2026-04-08. Slice 4A、4B、4C、4D、4E 已全部完成并完成验证。

## Scope Order

### Slice 4A: CI/CD

- `.github/workflows/ci.yml`
- 安装依赖、生成 Prisma Client
- 执行 `typecheck / test / build`
- 执行 CMS 与 site 的 Playwright smoke

### Slice 4B: Production Docker

- `apps/cms/Dockerfile`
- `apps/site/Dockerfile`
- 根目录 worker Dockerfile
- `docker-compose.prod.yml`
- `.env.production.example`

### Slice 4C: Health And Ops

- `apps/cms` 健康检查与就绪检查 API
- `apps/site` 健康检查与就绪检查 API
- 运行时自检脚本
- README 补充部署与运维章节

### Slice 4D: Backup And Recovery Baseline

- `scripts/backup-postgres.sh`
- `scripts/restore-postgres.sh`
- 根脚本入口 `ops:backup` / `ops:restore`
- README 补充备份恢复说明

### Slice 4E: Monitoring, Alerting And Recovery Drill

- `apps/cms/src/app/api/metrics/route.ts`
- `apps/cms/src/lib/ops-auth.ts`
- `apps/cms/src/lib/ops-metrics.ts`
- `scripts/check-alerts.sh`
- `scripts/recovery-drill.sh`
- README 补充监控告警与演练说明

## Parallelization Strategy

- CI 工作流与生产容器化可以并行，因为写入文件基本不重叠。
- 健康检查与自检脚本由主线程实现，并在集成时接入容器与文档。
- 所有切片完成后统一跑全量验证，再回写计划文件。

## Verification Standard

- `pnpm db:generate`
- `pnpm typecheck`
- `pnpm test`
- `pnpm build`
- `pnpm --dir apps/cms exec playwright test --config playwright.config.ts --reporter=line`
- `pnpm --dir apps/site exec playwright test --config playwright.config.ts --reporter=line`
- `docker compose -f docker-compose.prod.yml config`

## Completed Outcome

- CI 已落地到 `.github/workflows/ci.yml`，在 `push main` 和 `pull_request` 时自动跑安装、Prisma 生成、类型检查、单测、构建、CMS 浏览器 smoke、site 浏览器 smoke。
- 生产容器入口已落地：`apps/cms/Dockerfile`、`apps/site/Dockerfile`、`Dockerfile.worker`、`docker-compose.prod.yml`、`.dockerignore`、`.env.production.example`。
- 生产 compose 已加 `bootstrap` 一次性服务，在应用启动前执行 `db push + seed`。
- `cms` 和 `site` 都新增了 `/api/health` 与 `/api/ready`。
- 已新增运行时自检脚本 `scripts/check-runtime-health.sh`，以及最小数据库备份/恢复脚本。
- 已新增 `/api/metrics` 指标接口，支持 admin session 或 `OPS_METRICS_TOKEN` Bearer 访问。
- 已新增 `scripts/check-alerts.sh`，会检查 CMS/Site ready 与 metrics 阈值。
- 已新增 `scripts/recovery-drill.sh`，会创建临时数据库导入备份并执行最小 SQL 校验。
- 运维脚本统一改为“显式环境变量优先，环境文件补默认值”的加载模式，便于演练、CI 和多环境切换。

## Fresh Verification

- `bash -n scripts/check-runtime-health.sh`
- `bash -n scripts/backup-postgres.sh`
- `bash -n scripts/restore-postgres.sh`
- `bash -n scripts/check-alerts.sh`
- `bash -n scripts/recovery-drill.sh`
- `CMS_APP_URL=http://127.0.0.1:4789 SITE_APP_URL=http://127.0.0.1:4789 OPS_METRICS_TOKEN=ops-token CMS_DEMO_WORKSPACE_ID=workspace_acme CMS_DEMO_WORKSPACE_SLUG=acme ALERT_MAX_FAILED_JOBS=1 ALERT_MAX_QUEUED_JOBS=50 ALERT_MAX_FAILED_WEBHOOKS=1 bash scripts/check-alerts.sh`
- `FAKE_DOCKER_LOG=<tmp>/docker.log DOCKER_BIN=<tmp>/docker ENV_FILE=.env.production.example bash scripts/recovery-drill.sh <tmp>/dump.sql`
- `docker compose -f docker-compose.prod.yml config`
- `pnpm typecheck`
- `pnpm test`
- `pnpm build`
- `pnpm --dir apps/cms exec playwright test --config playwright.config.ts --reporter=line`
- `pnpm --dir apps/site exec playwright test --config playwright.config.ts --reporter=line`
