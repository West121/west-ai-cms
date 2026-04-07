import { NextResponse } from "next/server";
import {
  createContentType,
  listContentTypes
} from "@west-ai-cms/core/cms/service";
import { getCmsRepository } from "../../../../lib/cms-backend";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const workspaceId = url.searchParams.get("workspaceId");

  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }

  const data = await listContentTypes(getCmsRepository(), workspaceId);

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

  try {
    const record = await createContentType(getCmsRepository(), body);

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
