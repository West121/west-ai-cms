import { redirect } from "next/navigation";
import { SearchCenter } from "../../../components/search/search-center";
import { resolveCurrentWorkspaceId } from "../../../lib/current-workspace";

export default async function SearchPage() {
  const workspaceId = await resolveCurrentWorkspaceId();

  if (!workspaceId) {
    redirect("/login");
  }

  return <SearchCenter workspaceId={workspaceId} />;
}
