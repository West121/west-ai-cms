import {
  createEntryRecord,
  createInMemoryEntryRepository
} from "../src/entries/service";

describe("createEntryRecord", () => {
  it("persists an entry with a draft revision", async () => {
    const repository = createInMemoryEntryRepository();

    const record = await createEntryRecord(
      {
        workspaceId: "acme",
        contentTypeSlug: "posts",
        slug: "hello-world",
        title: "Hello world",
        values: {
          body: "First post"
        }
      },
      repository
    );

    expect(record.slug).toBe("hello-world");
    expect(record.revision.state).toBe("draft");
    expect(repository.listByWorkspace("acme")).toHaveLength(1);
  });
});
