import { GET, POST } from "../src/app/api/admin/webhooks/route";

describe("admin webhooks route", () => {
  it("creates and lists webhook endpoints", async () => {
    const createResponse = await POST(
      new Request("http://localhost/api/admin/webhooks", {
        method: "POST",
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          name: "Content Published",
          eventName: "content.published",
          targetUrl: "https://example.com/webhooks/content"
        })
      })
    );

    expect(createResponse.status).toBe(201);

    const listResponse = await GET(
      new Request("http://localhost/api/admin/webhooks?workspaceId=workspace_acme")
    );
    const payload = (await listResponse.json()) as { data: Array<{ eventName: string }> };

    expect(listResponse.status).toBe(200);
    expect(payload.data.some((item) => item.eventName === "content.published")).toBe(true);
  });
});
