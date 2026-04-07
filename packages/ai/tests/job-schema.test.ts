import { aiJobSchema } from "../src/job-schema";

describe("aiJobSchema", () => {
  it("parses a queued AI job", () => {
    const parsed = aiJobSchema.parse({
      id: "job_1",
      kind: "generate-field",
      status: "queued",
      workspaceId: "acme",
      input: {
        fieldName: "Title"
      }
    });

    expect(parsed.kind).toBe("generate-field");
    expect(parsed.status).toBe("queued");
  });
});
