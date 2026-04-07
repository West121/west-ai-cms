import { GET } from "../src/app/api/public/[workspace]/posts/route";

describe("public posts route", () => {
  it("returns 200 for published posts", async () => {
    const response = await GET(new Request("http://localhost/api/public/acme/posts"), {
      params: Promise.resolve({ workspace: "acme" })
    });

    expect(response.status).toBe(200);
  });
});
