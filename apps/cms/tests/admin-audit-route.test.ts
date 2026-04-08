import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createWorkspaceSessionCookie,
  workspaceSessionCookieName
} from "../../../packages/auth/src/session";

const { listAuditLogsMock } = vi.hoisted(() => ({
  listAuditLogsMock: vi.fn()
}));

vi.mock("../src/lib/cms-backend", () => ({
  getCmsRepository: () => ({
    listAuditLogs: listAuditLogsMock
  })
}));

describe("admin audit route", () => {
  afterEach(() => {
    delete process.env.AUTH_SECRET;
    listAuditLogsMock.mockReset();
    vi.resetModules();
  });

  it("rejects anonymous requests", async () => {
    const { GET } = await import("../src/app/api/admin/audit/route");
    const response = await GET(
      new Request("http://localhost/api/admin/audit?workspaceId=workspace_acme")
    );

    expect(response.status).toBe(401);
  });

  it("rejects sessions without manage_workspace", async () => {
    const { GET } = await import("../src/app/api/admin/audit/route");
    const response = await GET(
      new Request("http://localhost/api/admin/audit?workspaceId=workspace_acme", {
        headers: {
          cookie: await buildCookie("VIEWER")
        }
      })
    );

    expect(response.status).toBe(403);
  });

  it("requires workspaceId", async () => {
    const { GET } = await import("../src/app/api/admin/audit/route");
    const response = await GET(
      new Request("http://localhost/api/admin/audit", {
        headers: {
          cookie: await buildCookie("OWNER")
        }
      })
    );

    expect(response.status).toBe(400);
  });

  it("lists audit logs with basic filters", async () => {
    listAuditLogsMock.mockResolvedValue([
      {
        id: "audit_1",
        workspaceId: "workspace_acme",
        actorId: "user_admin",
        action: "entry.publish",
        targetType: "entry",
        targetId: "entry_1",
        metadata: { revisionId: "rev_1" },
        createdAt: "2026-04-08T00:00:00.000Z"
      }
    ]);

    const { GET } = await import("../src/app/api/admin/audit/route");
    const response = await GET(
      new Request(
        "http://localhost/api/admin/audit?workspaceId=workspace_acme&action=entry.publish&targetType=entry&actorId=user_admin",
        {
          headers: {
            cookie: await buildCookie("OWNER")
          }
        }
      )
    );

    expect(response.status).toBe(200);
    expect(listAuditLogsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: "workspace_acme",
        action: "entry.publish",
        targetType: "entry",
        actorId: "user_admin"
      })
    );

    const payload = (await response.json()) as {
      data: Array<{ id: string; action: string }>;
      meta: { count: number };
    };

    expect(payload.meta.count).toBe(1);
    expect(payload.data[0]?.id).toBe("audit_1");
  });
});

async function buildCookie(role: "OWNER" | "VIEWER") {
  process.env.AUTH_SECRET = "audit-route-test-secret";

  const cookie = await createWorkspaceSessionCookie(
    {
      userId: "user_admin",
      workspace: {
        id: "workspace_acme",
        slug: "acme",
        name: "Acme Publishing"
      },
      membership: {
        userId: "user_admin",
        workspaceId: "workspace_acme",
        role
      }
    },
    "audit-route-test-secret"
  );

  return `${workspaceSessionCookieName}=${cookie}`;
}
