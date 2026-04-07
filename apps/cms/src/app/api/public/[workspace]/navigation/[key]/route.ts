import { NextResponse } from "next/server";
import { getPublishedNavigationByKey } from "@west-ai-cms/core/cms/service";
import { getCmsRepository } from "../../../../../../lib/cms-backend";

type RouteContext = {
  params: Promise<{
    key: string;
    workspace: string;
  }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { key, workspace } = await context.params;
  const navigation = await getPublishedNavigationByKey(getCmsRepository(), workspace, key);

  if (!navigation) {
    return NextResponse.json({ error: "Navigation not found" }, { status: 404 });
  }

  return NextResponse.json(
    {
      data: navigation,
      meta: {
        key,
        workspace
      }
    },
    { status: 200 }
  );
}
