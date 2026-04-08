import { NextResponse } from "next/server";
import {
  createContentType,
  listContentTypes
} from "@west-ai-cms/core/cms/service";
import { getCmsRepository } from "../../../../lib/cms-backend";
import { requireAdminGuard } from "../../../../lib/admin-guard";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const workspaceId = url.searchParams.get("workspaceId");

  const guard = await requireAdminGuard(request, {
    permission: "manage_models",
    workspaceId
  });

  if (!guard.ok) {
    return guard.response;
  }

  const data = await listContentTypes(getCmsRepository(), guard.workspaceId);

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

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const workspaceId = body && typeof body === "object" ? body.workspaceId : null;
  const guard = await requireAdminGuard(request, {
    permission: "manage_models",
    workspaceId: typeof workspaceId === "string" ? workspaceId : null
  });

  if (!guard.ok) {
    return guard.response;
  }

  try {
    const record = await createContentType(getCmsRepository(), {
      ...body,
      workspaceId: guard.workspaceId
    });

    return NextResponse.json(
      {
        data: record
      },
      {
        status: 201
      }
    );
  } catch {
    return NextResponse.json(
      {
        error: "Invalid content type payload"
      },
      {
        status: 400
      }
    );
  }
}
