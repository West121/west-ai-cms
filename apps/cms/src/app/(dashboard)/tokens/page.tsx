import { redirect } from "next/navigation";
import { ApiTokensManager } from "../../../components/integrations/api-tokens-manager";
import { resolveCurrentWorkspaceId } from "../../../lib/current-workspace";

export default async function TokensPage() {
  const workspaceId = await resolveCurrentWorkspaceId();

  if (!workspaceId) {
    redirect("/login");
  }

  return <ApiTokensManager workspaceId={workspaceId} />;
}
