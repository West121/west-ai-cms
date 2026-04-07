import { createContentTypeInputSchema } from "../src/content-types/create-content-type";

describe("createContentTypeInputSchema", () => {
  it("accepts a valid content type definition", () => {
    const parsed = createContentTypeInputSchema.parse({
      workspaceId: "ws_1",
      name: "Blog Post",
      slug: "posts",
      supportsDraftPublish: true
    });

    expect(parsed.slug).toBe("posts");
  });
});
