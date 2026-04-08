import { NextResponse } from "next/server";
import { searchWorkspaceContent } from "@west-ai-cms/core/cms/service";
import { getCmsRepository } from "../../../../lib/cms-backend";
import { requireAdminGuard } from "../../../../lib/admin-guard";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const workspaceId = url.searchParams.get("workspaceId");
  const q = url.searchParams.get("q") ?? "";

  const guard = await requireAdminGuard(request, {
    permission: "edit_content",
    workspaceId
  });

  if (!guard.ok) {
    return guard.response;
  }

  const data = await searchWorkspaceContent(getCmsRepository(), {
    workspaceId: guard.workspaceId,
    query: q
  });

  return NextResponse.json(
    {
      data,
      meta: {
        count: data.length
      }
    },
    {
      status: 200
    }
  );
}
