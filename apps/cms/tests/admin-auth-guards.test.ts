import { afterEach, describe, expect, it } from "vitest";
import { createWorkspaceSessionCookie, workspaceSessionCookieName } from "../../../packages/auth/src/session";
import { requireAdminGuard } from "../src/lib/admin-guard";

function buildRequest(cookie?: string) {
  return new Request("http://localhost/api/admin/content-types?workspaceId=workspace_acme", {
    headers: cookie ? { cookie } : undefined
  });
}

async function sessionCookie(role: "OWNER" | "VIEWER") {
  process.env.AUTH_SECRET = "guard-test-secret";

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
    "guard-test-secret"
  );

  return `${workspaceSessionCookieName}=${cookie}`;
}

describe("admin guard", () => {
  afterEach(() => {
    delete process.env.AUTH_SECRET;
  });

  it("rejects anonymous requests", async () => {
    const result = await requireAdminGuard(buildRequest(), {
      permission: "manage_models",
      workspaceId: "workspace_acme"
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(401);
    }
  });

  it("rejects sessions without the required permission", async () => {
    const result = await requireAdminGuard(
      buildRequest(await sessionCookie("VIEWER")),
      {
        permission: "manage_models",
        workspaceId: "workspace_acme"
      }
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(403);
    }
  });

  it("allows sessions with the required permission", async () => {
    const result = await requireAdminGuard(
      buildRequest(await sessionCookie("OWNER")),
      {
        permission: "manage_models",
        workspaceId: "workspace_acme"
      }
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.session.membership.role).toBe("OWNER");
      expect(result.workspaceId).toBe("workspace_acme");
    }
  });
});
