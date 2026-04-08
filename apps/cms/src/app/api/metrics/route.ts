import { NextResponse } from "next/server";
import { getCmsRepository, getJobQueue } from "../../../lib/cms-backend";
import { requireOpsAccess } from "../../../lib/ops-auth";
import { collectOpsMetrics } from "../../../lib/ops-metrics";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const workspaceId = url.searchParams.get("workspaceId");
  const workspaceSlug = url.searchParams.get("workspaceSlug");

  const access = await requireOpsAccess(request, {
    workspaceId,
    workspaceSlug
  });

  if (!access.ok) {
    return access.response;
  }

  const data = await collectOpsMetrics({
    repository: getCmsRepository(),
    queue: getJobQueue(),
    workspaceId: access.workspaceId,
    workspaceSlug: access.workspaceSlug
  });

  return NextResponse.json(
    {
      data,
      meta: {
        accessMode: access.mode
      }
    },
    { status: 200 }
  );
}
