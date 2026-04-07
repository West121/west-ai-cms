import { NextResponse } from "next/server";
import { getPublishedPageBySlug } from "@west-ai-cms/core/cms/service";
import { getCmsRepository } from "../../../../../../lib/cms-backend";

type RouteContext = {
  params: Promise<{
    slug: string;
    workspace: string;
  }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { slug, workspace } = await context.params;
  const page = await getPublishedPageBySlug(getCmsRepository(), workspace, slug);

  if (!page) {
    return NextResponse.json({ error: "Page not found" }, { status: 404 });
  }

  return NextResponse.json(
    {
      data: page,
      meta: {
        slug,
        workspace
      }
    },
    { status: 200 }
  );
}
