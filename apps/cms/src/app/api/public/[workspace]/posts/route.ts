import { NextResponse } from "next/server";
import { listPublishedPostsByWorkspaceSlug } from "@west-ai-cms/core/cms/service";
import { getCmsRepository } from "../../../../../lib/cms-backend";

type RouteContext = {
  params: Promise<{
    workspace: string;
  }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { workspace } = await context.params;
  const data = await listPublishedPostsByWorkspaceSlug(getCmsRepository(), workspace);

  return NextResponse.json(
    {
      data,
      meta: {
        count: data.length
      }
    },
    { status: 200 }
  );
}
