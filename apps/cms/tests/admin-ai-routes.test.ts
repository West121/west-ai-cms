import { POST as generateFieldPOST } from "../src/app/api/admin/ai/generate-field/route";
import { POST as generateDraftPOST } from "../src/app/api/admin/ai/generate-draft/route";
import { POST as checkEntryPOST } from "../src/app/api/admin/ai/check-entry/route";
import { getCmsRepository } from "../src/lib/cms-backend";
import { listAiGenerations } from "@west-ai-cms/core/cms/service";

describe("admin ai routes", () => {
  it("returns a field suggestion", async () => {
    const response = await generateFieldPOST(
      new Request("http://localhost/api/admin/ai/generate-field", {
        method: "POST",
        body: JSON.stringify({
          fieldName: "Summary",
          contentTypeName: "Posts"
        })
      })
    );

    expect(response.status).toBe(200);
  });

  it("returns a draft suggestion", async () => {
    const response = await generateDraftPOST(
      new Request("http://localhost/api/admin/ai/generate-draft", {
        method: "POST",
        body: JSON.stringify({
          contentTypeName: "Posts",
          title: "Hello world"
        })
      })
    );

    expect(response.status).toBe(200);
  });

  it("returns a quality check result", async () => {
    const response = await checkEntryPOST(
      new Request("http://localhost/api/admin/ai/check-entry", {
        method: "POST",
        body: JSON.stringify({
          title: "",
          body: "Draft body"
        })
      })
    );

    expect(response.status).toBe(200);
  });

  it("records the provider used for persisted AI generations", async () => {
    const before = await listAiGenerations(getCmsRepository(), "workspace_acme");

    const response = await generateDraftPOST(
      new Request("http://localhost/api/admin/ai/generate-draft", {
        method: "POST",
        body: JSON.stringify({
          contentTypeName: "Posts",
          title: "Provider metadata",
          workspaceId: "workspace_acme",
          entryId: "entry_provider_metadata"
        })
      })
    );

    expect(response.status).toBe(200);

    const after = await listAiGenerations(getCmsRepository(), "workspace_acme");
    expect(after).toHaveLength(before.length + 1);
    expect(after.at(-1)?.provider).toBe("mock");
  });
});
