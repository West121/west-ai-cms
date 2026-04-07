# i18n 与本地 Docker 基础设施任务计划

## Goal

为 CMS 和站点增加中英文切换，并补齐本地 Docker 基础设施与真实浏览器验证链路。

## Current Phase

- `complete`: 实现、联调与真实浏览器验证完成

## Phases

| Phase | Status | Outcome |
|---|---|---|
| 1. 审核现有实现 | complete | 确认双应用结构、测试入口、环境变量与当前文案形态 |
| 2. 确定 i18n 方案 | complete | 确定 `site` 用 URL 路由，`cms` 用 cookie 路由 |
| 3. 确定本地基础设施方案 | complete | 确定只容器化 `Postgres + Redis + MinIO` |
| 4. 输出设计文档 | complete | 已保存到 `docs/plans/` |
| 5. 输出实施计划 | complete | 已保存到 `docs/superpowers/plans/` |
| 6. 进入实现 | complete | `site/cms` i18n、本地 Docker 基础设施、端口治理和浏览器测试已完成 |

## Priority Order

1. 固化设计与执行计划
2. 完成 `site/cms` i18n 落地与中文默认文案
3. 完成本地 Docker 基础设施与端口治理
4. 完成真实浏览器测试与最终验证

## Errors Encountered

| Error | Attempt | Resolution |
|---|---|---|
| `next-intl` 的 `site` 和 `cms` 是否应共享同一路由模式存在歧义 | 1 | 最终拆分为 `site` URL 路由、`cms` cookie 路由 |
| 根目录 `.env` 没有自动传递到 `packages/db` 的 Prisma/seed 脚本 | 1 | 根脚本和 `packages/db` 的 `seed` 脚本已统一接入 `.env` |
| `site` 的 `as-needed` 默认中文路由导致 `/` 与 `/zh-CN` 循环跳转 | 1 | 切换为 `localePrefix: "always"`，根路径稳定跳转到 `/zh-CN` |
| 中文化后 CMS Playwright 文案选择器过宽 | 1 | 改为基于真实标题和按钮的精确断言 |
