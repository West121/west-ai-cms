# west-ai-cms

一个自托管的 Headless CMS 平台，采用 Next.js monorepo 架构。仓库包含 CMS 后台、示例站点、共享领域包、Prisma 数据模型、公开内容 API、管理 API、工作流状态流转，以及 AI 辅助编辑能力。

## 本地开发

1. 复制 `.env.example` 为 `.env`。
2. 执行 `pnpm install`。
3. 启动本地基础设施：`pnpm infra:up`
4. 检查端口占用：`pnpm ports:check`
5. 如需安全释放本地开发进程：`pnpm ports:free`
6. 一键联调：`pnpm dev:infra`

`pnpm dev:infra` 会先启动 `Postgres + Redis + MinIO`，再生成 Prisma Client、推送数据库结构、写入种子数据，最后启动宿主机上的 `cms/site` 开发服务。

## 环境变量

`.env.example` 已经按本地联调场景预置了默认值：

- `DATABASE_URL` 指向本地 Postgres
- `REDIS_URL` 指向本地 Redis
- `MEDIA_STORAGE_DRIVER=s3`，配合本地 MinIO
- `S3_ENDPOINT`、`S3_BUCKET`、`S3_ACCESS_KEY_ID`、`S3_SECRET_ACCESS_KEY`、`S3_PUBLIC_BASE_URL`
- `AUTH_SECRET`、`PREVIEW_TOKEN_SECRET`
- `CMS_APP_URL`、`SITE_APP_URL`

如果你只想跑内存模式，可以把 `MEDIA_STORAGE_DRIVER` 改成 `memory`，或者删掉 `DATABASE_URL` 让 CMS 回退到内存仓库。

## 脚本

- `pnpm dev`
- `pnpm dev:infra`
- `pnpm build`
- `pnpm lint`
- `pnpm test`
- `pnpm typecheck`
- `pnpm db:generate`
- `pnpm db:push`
- `pnpm db:seed`
- `pnpm ports:check`
- `pnpm ports:free`
- `pnpm infra:up`
- `pnpm infra:down`

## 应用

- `apps/cms`: CMS 管理后台、认证页、仪表盘、API
- `apps/site`: 消费公开 CMS 内容的示例站点

## 包

- `packages/db`: Prisma 数据模型、客户端、种子脚本
- `packages/core`: 内容建模、条目、发布工作流、媒体/Webhook 辅助、仓库实现
- `packages/auth`: 工作区会话与权限辅助
- `packages/ai`: AI 提供方抽象与质量检查
- `packages/ui`: 共享 UI
- `packages/sdk`: 面向消费站点的公开内容获取辅助

## 当前能力

- 工作区范围内的内容类型与条目
- 草稿、审核、批准、发布、归档、恢复工作流
- 页面、文章、导航、预览的公开交付接口
- 内容类型、条目、媒体元数据、Webhook、AI 操作的管理接口
- CMS 仪表盘页面用于模型管理与条目编辑
- 示例站点消费公开交付层
