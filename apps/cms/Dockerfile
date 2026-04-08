FROM node:22-bookworm-slim AS builder

ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV NEXT_TELEMETRY_DISABLED=1

WORKDIR /workspace

RUN corepack enable

COPY . .

RUN pnpm install --frozen-lockfile
RUN pnpm db:generate
RUN pnpm --dir apps/cms build

FROM node:22-bookworm-slim AS runner

ENV NODE_ENV=production
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV NEXT_TELEMETRY_DISABLED=1

WORKDIR /workspace

RUN corepack enable
RUN useradd --create-home --uid 1001 appuser

COPY --from=builder --chown=appuser:appuser /workspace /workspace

USER appuser

EXPOSE 3000

CMD ["pnpm", "--dir", "apps/cms", "exec", "next", "start", "--hostname", "0.0.0.0", "--port", "3000"]
