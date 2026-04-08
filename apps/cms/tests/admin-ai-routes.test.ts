import { afterEach, describe, expect, it } from "vitest";
import { createWorkspaceSessionCookie, workspaceSessionCookieName } from "../../../packages/auth/src/session";
import { POST as generateFieldPOST } from "../src/app/api/admin/ai/generate-field/route";
import { POST as generateDraftPOST } from "../src/app/api/admin/ai/generate-draft/route";
import { POST as checkEntryPOST } from "../src/app/api/admin/ai/check-entry/route";
import { getCmsRepository } from "../src/lib/cms-backend";
import { listAiGenerations } from "@west-ai-cms/core/cms/service";

async function buildCookie(role: "OWNER" | "VIEWER") {
  process.env.AUTH_SECRET = "ai-test-secret";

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
    "ai-test-secret"
  );

  return `${workspaceSessionCookieName}=${cookie}`;
}

describe("admin ai routes", () => {
  afterEach(() => {
    delete process.env.AUTH_SECRET;
  });

  it("rejects anonymous requests", async () => {
    const response = await generateFieldPOST(
      new Request("http://localhost/api/admin/ai/generate-field", {
        method: "POST",
        body: JSON.stringify({
          fieldName: "Summary",
          contentTypeName: "Posts"
        })
      })
    );

    expect(response.status).toBe(401);
  });

  it("allows authorized requests and persists ai generations", async () => {
    const cookie = await buildCookie("VIEWER");
    const before = await listAiGenerations(getCmsRepository(), "workspace_acme");

    const response = await generateDraftPOST(
      new Request("http://localhost/api/admin/ai/generate-draft", {
        method: "POST",
        headers: {
          cookie,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          contentTypeName: "Posts",
          title: "Provider metadata",
          workspaceId: "workspace_acme",
          entryId: "entry_provider_metadata"
        })
      })
    );

    expect(response.status).toBe(200);

    const after = await listAiGenerations(getCmsRepository(), "workspace_acme");
    expect(after).toHaveLength(before.length + 1);
    expect(after.at(-1)?.provider).toBe("mock");

    const checkResponse = await checkEntryPOST(
      new Request("http://localhost/api/admin/ai/check-entry", {
        method: "POST",
        headers: {
          cookie,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          title: "",
          body: "Draft body",
          workspaceId: "workspace_acme"
        })
      })
    );

    expect(checkResponse.status).toBe(200);
  });
});
