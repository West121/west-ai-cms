import {
  createContentTypeRecord,
  createInMemoryContentTypeRepository
} from "../src/content-types/service";

describe("createContentTypeRecord", () => {
  it("persists a content type in the repository", async () => {
    const repository = createInMemoryContentTypeRepository();

    const record = await createContentTypeRecord(
      {
        workspaceId: "acme",
        name: "Pages",
        slug: "pages",
        supportsDraftPublish: true,
        fields: [
          {
            name: "Title",
            slug: "title",
            type: "text"
          }
        ]
      },
      repository
    );

    expect(record.slug).toBe("pages");
    expect(repository.listByWorkspace("acme")).toHaveLength(1);
  });
});
