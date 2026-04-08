import { redirect } from "next/navigation";
import { WebhooksManager } from "../../../components/integrations/webhooks-manager";
import { resolveCurrentWorkspaceId } from "../../../lib/current-workspace";

export default async function WebhooksPage() {
  const workspaceId = await resolveCurrentWorkspaceId();

  if (!workspaceId) {
    redirect("/login");
  }

  return <WebhooksManager workspaceId={workspaceId} />;
}
