import { db } from "../../../../packages/db/src/index";
import net from "node:net";

type ReadinessCheck = {
  name: string;
  status: "pass" | "fail" | "skip";
  detail: string;
};

export type ReadinessSnapshot = {
  ok: boolean;
  service: "cms" | "site";
  timestamp: string;
  checks: ReadinessCheck[];
};

const connectTimeoutMs = 2000;

function createCheck(
  name: string,
  status: "pass" | "fail" | "skip",
  detail: string
): ReadinessCheck {
  return { name, status, detail };
}

function isDemoModeEnabled() {
  return process.env.CMS_DEMO_MODE === "true";
}

async function checkDatabase(): Promise<ReadinessCheck> {
  if (!process.env.DATABASE_URL) {
    return isDemoModeEnabled()
      ? createCheck("database", "skip", "未配置 DATABASE_URL，当前使用 demo/in-memory 模式")
      : createCheck("database", "fail", "缺少 DATABASE_URL");
  }

  try {
    await db.$queryRawUnsafe("SELECT 1");
    return createCheck("database", "pass", "数据库连接正常");
  } catch (error) {
    return createCheck(
      "database",
      "fail",
      error instanceof Error ? error.message : "数据库连接失败"
    );
  }
}

async function checkTcpDependency(name: string, urlValue: string | undefined) {
  if (!urlValue) {
    return createCheck(name, "skip", `未配置 ${name.toUpperCase()} 依赖地址`);
  }

  try {
    const parsed = new URL(urlValue);
    const port = Number(parsed.port || (parsed.protocol === "rediss:" ? 6380 : 6379));
    const host = parsed.hostname;

    await new Promise<void>((resolve, reject) => {
      const socket = net.createConnection({ host, port });
      const timeout = setTimeout(() => {
        socket.destroy();
        reject(new Error(`${name} 连接超时`));
      }, connectTimeoutMs);

      socket.once("connect", () => {
        clearTimeout(timeout);
        socket.end();
        resolve();
      });

      socket.once("error", (error) => {
        clearTimeout(timeout);
        reject(error);
      });
    });

    return createCheck(name, "pass", `${name} 连接正常`);
  } catch (error) {
    return createCheck(
      name,
      "fail",
      error instanceof Error ? error.message : `${name} 连接失败`
    );
  }
}

async function checkMediaStorage() {
  const driver = process.env.MEDIA_STORAGE_DRIVER ?? "memory";

  if (driver === "memory") {
    return createCheck("media", "skip", "当前使用内存媒体存储");
  }

  const endpoint = process.env.S3_ENDPOINT;
  const accessKey = process.env.S3_ACCESS_KEY_ID;
  const secretKey = process.env.S3_SECRET_ACCESS_KEY;
  const bucket = process.env.S3_BUCKET;

  if (!endpoint || !accessKey || !secretKey || !bucket) {
    return createCheck("media", "fail", "S3/MinIO 配置不完整");
  }

  try {
    const response = await fetch(endpoint, {
      method: "GET",
      cache: "no-store"
    });

    return createCheck(
      "media",
      "pass",
      `媒体存储端点可达（HTTP ${response.status}）`
    );
  } catch (error) {
    return createCheck(
      "media",
      "fail",
      error instanceof Error ? error.message : "媒体存储端点不可达"
    );
  }
}

function checkSecrets(): ReadinessCheck[] {
  const checks: ReadinessCheck[] = [];

  checks.push(
    process.env.AUTH_SECRET
      ? createCheck("auth", "pass", "AUTH_SECRET 已配置")
      : createCheck("auth", "fail", "缺少 AUTH_SECRET")
  );

  checks.push(
    process.env.PREVIEW_TOKEN_SECRET
      ? createCheck("preview", "pass", "PREVIEW_TOKEN_SECRET 已配置")
      : createCheck("preview", "fail", "缺少 PREVIEW_TOKEN_SECRET")
  );

  return checks;
}

export function getCmsHealthSnapshot() {
  return {
    ok: true,
    service: "cms" as const,
    timestamp: new Date().toISOString(),
    mode: isDemoModeEnabled() ? "demo" : "connected"
  };
}

export async function getCmsReadinessSnapshot(): Promise<ReadinessSnapshot> {
  const checks = [
    ...checkSecrets(),
    await checkDatabase(),
    await checkTcpDependency("redis", process.env.REDIS_URL),
    await checkMediaStorage()
  ];

  return {
    ok: checks.every((check) => check.status !== "fail"),
    service: "cms",
    timestamp: new Date().toISOString(),
    checks
  };
}
