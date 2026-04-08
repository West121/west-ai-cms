type ReadinessCheck = {
  name: string;
  status: "pass" | "fail" | "skip";
  detail: string;
};

export type ReadinessSnapshot = {
  ok: boolean;
  service: "site";
  timestamp: string;
  checks: ReadinessCheck[];
};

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

export function getSiteHealthSnapshot() {
  return {
    ok: true,
    service: "site" as const,
    timestamp: new Date().toISOString(),
    mode: isDemoModeEnabled() ? "demo" : "connected"
  };
}

async function checkCmsDependency() {
  const cmsBaseUrl = process.env.CMS_APP_URL;

  if (!cmsBaseUrl || isDemoModeEnabled()) {
    return createCheck("cms", "skip", "当前使用本地 demo/fallback 内容，不依赖外部 CMS");
  }

  try {
    const response = await fetch(`${cmsBaseUrl}/api/health`, {
      method: "GET",
      cache: "no-store"
    });

    if (!response.ok) {
      return createCheck("cms", "fail", `CMS 健康检查返回 HTTP ${response.status}`);
    }

    return createCheck("cms", "pass", "CMS 健康检查正常");
  } catch (error) {
    return createCheck(
      "cms",
      "fail",
      error instanceof Error ? error.message : "CMS 不可达"
    );
  }
}

function checkSiteUrl() {
  return process.env.SITE_APP_URL
    ? createCheck("site-url", "pass", "SITE_APP_URL 已配置")
    : createCheck("site-url", "skip", "未配置 SITE_APP_URL，适用于内部容器网络场景");
}

export async function getSiteReadinessSnapshot(): Promise<ReadinessSnapshot> {
  const checks = [checkSiteUrl(), await checkCmsDependency()];

  return {
    ok: checks.every((check) => check.status !== "fail"),
    service: "site",
    timestamp: new Date().toISOString(),
    checks
  };
}
