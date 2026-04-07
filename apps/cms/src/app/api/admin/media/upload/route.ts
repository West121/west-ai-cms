import { NextResponse } from "next/server";
import {
  createMediaAsset,
  listMediaAssets
} from "@west-ai-cms/core/cms/service";
import { getCmsRepository, getMediaStorage } from "../../../../../lib/cms-backend";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const workspaceId = url.searchParams.get("workspaceId");

  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }

  const data = await listMediaAssets(getCmsRepository(), workspaceId);
  return NextResponse.json({ data }, { status: 200 });
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();

    const workspaceId = formData.get("workspaceId");
    const file = formData.get("file");

    if (typeof workspaceId !== "string" || file == null) {
      return NextResponse.json({ error: "Invalid media upload payload" }, { status: 400 });
    }

    const data = await createMediaAsset(
      getCmsRepository(),
      getMediaStorage(),
      {
        workspaceId,
        file,
        title:
          typeof formData.get("title") === "string" ? formData.get("title") : undefined,
        altText:
          typeof formData.get("altText") === "string"
            ? formData.get("altText")
            : undefined
      }
    );

    return NextResponse.json({ data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid media upload payload" }, { status: 400 });
  }
}
