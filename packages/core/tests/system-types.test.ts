import { systemContentTypes } from "../src/content-types/system-types";

describe("systemContentTypes", () => {
  it("includes the built-in pages and posts content types", () => {
    expect(systemContentTypes.map((type) => type.slug)).toEqual(
      expect.arrayContaining(["pages", "posts"])
    );
  });
});
