import { POST } from "../src/app/api/admin/entries/route";

describe("admin entries route", () => {
  it("returns 201 for a valid payload", async () => {
    const response = await POST(
      new Request("http://localhost/api/admin/entries", {
        method: "POST",
        body: JSON.stringify({
          workspaceId: "acme",
          contentTypeSlug: "posts",
          title: "Hello world",
          values: {
            body: "First post"
          }
        })
      })
    );

    expect(response.status).toBe(201);
  });
});
