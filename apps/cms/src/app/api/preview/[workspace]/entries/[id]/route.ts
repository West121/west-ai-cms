import { NextResponse } from "next/server";
import { getPreviewEntry } from "@west-ai-cms/core/cms/service";
import { verifyPreviewToken } from "@west-ai-cms/core/index";
import { getCmsRepository } from "../../../../../../lib/cms-backend";

type RouteContext = {
  params: Promise<{
    id: string;
    workspace: string;
  }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { id, workspace } = await context.params;
  const url = new URL(_request.url);
  const token = url.searchParams.get("token");
  const secret = process.env.PREVIEW_TOKEN_SECRET?.trim() ?? process.env.AUTH_SECRET?.trim() ?? "";
  const verified = token ? verifyPreviewToken(token, secret) : null;

  if (!verified || verified.workspaceSlug !== workspace || verified.entryId !== id) {
    return NextResponse.json({ error: "Preview access denied" }, { status: 403 });
  }

  const entry = await getPreviewEntry(getCmsRepository(), workspace, id);

  if (!entry) {
    return NextResponse.json({ error: "Preview entry not found" }, { status: 404 });
  }

  return NextResponse.json(
    {
      data: entry,
      meta: {
        id,
        workspace
      }
    },
    { status: 200 }
  );
}
