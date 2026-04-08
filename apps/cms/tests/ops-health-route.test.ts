import { afterEach, describe, expect, it, vi } from "vitest";

const { readinessMock } = vi.hoisted(() => ({
  readinessMock: vi.fn()
}));

vi.mock("../src/lib/runtime-checks", () => ({
  getCmsHealthSnapshot: () => ({
    ok: true,
    service: "cms",
    timestamp: "2026-04-08T00:00:00.000Z",
    mode: "connected"
  }),
  getCmsReadinessSnapshot: readinessMock
}));

import { GET as healthGET } from "../src/app/api/health/route";
import { GET as readyGET } from "../src/app/api/ready/route";

describe("cms ops health routes", () => {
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
    expect(payload.data.service).toBe("cms");
  });

  it("returns 200 when the instance is ready", async () => {
    readinessMock.mockResolvedValue({
      ok: true,
      service: "cms",
      timestamp: "2026-04-08T00:00:00.000Z",
      checks: [{ name: "database", status: "pass", detail: "ok" }]
    });

    const response = await readyGET();
    expect(response.status).toBe(200);
  });

  it("returns 503 when readiness checks fail", async () => {
    readinessMock.mockResolvedValue({
      ok: false,
      service: "cms",
      timestamp: "2026-04-08T00:00:00.000Z",
      checks: [{ name: "database", status: "fail", detail: "down" }]
    });

    const response = await readyGET();
    expect(response.status).toBe(503);
  });
});
