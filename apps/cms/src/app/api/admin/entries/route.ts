import { NextResponse } from "next/server";
import {
  createEntry,
  listEntries,
  transitionEntry,
  updateEntry
} from "@west-ai-cms/core/cms/service";
import type { WorkspacePermissionKey } from "../../../../../../../packages/auth/src/permissions";
import { getCmsRepository } from "../../../../lib/cms-backend";
import { requireAdminGuard } from "../../../../lib/admin-guard";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const workspaceId = url.searchParams.get("workspaceId");

  const guard = await requireAdminGuard(request, {
    permission: "edit_content",
    workspaceId
  });

  if (!guard.ok) {
    return guard.response;
  }

  const data = await listEntries(getCmsRepository(), guard.workspaceId);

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
    permission: "create_content",
    workspaceId: typeof workspaceId === "string" ? workspaceId : null
  });

  if (!guard.ok) {
    return guard.response;
  }

  try {
    const record = await createEntry(getCmsRepository(), {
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
        error: "Invalid entry payload"
      },
      {
        status: 400
      }
    );
  }
}

export async function PATCH(request: Request) {
  const body = await request.json().catch(() => null);

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid entry payload" }, { status: 400 });
  }

  const workspaceId = "workspaceId" in body && typeof body.workspaceId === "string" ? body.workspaceId : null;
  const permission: WorkspacePermissionKey =
    "action" in body
      ? body.action === "submit_review"
        ? "submit_review"
        : body.action === "approve"
          ? "approve_content"
          : body.action === "publish" || body.action === "rollback"
            ? "publish_content"
            : "edit_content"
      : "edit_content";

  const guard = await requireAdminGuard(request, {
    permission,
    workspaceId
  });

  if (!guard.ok) {
    return guard.response;
  }

  try {
    const record =
      "action" in body
        ? await transitionEntry(getCmsRepository(), {
            ...body,
            workspaceId: guard.workspaceId
          })
        : await updateEntry(getCmsRepository(), {
            ...body,
            workspaceId: guard.workspaceId
          });

    return NextResponse.json({ data: record }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Invalid entry payload"
      },
      { status: 400 }
    );
  }
}
