import { afterEach, describe, expect, it } from "vitest";
import { createWorkspaceSessionCookie, workspaceSessionCookieName } from "../../../packages/auth/src/session";
import { GET, POST } from "../src/app/api/admin/media/upload/route";

async function buildCookie(role: "OWNER" | "VIEWER") {
  process.env.AUTH_SECRET = "media-route-test-secret";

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
    "media-route-test-secret"
  );

  return `${workspaceSessionCookieName}=${cookie}`;
}

describe("admin media route", () => {
  afterEach(() => {
    delete process.env.AUTH_SECRET;
  });

  it("rejects anonymous requests", async () => {
    const response = await GET(
      new Request("http://localhost/api/admin/media/upload?workspaceId=workspace_acme")
    );

    expect(response.status).toBe(401);
  });

  it("rejects sessions without manage_media", async () => {
    const response = await GET(
      new Request("http://localhost/api/admin/media/upload?workspaceId=workspace_acme", {
        headers: {
          cookie: await buildCookie("VIEWER")
        }
      })
    );

    expect(response.status).toBe(403);
  });

  it("creates and lists media assets for authorized users", async () => {
    process.env.MEDIA_STORAGE_DRIVER = "memory";
    process.env.MEDIA_PUBLIC_BASE_URL = "http://localhost/media";
    const cookie = await buildCookie("OWNER");

    const file = {
      name: "hero.png",
      type: "image/png",
      size: 10,
      arrayBuffer: async () => new TextEncoder().encode("hero-bytes").buffer
    };
    const formData = {
      get(name: string) {
        switch (name) {
          case "workspaceId":
            return "workspace_acme";
          case "file":
            return file;
          case "title":
            return "Hero image";
          default:
            return null;
        }
      }
    };

    const createResponse = await POST({
      headers: new Headers({
        cookie
      }),
      formData: async () => formData
    } as unknown as Request);

    expect(createResponse.status).toBe(201);
    const createdPayload = (await createResponse.json()) as {
      data: { storageKey: string; url: string };
    };
    expect(createdPayload.data.storageKey).toContain("workspace_acme/");
    expect(createdPayload.data.url).toContain("http://localhost/media/workspace_acme/");

    const listResponse = await GET(
      new Request("http://localhost/api/admin/media/upload?workspaceId=workspace_acme", {
        headers: {
          cookie
        }
      })
    );
    const payload = (await listResponse.json()) as { data: Array<{ filename: string }> };

    expect(listResponse.status).toBe(200);
    expect(payload.data.some((item) => item.filename === "hero.png")).toBe(true);
  });
});
