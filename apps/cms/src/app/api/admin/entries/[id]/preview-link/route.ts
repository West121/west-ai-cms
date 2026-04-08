import { NextResponse } from "next/server";
import { createPreviewToken } from "@west-ai-cms/core/index";
import { requireAdminGuard } from "../../../../../../lib/admin-guard";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

function getPreviewTokenSecret() {
  return process.env.PREVIEW_TOKEN_SECRET?.trim() ?? process.env.AUTH_SECRET?.trim() ?? null;
}

function normalizeWorkspaceSlug(input: string) {
  return input.startsWith("workspace_") ? input.slice("workspace_".length) : input;
}

export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const url = new URL(request.url);
  const explicitWorkspaceSlug =
    url.searchParams.get("workspaceSlug") ?? url.searchParams.get("workspace");
  const explicitWorkspaceId = url.searchParams.get("workspaceId");
  const guard = await requireAdminGuard(request, {
    permission: "edit_content",
    workspaceId: explicitWorkspaceId?.trim() || null,
    workspaceSlug: explicitWorkspaceSlug?.trim() || null
  });
  const secret = getPreviewTokenSecret();

  if (!guard.ok) {
    return guard.response;
  }

  if (!secret) {
    return NextResponse.json(
      { error: "Preview token secret is not configured" },
      { status: 500 }
    );
  }

  const token = createPreviewToken(
    {
      workspaceSlug:
        explicitWorkspaceSlug?.trim() ||
        (explicitWorkspaceId ? normalizeWorkspaceSlug(explicitWorkspaceId.trim()) : "") ||
        guard.workspaceSlug,
      entryId: id
    },
    secret
  );
  const baseUrl = process.env.CMS_APP_URL?.trim() || new URL(request.url).origin;
  const previewUrl = new URL(
    `/api/preview/${
      explicitWorkspaceSlug?.trim() ||
      (explicitWorkspaceId ? normalizeWorkspaceSlug(explicitWorkspaceId.trim()) : "") ||
      guard.workspaceSlug
    }/entries/${id}`,
    baseUrl
  );
  previewUrl.searchParams.set("token", token);

  return NextResponse.json(
    {
      data: {
        previewUrl: previewUrl.toString()
      }
    },
    { status: 200 }
  );
}
