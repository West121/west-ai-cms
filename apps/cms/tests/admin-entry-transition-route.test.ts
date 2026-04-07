import { PATCH, POST } from "../src/app/api/admin/entries/route";

describe("admin entry transition route", () => {
  it("updates and transitions an entry through review and publish", async () => {
    const createResponse = await POST(
      new Request("http://localhost/api/admin/entries", {
        method: "POST",
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          contentTypeSlug: "posts",
          title: "Workflow entry",
          slug: "workflow-entry",
          values: {
            body: "Draft body"
          }
        })
      })
    );

    const created = (await createResponse.json()) as { data: { id: string } };

    const updateResponse = await PATCH(
      new Request("http://localhost/api/admin/entries", {
        method: "PATCH",
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          entryId: created.data.id,
          title: "Workflow entry updated",
          values: {
            body: "Updated body"
          }
        })
      })
    );

    expect(updateResponse.status).toBe(200);

    const reviewResponse = await PATCH(
      new Request("http://localhost/api/admin/entries", {
        method: "PATCH",
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          entryId: created.data.id,
          action: "submit_review"
        })
      })
    );

    expect(reviewResponse.status).toBe(200);

    const approveResponse = await PATCH(
      new Request("http://localhost/api/admin/entries", {
        method: "PATCH",
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          entryId: created.data.id,
          action: "approve"
        })
      })
    );

    expect(approveResponse.status).toBe(200);

    const publishResponse = await PATCH(
      new Request("http://localhost/api/admin/entries", {
        method: "PATCH",
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          entryId: created.data.id,
          action: "publish"
        })
      })
    );

    expect(publishResponse.status).toBe(200);
  });
});
