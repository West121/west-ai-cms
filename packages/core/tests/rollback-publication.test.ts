import { selectRollbackRevision } from "../src/publication/rollback-publication";

describe("selectRollbackRevision", () => {
  it("selects an earlier published revision for rollback", () => {
    expect(
      selectRollbackRevision(
        [
          { id: "rev_1", publishedAt: "2026-01-01T00:00:00.000Z" },
          { id: "rev_2", publishedAt: "2026-01-02T00:00:00.000Z" }
        ],
        "rev_2"
      )
    ).toBe("rev_1");
  });
});
