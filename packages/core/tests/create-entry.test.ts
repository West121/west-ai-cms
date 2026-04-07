import { createEntryInputSchema } from "../src/entries/create-entry";

describe("createEntryInputSchema", () => {
  it("accepts entry input for a content type", () => {
    const parsed = createEntryInputSchema.parse({
      workspaceId: "ws_1",
      contentTypeSlug: "posts",
      values: {
        title: "Hello world",
        excerpt: "Short summary"
      }
    });

    expect(parsed.values.title).toBe("Hello world");
  });
});
