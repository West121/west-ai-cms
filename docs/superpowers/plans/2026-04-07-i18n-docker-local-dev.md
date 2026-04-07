# i18n 与本地 Docker 基础设施实施计划

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为 CMS 后台和公开站点接入中英文切换能力，并补齐本地 Docker 基础设施与真实浏览器验证链路。

**Architecture:** `apps/site` 使用带 URL 的 `next-intl` 路由，`apps/cms` 使用 cookie 持久化语言但不改 URL。基础设施只容器化 `Postgres + Redis + MinIO`，应用继续在宿主机运行，通过脚本处理端口占用和联调启动。

**Tech Stack:** Next.js 15, React 19, next-intl, Docker Compose, PostgreSQL, Redis, MinIO, Vitest, Playwright

---

## Chunk 1: i18n 基础层

### Task 1: 引入共享 i18n 结构

**Files:**
- Create: `packages/i18n/package.json`
- Create: `packages/i18n/tsconfig.json`
- Create: `packages/i18n/src/index.ts`
- Create: `packages/i18n/src/types.ts`
- Create: `packages/i18n/src/locales.ts`
- Create: `packages/i18n/messages/zh-CN.ts`
- Create: `packages/i18n/messages/en.ts`
- Modify: `pnpm-workspace.yaml`
- Modify: `package.json`

- [ ] **Step 1: 写字典读取与 locale 类型测试**
  - 新增 `packages/i18n/tests/messages.test.ts`
  - 覆盖默认 locale、字典存在性、关键 key 对齐

- [ ] **Step 2: 运行测试确认失败**
  - Run: `pnpm --filter @west-ai-cms/i18n test`

- [ ] **Step 3: 写最小实现**
  - 实现 locale 枚举、默认语言、字典导出

- [ ] **Step 4: 再次运行测试**
  - Run: `pnpm --filter @west-ai-cms/i18n test`

- [ ] **Step 5: 补构建与类型检查**
  - Run: `pnpm --filter @west-ai-cms/i18n typecheck`

### Task 2: 统一语言 cookie 与请求辅助函数

**Files:**
- Create: `packages/i18n/src/cookies.ts`
- Create: `packages/i18n/src/server.ts`
- Test: `packages/i18n/tests/cookies.test.ts`

- [ ] **Step 1: 写 cookie 解析与回退策略测试**
- [ ] **Step 2: 运行测试确认失败**
- [ ] **Step 3: 实现 locale cookie 读写辅助函数**
- [ ] **Step 4: 运行 i18n 测试通过**

## Chunk 2: `apps/site` 多语言路由

### Task 3: 为 site 接入 next-intl 路由

**Files:**
- Modify: `apps/site/package.json`
- Create: `apps/site/src/i18n/routing.ts`
- Create: `apps/site/src/i18n/request.ts`
- Create: `apps/site/src/i18n/navigation.ts`
- Create: `apps/site/src/middleware.ts`
- Modify: `apps/site/next.config.ts`
- Modify: `apps/site/tsconfig.json`

- [ ] **Step 1: 安装并声明 `next-intl` 依赖**
- [ ] **Step 2: 写路由配置与 request 配置测试**
- [ ] **Step 3: 接入 middleware 与 locale 路由**
- [ ] **Step 4: 跑 `apps/site` 的 typecheck**

### Task 4: 重构 site 页面到 locale 路由

**Files:**
- Move/Create: `apps/site/src/app/[locale]/layout.tsx`
- Move/Create: `apps/site/src/app/[locale]/page.tsx`
- Move/Create: `apps/site/src/app/[locale]/blog/page.tsx`
- Move/Create: `apps/site/src/app/[locale]/blog/[slug]/page.tsx`
- Modify: `apps/site/src/lib/cms-client.ts`
- Modify: `apps/site/tests/site-home.test.tsx`
- Modify: `apps/site/tests/site-navigation.test.tsx`
- Modify: `apps/site/tests/blog-page-data.test.ts`

- [ ] **Step 1: 写页面路由与默认中文渲染测试**
- [ ] **Step 2: 将页面迁移到 `[locale]` 结构**
- [ ] **Step 3: 接入字典文案与语言切换器**
- [ ] **Step 4: 跑 site 单测**

### Task 5: site 示例内容与预览入口双语化

**Files:**
- Modify: `apps/site/src/lib/cms-client.ts`
- Modify: `packages/sdk/src/client.ts`
- Modify: 相关 fallback/seed 映射文件
- Test: `apps/site/tests/cms-client.test.ts`
- Test: `apps/site/tests/e2e/site-preview.spec.ts`

- [ ] **Step 1: 让 fallback 内容按 locale 返回中文/英文**
- [ ] **Step 2: 让预览入口文案进入字典**
- [ ] **Step 3: 更新测试断言**

## Chunk 3: `apps/cms` 无前缀语言切换

### Task 6: 为 CMS 接入 cookie 驱动的 next-intl

**Files:**
- Modify: `apps/cms/package.json`
- Create: `apps/cms/src/i18n/request.ts`
- Create: `apps/cms/src/components/i18n/locale-switcher.tsx`
- Modify: `apps/cms/src/middleware.ts`
- Modify: `apps/cms/next.config.ts`

- [ ] **Step 1: 安装 `next-intl` 并接 request config**
- [ ] **Step 2: 在 middleware 中保留鉴权逻辑并加入 locale cookie 处理**
- [ ] **Step 3: 为后台增加语言切换入口**
- [ ] **Step 4: 跑 CMS typecheck**

### Task 7: 把 CMS 默认文案全部接入字典

**Files:**
- Modify: `apps/cms/src/app/(auth)/login/page.tsx`
- Modify: `apps/cms/src/app/(dashboard)/content/page.tsx`
- Modify: `apps/cms/src/app/(dashboard)/models/page.tsx`
- Modify: `apps/cms/src/components/content/entries-admin-shell.tsx`
- Modify: `apps/cms/src/components/models/content-models-manager.tsx`
- Modify: 其他后台组件中硬编码字符串
- Test: `apps/cms/tests/*`

- [ ] **Step 1: 扫描硬编码英文文案并登记替换范围**
- [ ] **Step 2: 优先替换登录页、内容页、模型页、状态提示**
- [ ] **Step 3: 更新 Vitest 断言，避免依赖旧英文默认值**
- [ ] **Step 4: 跑 CMS 单测**

### Task 8: 将种子内容与 fallback 内容改为中文默认

**Files:**
- Modify: `packages/db/prisma/seed.mjs`
- Modify: `packages/core/src/cms/memory-repository.ts`
- Modify: `apps/cms/src/lib/mock-content.ts`
- Modify: `apps/site/src/lib/cms-client.ts`
- Test: 相关公共 API 与页面测试

- [ ] **Step 1: 把默认标题、摘要、导航、示例文章改为中文**
- [ ] **Step 2: 保留英文版本供 locale 切换使用**
- [ ] **Step 3: 更新受影响测试**

## Chunk 4: Docker 基础设施

### Task 9: 增加 Docker Compose 基础设施编排

**Files:**
- Create: `docker-compose.yml`
- Create: `docker/minio/init-bucket.sh`
- Create: `docker/postgres/init.sql`（如需要）
- Modify: `.env.example`
- Modify: `README.md`

- [ ] **Step 1: 定义 Postgres、Redis、MinIO 服务与卷**
- [ ] **Step 2: 加健康检查、默认凭据与端口映射**
- [ ] **Step 3: 补环境变量说明**
- [ ] **Step 4: 文档写明宿主机如何连接 Docker 基础设施**

### Task 10: 增加端口与本地启动脚本

**Files:**
- Create: `scripts/check-ports.sh`
- Create: `scripts/free-local-dev-ports.sh`
- Create: `scripts/dev-with-infra.sh`
- Modify: `package.json`
- Modify: `README.md`

- [ ] **Step 1: 写端口检测脚本，覆盖 `3000/3001/5432/6379/9000/9001`**
- [ ] **Step 2: 写安全释放脚本，只杀监听这些端口的本地开发进程**
- [ ] **Step 3: 写一键启动脚本，先起 compose，再起宿主机 app**
- [ ] **Step 4: 手工验证脚本输出与异常路径**

## Chunk 5: 真实验证

### Task 11: 更新 Playwright 配置适配 Docker 基础设施与 i18n

**Files:**
- Modify: `apps/cms/playwright.config.ts`
- Modify: `apps/site/playwright.config.ts`
- Modify: `apps/cms/tests/e2e/cms-authoring.spec.ts`
- Modify: `apps/site/tests/e2e/site-preview.spec.ts`

- [ ] **Step 1: 让测试显式使用中文默认环境**
- [ ] **Step 2: 增加英文切换后的浏览器断言**
- [ ] **Step 3: 确保端口复用与旧进程清理逻辑不互相冲突**

### Task 12: 执行完整本地联调验证

**Files:**
- Modify: `progress.md`
- Modify: `findings.md`
- Modify: `task_plan.md`

- [ ] **Step 1: 启动 Docker 基础设施**
  - Run: `docker compose up -d`

- [ ] **Step 2: 生成并推送数据库结构，写入种子**
  - Run: `pnpm db:generate`
  - Run: `pnpm db:push`
  - Run: `pnpm db:seed`

- [ ] **Step 3: 启动宿主机应用**
  - Run: `pnpm dev` 或 `scripts/dev-with-infra.sh`

- [ ] **Step 4: 跑基础验证**
  - Run: `pnpm test`
  - Run: `pnpm typecheck`
  - Run: `pnpm build`

- [ ] **Step 5: 跑真实浏览器测试**
  - Run: `pnpm --dir apps/cms exec playwright test --config playwright.config.ts`
  - Run: `pnpm --dir apps/site exec playwright test --config playwright.config.ts`

- [ ] **Step 6: 记录最终结果**
  - 把通过命令、端口情况、compose 状态写入 `progress.md`

## 完成标准

- `site` 默认中文，支持英文 URL 切换
- `cms` 默认中文，支持不改 URL 的语言切换
- 默认示例内容与 UI 文案可中英文切换
- `docker compose` 可启动 `Postgres + Redis + MinIO`
- 宿主机上的 `cms/site` 能成功连接 Docker 基础设施
- 所有测试、构建和 Playwright 真实浏览器验证通过
