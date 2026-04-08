import { redirect } from "next/navigation";
import { MediaLibraryManager } from "../../../components/media/media-library-manager";
import { resolveCurrentWorkspaceId } from "../../../lib/current-workspace";

export default async function MediaPage() {
  const workspaceId = await resolveCurrentWorkspaceId();

  if (!workspaceId) {
    redirect("/login");
  }

  return <MediaLibraryManager workspaceId={workspaceId} />;
}

