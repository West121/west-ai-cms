import { redirect } from "next/navigation";
import { EntriesAdminShell } from "../../../components/content/entries-admin-shell";
import { resolveCurrentWorkspaceId } from "../../../lib/current-workspace";

export default async function PagesEntriesPage() {
  const workspaceId = await resolveCurrentWorkspaceId();

  if (!workspaceId) {
    redirect("/login");
  }

  return (
    <EntriesAdminShell
      workspaceId={workspaceId}
      scopedContentTypeSlug="pages"
      sectionKey="pages"
    />
  );
}
