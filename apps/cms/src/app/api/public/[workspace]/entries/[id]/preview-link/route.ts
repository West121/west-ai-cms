import { NextResponse } from "next/server";
import { createPreviewToken } from "@west-ai-cms/core/index";

type RouteContext = {
  params: Promise<{
    workspace: string;
    id: string;
  }>;
};

function getPreviewTokenSecret() {
  return process.env.PREVIEW_TOKEN_SECRET?.trim() ?? process.env.AUTH_SECRET?.trim() ?? null;
}

export async function GET(request: Request, context: RouteContext) {
  const { workspace, id } = await context.params;
  const secret = getPreviewTokenSecret();

  if (!workspace.trim()) {
    return NextResponse.json({ error: "workspace is required" }, { status: 400 });
  }

  if (!secret) {
    return NextResponse.json(
      { error: "Preview token secret is not configured" },
      { status: 500 }
    );
  }

  const token = createPreviewToken(
    {
      workspaceSlug: workspace,
      entryId: id
    },
    secret
  );
  const baseUrl = process.env.CMS_APP_URL?.trim() || new URL(request.url).origin;
  const previewUrl = new URL(`/api/preview/${workspace}/entries/${id}`, baseUrl);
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
