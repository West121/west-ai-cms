import { EntriesAdminShell } from "../../../components/content/entries-admin-shell";
import { resolveCurrentWorkspaceId } from "../../../lib/current-workspace";
import { redirect } from "next/navigation";

export default async function ContentEntriesPage() {
  const workspaceId = await resolveCurrentWorkspaceId();

  if (!workspaceId) {
    redirect("/login");
  }

  return <EntriesAdminShell workspaceId={workspaceId} />;
}
