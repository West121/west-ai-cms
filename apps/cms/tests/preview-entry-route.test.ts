import { afterEach, describe, expect, it } from "vitest";
import { GET } from "../src/app/api/preview/[workspace]/entries/[id]/route";
import { createPreviewToken } from "@west-ai-cms/core/index";

describe("preview entry route", () => {
  afterEach(() => {
    delete process.env.PREVIEW_TOKEN_SECRET;
    delete process.env.AUTH_SECRET;
  });

  it("rejects preview requests without a signed token", async () => {
    const response = await GET(
      new Request("http://localhost/api/preview/acme/entries/page_home"),
      {
        params: Promise.resolve({
          workspace: "acme",
          id: "page_home"
        })
      }
    );

    expect(response.status).toBe(403);
  });

  it("returns a preview entry with a valid signed token", async () => {
    process.env.PREVIEW_TOKEN_SECRET = "preview-secret";
    const now = new Date();

    const token = createPreviewToken(
      {
        workspaceSlug: "acme",
        entryId: "page_home",
        now,
        expiresInSeconds: 300
      },
      "preview-secret"
    );

    const response = await GET(
      new Request(
        `http://localhost/api/preview/acme/entries/page_home?token=${token}`
      ),
      {
        params: Promise.resolve({
          workspace: "acme",
          id: "page_home"
        })
      }
    );

    expect(response.status).toBe(200);
  });
});
