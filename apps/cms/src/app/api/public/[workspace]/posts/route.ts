import { NextResponse } from "next/server";
import { listPublishedPostsByWorkspaceSlug } from "@west-ai-cms/core/cms/service";
import { getCmsRepository } from "../../../../../lib/cms-backend";
import { requireOptionalPublicApiToken } from "../../../../../lib/public-api-token";

type RouteContext = {
  params: Promise<{
    workspace: string;
  }>;
};

export async function GET(request: Request, context: RouteContext) {
  const tokenGuard = await requireOptionalPublicApiToken(request, "read:posts");

  if (!tokenGuard.ok) {
    return tokenGuard.response;
  }

  const { workspace } = await context.params;
  const locale = new URL(request.url).searchParams.get("locale") ?? undefined;
  const data = await listPublishedPostsByWorkspaceSlug(
    getCmsRepository(),
    workspace,
    locale
  );

  return NextResponse.json(
    {
      data,
      meta: {
        count: data.length,
        locale
      }
    },
    { status: 200 }
  );
}
