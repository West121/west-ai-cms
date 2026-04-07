# i18n 与本地 Docker 基础设施设计

## 目标

为 `west-ai-cms` 增加可切换的中英文界面，并把本地开发基础设施标准化为 `Docker Compose + 宿主机 Next.js` 的混合运行方式。最终要求是：

- `apps/site` 支持公开站点多语言，默认中文，英文可切换
- `apps/cms` 支持后台语言切换，默认中文，切换时不改 URL
- 示例内容、默认按钮文案、提示文案、测试断言都纳入 i18n
- `Postgres + Redis + MinIO` 通过 Docker Compose 本地启动
- `cms/site` 继续在宿主机运行
- 具备端口清理与真实浏览器测试能力

## 约束

- 不引入整套微服务或容器化应用层，保持本地调试轻量
- 不通过 URL 切换 CMS 后台语言
- 对公开站点优先考虑 SEO 与可分享性
- 保持现有 monorepo 结构，不做大规模目录重构

## 方案选择

### 方案 A：两个应用都用不改 URL 的 cookie 语言切换

优点：
- 实现统一
- UI 切换逻辑简单

缺点：
- `site` 各语言没有独立 URL
- SEO 和分享体验弱
- `next-intl` 在 `localePrefix: 'never'` 下对 `alternate links` 支持较弱

### 方案 B：`site` 用 URL 路由，`cms` 用 cookie 路由

优点：
- 公开站点有独立语言 URL，适合 SEO 与分享
- 后台仍保持固定 URL，不影响管理体验
- 与 `next-intl` 官方推荐用法更一致

缺点：
- 两个应用的 i18n 接入模式不同
- 测试覆盖需要分开设计

### 结论

采用方案 B：

- `apps/site` 使用 `next-intl` 路由模式，推荐 `localePrefix: 'as-needed'`
  - 默认中文不带前缀
  - 英文带 `/en`
- `apps/cms` 使用 `next-intl` 的无前缀模式或等价 cookie 模式
  - 通过 cookie 记录语言
  - 切换语言时不改后台 URL

## i18n 设计

### 语言范围

- 首期语言：`zh-CN`、`en`
- 默认语言：`zh-CN`

### 文案层次

分为三层：

1. UI 壳层文案
   - 登录页
   - 后台页面标题、按钮、状态提示
   - 站点导航、预览链接、空状态、说明文案

2. 默认示例内容
   - 首页标题与摘要
   - 博客示例文章标题与摘要
   - 导航名称
   - 默认 workspace 展示文案

3. 测试断言文案
   - Vitest
   - Playwright
   - 需要避免把测试强耦合到英文默认值

### 字典组织

建议新增共享字典层，例如：

- `packages/i18n/messages/zh-CN.ts`
- `packages/i18n/messages/en.ts`
- `packages/i18n/src/get-messages.ts`

字典按功能域拆分：

- `common`
- `cms.auth`
- `cms.models`
- `cms.entries`
- `cms.media`
- `cms.webhooks`
- `site.home`
- `site.blog`

### 运行时策略

#### `apps/site`

- 通过 `next-intl` 路由和 middleware 解析 locale
- 首屏使用路由 locale 渲染
- 页面内提供语言切换器
- 切换后跳转到对应 locale 路由

#### `apps/cms`

- 通过 cookie 读取当前语言
- 服务端组件和客户端组件都从当前语言上下文取文案
- 提供后台语言切换器，切换时更新 cookie
- 切换后刷新当前页面，不改 URL

## Docker 基础设施设计

### 范围

只容器化基础设施：

- PostgreSQL
- Redis
- MinIO

应用层保持宿主机运行：

- `apps/cms`
- `apps/site`

### 端口规划

建议默认端口：

- `cms`: `3000`
- `site`: `3001`
- `postgres`: `5432`
- `redis`: `6379`
- `minio api`: `9000`
- `minio console`: `9001`

### Compose 原则

- 所有基础设施都带健康检查
- 持久卷保留数据库和对象存储内容
- 提供默认账号密码用于本地开发
- `.env.example` 补充本地 Docker 运行变量

### 环境变量映射

- `DATABASE_URL` 指向 Docker 中的 Postgres
- `REDIS_URL` 指向 Docker 中的 Redis
- `S3_ENDPOINT` 指向本地 MinIO
- `S3_BUCKET`、`S3_ACCESS_KEY_ID`、`S3_SECRET_ACCESS_KEY` 与 compose 默认值对应
- `S3_PUBLIC_BASE_URL` / `MEDIA_PUBLIC_BASE_URL` 指向 MinIO 公网地址或本地代理地址

## 测试与验证设计

### 单元与集成测试

- 更新现有 Vitest 测试，避免只断言英文文案
- i18n 相关逻辑增加字典、cookie、路由解析单测
- Docker 环境本身不作为 Vitest 前置条件

### 浏览器真实测试

分两类：

1. CMS Playwright
   - 登录
   - 内容管理
   - 预览链接
   - 语言切换后文案变化

2. Site Playwright
   - 首页与博客页
   - 中文默认首屏
   - 英文切换后内容变化
   - 预览链接可见

### 端口占用处理

新增本地脚本：

- 启动前清理 `3000/3001/5432/6379/9000/9001`
- 或者在 compose 启动前只检测并提示冲突

建议同时提供：

- 安全检测脚本：只报冲突
- 本地开发脚本：自动释放已知端口占用

## 风险与取舍

### 风险 1：`site` 与 `cms` 的 i18n 模式不同

接受这个复杂度，因为两者目标不同：

- 站点看 SEO
- 后台看操作连续性

### 风险 2：默认示例内容会与真实内容模型耦合

控制方式：

- 只把“示例种子内容”做双语
- 不在首期做完整多语言内容模型

### 风险 3：测试对文案敏感

控制方式：

- 断言优先使用稳定语义元素
- 只在确实需要时断言具体文案

## 本次设计结论

本次改造采用以下最终方案：

- `apps/site`：`next-intl` + URL 路由，默认中文，英文通过 URL 切换
- `apps/cms`：`next-intl` + cookie 语言存储，切换语言但不改 URL
- 基础设施：`Docker Compose` 启动 `Postgres + Redis + MinIO`
- 应用：继续宿主机运行 `cms/site`
- 验证：单测、集成测试、构建、Docker 本地联调、Playwright 真实浏览器测试
