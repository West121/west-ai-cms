import { NextResponse } from "next/server";
import {
  createEntry,
  listEntries,
  transitionEntry,
  updateEntry
} from "@west-ai-cms/core/cms/service";
import { getCmsRepository } from "../../../../lib/cms-backend";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const workspaceId = url.searchParams.get("workspaceId");

  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }

  const data = await listEntries(getCmsRepository(), workspaceId);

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
    const record = await createEntry(getCmsRepository(), body);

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

  try {
    const record =
      "action" in body
        ? await transitionEntry(getCmsRepository(), body)
        : await updateEntry(getCmsRepository(), body);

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
