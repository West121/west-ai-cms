import { NextResponse } from "next/server";
import { createAiGeneration } from "@west-ai-cms/core/cms/service";
import { getAiProvider, getCmsRepository } from "../../../../../lib/cms-backend";
import { requireAdminGuard } from "../../../../../lib/admin-guard";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    contentTypeName?: string;
    title?: string;
    workspaceId?: string;
    entryId?: string;
  };

  const guard = await requireAdminGuard(request, {
    permission: "use_ai",
    workspaceId: body.workspaceId ?? null
  });

  if (!guard.ok) {
    return guard.response;
  }

  if (!body.contentTypeName || !body.title) {
    return NextResponse.json(
      { error: "contentTypeName and title are required" },
      { status: 400 }
    );
  }

  const provider = getAiProvider();
  const data = await provider.generateDraft({
    contentTypeName: body.contentTypeName,
    title: body.title
  });

  if (body.workspaceId) {
    await createAiGeneration(getCmsRepository(), {
      workspaceId: guard.workspaceId,
      entryId: body.entryId,
      kind: "draft",
      provider: provider.name,
      prompt: `Generate draft for ${body.contentTypeName}`,
      input: {
        contentTypeName: body.contentTypeName,
        title: body.title
      },
      output: data as Record<string, unknown>,
      accepted: false
    });
  }

  return NextResponse.json({ data }, { status: 200 });
}
