import { readFileSync } from "node:fs";

describe("schema.prisma", () => {
  it("contains the Workspace model", () => {
    const schema = readFileSync("prisma/schema.prisma", "utf8");
    expect(schema).toContain("model Workspace");
  });
});
