import { GET, POST } from "../src/app/api/admin/content-types/route";

describe("admin content types route", () => {
  it("lists seeded content types for a workspace", async () => {
    const response = await GET(
      new Request("http://localhost/api/admin/content-types?workspaceId=workspace_acme")
    );
    const payload = (await response.json()) as { data: Array<{ slug: string }> };

    expect(response.status).toBe(200);
    expect(payload.data.some((item) => item.slug === "pages")).toBe(true);
  });

  it("creates a content type with fields", async () => {
    const response = await POST(
      new Request("http://localhost/api/admin/content-types", {
        method: "POST",
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          name: "FAQs",
          slug: "faqs",
          fields: [
            {
              name: "Question",
              slug: "question",
              type: "text"
            }
          ]
        })
      })
    );

    expect(response.status).toBe(201);
  });
});
