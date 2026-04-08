import { afterEach, describe, expect, it, vi } from "vitest";

const { readinessMock } = vi.hoisted(() => ({
  readinessMock: vi.fn()
}));

vi.mock("../src/lib/runtime-checks", () => ({
  getSiteHealthSnapshot: () => ({
    ok: true,
    service: "site",
    timestamp: "2026-04-08T00:00:00.000Z",
    mode: "connected"
  }),
  getSiteReadinessSnapshot: readinessMock
}));

import { GET as healthGET } from "../src/app/api/health/route";
import { GET as readyGET } from "../src/app/api/ready/route";

describe("site ops health routes", () => {
  afterEach(() => {
    readinessMock.mockReset();
  });

  it("returns a liveness payload", async () => {
    const response = await healthGET();
    expect(response.status).toBe(200);

    const payload = (await response.json()) as {
      data: { ok: boolean; service: string };
    };

    expect(payload.data.ok).toBe(true);
    expect(payload.data.service).toBe("site");
  });

  it("returns 200 when the site is ready", async () => {
    readinessMock.mockResolvedValue({
      ok: true,
      service: "site",
      timestamp: "2026-04-08T00:00:00.000Z",
      checks: [{ name: "cms", status: "pass", detail: "ok" }]
    });

    const response = await readyGET();
    expect(response.status).toBe(200);
  });

  it("returns 503 when the upstream cms check fails", async () => {
    readinessMock.mockResolvedValue({
      ok: false,
      service: "site",
      timestamp: "2026-04-08T00:00:00.000Z",
      checks: [{ name: "cms", status: "fail", detail: "down" }]
    });

    const response = await readyGET();
    expect(response.status).toBe(503);
  });
});
