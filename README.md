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
- `pnpm docker:prod:config`
- `pnpm lint`
- `pnpm ops:check`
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

## 健康检查

两个应用都提供匿名健康接口：

- `CMS /api/health`: 进程存活检查
- `CMS /api/ready`: 运行依赖与关键配置检查
- `Site /api/health`: 进程存活检查
- `Site /api/ready`: 对 CMS 上游与站点配置的就绪检查

本地或容器启动后可执行：

- `pnpm ops:check`
- `pnpm ops:alerts`

它会依次请求四个健康接口，适合作为部署后烟测脚本。
`ops:alerts` 会在 `ready` 通过后继续拉取 CMS metrics，并按环境变量中的阈值对队列失败数、排队数、Webhook 失败数做告警判断；超限时会以非零状态退出。
这些运维脚本会优先保留你显式传入的环境变量，只用 `.env` 或 `.env.production` 补默认值；需要切换配置文件时可传 `ENV_FILE=/path/to/file`。

## 生产交付

第四阶段会补齐以下交付文件：

- GitHub Actions CI 工作流
- `cms/site/worker` 生产 Dockerfile
- `docker-compose.prod.yml`
- `.env.production.example`

生产部署建议使用容器编排入口，而不是复用本地 `dev-with-infra.sh`。本地开发仍以 `pnpm dev:infra` 为主。

最小生产流程：

1. 复制 `.env.production.example` 为 `.env.production`
2. 按实际域名、密钥和对象存储参数修改 `.env.production`
3. 执行 `ENV_FILE=.env.production pnpm docker:prod:config`
4. 执行 `ENV_FILE=.env.production pnpm docker:prod:up`
5. 执行 `CMS_APP_URL=<你的 CMS 地址> SITE_APP_URL=<你的 Site 地址> pnpm ops:check`

`docker-compose.prod.yml` 会先启动基础设施和 `bootstrap` 服务，自动完成 `db push + seed`，然后再启动 `cms/site/worker`。

## 备份与恢复

最小数据库备份与恢复入口：

- `ENV_FILE=.env.production pnpm ops:backup`
- `ENV_FILE=.env.production pnpm ops:restore -- ./backups/postgres-YYYYMMDD-HHMMSS.sql`
- `ENV_FILE=.env.production pnpm ops:drill -- ./backups/postgres-YYYYMMDD-HHMMSS.sql`

默认会对生产 compose 中的 `postgres` 服务执行 `pg_dump` 和 `psql`。如果你的 Docker CLI 不在 PATH，可通过 `DOCKER_BIN=/绝对路径/docker` 覆盖。

恢复演练会在生产 compose 的 `postgres` 容器内创建一个临时数据库，导入备份后执行最小校验 SQL，再自动清理临时数据库，不会修改主库。
