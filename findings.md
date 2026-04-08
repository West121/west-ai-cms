# Findings

## 2026-04-07 Verification Findings

- The core platform work is now implemented and verified: auth/session, media storage, webhook delivery, queue execution, preview hardening, structured entry editing, and AI audit logging are all present in the repo.
- `pnpm --dir apps/cms exec playwright test --config playwright.config.ts` passes.
- `pnpm --dir apps/site exec playwright test --config playwright.config.ts` passes after moving the site preview lookup off the authenticated admin route.
- `pnpm test`, `pnpm typecheck`, and `pnpm build` all pass after stabilizing preview-link contracts and seeded IDs.
- Added explicit `allowedDevOrigins` in both Next.js apps so local Playwright runs no longer rely on warning-mode cross-origin `_next` behavior.

## 2026-04-07 i18n 与 Docker 设计发现

- 现有界面文案大量直接写死在页面和组件中，适合先引入统一字典层，再逐步替换。
- `apps/site` 是公开站点，适合使用 `next-intl` 的 URL 路由模式以保留 SEO 和分享能力。
- `apps/cms` 是后台管理台，适合使用 cookie 记录语言偏好而不改 URL。
- 当前仓库没有任何 `Dockerfile` 或 `docker-compose.yml`，本地基础设施需要从零补齐。
- 宿主机运行应用、Docker 运行基础设施是当前仓库最轻量的本地联调方式。

## 2026-04-07 i18n 与本地联调实现发现

- `packages/i18n` 适合作为仓库级共享文案层，避免 `cms/site` 各自复制消息字典。
- `apps/site` 在默认中文场景下使用 `next-intl` 的 `localePrefix: "always"` 更稳定；`as-needed` 在当前路由结构下会把 `/` 和 `/zh-CN` 绕成重定向循环。
- `apps/site/src/app/[locale]/layout.tsx` 需要完整注入 `NextIntlClientProvider` 并调用 `setRequestLocale(locale)`，否则英文页会在真实请求下抛出 “No intl context found”。
- `pnpm db:*` 如果不显式接入根目录 `.env`，`packages/db` 内的 Prisma CLI 和 seed 脚本无法直接拿到 `DATABASE_URL`。
- 宿主机双应用并发启动时必须强制固定端口；直接使用 `turbo dev` 会引发 `3000/3001` 抢占，导致本地测试基线漂移。
- 真实浏览器验证已覆盖 CMS 与 site：
  - CMS：创建草稿、预览链接、送审、批准、发布
  - site：中文默认首页、中文博客页、英文 URL 切换

## 2026-04-08 第三阶段平台能力实现发现

- 审计中心和统一搜索这类“平台面”能力，适合先在 `packages/core` 统一建 repository/service 契约，再分别挂到 memory/prisma route 上，这样不会把管理台页面和存储实现耦死。
- API Token 最稳的做法仍然是只存 hash，不回显明文；公开 API 可以兼容匿名读取，但一旦带了 `Authorization` 头就必须严格验 token 与 scope，避免“带错 token 反而放行”。
- Webhook 诊断页只有 endpoint 列表不够，必须同时暴露 delivery 级别的 `status`、`responseStatus`、`responseBody` 和 `deliveredAt`，否则排障价值很低。
- CMS 与 site 的 Playwright 套件并发启动时，Next.js 本地 WebServer 存在瞬时端口争抢；现有 `scripts/free-local-dev-ports.sh` 足以稳定重跑，说明问题在测试编排而非应用逻辑。

## 2026-04-08 第四阶段企业交付实现发现

- `turbo` 在当前机器上会把根命令里的 `pnpm` 再次分发给子进程，因此仅用 `corepack pnpm <cmd>` 不够；验证时必须保证 PATH 里存在名为 `pnpm` 的可执行文件。
- 生产 compose 不能直接假定真实 `.env.production` 一定存在；使用 `ENV_FILE` 并默认回落到 `.env.production.example`，更适合本地演练和 CI 静态校验。
- 生产容器第一次启动前如果没有显式 bootstrap，`cms/site/worker` 很容易在空数据库上启动失败；把 `db push + seed` 放进一次性 `bootstrap` 服务是当前仓库最稳的最小方案。
- `health` 与 `ready` 必须分开：`health` 只反映进程存活，`ready` 才负责数据库、Redis、对象存储或上游 CMS 可达性。
- 站点容器内部访问 CMS 时应使用容器网络地址而不是宿主机回环；但对外暴露给浏览器的链接仍应由 CMS 自己的 `CMS_APP_URL` 决定。
- 运维脚本如果直接 `source` 环境文件，会覆盖调用方显式传入的环境变量，也会让恢复演练这类 mock/临时环境测试变得不可靠；改为“显式环境变量优先、环境文件只补默认值”后，脚本在本地、CI、演练三种场景都更稳定。
- `.env.production.example` 中包含空格值时必须加引号，否则 shell 脚本级的恢复演练会直接失败；这类问题单靠 `docker compose config` 不一定能暴露，必须做真实脚本演练。
- CMS 与 site 的 Playwright 烟测不能并行共用同一批默认端口；分开串行执行并在每次前调用 `scripts/free-local-dev-ports.sh` 才是当前仓库的稳定编排方式。
