"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";

type WebhookRecord = {
  id: string;
  name: string;
  eventName: string;
  targetUrl: string;
  isActive: boolean;
};

type WebhookDeliveryRecord = {
  id: string;
  webhookId: string;
  eventName: string;
  status: string;
  responseStatus?: number;
  deliveredAt?: string;
  createdAt: string;
};

export function WebhooksManager({
  workspaceId
}: Readonly<{ workspaceId: string }>) {
  const locale = useLocale();
  const [webhooks, setWebhooks] = useState<WebhookRecord[]>([]);
  const [deliveries, setDeliveries] = useState<WebhookDeliveryRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const response = await fetch(`/api/admin/webhooks?workspaceId=${workspaceId}`);
      const payload = (await response.json()) as {
        data?: WebhookRecord[];
        deliveries?: WebhookDeliveryRecord[];
      };

      if (!cancelled) {
        setWebhooks(payload.data ?? []);
        setDeliveries(payload.deliveries ?? []);
        setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  return (
    <section style={{ display: "grid", gap: "1.5rem", maxWidth: "70rem" }}>
      <div>
        <p style={{ margin: 0, color: "#7f5a18", fontSize: "0.875rem", textTransform: "uppercase", letterSpacing: "0.08em" }}>
          {locale === "en" ? "Outbound delivery" : "外发诊断"}
        </p>
        <h1 style={{ fontSize: "2.5rem", margin: "0.35rem 0 0.75rem" }}>
          {locale === "en" ? "Webhooks" : "Webhook"}
        </h1>
      </div>
      <section style={{ border: "1px solid #dbcdb6", borderRadius: "1rem", padding: "1rem", background: "#fff" }}>
        <h2 style={{ marginTop: 0 }}>{locale === "en" ? "Endpoints" : "端点"}</h2>
        {loading ? <p>{locale === "en" ? "Loading..." : "加载中..."}</p> : null}
        {webhooks.map((webhook) => (
          <div key={webhook.id} style={{ padding: "0.75rem 0", borderBottom: "1px solid #eadfc9" }}>
            <strong>{webhook.name}</strong>
            <p style={{ margin: "0.35rem 0 0" }}>{webhook.eventName}</p>
            <p style={{ margin: "0.35rem 0 0" }}>{webhook.targetUrl}</p>
          </div>
        ))}
      </section>
      <section style={{ border: "1px solid #dbcdb6", borderRadius: "1rem", padding: "1rem", background: "#fff" }}>
        <h2 style={{ marginTop: 0 }}>{locale === "en" ? "Recent deliveries" : "最近投递"}</h2>
        {deliveries.map((delivery) => (
          <div key={delivery.id} style={{ padding: "0.75rem 0", borderBottom: "1px solid #eadfc9" }}>
            <strong>{delivery.eventName}</strong>
            <p style={{ margin: "0.35rem 0 0" }}>
              {delivery.status}
              {delivery.responseStatus ? ` · ${delivery.responseStatus}` : ""}
            </p>
            <p style={{ margin: "0.35rem 0 0" }}>
              {new Date(delivery.deliveredAt ?? delivery.createdAt).toLocaleString(locale)}
            </p>
          </div>
        ))}
      </section>
    </section>
  );
}
