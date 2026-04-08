import { NextResponse } from "next/server";
import { listAuditLogs } from "@west-ai-cms/core/cms/service";
import { getCmsRepository } from "../../../../lib/cms-backend";
import { requireAdminGuard } from "../../../../lib/admin-guard";

function normalizeQueryParam(value: string | null) {
  const nextValue = value?.trim();
  return nextValue ? nextValue : undefined;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const workspaceId = normalizeQueryParam(url.searchParams.get("workspaceId"));

  if (!workspaceId) {
    return NextResponse.json(
      { error: "workspaceId is required" },
      {
        status: 400
      }
    );
  }

  const guard = await requireAdminGuard(request, {
    permission: "manage_workspace",
    workspaceId
  });

  if (!guard.ok) {
    return guard.response;
  }

  const data = await listAuditLogs(getCmsRepository(), {
    workspaceId: guard.workspaceId,
    action: normalizeQueryParam(url.searchParams.get("action")),
    targetType: normalizeQueryParam(url.searchParams.get("targetType")),
    actorId: normalizeQueryParam(url.searchParams.get("actorId"))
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
