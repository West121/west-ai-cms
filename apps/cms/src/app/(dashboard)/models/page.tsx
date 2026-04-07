import { ContentModelsManager } from "../../../components/models/content-models-manager";
import { resolveCurrentWorkspaceId } from "../../../lib/current-workspace";
import { redirect } from "next/navigation";

export default async function ModelsPage() {
  const workspaceId = await resolveCurrentWorkspaceId();

  if (!workspaceId) {
    redirect("/login");
  }

  return <ContentModelsManager workspaceId={workspaceId} />;
}
