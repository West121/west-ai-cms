import { NextResponse } from "next/server";
import {
  createWebhook,
  listWebhooks,
  queueWebhookDelivery
} from "@west-ai-cms/core/cms/service";
import { getCmsRepository, getJobQueue } from "../../../../lib/cms-backend";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isQueuedWebhookPayload(
  value: Record<string, unknown>
): value is {
  workspaceId: string;
  webhookId: string;
  eventName: string;
  payload: Record<string, unknown>;
  attempt?: number;
} {
  return (
    typeof value.workspaceId === "string" &&
    typeof value.webhookId === "string" &&
    typeof value.eventName === "string" &&
    isPlainObject(value.payload) &&
    (value.attempt === undefined || typeof value.attempt === "number")
  );
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const workspaceId = url.searchParams.get("workspaceId");

  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }

  const data = await listWebhooks(getCmsRepository(), workspaceId);
  return NextResponse.json({ data }, { status: 200 });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);

  if (!isPlainObject(body)) {
    return NextResponse.json({ error: "Invalid webhook payload" }, { status: 400 });
  }

  try {
    if ("targetUrl" in body) {
      const data = await createWebhook(getCmsRepository(), body);
      return NextResponse.json({ data }, { status: 201 });
    }

    if (isQueuedWebhookPayload(body)) {
      const repository = getCmsRepository();
      const data = await queueWebhookDelivery(repository, body);
      const webhook = (await listWebhooks(repository, body.workspaceId)).find(
        (item) => item.id === body.webhookId
      );

      if (!webhook) {
        return NextResponse.json({ error: "Webhook not found" }, { status: 404 });
      }

      await getJobQueue().enqueue({
        kind: "webhook.deliver",
        payload: {
          webhook,
          delivery: data
        },
        runAt: data.nextRetryAt ? new Date(data.nextRetryAt) : new Date()
      });

      return NextResponse.json({ data }, { status: 201 });
    }
  } catch {
    return NextResponse.json({ error: "Invalid webhook payload" }, { status: 400 });
  }

  return NextResponse.json({ error: "Invalid webhook payload" }, { status: 400 });
}
