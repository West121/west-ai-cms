import { NextResponse } from "next/server";
import { createApiToken, listApiTokens } from "@west-ai-cms/core/cms/service";
import { getCmsRepository } from "../../../../lib/cms-backend";
import { requireAdminGuard } from "../../../../lib/admin-guard";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const workspaceId = url.searchParams.get("workspaceId");
  const guard = await requireAdminGuard(request, {
    permission: "manage_tokens",
    workspaceId
  });

  if (!guard.ok) {
    return guard.response;
  }

  const data = await listApiTokens(getCmsRepository(), guard.workspaceId);
  return NextResponse.json({ data }, { status: 200 });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const workspaceId =
    body && typeof body === "object" && typeof body.workspaceId === "string"
      ? body.workspaceId
      : null;

  const guard = await requireAdminGuard(request, {
    permission: "manage_tokens",
    workspaceId
  });

  if (!guard.ok) {
    return guard.response;
  }

  try {
    const data = await createApiToken(getCmsRepository(), {
      ...(body && typeof body === "object" ? body : {}),
      workspaceId: guard.workspaceId
    });

    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Invalid API token payload"
      },
      { status: 400 }
    );
  }
}
