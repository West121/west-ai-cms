import { GET, POST } from "../src/app/api/admin/media/upload/route";

describe("admin media route", () => {
  it("creates and lists media assets", async () => {
    process.env.MEDIA_STORAGE_DRIVER = "memory";
    process.env.MEDIA_PUBLIC_BASE_URL = "http://localhost/media";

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
      formData: async () => formData
    } as unknown as Request);

    expect(createResponse.status).toBe(201);

    const listResponse = await GET(
      new Request("http://localhost/api/admin/media/upload?workspaceId=workspace_acme")
    );
    const payload = (await listResponse.json()) as { data: Array<{ filename: string }> };

    expect(listResponse.status).toBe(200);
    expect(payload.data.some((item) => item.filename === "hero.png")).toBe(true);
  });
});
