# 下一阶段产品化任务计划

## Goal

规划并推进下一阶段主功能开发，将当前可运行的 CMS 骨架扩展为更完整的平台产品。

## Current Phase

- `complete`: 第四阶段企业交付已完成，CI/CD、生产容器化、健康检查、监控告警、备份恢复与恢复演练均已落地并验证

## Phases

| Phase | Status | Outcome |
|---|---|---|
| 1. 盘点当前能力与缺口 | complete | 当前平台骨架、i18n、本地基础设施与验证链路已完成 |
| 2. 拆分下一阶段子项目 | complete | 已拆为四阶段路线，且第一阶段细分为 1A/1B/1C |
| 3. 输出阶段设计文档 | complete | 已保存到 `docs/plans/2026-04-07-productization-roadmap-design.md` |
| 4. 输出阶段实施计划 | complete | 第一阶段计划已写入 `docs/superpowers/plans/2026-04-07-product-foundation-phase-1.md` |
| 5. 并行开发与验收 | complete | 第一至四阶段能力已全部落地并完成验收，当前计划无未完成实现项 |

## Priority Order

1. 先把范围从“大而全”拆成阶段化子项目
2. 明确第一阶段必须完成的主功能集
3. 为每个阶段定义验收标准与并行开发边界
4. 再进入实现与持续监督
5. 当前计划已完成，后续工作进入新的迭代阶段而不是当前计划的剩余项

## Errors Encountered

| Error | Attempt | Resolution |
|---|---|---|
| “完成所有新功能”范围过大 | 1 | 需要先拆分子项目，再对第一阶段做设计与开发 |
| Site Playwright 启动时报 `EADDRINUSE:3000` | 1 | 复用端口清理脚本后重跑，通过真实浏览器验证 |
| `planning-with-files` 的 `session-catchup.py` 默认路径不存在 | 1 | 直接基于仓库内现有 `task_plan.md`、`progress.md` 和 `git status` 恢复上下文 |
| CMS 与 site Playwright 并发拉起时再次触发 `EADDRINUSE:3000` | 1 | 改为端口清理后分开重跑站点浏览器套件，确认问题来自本地并发启动而非功能实现 |
| 当前 shell 默认找不到 `pnpm/corepack/docker` | 1 | 使用绝对路径与临时 PATH/shim 继续验证，确认问题来自本机 PATH 配置而非仓库代码 |
| `.env.production.example` 中带空格的值导致恢复演练脚本 `source` 失败 | 1 | 给值补引号，并把运维脚本统一改成“环境变量优先、环境文件只补默认值”的加载模式 |
