import { NextResponse } from "next/server";
import { getPublishedPageBySlug } from "@west-ai-cms/core/cms/service";
import { getCmsRepository } from "../../../../../../lib/cms-backend";
import { requireOptionalPublicApiToken } from "../../../../../../lib/public-api-token";

type RouteContext = {
  params: Promise<{
    slug: string;
    workspace: string;
  }>;
};

export async function GET(request: Request, context: RouteContext) {
  const tokenGuard = await requireOptionalPublicApiToken(request, "read:pages");

  if (!tokenGuard.ok) {
    return tokenGuard.response;
  }

  const { slug, workspace } = await context.params;
  const locale = new URL(request.url).searchParams.get("locale") ?? undefined;
  const page = await getPublishedPageBySlug(getCmsRepository(), workspace, slug, locale);

  if (!page) {
    return NextResponse.json({ error: "Page not found" }, { status: 404 });
  }

  return NextResponse.json(
    {
      data: page,
      meta: {
        slug,
        workspace,
        locale
      }
    },
    { status: 200 }
  );
}
