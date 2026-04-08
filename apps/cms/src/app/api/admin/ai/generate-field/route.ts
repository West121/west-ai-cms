import { NextResponse } from "next/server";
import { createAiGeneration } from "@west-ai-cms/core/cms/service";
import { getAiProvider, getCmsRepository } from "../../../../../lib/cms-backend";
import { requireAdminGuard } from "../../../../../lib/admin-guard";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    fieldName?: string;
    contentTypeName?: string;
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

  if (!body.fieldName || !body.contentTypeName) {
    return NextResponse.json(
      { error: "fieldName and contentTypeName are required" },
      { status: 400 }
    );
  }

  const provider = getAiProvider();
  const data = await provider.generateField({
    fieldName: body.fieldName,
    contentTypeName: body.contentTypeName
  });

  if (body.workspaceId) {
    await createAiGeneration(getCmsRepository(), {
      workspaceId: guard.workspaceId,
      entryId: body.entryId,
      kind: "field",
      fieldName: body.fieldName,
      provider: provider.name,
      prompt: `Generate ${body.fieldName} for ${body.contentTypeName}`,
      input: {
        fieldName: body.fieldName,
        contentTypeName: body.contentTypeName
      },
      output: {
        value: data.value,
        confidence: data.confidence
      },
      accepted: false
    });
  }

  return NextResponse.json({ data }, { status: 200 });
}
