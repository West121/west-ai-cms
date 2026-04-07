import { NextResponse } from "next/server";
import { createAiGeneration } from "@west-ai-cms/core/cms/service";
import { getAiProvider, getCmsRepository } from "../../../../../lib/cms-backend";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    title?: string | null;
    body?: string | null;
    workspaceId?: string;
    entryId?: string;
  };

  const provider = getAiProvider();
  const data = await provider.checkEntry({
    title: body.title,
    body: body.body
  });

  if (body.workspaceId) {
    await createAiGeneration(getCmsRepository(), {
      workspaceId: body.workspaceId,
      entryId: body.entryId,
      kind: "quality_check",
      provider: provider.name,
      prompt: "Check entry quality",
      input: {
        title: body.title ?? null,
        body: body.body ?? null
      },
      output: data as Record<string, unknown>,
      accepted: false
    });
  }

  return NextResponse.json({ data }, { status: 200 });
}
