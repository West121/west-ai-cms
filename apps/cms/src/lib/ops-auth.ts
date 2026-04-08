import { NextResponse } from "next/server";
import { requireAdminGuard } from "./admin-guard";

export type OpsAccessResult =
  | {
      ok: true;
      workspaceId: string;
      workspaceSlug: string;
      mode: "token" | "session";
    }
  | {
      ok: false;
      response: NextResponse;
    };

function resolveBearerToken(request: Request) {
  const header = request.headers.get("authorization");

  if (!header?.startsWith("Bearer ")) {
    return null;
  }

  const token = header.slice("Bearer ".length).trim();
  return token.length > 0 ? token : null;
}

export async function requireOpsAccess(
  request: Request,
  input: {
    workspaceId?: string | null;
    workspaceSlug?: string | null;
  }
): Promise<OpsAccessResult> {
  const configuredToken = process.env.OPS_METRICS_TOKEN?.trim() || null;
  const bearerToken = resolveBearerToken(request);

  if (configuredToken && bearerToken === configuredToken) {
    if (!input.workspaceId || !input.workspaceSlug) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "workspaceId and workspaceSlug are required for token access" },
          { status: 400 }
        )
      };
    }

    return {
      ok: true,
      workspaceId: input.workspaceId,
      workspaceSlug: input.workspaceSlug,
      mode: "token"
    };
  }

  if (bearerToken && configuredToken && bearerToken !== configuredToken) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid ops token" }, { status: 401 })
    };
  }

  const guarded = await requireAdminGuard(request, {
    permission: "manage_workspace",
    workspaceId: input.workspaceId,
    workspaceSlug: input.workspaceSlug
  });

  if (!guarded.ok) {
    return guarded;
  }

  return {
    ok: true,
    workspaceId: guarded.workspaceId,
    workspaceSlug: guarded.workspaceSlug,
    mode: "session"
  };
}
