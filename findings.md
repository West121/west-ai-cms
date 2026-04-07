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
