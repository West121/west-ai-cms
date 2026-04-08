import { NextResponse } from "next/server";
import { getPublishedNavigationByKey } from "@west-ai-cms/core/cms/service";
import { getCmsRepository } from "../../../../../../lib/cms-backend";
import { requireOptionalPublicApiToken } from "../../../../../../lib/public-api-token";

type RouteContext = {
  params: Promise<{
    key: string;
    workspace: string;
  }>;
};

export async function GET(request: Request, context: RouteContext) {
  const tokenGuard = await requireOptionalPublicApiToken(request, "read:navigation");

  if (!tokenGuard.ok) {
    return tokenGuard.response;
  }

  const { key, workspace } = await context.params;
  const locale = new URL(request.url).searchParams.get("locale") ?? undefined;
  const navigation = await getPublishedNavigationByKey(
    getCmsRepository(),
    workspace,
    key,
    locale
  );

  if (!navigation) {
    return NextResponse.json({ error: "Navigation not found" }, { status: 404 });
  }

  return NextResponse.json(
    {
      data: navigation,
      meta: {
        key,
        workspace,
        locale
      }
    },
    { status: 200 }
  );
}
