import { checkEntryQuality } from "../src/quality-check";

describe("checkEntryQuality", () => {
  it("flags missing titles", () => {
    const result = checkEntryQuality({
      title: "",
      body: "A short body"
    });

    expect(result.passed).toBe(false);
    expect(result.issues).toContain("Missing title");
  });
});
